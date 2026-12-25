import { NextRequest, NextResponse } from "next/server";
import { calculateCo2eTon, sortPassportEvents } from "@/lib/crypto";
import {
  createBatchWithGenesis,
  generateNextBatchId,
  getDatabaseState,
} from "@/lib/store";
import type { EnrichedBatch, MaterialGrade } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const { state, storageMode } = await getDatabaseState();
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

    return NextResponse.json({
      batches,
      units: state.waste_units,
      next_batch_id: generateNextBatchId(state.material_batches),
      storage_mode: storageMode,
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Gagal memuat daftar batch.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as {
      unit_id?: string;
      material_type?: string;
      grade?: MaterialGrade;
      weight_kg?: number;
      photo_url?: string;
      actor_role?: string;
      created_at?: string;
      client_batch_id?: string;
      client_event_id?: string;
      client_genesis_hash?: string;
    };

    if (!body.unit_id || !body.material_type || !body.grade) {
      return NextResponse.json(
        { error: "Unit TPS3R, jenis material, dan grade wajib diisi." },
        { status: 400 }
      );
    }

    const weight = Number(body.weight_kg);
    if (!Number.isFinite(weight) || weight <= 0 || weight > 100000) {
      return NextResponse.json(
        { error: "Berat batch harus berupa angka positif (1 – 100.000 kg)." },
        { status: 400 }
      );
    }

    if (!["A", "B", "C"].includes(body.grade)) {
      return NextResponse.json(
        { error: "Grade material harus A, B, atau C." },
        { status: 400 }
      );
    }

    const result = await createBatchWithGenesis({
      unit_id: body.unit_id,
      material_type: body.material_type,
      grade: body.grade,
      weight_kg: weight,
      photo_url: body.photo_url,
      actor_role: body.actor_role,
      created_at: body.created_at,
      client_batch_id: body.client_batch_id,
      client_event_id: body.client_event_id,
      client_genesis_hash: body.client_genesis_hash,
    });

    return NextResponse.json(
      {
        batch: result.batch,
        genesis_event: result.genesisEvent,
        storage_mode: result.storageMode,
      },
      { status: 201 }
    );
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Gagal menerbitkan batch baru.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
