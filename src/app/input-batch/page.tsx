import { InputBatchClient } from "@/components/InputBatchClient";
import { calculateCo2eTon, sortPassportEvents } from "@/lib/crypto";
import { generateNextBatchId, getDatabaseState } from "@/lib/store";
import type { EnrichedBatch } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function InputBatchPage() {
  const { state } = await getDatabaseState();
  const unitMap = new Map(state.waste_units.map((u) => [u.id, u]));
  const matchedIds = new Set(state.match_transactions.map((t) => t.batch_id));

  const batches: EnrichedBatch[] = state.material_batches
    .map((b) => {
      const evs = sortPassportEvents(
        state.passport_events.filter((e) => e.batch_id === b.batch_id)
      );
      return {
        ...b,
        unit: unitMap.get(b.unit_id) ?? null,
        events_count: evs.length,
        latest_hash: evs[evs.length - 1]?.current_hash ?? null,
        co2e_saved_ton: calculateCo2eTon(b.material_type, b.weight_kg),
        is_matched: matchedIds.has(b.batch_id),
      };
    })
    .sort(
      (a, b) =>
        new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
    );

  return (
    <InputBatchClient
      initialUnits={state.waste_units}
      initialBatches={batches}
      initialNextBatchId={generateNextBatchId(state.material_batches)}
    />
  );
}
