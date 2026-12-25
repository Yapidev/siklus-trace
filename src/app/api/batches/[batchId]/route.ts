import { NextRequest, NextResponse } from "next/server";
import {
  calculateCo2eTon,
  sortPassportEvents,
  verifyBatchChain,
} from "@/lib/crypto";
import { getDatabaseState, getTamperRecord } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ batchId: string }> }
) {
  try {
    const { batchId } = await context.params;
    const [{ state, storageMode }, tamper] = await Promise.all([
      getDatabaseState(),
      getTamperRecord(batchId),
    ]);

    const batch = state.material_batches.find((b) => b.batch_id === batchId);
    if (!batch) {
      return NextResponse.json(
        { error: `Batch "${batchId}" tidak ditemukan.` },
        { status: 404 }
      );
    }

    const unit = state.waste_units.find((u) => u.id === batch.unit_id) ?? null;
    const events = sortPassportEvents(
      state.passport_events.filter((e) => e.batch_id === batchId)
    );
    const verification = await verifyBatchChain(batch, events);
    const transactions = state.match_transactions.filter(
      (tx) => tx.batch_id === batchId
    );
    const unitMap = new Map(state.waste_units.map((u) => [u.id, u]));

    const allBatches = state.material_batches
      .map((b) => ({
        batch_id: b.batch_id,
        material_type: b.material_type,
        grade: b.grade,
        weight_kg: b.weight_kg,
        status: b.status,
        unit_name: unitMap.get(b.unit_id)?.name ?? b.unit_id,
      }))
      .sort((a, b) => a.batch_id.localeCompare(b.batch_id));

    return NextResponse.json({
      batch,
      unit,
      co2e_saved_ton: calculateCo2eTon(batch.material_type, batch.weight_kg),
      events,
      verification,
      tamper,
      transactions,
      all_batches: allBatches,
      storage_mode: storageMode,
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Gagal memuat paspor material.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
