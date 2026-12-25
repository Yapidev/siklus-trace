import { NextRequest, NextResponse } from "next/server";
import { sortPassportEvents, verifyBatchChain } from "@/lib/crypto";
import { advanceBatchStatus, getDatabaseState } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ batchId: string }> }
) {
  try {
    const { batchId } = await context.params;
    const body = (await request.json().catch(() => ({}))) as {
      actor_role?: string;
    };

    const result = await advanceBatchStatus(batchId, body.actor_role);
    const { state } = await getDatabaseState();
    const events = sortPassportEvents(
      state.passport_events.filter((e) => e.batch_id === batchId)
    );
    const verification = await verifyBatchChain(result.batch, events);

    return NextResponse.json({
      batch: result.batch,
      event: result.event,
      events,
      verification,
      storage_mode: result.storageMode,
    });
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : "Gagal menambahkan tahap event baru.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
