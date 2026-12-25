import { NextRequest, NextResponse } from "next/server";
import { sortPassportEvents, verifyBatchChain } from "@/lib/crypto";
import {
  getDatabaseState,
  getTamperRecord,
  restoreTamperedBatch,
  simulateTamper,
} from "@/lib/store";

export const dynamic = "force-dynamic";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ batchId: string }> }
) {
  try {
    const { batchId } = await context.params;
    const body = (await request.json().catch(() => ({}))) as {
      action?: "tamper" | "restore";
      mode?: "batch_weight" | "event_field";
    };

    const action = body.action ?? "tamper";

    if (action === "restore") {
      await restoreTamperedBatch(batchId);
    } else {
      await simulateTamper(batchId, body.mode ?? "batch_weight");
    }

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

    const events = sortPassportEvents(
      state.passport_events.filter((e) => e.batch_id === batchId)
    );
    const verification = await verifyBatchChain(batch, events);

    return NextResponse.json({
      batch,
      events,
      verification,
      tamper,
      storage_mode: storageMode,
    });
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : "Gagal memproses simulasi tamper.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
