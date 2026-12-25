# SIKLUS-TRACE — Platform Ketertelusuran Material Ekonomi Sirkular Digital

Purwarupa web full-stack **SIKLUS-TRACE** berbasis Next.js (App Router), TypeScript, Tailwind CSS, Web Crypto API (SHA-256), dan Supabase PostgreSQL (dengan *local JSON/in-memory seed fallback* otomatis apabila environment Supabase belum disetel).

## 5 Entitas Skema Data

1. `waste_units` (`id`, `name`, `unit_type`, `city`, `lat`, `lng`, `pic_contact`)
2. `material_batches` (`batch_id`, `unit_id`, `material_type`, `grade`, `weight_kg`, `photo_url`, `status`, `created_at`)
3. `passport_events` (`event_id`, `batch_id`, `actor_role`, `action_type`, `timestamp`, `prev_hash`, `current_hash`)
4. `buyer_demands` (`demand_id`, `industry_id`, `material_type`, `min_grade`, `target_weight_kg`, `max_price_per_kg`)
5. `match_transactions` (`match_id`, `batch_id`, `demand_id`, `match_score`, `agreed_price`, `verified_at`)

Skema SQL siap pakai untuk Supabase tersedia di `supabase/schema.sql`.

## 4 Modul Utama

1. **Dashboard Rantai Pasok Hijau (`/`)** — KPI total tonase terkelola, *diversion rate*, estimasi reduksi emisi CO2e (`1,5 ton CO2e/ton plastik`), grafik ringkas per jenis material, sebaran 5 tahap status, dan tombol ekspor **CSV** & **PDF**.
2. **Input Batch & QR Digital Material Passport (`/input-batch`)** — Formulir input batch baru TPS3R yang langsung menerbitkan QR Code unik (< 1 detik) dan membuat *genesis event* ber-hash SHA-256 menggunakan Web Crypto API.
3. **Traceability & Tamper Detection Test (`/passport` & `/passport/[batchId]`)** — Timeline 5 status (`Terkumpul → Terpilah → Terverifikasi → Dikirim → Diterima Industri`), tautan kriptografis `prev_hash → current_hash`, tombol **Verifikasi Integritas Rantai**, dan tombol **Simulasikan Tamper (Ubah 1 Karakter Data)** beserta pemulihan data asli.
4. **Smart Matching B2B (`/matching`)** — Mesin pencocokan multi-kriteria (jenis material 35%, grade mutu 25%, volume/agregasi 20%, jarak Haversine 20%), rekomendasi agregasi multi-TPS3R, dan konfirmasi transaksi ke `match_transactions`.

## Menjalankan Secara Lokal

```bash
npm install
npm run dev
```

Buka `http://localhost:3000`. Tanpa file `.env.local`, aplikasi otomatis aktif dengan data seed 5 batch (`B2026-001` s.d. `B2026-005` dari TPS3R Sutorejo, TPS3R Keputih, BS Induk Surabaya, TPS3R Tambakkemerakan, dan TPS3R Medokan Semampir) serta 2 kebutuhan pembeli industri (**PT Siklus Karya Global / Robries** dan **Mitra Daur Ulang Jatim**).

## Mengaktifkan Supabase PostgreSQL (Opsional)

1. Jalankan `supabase/schema.sql` pada Supabase SQL Editor.
2. Salin `.env.example` menjadi `.env.local` lalu isi `NEXT_PUBLIC_SUPABASE_URL` dan `NEXT_PUBLIC_SUPABASE_ANON_KEY` (atau `SUPABASE_SERVICE_ROLE_KEY`).
3. Mulai ulang server — data seed otomatis diisikan jika tabel masih kosong.
