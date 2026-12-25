import { MatchingClient, type MatchingPayload } from "@/components/MatchingClient";
import { buildMatchingMatrix } from "@/lib/matching";
import { getDatabaseState } from "@/lib/store";

export const dynamic = "force-dynamic";

export default async function MatchingPage() {
  const { state, storageMode } = await getDatabaseState();
  const { byDemand } = buildMatchingMatrix(
    state.buyer_demands,
    state.material_batches,
    state.waste_units,
    state.match_transactions
  );

  const unitMap = new Map(state.waste_units.map((u) => [u.id, u]));
  const batchMap = new Map(state.material_batches.map((b) => [b.batch_id, b]));
  const demandMap = new Map(state.buyer_demands.map((d) => [d.demand_id, d]));

  const transactions = [...state.match_transactions]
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

  const initialData: MatchingPayload = {
    demands: state.buyer_demands,
    industries: state.waste_units.filter(
      (u) => u.unit_type === "Industri Daur Ulang"
    ),
    matrix: byDemand,
    transactions,
    storage_mode: storageMode,
  };

  return <MatchingClient initialData={initialData} />;
}
