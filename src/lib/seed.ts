import { computeEventHash, GENESIS_PREV_HASH } from "./crypto";
import type {
  BatchStatus,
  BuyerDemand,
  DatabaseState,
  MatchTransaction,
  MaterialBatch,
  PassportEvent,
  WasteUnit,
} from "./types";

const SEED_WASTE_UNITS: WasteUnit[] = [
  {
    id: "UNIT-TPS3R-01",
    name: "TPS3R Sutorejo",
    unit_type: "TPS3R",
    city: "Surabaya",
    lat: -7.2587,
    lng: 112.7963,
    pic_contact: "Slamet Raharjo · 0812-3456-7801",
  },
  {
    id: "UNIT-TPS3R-02",
    name: "TPS3R Keputih",
    unit_type: "TPS3R",
    city: "Surabaya",
    lat: -7.2916,
    lng: 112.8012,
    pic_contact: "Siti Aminah · 0812-3456-7802",
  },
  {
    id: "UNIT-BSI-03",
    name: "BS Induk Surabaya",
    unit_type: "Bank Sampah Induk",
    city: "Surabaya",
    lat: -7.2804,
    lng: 112.7524,
    pic_contact: "Wahyu Ningrum · 0813-3011-4403",
  },
  {
    id: "UNIT-TPS3R-04",
    name: "TPS3R Tambakkemerakan",
    unit_type: "TPS3R",
    city: "Sidoarjo",
    lat: -7.4108,
    lng: 112.6015,
    pic_contact: "Hendro Wibowo · 0812-3456-7804",
  },
  {
    id: "UNIT-TPS3R-05",
    name: "TPS3R Medokan Semampir",
    unit_type: "TPS3R",
    city: "Surabaya",
    lat: -7.3025,
    lng: 112.7854,
    pic_contact: "Rudi Santoso · 0812-3456-7805",
  },
  {
    id: "IND-ROBRIES-01",
    name: "PT Siklus Karya Global (Robries)",
    unit_type: "Industri Daur Ulang",
    city: "Surabaya",
    lat: -7.3192,
    lng: 112.7568,
    pic_contact: "Procurement Robries · supply@robries.id",
  },
  {
    id: "IND-MDUJ-02",
    name: "Mitra Daur Ulang Jatim",
    unit_type: "Industri Daur Ulang",
    city: "Sidoarjo",
    lat: -7.3455,
    lng: 112.7124,
    pic_contact: "Arif Pratama · procurement@mdujatim.co.id",
  },
];

const SEED_BATCHES: MaterialBatch[] = [
  {
    batch_id: "B2026-001",
    unit_id: "UNIT-TPS3R-01",
    material_type: "PET",
    grade: "A",
    weight_kg: 520,
    photo_url: "/samples/pet-batch.svg",
    status: "Diterima Industri",
    created_at: "2026-12-10T01:30:00.000Z",
  },
  {
    batch_id: "B2026-002",
    unit_id: "UNIT-TPS3R-02",
    material_type: "HDPE",
    grade: "A",
    weight_kg: 410,
    photo_url: "/samples/hdpe-batch.svg",
    status: "Terverifikasi",
    created_at: "2026-12-14T02:15:00.000Z",
  },
  {
    batch_id: "B2026-003",
    unit_id: "UNIT-BSI-03",
    material_type: "PP",
    grade: "A",
    weight_kg: 640,
    photo_url: "/samples/pp-batch.svg",
    status: "Dikirim",
    created_at: "2026-12-16T03:00:00.000Z",
  },
  {
    batch_id: "B2026-004",
    unit_id: "UNIT-TPS3R-04",
    material_type: "PET",
    grade: "B",
    weight_kg: 490,
    photo_url: "/samples/pet-batch.svg",
    status: "Terverifikasi",
    created_at: "2026-12-19T04:10:00.000Z",
  },
  {
    batch_id: "B2026-005",
    unit_id: "UNIT-TPS3R-05",
    material_type: "HDPE",
    grade: "B",
    weight_kg: 340,
    photo_url: "/samples/hdpe-batch.svg",
    status: "Terkumpul",
    created_at: "2026-12-22T01:45:00.000Z",
  },
];

const SEED_DEMANDS: BuyerDemand[] = [
  {
    demand_id: "DEM-2026-01",
    industry_id: "IND-ROBRIES-01",
    material_type: "HDPE",
    min_grade: "B",
    target_weight_kg: 800,
    max_price_per_kg: 8600,
  },
  {
    demand_id: "DEM-2026-02",
    industry_id: "IND-MDUJ-02",
    material_type: "PET",
    min_grade: "B",
    target_weight_kg: 1000,
    max_price_per_kg: 9500,
  },
];

const SEED_TRANSACTIONS: MatchTransaction[] = [
  {
    match_id: "MTX-2026-001",
    batch_id: "B2026-001",
    demand_id: "DEM-2026-02",
    match_score: 86.6,
    agreed_price: 9200,
    verified_at: "2026-12-12T06:20:00.000Z",
  },
];

interface RawEventSpec {
  action_type: BatchStatus;
  actor_role: string;
  timestamp: string;
}

const EVENT_TIMELINES: Record<string, RawEventSpec[]> = {
  "B2026-001": [
    {
      action_type: "Terkumpul",
      actor_role: "Operator TPS3R Sutorejo",
      timestamp: "2026-12-10T01:30:00.000Z",
    },
    {
      action_type: "Terpilah",
      actor_role: "Petugas Pemilah TPS3R",
      timestamp: "2026-12-10T07:45:00.000Z",
    },
    {
      action_type: "Terverifikasi",
      actor_role: "Auditor Mutu DLH Surabaya",
      timestamp: "2026-12-11T03:10:00.000Z",
    },
    {
      action_type: "Dikirim",
      actor_role: "Armada Logistik Sirkular",
      timestamp: "2026-12-12T02:00:00.000Z",
    },
    {
      action_type: "Diterima Industri",
      actor_role: "QC Mitra Daur Ulang Jatim",
      timestamp: "2026-12-12T06:20:00.000Z",
    },
  ],
  "B2026-002": [
    {
      action_type: "Terkumpul",
      actor_role: "Operator TPS3R Keputih",
      timestamp: "2026-12-14T02:15:00.000Z",
    },
    {
      action_type: "Terpilah",
      actor_role: "Petugas Pemilah TPS3R",
      timestamp: "2026-12-14T08:00:00.000Z",
    },
    {
      action_type: "Terverifikasi",
      actor_role: "Auditor Mutu DLH Surabaya",
      timestamp: "2026-12-15T04:30:00.000Z",
    },
  ],
  "B2026-003": [
    {
      action_type: "Terkumpul",
      actor_role: "Operator BS Induk Surabaya",
      timestamp: "2026-12-16T03:00:00.000Z",
    },
    {
      action_type: "Terpilah",
      actor_role: "Koordinator Sortir BSI",
      timestamp: "2026-12-16T09:20:00.000Z",
    },
    {
      action_type: "Terverifikasi",
      actor_role: "Auditor Mutu DLH Surabaya",
      timestamp: "2026-12-17T02:50:00.000Z",
    },
    {
      action_type: "Dikirim",
      actor_role: "Armada Logistik Sirkular",
      timestamp: "2026-12-18T05:15:00.000Z",
    },
  ],
  "B2026-004": [
    {
      action_type: "Terkumpul",
      actor_role: "Operator TPS3R Tambakkemerakan",
      timestamp: "2026-12-19T04:10:00.000Z",
    },
    {
      action_type: "Terpilah",
      actor_role: "Petugas Pemilah TPS3R",
      timestamp: "2026-12-19T09:40:00.000Z",
    },
    {
      action_type: "Terverifikasi",
      actor_role: "Auditor Mutu DLH Sidoarjo",
      timestamp: "2026-12-20T03:25:00.000Z",
    },
  ],
  "B2026-005": [
    {
      action_type: "Terkumpul",
      actor_role: "Operator TPS3R Medokan Semampir",
      timestamp: "2026-12-22T01:45:00.000Z",
    },
  ],
};

export async function createInitialSeedState(): Promise<DatabaseState> {
  const passportEvents: PassportEvent[] = [];

  for (const batch of SEED_BATCHES) {
    const timeline = EVENT_TIMELINES[batch.batch_id] ?? [];
    let prevHash = GENESIS_PREV_HASH;

    for (let i = 0; i < timeline.length; i += 1) {
      const spec = timeline[i];
      const eventId = `EVT-${batch.batch_id}-${String(i + 1).padStart(2, "0")}`;
      const baseEvent = {
        event_id: eventId,
        batch_id: batch.batch_id,
        actor_role: spec.actor_role,
        action_type: spec.action_type,
        timestamp: spec.timestamp,
        prev_hash: prevHash,
      };
      const currentHash = await computeEventHash(batch, baseEvent, i === 0);
      passportEvents.push({
        ...baseEvent,
        current_hash: currentHash,
      });
      prevHash = currentHash;
    }
  }

  return {
    waste_units: structuredClone(SEED_WASTE_UNITS),
    material_batches: structuredClone(SEED_BATCHES),
    passport_events: passportEvents,
    buyer_demands: structuredClone(SEED_DEMANDS),
    match_transactions: structuredClone(SEED_TRANSACTIONS),
  };
}
