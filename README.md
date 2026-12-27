# SIKLUS-TRACE

**Platform Ketertelusuran Material Ekonomi Sirkular Digital**

SIKLUS-TRACE adalah purwarupa web untuk melacak material daur ulang (PET, HDPE, PP, LDPE, kertas) dari TPS3R / Bank Sampah hingga diterima industri. Setiap batch material mendapat **Digital Material Passport** ber-QR yang riwayatnya dirangkai dengan hash **SHA-256**, sehingga perubahan satu karakter pun dapat terdeteksi. Platform ini juga mencocokkan pasokan dengan kebutuhan pembeli industri (B2B).

Studi kasus: ekosistem pengelolaan sampah **Kota Surabaya**.

---

## Daftar Isi

- [Fitur Utama](#fitur-utama)
- [Teknologi](#teknologi)
- [Mulai Cepat](#mulai-cepat)
- [Penyimpanan Data](#penyimpanan-data)
- [Struktur Proyek](#struktur-proyek)
- [Skema Data](#skema-data)
- [Rantai Hash SHA-256](#rantai-hash-sha-256)
- [Smart Matching B2B](#smart-matching-b2b)
- [Metodologi Dampak](#metodologi-dampak)
- [API Routes](#api-routes)
- [Skrip npm](#skrip-npm)

---

## Fitur Utama

| Modul | Rute | Ringkasan |
| --- | --- | --- |
| **Dashboard Rantai Pasok Hijau** | `/` | KPI tonase terkelola, *diversion rate*, estimasi reduksi CO2e, grafik per jenis material, sebaran 5 tahap status, konteks *baseline* Surabaya, peta rantai pasok (Leaflet), ekspor **CSV** & **PDF** |
| **Input Batch & QR Passport** | `/input-batch` | Formulir batch baru dari TPS3R; langsung menerbitkan QR Code unik dan *genesis event* ber-hash SHA-256 |
| **Traceability & Tamper Test** | `/passport`, `/passport/[batchId]` | Timeline 5 status, tautan `prev_hash → current_hash`, tombol **Verifikasi Integritas Rantai**, **Simulasikan Tamper** (ubah 1 karakter data), dan pemulihan data asli |
| **Smart Matching B2B** | `/matching` | Skor multi-kriteria batch ↔ kebutuhan pembeli, rekomendasi agregasi multi-TPS3R, jarak Haversine, konfirmasi transaksi |

Lima tahap status batch:

```
Terkumpul → Terpilah → Terverifikasi → Dikirim → Diterima Industri
```

## Teknologi

- **Next.js 16** (App Router, Route Handlers) + **React 19** + **TypeScript**
- **Tailwind CSS 4**
- **Web Crypto API** (`crypto.subtle.digest`) untuk SHA-256, berjalan identik di browser dan Node.js 20+
- **Supabase PostgreSQL** (opsional) via `@supabase/supabase-js`
- **Leaflet** + OpenStreetMap untuk peta rantai pasok
- **qrcode**, **jsPDF** + **jspdf-autotable**, **Sonner** (toast), **lucide-react** (ikon)

> Arah desain (karakter, warna, skala tipografi, motif segel hash) ada di [DESIGN.md](DESIGN.md). Baca sebelum mengubah UI.

> ⚠️ Versi Next.js ini memiliki perubahan API dibanding versi lama. Lihat [AGENTS.md](AGENTS.md) dan dokumentasi di `node_modules/next/dist/docs/` sebelum mengubah kode.

## Mulai Cepat

Prasyarat: **Node.js 20+** dan npm.

```bash
npm install
npm run dev
```

Buka <http://localhost:3000>.

Tanpa konfigurasi apa pun, aplikasi berjalan dengan data seed:

- **5 batch** `B2026-001` s.d. `B2026-005` dari TPS3R Sutorejo, TPS3R Keputih, BS Induk Surabaya, TPS3R Tambakkemerakan, dan TPS3R Medokan Semampir
- **2 kebutuhan pembeli industri**: PT Siklus Karya Global / Robries dan Mitra Daur Ulang Jatim

## Penyimpanan Data

Mode penyimpanan dipilih otomatis di [src/lib/store.ts](src/lib/store.ts):

| Mode | Kapan aktif | Lokasi data |
| --- | --- | --- |
| `local-fallback` | Variabel Supabase kosong | `.data/siklus-trace-db.json` (di-*gitignore*); jika filesystem *read-only*, data hanya di memori |
| `supabase` | `NEXT_PUBLIC_SUPABASE_URL` + salah satu kunci terisi | Tabel PostgreSQL di Supabase |

Untuk mengembalikan data seed awal, hapus `.data/siklus-trace-db.json` atau panggil `POST /api/reset`.

### Mengaktifkan Supabase (opsional)

1. Jalankan [supabase/schema.sql](supabase/schema.sql) di Supabase SQL Editor.
2. Salin `.env.example` menjadi `.env.local`, lalu isi:

   ```env
   NEXT_PUBLIC_SUPABASE_URL=https://<project>.supabase.co
   NEXT_PUBLIC_SUPABASE_ANON_KEY=<anon-key>
   # atau, diprioritaskan jika diisi (hanya di server):
   SUPABASE_SERVICE_ROLE_KEY=<service-role-key>
   ```

3. Mulai ulang server. Data seed diisikan otomatis jika tabel masih kosong.

> Jangan pernah meng-*commit* `.env.local` atau membagikan `SUPABASE_SERVICE_ROLE_KEY`.

## Struktur Proyek

```
src/
├── app/
│   ├── page.tsx                 # Dashboard (/)
│   ├── input-batch/             # Input batch + QR
│   ├── passport/                # Daftar & detail passport, tamper test
│   ├── matching/                # Smart Matching B2B
│   └── api/                     # Route Handlers (lihat bagian API)
├── components/                  # Komponen klien (Dashboard, Map, QR, dsb.) + ui/
└── lib/
    ├── crypto.ts                # SHA-256, payload kanonik, verifikasi rantai, CO2e
    ├── matching.ts              # Skor matching & Haversine
    ├── store.ts                 # Lapisan data: Supabase / local fallback
    ├── seed.ts                  # Data seed deterministik
    ├── reference.ts             # Baseline Surabaya & catatan metodologi CO2e
    ├── export.ts                # Ekspor CSV & PDF
    └── types.ts                 # Tipe domain
supabase/schema.sql              # Skema PostgreSQL
public/samples/                  # Label/ilustrasi SVG per material
```

## Skema Data

1. `waste_units`: `id`, `name`, `unit_type`, `city`, `lat`, `lng`, `pic_contact`
2. `material_batches`: `batch_id`, `unit_id`, `material_type`, `grade`, `weight_kg`, `photo_url`, `status`, `created_at`
3. `passport_events`: `event_id`, `batch_id`, `actor_role`, `action_type`, `timestamp`, `prev_hash`, `current_hash`
4. `buyer_demands`: `demand_id`, `industry_id`, `material_type`, `min_grade`, `target_weight_kg`, `max_price_per_kg`
5. `match_transactions`: `match_id`, `batch_id`, `demand_id`, `match_score`, `agreed_price`, `verified_at`

## Rantai Hash SHA-256

Diimplementasikan di [src/lib/crypto.ts](src/lib/crypto.ts).

- **Genesis event**: `prev_hash` = 64 karakter `0`. Payload mengikat atribut inti batch (`unit_id`, `material_type`, `grade`, `weight_kg`) dengan atribut event, sehingga perubahan berat/grade/material memutus rantai.
  ```
  GENESIS|event_id|batch_id|unit_id|material_type|grade|weight_kg|actor_role|action_type|timestamp|prev_hash
  ```
- **Event berikutnya**: `prev_hash` = `current_hash` event sebelumnya.
  ```
  EVENT|event_id|batch_id|actor_role|action_type|timestamp|prev_hash
  ```
- **Timestamp kanonik**: setiap timestamp dinormalisasi ke ISO-8601 UTC (`...000Z`) sebelum di-hash, agar format `TIMESTAMPTZ` PostgreSQL (`+00:00`) dan JavaScript menghasilkan hash yang sama.
- **Verifikasi** menghitung ulang setiap hash, memeriksa tautan `prev_hash`, dan melaporkan indeks event pertama yang rusak beserta alasannya.

## Smart Matching B2B

Diimplementasikan di [src/lib/matching.ts](src/lib/matching.ts). Skor maksimal 100:

| Kriteria | Bobot | Catatan |
| --- | --- | --- |
| Jenis material | 35 | Cocok persis = 35; sesama poliolefin (HDPE/PP/LDPE) = 10 |
| Grade mutu | 25 | Di atas minimum = 25; sama = 22; satu tingkat di bawah = 10 |
| Volume / agregasi | 20 | Pemenuhan terhadap `target_weight_kg` |
| Jarak | 20 | Jarak Haversine TPS3R ↔ industri |

## Metodologi Dampak

- **Reduksi emisi CO2e**: faktor seragam **1,5 tCO2e/ton plastik** (PET, HDPE, PP, LDPE) dan **0,9 tCO2e/ton** untuk kertas/karton. Acuan: UK DESNZ/DEFRA AR5 & US EPA WARM v16 (PET 1,65 · HDPE 1,32 · PP 1,27 tCO2e/ton). Kalibrasi per polimer direncanakan pada fase TKT 5.
- **Diversion rate**: persentase berat batch yang sudah melewati tahap `Terkumpul` terhadap total berat terkelola.
- **Baseline Surabaya (DLH & SIPSN)**: 12 TPS3R (50,81 ton/hari), Super Depo Sutorejo (11,85 ton/hari), 670 Bank Sampah Unit, BSIS 30–40 ton/bulan (target 120–150 ton/bulan). Lihat [src/lib/reference.ts](src/lib/reference.ts).

## API Routes

| Metode | Endpoint | Fungsi |
| --- | --- | --- |
| `GET` | `/api/dashboard` | Metrik KPI dashboard |
| `GET` | `/api/batches` | Daftar batch |
| `POST` | `/api/batches` | Buat batch baru + genesis event |
| `GET` | `/api/batches/[batchId]` | Detail batch, event, dan hasil verifikasi rantai |
| `POST` | `/api/batches/[batchId]/events` | Tambah event status berikutnya |
| `POST` | `/api/batches/[batchId]/tamper` | `{ "action": "tamper", "mode": "batch_weight" \| "event_field" }` atau `{ "action": "restore" }` |
| `GET` | `/api/matching` | Kandidat matching & rekomendasi agregasi |
| `POST` | `/api/matching` | Konfirmasi transaksi ke `match_transactions` |
| `POST` | `/api/reset` | Kembalikan data ke seed awal |

## Skrip npm

| Perintah | Fungsi |
| --- | --- |
| `npm run dev` | Server pengembangan |
| `npm run build` | Build produksi |
| `npm run start` | Jalankan hasil build |
| `npm run lint` | ESLint |
