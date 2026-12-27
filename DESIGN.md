# DESIGN.md: SIKLUS-TRACE

Arah desain untuk semua UI di repo ini. Setiap keputusan punya alasan satu baris. Kalau mau mengubah sesuatu di sini, ubah alasannya juga.

## Karakter

**Buku besar material yang bisa diaudit.** SIKLUS-TRACE dipakai petugas TPS3R, auditor, dan pembeli industri untuk memastikan satu hal: data batch ini bisa dipercaya. Tampilannya tenang dan presisi, seperti dokumen resmi, bukan aplikasi pemasaran.

- Pembaca: operator lapangan dan staf pengadaan, sering di laptop kantor atau ponsel.
- Satu kata: **terverifikasi**.

Dial: `ENERGY 1 / RHYTHM 2 / MOTION 1`

- ENERGY 1: alat kerja, bukan halaman promosi.
- RHYTHM 2: tiap halaman punya satu bagian fokus (passport, kandidat matching) yang tampil beda dari kartu pendukung.
- MOTION 1: hanya hover, focus, dan transisi yang menjelaskan perubahan (spotlight panduan). Tanpa animasi dekoratif.

## Motif identitas: segel hash

Rantai SHA-256 adalah satu-satunya hal yang khas dari produk ini, jadi itu yang menjadi motif.

- Setiap mata rantai ditampilkan lewat komponen [`HashSeal`](src/components/HashSeal.tsx): potongan hash berhuruf mono (`a1b2c3…d4e5`) dengan ikon mata rantai.
- Dipakai di tabel batch (dashboard dan input), di setiap tahap timeline passport, dan boleh dipakai di tempat baru yang menunjukkan bukti integritas.
- Jangan dipakai sebagai hiasan di tempat yang tidak menampilkan hash sungguhan.

## Warna

| Token | Light | Dark | Alasan |
| --- | --- | --- | --- |
| `primary` | `#15803d` | `#15803d` | Hijau daur ulang; satu warna aksi dan status "terverifikasi". Teks putih 5.0:1 di kedua tema |
| `secondary` | `#0f766e` | `#14b8a6` | Teal untuk data pendukung (peta, rute), supaya hijau tetap berarti aksi |
| `warning` / `error` | amber / merah | amber / merah | Hanya untuk status nyata: tamper terdeteksi, data kurang |
| Netral | `#f8faf9` canvas, `#18241d` teks | `#101713` canvas, `#e8f0eb` teks | Netral sedikit kehijauan agar tidak terasa abu-abu steril |

Aturan: hijau solid hanya untuk tombol utama, nav aktif, dan tahap passport saat ini. Selain itu pakai `primary-soft` atau netral.

## Tipografi

- **Plus Jakarta Sans** untuk semua teks: dibuat oleh studio Indonesia untuk Jakarta, cocok dengan konteks sampah kota Indonesia dan terbaca baik di ukuran kecil.
- **JetBrains Mono** hanya untuk hash, ID batch, dan payload. Mono menandai "ini data mentah yang bisa dicek", bukan gaya.

Skala (token di [globals.css](src/app/globals.css)); jangan pakai ukuran arbitrer `text-[13.5px]`:

| Token | Ukuran / line-height | Untuk |
| --- | --- | --- |
| `text-caption` | 12 / 16 | Label, meta, sel tabel sekunder, hash |
| `text-body` | 14 / 20 | Teks isi, tombol, input |
| `text-title` | 16 / 24 | Judul kartu |
| `text-heading` | 20 / 28 | Angka ringkasan, H1 di mobile |
| `text-display` | 28 / 34 | H1 halaman, nilai KPI |

Label ditulis dalam huruf kalimat biasa, tanpa `uppercase` + tracking lebar.

## Bentuk dan elevasi

- Radius: 8px untuk kontrol, 10–12px untuk kartu, `rounded-full` hanya untuk badge status dan titik.
- Bayangan: satu bayangan tipis untuk kartu (`--card-shadow`); bayangan besar hanya untuk lapisan di atas halaman (dialog, popover panduan).

## Gerak

- Transisi hanya bila menjelaskan perpindahan (spotlight panduan bergeser ke target berikutnya, 360ms ease-out).
- Indikator loading: `motion-safe:animate-pulse` untuk skeleton, `motion-safe:animate-spin` untuk proses. Tidak ada animasi berulang tanpa proses yang sedang berjalan.

## Teks

- Bahasa Indonesia yang langsung, sebut tindakannya: "Catat batch pertama", bukan "Mulai".
- Tanpa em dash. Pakai titik dua, koma, atau titik.
- Empty dan error state selalu menjelaskan sebabnya dan memberi satu tindakan berikutnya.
- Angka hanya dari data sistem atau sumber bernama (DLH & SIPSN, DEFRA, EPA WARM).

## Logo

Lingkaran lima segmen putih di kotak hijau `primary`, dengan titik di tengah ([BrandMark.tsx](src/components/BrandMark.tsx), favicon [icon.svg](src/app/icon.svg)).

- Lima segmen: lima tahap status batch, Terkumpul sampai Diterima Industri.
- Lingkaran: siklus material. Celah antarsegmen: blok-blok terpisah dalam rantai hash.
- Titik tengah: batch yang sedang dilacak.
- Ukuran minimum 16px (favicon). Selalu di atas kotak hijau; jangan diberi gradien, bayangan, atau warna lain.
- Wordmark: "SIKLUS-TRACE" dalam Plus Jakarta Sans Bold, tracking -0.02em, di samping mark.
