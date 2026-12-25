import type { PassportPageData } from "@/components/PassportAuditClient";
import {
  calculateCo2eTon,
  sortPassportEvents,
  verifyBatchChain,
} from "@/lib/crypto";
import { getDatabaseState, getTamperRecord } from "@/lib/store";

export async function loadPassportPageData(
  requestedBatchId?: string
): Promise<PassportPageData | null> {
  const { state, storageMode } = await getDatabaseState();
  const sortedBatches = [...state.material_batches].sort((a, b) =>
    a.batch_id.localeCompare(b.batch_id)
  );
  const batch = requestedBatchId
    ? state.material_batches.find((b) => b.batch_id === requestedBatchId)
    : sortedBatches[0];

  if (!batch) return null;

  const tamper = await getTamperRecord(batch.batch_id);
  const unit = state.waste_units.find((u) => u.id === batch.unit_id) ?? null;
  const events = sortPassportEvents(
    state.passport_events.filter((e) => e.batch_id === batch.batch_id)
  );
  const verification = await verifyBatchChain(batch, events);
  const transactions = state.match_transactions.filter(
    (tx) => tx.batch_id === batch.batch_id
  );
  const unitMap = new Map(state.waste_units.map((u) => [u.id, u]));

  return {
    batch,
    unit,
    co2e_saved_ton: calculateCo2eTon(batch.material_type, batch.weight_kg),
    events,
    verification,
    tamper,
    transactions,
    all_batches: sortedBatches.map((b) => ({
      batch_id: b.batch_id,
      material_type: b.material_type,
      grade: b.grade,
      weight_kg: b.weight_kg,
      status: b.status,
      unit_name: unitMap.get(b.unit_id)?.name ?? b.unit_id,
    })),
    storage_mode: storageMode,
  };
}
