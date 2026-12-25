export type BatchStatus =
  | "Terkumpul"
  | "Terpilah"
  | "Terverifikasi"
  | "Dikirim"
  | "Diterima Industri";

export type MaterialGrade = "A" | "B" | "C";

export type MaterialType = "PET" | "HDPE" | "PP" | "LDPE" | "Kardus/Kertas";

export const BATCH_STATUS_ORDER: readonly BatchStatus[] = [
  "Terkumpul",
  "Terpilah",
  "Terverifikasi",
  "Dikirim",
  "Diterima Industri",
] as const;

export const PLASTIC_MATERIALS = new Set<string>(["PET", "HDPE", "PP", "LDPE"]);

/** 1. waste_units */
export interface WasteUnit {
  id: string;
  name: string;
  unit_type: string;
  city: string;
  lat: number;
  lng: number;
  pic_contact: string;
}

/** 2. material_batches */
export interface MaterialBatch {
  batch_id: string;
  unit_id: string;
  material_type: string;
  grade: MaterialGrade;
  weight_kg: number;
  photo_url: string;
  status: BatchStatus;
  created_at: string;
}

/** 3. passport_events */
export interface PassportEvent {
  event_id: string;
  batch_id: string;
  actor_role: string;
  action_type: BatchStatus;
  timestamp: string;
  prev_hash: string;
  current_hash: string;
}

/** 4. buyer_demands */
export interface BuyerDemand {
  demand_id: string;
  industry_id: string;
  material_type: string;
  min_grade: MaterialGrade;
  target_weight_kg: number;
  max_price_per_kg: number;
}

/** 5. match_transactions */
export interface MatchTransaction {
  match_id: string;
  batch_id: string;
  demand_id: string;
  match_score: number;
  agreed_price: number;
  verified_at: string;
}

export interface TamperRecord {
  batch_id: string;
  mode: "batch_weight" | "event_field";
  target_id: string;
  field: string;
  original_value: string | number;
  tampered_value: string | number;
  tampered_at: string;
}

export interface DatabaseState {
  waste_units: WasteUnit[];
  material_batches: MaterialBatch[];
  passport_events: PassportEvent[];
  buyer_demands: BuyerDemand[];
  match_transactions: MatchTransaction[];
}

export interface EnrichedBatch extends MaterialBatch {
  unit: WasteUnit | null;
  events_count: number;
  latest_hash: string | null;
  co2e_saved_ton: number;
  is_matched: boolean;
}

export interface EventVerificationResult {
  event_id: string;
  action_type: BatchStatus;
  actor_role: string;
  timestamp: string;
  stored_prev_hash: string;
  expected_prev_hash: string;
  stored_hash: string;
  computed_hash: string;
  prev_hash_valid: boolean;
  hash_valid: boolean;
  chain_valid: boolean;
  payload_snapshot: string;
}

export interface ChainVerificationReport {
  batch_id: string;
  is_valid: boolean;
  checked_at: string;
  duration_ms: number;
  total_events: number;
  first_broken_index: number | null;
  reason: string;
  events: EventVerificationResult[];
}

export interface MatchScoreBreakdown {
  material_score: number; // max 35
  grade_score: number; // max 25
  volume_score: number; // max 20
  distance_score: number; // max 20
  distance_km: number;
  volume_ratio_pct: number;
  material_label: string;
  grade_label: string;
}

export interface MatchCandidate {
  batch: MaterialBatch;
  unit: WasteUnit;
  demand: BuyerDemand;
  industry: WasteUnit;
  match_score: number;
  recommended_price: number;
  estimated_total_idr: number;
  breakdown: MatchScoreBreakdown;
  already_matched: boolean;
}

export interface AggregationRecommendation {
  demand_id: string;
  batches: MatchCandidate[];
  combined_weight_kg: number;
  target_weight_kg: number;
  fulfillment_pct: number;
  avg_distance_km: number;
  combined_score: number;
  recommended_price: number;
  estimated_total_idr: number;
}

export interface DashboardMetrics {
  storage_mode: "supabase" | "local-fallback";
  total_weight_kg: number;
  total_tonnage: number;
  diverted_weight_kg: number;
  diversion_rate_pct: number;
  plastic_tonnage: number;
  co2e_reduction_ton: number;
  total_batches: number;
  active_units_count: number;
  verified_transactions_count: number;
  total_transaction_value_idr: number;
  by_material: Array<{
    material_type: string;
    weight_kg: number;
    tonnage: number;
    batch_count: number;
    co2e_ton: number;
    share_pct: number;
    is_plastic: boolean;
  }>;
  by_status: Array<{
    status: BatchStatus;
    batch_count: number;
    weight_kg: number;
  }>;
}
