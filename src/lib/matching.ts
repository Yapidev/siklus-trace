import type {
  AggregationRecommendation,
  BuyerDemand,
  MatchCandidate,
  MatchScoreBreakdown,
  MatchTransaction,
  MaterialBatch,
  MaterialGrade,
  WasteUnit,
} from "./types";

const GRADE_RANK: Record<MaterialGrade, number> = {
  A: 3,
  B: 2,
  C: 1,
};

const POLYOLEFIN_FAMILY = new Set(["HDPE", "PP", "LDPE"]);

/**
 * Computes real geographic distance in kilometers using the Haversine formula.
 */
export function haversineDistanceKm(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Number((R * c).toFixed(2));
}

export function scoreBatchForDemand(
  batch: MaterialBatch,
  unit: WasteUnit,
  demand: BuyerDemand,
  industry: WasteUnit,
  alreadyMatched: boolean
): MatchCandidate {
  // 1. Material Match (max 35 pts)
  let materialScore = 0;
  let materialLabel = "Tidak Cocok";
  if (batch.material_type.toUpperCase() === demand.material_type.toUpperCase()) {
    materialScore = 35;
    materialLabel = "Cocok Persis";
  } else if (
    POLYOLEFIN_FAMILY.has(batch.material_type.toUpperCase()) &&
    POLYOLEFIN_FAMILY.has(demand.material_type.toUpperCase())
  ) {
    materialScore = 10;
    materialLabel = "Poliolefin Alternatif";
  }

  // 2. Grade Match (max 25 pts)
  const batchRank = GRADE_RANK[batch.grade] ?? 1;
  const minRank = GRADE_RANK[demand.min_grade] ?? 1;
  let gradeScore = 0;
  let gradeLabel = "Di Bawah Spesifikasi";
  if (batchRank > minRank) {
    gradeScore = 25;
    gradeLabel = `Melampaui Min. Grade ${demand.min_grade}`;
  } else if (batchRank === minRank) {
    gradeScore = 22;
    gradeLabel = `Memenuhi Min. Grade ${demand.min_grade}`;
  } else if (batchRank === minRank - 1) {
    gradeScore = 10;
    gradeLabel = "1 Tingkat Di Bawah Min.";
  }

  // 3. Volume Fulfillment (max 20 pts)
  const rawRatio = batch.weight_kg / Math.max(demand.target_weight_kg, 1);
  const cappedRatio = Math.min(rawRatio, 1);
  const volumeScore = Number((cappedRatio * 20).toFixed(1));
  const volumeRatioPct = Number((Math.min(rawRatio, 1.5) * 100).toFixed(1));

  // 4. Geographic Proximity via Haversine (max 20 pts)
  const distanceKm = haversineDistanceKm(
    unit.lat,
    unit.lng,
    industry.lat,
    industry.lng
  );
  let distanceScore: number;
  if (distanceKm <= 5) {
    distanceScore = 20;
  } else if (distanceKm <= 40) {
    distanceScore = 20 - ((distanceKm - 5) / 35) * 16;
  } else {
    distanceScore = Math.max(0, 4 - ((distanceKm - 40) / 40) * 4);
  }
  distanceScore = Number(distanceScore.toFixed(1));

  const totalScore = Number(
    Math.min(100, materialScore + gradeScore + volumeScore + distanceScore).toFixed(1)
  );

  // Price recommendation calibrated by grade & max buyer price
  const gradePriceFactor =
    batch.grade === "A" ? 0.96 : batch.grade === "B" ? 0.9 : 0.82;
  const recommendedPrice = Math.round((demand.max_price_per_kg * gradePriceFactor) / 50) * 50;

  const breakdown: MatchScoreBreakdown = {
    material_score: materialScore,
    grade_score: gradeScore,
    volume_score: volumeScore,
    distance_score: distanceScore,
    distance_km: distanceKm,
    volume_ratio_pct: volumeRatioPct,
    material_label: materialLabel,
    grade_label: gradeLabel,
  };

  return {
    batch,
    unit,
    demand,
    industry,
    match_score: totalScore,
    recommended_price: recommendedPrice,
    estimated_total_idr: Math.round(recommendedPrice * batch.weight_kg),
    breakdown,
    already_matched: alreadyMatched,
  };
}

export function buildMatchingMatrix(
  demands: BuyerDemand[],
  batches: MaterialBatch[],
  units: WasteUnit[],
  transactions: MatchTransaction[]
): {
  byDemand: Record<
    string,
    {
      demand: BuyerDemand;
      industry: WasteUnit;
      candidates: MatchCandidate[];
      aggregation: AggregationRecommendation | null;
      fulfilled_weight_kg: number;
    }
  >;
} {
  const unitMap = new Map(units.map((u) => [u.id, u]));
  const matchedBatchIds = new Set(transactions.map((t) => t.batch_id));
  const byDemand: Record<
    string,
    {
      demand: BuyerDemand;
      industry: WasteUnit;
      candidates: MatchCandidate[];
      aggregation: AggregationRecommendation | null;
      fulfilled_weight_kg: number;
    }
  > = {};

  for (const demand of demands) {
    const industry = unitMap.get(demand.industry_id) ?? {
      id: demand.industry_id,
      name: demand.industry_id,
      unit_type: "Industri Daur Ulang",
      city: "Jawa Timur",
      lat: -7.32,
      lng: 112.75,
      pic_contact: "-",
    };

    const fulfilledWeightKg = transactions
      .filter((t) => t.demand_id === demand.demand_id)
      .reduce((acc, tx) => {
        const b = batches.find((item) => item.batch_id === tx.batch_id);
        return acc + (b?.weight_kg ?? 0);
      }, 0);

    const candidates: MatchCandidate[] = [];
    for (const batch of batches) {
      const unit = unitMap.get(batch.unit_id);
      if (!unit) continue;
      const alreadyMatched = matchedBatchIds.has(batch.batch_id);
      const scored = scoreBatchForDemand(
        batch,
        unit,
        demand,
        industry,
        alreadyMatched
      );
      // Include exact material matches and close polyolefin alternatives
      if (scored.breakdown.material_score > 0) {
        candidates.push(scored);
      }
    }

    candidates.sort((a, b) => {
      if (a.already_matched !== b.already_matched) {
        return a.already_matched ? 1 : -1;
      }
      return b.match_score - a.match_score;
    });

    // Multi-TPS3R Aggregation recommendation for exact-material unmatched batches
    const exactUnmatched = candidates.filter(
      (c) => !c.already_matched && c.breakdown.material_score === 35
    );
    let aggregation: AggregationRecommendation | null = null;
    if (exactUnmatched.length >= 2) {
      const selected: MatchCandidate[] = [];
      let sumWeight = 0;
      const remainingTarget = Math.max(
        demand.target_weight_kg - fulfilledWeightKg,
        demand.target_weight_kg * 0.5
      );

      for (const cand of exactUnmatched) {
        selected.push(cand);
        sumWeight += cand.batch.weight_kg;
        if (sumWeight >= remainingTarget) break;
      }

      if (selected.length >= 2) {
        const avgDist = Number(
          (
            selected.reduce((acc, c) => acc + c.breakdown.distance_km, 0) /
            selected.length
          ).toFixed(2)
        );
        const avgGrade =
          selected.reduce((acc, c) => acc + c.breakdown.grade_score, 0) /
          selected.length;
        const avgDistScore =
          selected.reduce((acc, c) => acc + c.breakdown.distance_score, 0) /
          selected.length;
        const combinedVolumeRatio = Math.min(
          sumWeight / Math.max(demand.target_weight_kg, 1),
          1
        );
        const combinedVolumeScore = combinedVolumeRatio * 20;
        const combinedScore = Number(
          Math.min(100, 35 + avgGrade + combinedVolumeScore + avgDistScore).toFixed(1)
        );
        const avgPrice =
          Math.round(
            selected.reduce((acc, c) => acc + c.recommended_price, 0) /
              selected.length /
              50
          ) * 50;

        aggregation = {
          demand_id: demand.demand_id,
          batches: selected,
          combined_weight_kg: sumWeight,
          target_weight_kg: demand.target_weight_kg,
          fulfillment_pct: Number(
            Math.min(100, (sumWeight / demand.target_weight_kg) * 100).toFixed(1)
          ),
          avg_distance_km: avgDist,
          combined_score: combinedScore,
          recommended_price: avgPrice,
          estimated_total_idr: Math.round(avgPrice * sumWeight),
        };
      }
    }

    byDemand[demand.demand_id] = {
      demand,
      industry,
      candidates,
      aggregation,
      fulfilled_weight_kg: fulfilledWeightKg,
    };
  }

  return { byDemand };
}
