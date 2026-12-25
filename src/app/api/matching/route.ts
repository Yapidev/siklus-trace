import { NextRequest, NextResponse } from "next/server";
import { buildMatchingMatrix } from "@/lib/matching";
import {
  confirmMatchTransactions,
  createBuyerDemand,
  getDatabaseState,
} from "@/lib/store";
import type { MaterialGrade } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const { state, storageMode } = await getDatabaseState();
    const { byDemand } = buildMatchingMatrix(
      state.buyer_demands,
      state.material_batches,
      state.waste_units,
      state.match_transactions
    );

    const unitMap = new Map(state.waste_units.map((u) => [u.id, u]));
    const batchMap = new Map(
      state.material_batches.map((b) => [b.batch_id, b])
    );
    const demandMap = new Map(
      state.buyer_demands.map((d) => [d.demand_id, d])
    );

    const enrichedTransactions = [...state.match_transactions]
      .sort(
        (a, b) =>
          new Date(b.verified_at).getTime() - new Date(a.verified_at).getTime()
      )
      .map((tx) => {
        const batch = batchMap.get(tx.batch_id);
        const demand = demandMap.get(tx.demand_id);
        const unit = batch ? unitMap.get(batch.unit_id) : null;
        const industry = demand ? unitMap.get(demand.industry_id) : null;
        return {
          ...tx,
          batch_material: batch?.material_type ?? "-",
          batch_grade: batch?.grade ?? "-",
          batch_weight_kg: batch?.weight_kg ?? 0,
          unit_name: unit?.name ?? batch?.unit_id ?? "-",
          industry_name: industry?.name ?? demand?.industry_id ?? "-",
          total_value_idr: Math.round(tx.agreed_price * (batch?.weight_kg ?? 0)),
        };
      });

    const industries = state.waste_units.filter(
      (u) => u.unit_type === "Industri Daur Ulang"
    );

    return NextResponse.json({
      demands: state.buyer_demands,
      industries,
      matrix: byDemand,
      transactions: enrichedTransactions,
      storage_mode: storageMode,
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Gagal memuat pencocokan B2B.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as {
      action?: "confirm_match" | "create_demand";
      items?: Array<{
        batch_id: string;
        demand_id: string;
        match_score: number;
        agreed_price: number;
      }>;
      demand?: {
        industry_id: string;
        material_type: string;
        min_grade: MaterialGrade;
        target_weight_kg: number;
        max_price_per_kg: number;
      };
    };

    if (body.action === "create_demand") {
      if (
        !body.demand?.industry_id ||
        !body.demand?.material_type ||
        !body.demand?.min_grade ||
        !body.demand?.target_weight_kg ||
        !body.demand?.max_price_per_kg
      ) {
        return NextResponse.json(
          { error: "Semua kolom kebutuhan pembeli wajib diisi." },
          { status: 400 }
        );
      }

      const res = await createBuyerDemand(body.demand);
      return NextResponse.json(res, { status: 201 });
    }

    if (!Array.isArray(body.items) || body.items.length === 0) {
      return NextResponse.json(
        { error: "Minimal satu pasangan batch dan demand harus dipilih." },
        { status: 400 }
      );
    }

    const res = await confirmMatchTransactions(body.items);
    return NextResponse.json(res, { status: 201 });
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : "Gagal mengonfirmasi transaksi B2B.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
