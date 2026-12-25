-- ============================================================
-- SIKLUS-TRACE — Skema Basis Data PostgreSQL / Supabase
-- Platform Ketertelusuran Material Ekonomi Sirkular Digital
-- 5 Entitas Inti Sesuai Spesifikasi
-- ============================================================

-- 1. waste_units (TPS3R, Bank Sampah Induk, dan Industri Daur Ulang)
CREATE TABLE IF NOT EXISTS public.waste_units (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  unit_type TEXT NOT NULL,
  city TEXT NOT NULL,
  lat DOUBLE PRECISION NOT NULL,
  lng DOUBLE PRECISION NOT NULL,
  pic_contact TEXT NOT NULL
);

-- 2. material_batches (Batch Material Daur Ulang & Digital Material Passport)
CREATE TABLE IF NOT EXISTS public.material_batches (
  batch_id TEXT PRIMARY KEY,
  unit_id TEXT NOT NULL REFERENCES public.waste_units(id) ON UPDATE CASCADE,
  material_type TEXT NOT NULL,
  grade TEXT NOT NULL CHECK (grade IN ('A', 'B', 'C')),
  weight_kg DOUBLE PRECISION NOT NULL CHECK (weight_kg > 0),
  photo_url TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL CHECK (
    status IN ('Terkumpul', 'Terpilah', 'Terverifikasi', 'Dikirim', 'Diterima Industri')
  ),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. passport_events (Rantai Event Kriptografis SHA-256 per Batch)
CREATE TABLE IF NOT EXISTS public.passport_events (
  event_id TEXT PRIMARY KEY,
  batch_id TEXT NOT NULL REFERENCES public.material_batches(batch_id) ON DELETE CASCADE,
  actor_role TEXT NOT NULL,
  action_type TEXT NOT NULL CHECK (
    action_type IN ('Terkumpul', 'Terpilah', 'Terverifikasi', 'Dikirim', 'Diterima Industri')
  ),
  timestamp TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  prev_hash TEXT NOT NULL,
  current_hash TEXT NOT NULL
);

-- 4. buyer_demands (Kebutuhan Bahan Baku Pembeli Industri B2B)
CREATE TABLE IF NOT EXISTS public.buyer_demands (
  demand_id TEXT PRIMARY KEY,
  industry_id TEXT NOT NULL REFERENCES public.waste_units(id) ON UPDATE CASCADE,
  material_type TEXT NOT NULL,
  min_grade TEXT NOT NULL CHECK (min_grade IN ('A', 'B', 'C')),
  target_weight_kg DOUBLE PRECISION NOT NULL CHECK (target_weight_kg > 0),
  max_price_per_kg DOUBLE PRECISION NOT NULL CHECK (max_price_per_kg > 0)
);

-- 5. match_transactions (Transaksi Pencocokan Terverifikasi B2B)
CREATE TABLE IF NOT EXISTS public.match_transactions (
  match_id TEXT PRIMARY KEY,
  batch_id TEXT NOT NULL REFERENCES public.material_batches(batch_id) ON DELETE CASCADE,
  demand_id TEXT NOT NULL REFERENCES public.buyer_demands(demand_id) ON DELETE CASCADE,
  match_score DOUBLE PRECISION NOT NULL CHECK (match_score >= 0 AND match_score <= 100),
  agreed_price DOUBLE PRECISION NOT NULL CHECK (agreed_price > 0),
  verified_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Indeks untuk percepatan kueri ketertelusuran & pencocokan
CREATE INDEX IF NOT EXISTS idx_material_batches_unit ON public.material_batches(unit_id);
CREATE INDEX IF NOT EXISTS idx_material_batches_type_status ON public.material_batches(material_type, status);
CREATE INDEX IF NOT EXISTS idx_passport_events_batch_time ON public.passport_events(batch_id, timestamp);
CREATE INDEX IF NOT EXISTS idx_match_transactions_demand ON public.match_transactions(demand_id);
CREATE INDEX IF NOT EXISTS idx_match_transactions_batch ON public.match_transactions(batch_id);
