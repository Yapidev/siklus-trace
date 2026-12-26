import {
  type ChainVerificationReport,
  type EventVerificationResult,
  type MaterialBatch,
  type PassportEvent,
  PLASTIC_MATERIALS,
} from "./types";

export const GENESIS_PREV_HASH = "0".repeat(64);

/**
 * Computes SHA-256 hex digest using standard Web Crypto API (works in Browser & Node 20+).
 */
export async function sha256Hex(input: string): Promise<string> {
  const encoder = new TextEncoder();
  const data = encoder.encode(input);
  const hashBuffer = await globalThis.crypto.subtle.digest("SHA-256", data);
  const bytes = new Uint8Array(hashBuffer);
  let hex = "";
  for (let i = 0; i < bytes.length; i += 1) {
    hex += bytes[i].toString(16).padStart(2, "0");
  }
  return hex;
}

/**
 * Normalizes timestamps (e.g. PostgreSQL TIMESTAMPTZ "+00:00" vs JS ".000Z")
 * to canonical ISO-8601 UTC string so SHA-256 hashes match identically across DBs.
 */
export function canonicalTimestamp(iso: string): string {
  const ms = Date.parse(iso);
  return Number.isNaN(ms) ? iso : new Date(ms).toISOString();
}

/**
 * Canonical genesis payload binds immutable batch core attributes (unit_id, material_type,
 * grade, weight_kg) with genesis event attributes so any 1-char tamper in batch OR event breaks SHA-256.
 */
export function buildGenesisPayload(
  batch: Pick<
    MaterialBatch,
    "batch_id" | "unit_id" | "material_type" | "grade" | "weight_kg"
  >,
  event: Pick<
    PassportEvent,
    "event_id" | "batch_id" | "actor_role" | "action_type" | "timestamp" | "prev_hash"
  >
): string {
  return [
    "GENESIS",
    event.event_id,
    event.batch_id,
    batch.unit_id,
    batch.material_type,
    batch.grade,
    String(batch.weight_kg),
    event.actor_role,
    event.action_type,
    canonicalTimestamp(event.timestamp),
    event.prev_hash,
  ].join("|");
}

/**
 * Canonical subsequent event payload chained via prev_hash.
 */
export function buildSubsequentEventPayload(
  event: Pick<
    PassportEvent,
    "event_id" | "batch_id" | "actor_role" | "action_type" | "timestamp" | "prev_hash"
  >
): string {
  return [
    "EVENT",
    event.event_id,
    event.batch_id,
    event.actor_role,
    event.action_type,
    canonicalTimestamp(event.timestamp),
    event.prev_hash,
  ].join("|");
}

export async function computeEventHash(
  batch: Pick<
    MaterialBatch,
    "batch_id" | "unit_id" | "material_type" | "grade" | "weight_kg"
  >,
  event: Pick<
    PassportEvent,
    "event_id" | "batch_id" | "actor_role" | "action_type" | "timestamp" | "prev_hash"
  >,
  isGenesis: boolean
): Promise<string> {
  const payload = isGenesis
    ? buildGenesisPayload(batch, event)
    : buildSubsequentEventPayload(event);
  return sha256Hex(payload);
}

export function sortPassportEvents(events: PassportEvent[]): PassportEvent[] {
  return [...events].sort((a, b) => {
    const timeDiff =
      new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime();
    if (timeDiff !== 0) return timeDiff;
    return a.event_id.localeCompare(b.event_id);
  });
}

/**
 * Verifies the entire SHA-256 hash chain for a material batch using Web Crypto API.
 */
export async function verifyBatchChain(
  batch: MaterialBatch,
  events: PassportEvent[]
): Promise<ChainVerificationReport> {
  const start = performance.now();
  const sorted = sortPassportEvents(events);
  const results: EventVerificationResult[] = [];

  let chainIntact = true;
  let firstBrokenIndex: number | null = null;
  let failureReason = "";

  for (let i = 0; i < sorted.length; i += 1) {
    const ev = sorted[i];
    const isGenesis = i === 0;
    const expectedPrevHash = isGenesis
      ? GENESIS_PREV_HASH
      : sorted[i - 1].current_hash;

    const payloadSnapshot = isGenesis
      ? buildGenesisPayload(batch, ev)
      : buildSubsequentEventPayload(ev);

    const computedHash = await sha256Hex(payloadSnapshot);
    const prevHashValid = ev.prev_hash === expectedPrevHash;
    const hashValid = computedHash === ev.current_hash;

    if (!prevHashValid || !hashValid) {
      if (firstBrokenIndex === null) {
        firstBrokenIndex = i;
        if (isGenesis && !hashValid) {
          failureReason = `Hash Genesis (${ev.event_id}) tidak cocok. Terindikasi manipulasi pada data inti batch (berat/grade/material) atau payload event awal.`;
        } else if (!hashValid) {
          failureReason = `Hash event ${ev.event_id} (${ev.action_type}) tidak cocok dengan SHA-256 payload aktual. Data event telah dimodifikasi setelah pencatatan.`;
        } else {
          failureReason = `Tautan prev_hash pada event ${ev.event_id} terputus dari current_hash event sebelumnya.`;
        }
      }
      chainIntact = false;
    }

    results.push({
      event_id: ev.event_id,
      action_type: ev.action_type,
      actor_role: ev.actor_role,
      timestamp: ev.timestamp,
      stored_prev_hash: ev.prev_hash,
      expected_prev_hash: expectedPrevHash,
      stored_hash: ev.current_hash,
      computed_hash: computedHash,
      prev_hash_valid: prevHashValid,
      hash_valid: hashValid,
      chain_valid: chainIntact && prevHashValid && hashValid,
      payload_snapshot: payloadSnapshot,
    });
  }

  const durationMs = Math.max(0.1, Number((performance.now() - start).toFixed(2)));

  if (sorted.length === 0) {
    return {
      batch_id: batch.batch_id,
      is_valid: false,
      checked_at: new Date().toISOString(),
      duration_ms: durationMs,
      total_events: 0,
      first_broken_index: 0,
      reason: "Tidak ditemukan genesis event untuk batch ini.",
      events: [],
    };
  }

  return {
    batch_id: batch.batch_id,
    is_valid: chainIntact,
    checked_at: new Date().toISOString(),
    duration_ms: durationMs,
    total_events: sorted.length,
    first_broken_index: firstBrokenIndex,
    reason: chainIntact
      ? `Seluruh ${sorted.length} blok event terverifikasi utuh. Setiap SHA-256 dan tautan prev_hash cocok 100%.`
      : failureReason,
    events: results,
  };
}

/**
 * Emission reduction calculation:
 * 1.5 ton CO2e per ton plastic (PET, HDPE, PP, LDPE); 0.9 ton CO2e per ton non-plastic paper/cardboard.
 */
export function calculateCo2eTon(materialType: string, weightKg: number): number {
  const tonnage = weightKg / 1000;
  const factor = PLASTIC_MATERIALS.has(materialType.toUpperCase()) ? 1.5 : 0.9;
  return Number((tonnage * factor).toFixed(4));
}

export function formatShortHash(hash: string, head = 10, tail = 8): string {
  if (!hash) return "-";
  if (hash.length <= head + tail + 3) return hash;
  return `${hash.slice(0, head)}…${hash.slice(-tail)}`;
}
