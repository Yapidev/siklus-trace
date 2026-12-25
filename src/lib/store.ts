import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { promises as fs } from "node:fs";
import path from "node:path";
import {
  calculateCo2eTon,
  computeEventHash,
  GENESIS_PREV_HASH,
  sortPassportEvents,
} from "./crypto";
import { createInitialSeedState } from "./seed";
import {
  BATCH_STATUS_ORDER,
  PLASTIC_MATERIALS,
  type BatchStatus,
  type BuyerDemand,
  type DashboardMetrics,
  type DatabaseState,
  type MatchTransaction,
  type MaterialBatch,
  type MaterialGrade,
  type PassportEvent,
  type TamperRecord,
} from "./types";

interface PersistedFallbackStore {
  state: DatabaseState;
  tampers: Record<string, TamperRecord>;
}

const DATA_FILE_PATH = path.join(process.cwd(), ".data", "siklus-trace-db.json");

// Global singleton so HMR / route handlers share state consistently
const globalForStore = globalThis as unknown as {
  __siklusStore?: PersistedFallbackStore;
  __siklusTamperCache?: Record<string, TamperRecord>;
};

function getSupabaseClient(): SupabaseClient | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const key =
    process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();

  if (!url || !key) return null;
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export function getStorageMode(): "supabase" | "local-fallback" {
  return getSupabaseClient() ? "supabase" : "local-fallback";
}

async function readLocalFallbackStore(): Promise<PersistedFallbackStore> {
  if (globalForStore.__siklusStore) {
    return globalForStore.__siklusStore;
  }

  try {
    const raw = await fs.readFile(DATA_FILE_PATH, "utf-8");
    const parsed = JSON.parse(raw) as PersistedFallbackStore;
    if (
      parsed?.state &&
      Array.isArray(parsed.state.waste_units) &&
      Array.isArray(parsed.state.material_batches)
    ) {
      globalForStore.__siklusStore = parsed;
      return parsed;
    }
  } catch {
    // First boot or unavailable disk file -> generate fresh deterministic seed
  }

  const seed = await createInitialSeedState();
  const fresh: PersistedFallbackStore = { state: seed, tampers: {} };
  globalForStore.__siklusStore = fresh;
  await persistLocalFallbackStore(fresh);
  return fresh;
}

async function persistLocalFallbackStore(
  store: PersistedFallbackStore
): Promise<void> {
  globalForStore.__siklusStore = store;
  try {
    await fs.mkdir(path.dirname(DATA_FILE_PATH), { recursive: true });
    await fs.writeFile(DATA_FILE_PATH, JSON.stringify(store, null, 2), "utf-8");
  } catch {
    // Graceful in-memory fallback when filesystem is read-only
  }
}

async function loadStateFromSupabase(
  supabase: SupabaseClient
): Promise<DatabaseState | null> {
  try {
    const [unitsRes, batchesRes, eventsRes, demandsRes, txRes] =
      await Promise.all([
        supabase.from("waste_units").select("*"),
        supabase.from("material_batches").select("*"),
        supabase.from("passport_events").select("*"),
        supabase.from("buyer_demands").select("*"),
        supabase.from("match_transactions").select("*"),
      ]);

    if (
      unitsRes.error ||
      batchesRes.error ||
      eventsRes.error ||
      demandsRes.error ||
      txRes.error
    ) {
      return null;
    }

    // Auto-seed empty Supabase database on first connection
    if ((unitsRes.data?.length ?? 0) === 0) {
      const seed = await createInitialSeedState();
      await supabase.from("waste_units").upsert(seed.waste_units);
      await supabase.from("material_batches").upsert(seed.material_batches);
      await supabase.from("passport_events").upsert(seed.passport_events);
      await supabase.from("buyer_demands").upsert(seed.buyer_demands);
      await supabase.from("match_transactions").upsert(seed.match_transactions);
      return seed;
    }

    return {
      waste_units: unitsRes.data ?? [],
      material_batches: batchesRes.data ?? [],
      passport_events: eventsRes.data ?? [],
      buyer_demands: demandsRes.data ?? [],
      match_transactions: txRes.data ?? [],
    };
  } catch {
    return null;
  }
}

export async function getDatabaseState(): Promise<{
  state: DatabaseState;
  storageMode: "supabase" | "local-fallback";
}> {
  const supabase = getSupabaseClient();
  if (supabase) {
    const remote = await loadStateFromSupabase(supabase);
    if (remote) {
      return { state: remote, storageMode: "supabase" };
    }
  }
  const local = await readLocalFallbackStore();
  return { state: local.state, storageMode: "local-fallback" };
}

export async function getTamperRecord(
  batchId: string
): Promise<TamperRecord | null> {
  const local = await readLocalFallbackStore();
  if (local.tampers[batchId]) return local.tampers[batchId];
  return globalForStore.__siklusTamperCache?.[batchId] ?? null;
}

export async function getAllTamperRecords(): Promise<
  Record<string, TamperRecord>
> {
  const local = await readLocalFallbackStore();
  return {
    ...(globalForStore.__siklusTamperCache ?? {}),
    ...local.tampers,
  };
}

export function generateNextBatchId(batches: MaterialBatch[]): string {
  let maxNum = 0;
  for (const b of batches) {
    const match = /^B2026-(\d+)$/.exec(b.batch_id);
    if (match) {
      const n = Number.parseInt(match[1], 10);
      if (n > maxNum) maxNum = n;
    }
  }
  return `B2026-${String(maxNum + 1).padStart(3, "0")}`;
}

export interface CreateBatchInput {
  unit_id: string;
  material_type: string;
  grade: MaterialGrade;
  weight_kg: number;
  photo_url?: string;
  actor_role?: string;
  created_at?: string;
  client_genesis_hash?: string;
  client_event_id?: string;
  client_batch_id?: string;
}

export async function createBatchWithGenesis(input: CreateBatchInput): Promise<{
  batch: MaterialBatch;
  genesisEvent: PassportEvent;
  storageMode: "supabase" | "local-fallback";
}> {
  const { state, storageMode } = await getDatabaseState();
  const unit = state.waste_units.find((u) => u.id === input.unit_id);
  if (!unit) {
    throw new Error(`Unit TPS3R "${input.unit_id}" tidak ditemukan.`);
  }

  const batchId =
    input.client_batch_id &&
    !state.material_batches.some((b) => b.batch_id === input.client_batch_id)
      ? input.client_batch_id
      : generateNextBatchId(state.material_batches);

  const createdAt = input.created_at ?? new Date().toISOString();
  const defaultPhotoByType: Record<string, string> = {
    PET: "/samples/pet-batch.svg",
    HDPE: "/samples/hdpe-batch.svg",
    PP: "/samples/pp-batch.svg",
    LDPE: "/samples/ldpe-batch.svg",
    "Kardus/Kertas": "/samples/paper-batch.svg",
  };

  const batch: MaterialBatch = {
    batch_id: batchId,
    unit_id: input.unit_id,
    material_type: input.material_type,
    grade: input.grade,
    weight_kg: Number(input.weight_kg),
    photo_url:
      input.photo_url?.trim() ||
      defaultPhotoByType[input.material_type] ||
      "/samples/pet-batch.svg",
    status: "Terkumpul",
    created_at: createdAt,
  };

  const eventId = input.client_event_id || `EVT-${batchId}-01`;
  const actorRole = input.actor_role?.trim() || `Operator ${unit.name}`;
  const baseEvent = {
    event_id: eventId,
    batch_id: batchId,
    actor_role: actorRole,
    action_type: "Terkumpul" as BatchStatus,
    timestamp: createdAt,
    prev_hash: GENESIS_PREV_HASH,
  };

  const computedHash = await computeEventHash(batch, baseEvent, true);
  const genesisEvent: PassportEvent = {
    ...baseEvent,
    current_hash: computedHash,
  };

  const supabase = getSupabaseClient();
  if (supabase && storageMode === "supabase") {
    const { error: bErr } = await supabase
      .from("material_batches")
      .insert(batch);
    if (bErr) throw new Error(bErr.message);
    const { error: eErr } = await supabase
      .from("passport_events")
      .insert(genesisEvent);
    if (eErr) throw new Error(eErr.message);
  } else {
    const local = await readLocalFallbackStore();
    local.state.material_batches.push(batch);
    local.state.passport_events.push(genesisEvent);
    await persistLocalFallbackStore(local);
  }

  return { batch, genesisEvent, storageMode };
}

export async function advanceBatchStatus(
  batchId: string,
  actorRole?: string
): Promise<{
  batch: MaterialBatch;
  event: PassportEvent;
  storageMode: "supabase" | "local-fallback";
}> {
  const { state, storageMode } = await getDatabaseState();
  const batch = state.material_batches.find((b) => b.batch_id === batchId);
  if (!batch) {
    throw new Error(`Batch "${batchId}" tidak ditemukan.`);
  }

  const currentIdx = BATCH_STATUS_ORDER.indexOf(batch.status);
  if (currentIdx === -1 || currentIdx >= BATCH_STATUS_ORDER.length - 1) {
    throw new Error(`Batch "${batchId}" sudah mencapai status akhir (${batch.status}).`);
  }

  const nextStatus = BATCH_STATUS_ORDER[currentIdx + 1];
  const existingEvents = sortPassportEvents(
    state.passport_events.filter((e) => e.batch_id === batchId)
  );
  const lastEvent = existingEvents[existingEvents.length - 1];
  const prevHash = lastEvent ? lastEvent.current_hash : GENESIS_PREV_HASH;

  const defaultActors: Record<BatchStatus, string> = {
    Terkumpul: "Operator TPS3R",
    Terpilah: "Petugas Pemilah TPS3R",
    Terverifikasi: "Auditor Mutu DLH",
    Dikirim: "Armada Logistik Sirkular",
    "Diterima Industri": "QC Industri Penerima",
  };

  const nextIndex = existingEvents.length + 1;
  const baseEvent = {
    event_id: `EVT-${batchId}-${String(nextIndex).padStart(2, "0")}`,
    batch_id: batchId,
    actor_role: actorRole?.trim() || defaultActors[nextStatus],
    action_type: nextStatus,
    timestamp: new Date().toISOString(),
    prev_hash: prevHash,
  };

  const currentHash = await computeEventHash(
    batch,
    baseEvent,
    existingEvents.length === 0
  );
  const newEvent: PassportEvent = {
    ...baseEvent,
    current_hash: currentHash,
  };

  const updatedBatch: MaterialBatch = { ...batch, status: nextStatus };

  const supabase = getSupabaseClient();
  if (supabase && storageMode === "supabase") {
    const { error: eErr } = await supabase
      .from("passport_events")
      .insert(newEvent);
    if (eErr) throw new Error(eErr.message);
    const { error: bErr } = await supabase
      .from("material_batches")
      .update({ status: nextStatus })
      .eq("batch_id", batchId);
    if (bErr) throw new Error(bErr.message);
  } else {
    const local = await readLocalFallbackStore();
    const target = local.state.material_batches.find(
      (b) => b.batch_id === batchId
    );
    if (target) target.status = nextStatus;
    local.state.passport_events.push(newEvent);
    await persistLocalFallbackStore(local);
  }

  return { batch: updatedBatch, event: newEvent, storageMode };
}

/**
 * Mutates 1 single character of persisted data WITHOUT re-signing the SHA-256 hash chain,
 * demonstrating cryptographic tamper detection.
 */
export async function simulateTamper(
  batchId: string,
  mode: "batch_weight" | "event_field" = "batch_weight"
): Promise<{
  tamper: TamperRecord;
  storageMode: "supabase" | "local-fallback";
}> {
  const { state, storageMode } = await getDatabaseState();
  const batch = state.material_batches.find((b) => b.batch_id === batchId);
  if (!batch) {
    throw new Error(`Batch "${batchId}" tidak ditemukan.`);
  }

  const existingTamper = await getTamperRecord(batchId);
  if (existingTamper) {
    return { tamper: existingTamper, storageMode };
  }

  let tamper: TamperRecord;
  const supabase = getSupabaseClient();

  if (mode === "batch_weight") {
    const originalWeight = batch.weight_kg;
    // Flip exactly 1 last digit character (e.g. 520 -> 521, or 529 -> 528)
    const str = String(originalWeight);
    const lastChar = str[str.length - 1];
    const lastDigit = Number.parseInt(lastChar, 10);
    const newDigit = Number.isNaN(lastDigit)
      ? 1
      : lastDigit === 9
        ? 8
        : lastDigit + 1;
    const tamperedWeight = Number(`${str.slice(0, -1)}${newDigit}`);

    tamper = {
      batch_id: batchId,
      mode: "batch_weight",
      target_id: batchId,
      field: "weight_kg",
      original_value: originalWeight,
      tampered_value: tamperedWeight,
      tampered_at: new Date().toISOString(),
    };

    if (supabase && storageMode === "supabase") {
      await supabase
        .from("material_batches")
        .update({ weight_kg: tamperedWeight })
        .eq("batch_id", batchId);
    } else {
      const local = await readLocalFallbackStore();
      const target = local.state.material_batches.find(
        (b) => b.batch_id === batchId
      );
      if (target) target.weight_kg = tamperedWeight;
      local.tampers[batchId] = tamper;
      await persistLocalFallbackStore(local);
    }
  } else {
    const events = sortPassportEvents(
      state.passport_events.filter((e) => e.batch_id === batchId)
    );
    const targetEvent = events[events.length > 1 ? 1 : 0];
    if (!targetEvent) {
      throw new Error("Batch belum memiliki event untuk disimulasikan.");
    }
    const originalRole = targetEvent.actor_role;
    const lastChar = originalRole.slice(-1);
    const replacement = lastChar === "X" ? "Z" : "X";
    const tamperedRole = `${originalRole.slice(0, -1)}${replacement}`;

    tamper = {
      batch_id: batchId,
      mode: "event_field",
      target_id: targetEvent.event_id,
      field: "actor_role",
      original_value: originalRole,
      tampered_value: tamperedRole,
      tampered_at: new Date().toISOString(),
    };

    if (supabase && storageMode === "supabase") {
      await supabase
        .from("passport_events")
        .update({ actor_role: tamperedRole })
        .eq("event_id", targetEvent.event_id);
    } else {
      const local = await readLocalFallbackStore();
      const ev = local.state.passport_events.find(
        (e) => e.event_id === targetEvent.event_id
      );
      if (ev) ev.actor_role = tamperedRole;
      local.tampers[batchId] = tamper;
      await persistLocalFallbackStore(local);
    }
  }

  globalForStore.__siklusTamperCache = {
    ...(globalForStore.__siklusTamperCache ?? {}),
    [batchId]: tamper,
  };

  return { tamper, storageMode };
}

export async function restoreTamperedBatch(batchId: string): Promise<{
  restored: boolean;
  storageMode: "supabase" | "local-fallback";
}> {
  const tamper = await getTamperRecord(batchId);
  const storageMode = getStorageMode();
  if (!tamper) {
    return { restored: false, storageMode };
  }

  const supabase = getSupabaseClient();

  if (tamper.mode === "batch_weight") {
    if (supabase && storageMode === "supabase") {
      await supabase
        .from("material_batches")
        .update({ weight_kg: Number(tamper.original_value) })
        .eq("batch_id", batchId);
    } else {
      const local = await readLocalFallbackStore();
      const target = local.state.material_batches.find(
        (b) => b.batch_id === batchId
      );
      if (target) target.weight_kg = Number(tamper.original_value);
      delete local.tampers[batchId];
      await persistLocalFallbackStore(local);
    }
  } else {
    if (supabase && storageMode === "supabase") {
      await supabase
        .from("passport_events")
        .update({ actor_role: String(tamper.original_value) })
        .eq("event_id", tamper.target_id);
    } else {
      const local = await readLocalFallbackStore();
      const ev = local.state.passport_events.find(
        (e) => e.event_id === tamper.target_id
      );
      if (ev) ev.actor_role = String(tamper.original_value);
      delete local.tampers[batchId];
      await persistLocalFallbackStore(local);
    }
  }

  if (globalForStore.__siklusTamperCache) {
    delete globalForStore.__siklusTamperCache[batchId];
  }

  return { restored: true, storageMode };
}

export async function confirmMatchTransactions(
  items: Array<{
    batch_id: string;
    demand_id: string;
    match_score: number;
    agreed_price: number;
  }>
): Promise<{
  transactions: MatchTransaction[];
  storageMode: "supabase" | "local-fallback";
}> {
  const { state, storageMode } = await getDatabaseState();
  const created: MatchTransaction[] = [];
  let maxNum = state.match_transactions.reduce((acc, tx) => {
    const m = /^MTX-2026-(\d+)$/.exec(tx.match_id);
    return m ? Math.max(acc, Number.parseInt(m[1], 10)) : acc;
  }, 0);

  const supabase = getSupabaseClient();
  const now = new Date().toISOString();

  for (const item of items) {
    const batch = state.material_batches.find(
      (b) => b.batch_id === item.batch_id
    );
    const demand = state.buyer_demands.find(
      (d) => d.demand_id === item.demand_id
    );
    if (!batch || !demand) {
      throw new Error("Batch atau Demand tidak ditemukan.");
    }
    const duplicate = state.match_transactions.some(
      (t) => t.batch_id === item.batch_id && t.demand_id === item.demand_id
    );
    if (duplicate) continue;

    maxNum += 1;
    const tx: MatchTransaction = {
      match_id: `MTX-2026-${String(maxNum).padStart(3, "0")}`,
      batch_id: item.batch_id,
      demand_id: item.demand_id,
      match_score: Number(item.match_score),
      agreed_price: Number(item.agreed_price),
      verified_at: now,
    };
    created.push(tx);

    if (supabase && storageMode === "supabase") {
      const { error } = await supabase.from("match_transactions").insert(tx);
      if (error) throw new Error(error.message);
    } else {
      const local = await readLocalFallbackStore();
      local.state.match_transactions.push(tx);
      await persistLocalFallbackStore(local);
    }
  }

  return { transactions: created, storageMode };
}

export async function createBuyerDemand(input: {
  industry_id: string;
  material_type: string;
  min_grade: MaterialGrade;
  target_weight_kg: number;
  max_price_per_kg: number;
}): Promise<{
  demand: BuyerDemand;
  storageMode: "supabase" | "local-fallback";
}> {
  const { state, storageMode } = await getDatabaseState();
  const maxNum = state.buyer_demands.reduce((acc, d) => {
    const m = /^DEM-2026-(\d+)$/.exec(d.demand_id);
    return m ? Math.max(acc, Number.parseInt(m[1], 10)) : acc;
  }, 0);

  const demand: BuyerDemand = {
    demand_id: `DEM-2026-${String(maxNum + 1).padStart(2, "0")}`,
    industry_id: input.industry_id,
    material_type: input.material_type,
    min_grade: input.min_grade,
    target_weight_kg: Number(input.target_weight_kg),
    max_price_per_kg: Number(input.max_price_per_kg),
  };

  const supabase = getSupabaseClient();
  if (supabase && storageMode === "supabase") {
    const { error } = await supabase.from("buyer_demands").insert(demand);
    if (error) throw new Error(error.message);
  } else {
    const local = await readLocalFallbackStore();
    local.state.buyer_demands.push(demand);
    await persistLocalFallbackStore(local);
  }

  return { demand, storageMode };
}

export async function resetSeedData(): Promise<DatabaseState> {
  const seed = await createInitialSeedState();
  globalForStore.__siklusTamperCache = {};

  const supabase = getSupabaseClient();
  if (supabase) {
    await supabase.from("match_transactions").delete().neq("match_id", "");
    await supabase.from("passport_events").delete().neq("event_id", "");
    await supabase.from("buyer_demands").delete().neq("demand_id", "");
    await supabase.from("material_batches").delete().neq("batch_id", "");
    await supabase.from("waste_units").delete().neq("id", "");

    await supabase.from("waste_units").insert(seed.waste_units);
    await supabase.from("material_batches").insert(seed.material_batches);
    await supabase.from("passport_events").insert(seed.passport_events);
    await supabase.from("buyer_demands").insert(seed.buyer_demands);
    await supabase.from("match_transactions").insert(seed.match_transactions);
    return seed;
  }

  const fresh: PersistedFallbackStore = { state: seed, tampers: {} };
  await persistLocalFallbackStore(fresh);
  return seed;
}

export function computeDashboardMetrics(
  state: DatabaseState,
  storageMode: "supabase" | "local-fallback"
): DashboardMetrics {
  const totalWeightKg = state.material_batches.reduce(
    (sum, b) => sum + Number(b.weight_kg),
    0
  );
  const divertedWeightKg = state.material_batches
    .filter((b) => b.status !== "Terkumpul")
    .reduce((sum, b) => sum + Number(b.weight_kg), 0);

  const diversionRatePct =
    totalWeightKg > 0
      ? Number(((divertedWeightKg / totalWeightKg) * 100).toFixed(1))
      : 0;

  let plasticKg = 0;
  let totalCo2eTon = 0;
  const materialMap = new Map<
    string,
    { weight_kg: number; batch_count: number; co2e_ton: number }
  >();

  for (const b of state.material_batches) {
    const weight = Number(b.weight_kg);
    const co2 = calculateCo2eTon(b.material_type, weight);
    totalCo2eTon += co2;
    if (PLASTIC_MATERIALS.has(b.material_type.toUpperCase())) {
      plasticKg += weight;
    }

    const current = materialMap.get(b.material_type) ?? {
      weight_kg: 0,
      batch_count: 0,
      co2e_ton: 0,
    };
    current.weight_kg += weight;
    current.batch_count += 1;
    current.co2e_ton = Number((current.co2e_ton + co2).toFixed(4));
    materialMap.set(b.material_type, current);
  }

  const byMaterial = Array.from(materialMap.entries())
    .map(([material_type, agg]) => ({
      material_type,
      weight_kg: agg.weight_kg,
      tonnage: Number((agg.weight_kg / 1000).toFixed(3)),
      batch_count: agg.batch_count,
      co2e_ton: Number(agg.co2e_ton.toFixed(3)),
      share_pct:
        totalWeightKg > 0
          ? Number(((agg.weight_kg / totalWeightKg) * 100).toFixed(1))
          : 0,
      is_plastic: PLASTIC_MATERIALS.has(material_type.toUpperCase()),
    }))
    .sort((a, b) => b.weight_kg - a.weight_kg);

  const byStatus = BATCH_STATUS_ORDER.map((status) => {
    const matching = state.material_batches.filter((b) => b.status === status);
    return {
      status,
      batch_count: matching.length,
      weight_kg: matching.reduce((sum, b) => sum + Number(b.weight_kg), 0),
    };
  });

  const batchMap = new Map(state.material_batches.map((b) => [b.batch_id, b]));
  const totalTxValueIdr = state.match_transactions.reduce((sum, tx) => {
    const b = batchMap.get(tx.batch_id);
    return sum + tx.agreed_price * (b?.weight_kg ?? 0);
  }, 0);

  const activeCollectionUnits = state.waste_units.filter(
    (u) => u.unit_type !== "Industri Daur Ulang"
  ).length;

  return {
    storage_mode: storageMode,
    total_weight_kg: totalWeightKg,
    total_tonnage: Number((totalWeightKg / 1000).toFixed(3)),
    diverted_weight_kg: divertedWeightKg,
    diversion_rate_pct: diversionRatePct,
    plastic_tonnage: Number((plasticKg / 1000).toFixed(3)),
    co2e_reduction_ton: Number(totalCo2eTon.toFixed(3)),
    total_batches: state.material_batches.length,
    active_units_count: activeCollectionUnits,
    verified_transactions_count: state.match_transactions.length,
    total_transaction_value_idr: Math.round(totalTxValueIdr),
    by_material: byMaterial,
    by_status: byStatus,
  };
}
