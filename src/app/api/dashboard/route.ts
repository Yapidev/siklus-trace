import { NextResponse } from "next/server";
import { calculateCo2eTon, sortPassportEvents } from "@/lib/crypto";
import {
  computeDashboardMetrics,
  getAllTamperRecords,
  getDatabaseState,
} from "@/lib/store";
import type { EnrichedBatch } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const [{ state, storageMode }, tampers] = await Promise.all([
      getDatabaseState(),
      getAllTamperRecords(),
    ]);

    const unitMap = new Map(state.waste_units.map((u) => [u.id, u]));
    const matchedBatchIds = new Set(
      state.match_transactions.map((tx) => tx.batch_id)
    );

    const eventsByBatch = new Map<string, typeof state.passport_events>();
    for (const ev of state.passport_events) {
      const list = eventsByBatch.get(ev.batch_id) ?? [];
      list.push(ev);
      eventsByBatch.set(ev.batch_id, list);
    }

    const batches: EnrichedBatch[] = state.material_batches
      .map((batch) => {
        const sortedEvents = sortPassportEvents(
          eventsByBatch.get(batch.batch_id) ?? []
        );
        const latest = sortedEvents[sortedEvents.length - 1];
        return {
          ...batch,
          unit: unitMap.get(batch.unit_id) ?? null,
          events_count: sortedEvents.length,
          latest_hash: latest?.current_hash ?? null,
          co2e_saved_ton: calculateCo2eTon(batch.material_type, batch.weight_kg),
          is_matched: matchedBatchIds.has(batch.batch_id),
        };
      })
      .sort(
        (a, b) =>
          new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
      );

    const metrics = computeDashboardMetrics(state, storageMode);

    return NextResponse.json({
      metrics,
      batches,
      units: state.waste_units,
      demands: state.buyer_demands,
      transactions: state.match_transactions,
      tampers,
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Gagal memuat data dashboard.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
