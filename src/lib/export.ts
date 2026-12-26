import { formatDateShortID, formatNumberID } from "./format";
import {
  CO2E_METHODOLOGY_NOTE,
  SURABAYA_BASELINE_ITEMS,
  SURABAYA_BASELINE_SOURCE,
  SURABAYA_BASELINE_SUMMARY,
} from "./reference";
import type { DashboardMetrics, EnrichedBatch } from "./types";

function escapeCsv(value: string | number): string {
  const s = String(value ?? "");
  if (s.includes(",") || s.includes('"') || s.includes("\n")) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

export function exportDashboardCsv(
  metrics: DashboardMetrics,
  batches: EnrichedBatch[]
): void {
  const rows: string[][] = [
    ["LAPORAN RANTAI PASOK HIJAU - SIKLUS-TRACE"],
    ["Tanggal Ekspor", new Date().toISOString()],
    ["Mode Penyimpanan", metrics.storage_mode],
    [],
    ["RINGKASAN KPI", "NILAI", "SATUAN"],
    ["Total Tonase Terkelola", String(metrics.total_tonnage), "ton"],
    ["Total Berat Terkelola", String(metrics.total_weight_kg), "kg"],
    ["Diversion Rate (Lewat Tahap Terkumpul)", String(metrics.diversion_rate_pct), "%"],
    [
      "Estimasi Reduksi Emisi CO2e",
      String(metrics.co2e_reduction_ton),
      "ton CO2e",
    ],
    ["Metodologi Faktor Emisi CO2e", CO2E_METHODOLOGY_NOTE, "referensi"],
    ["Jumlah Batch Aktif", String(metrics.total_batches), "batch"],
    [
      "Transaksi B2B Terverifikasi",
      String(metrics.verified_transactions_count),
      "transaksi",
    ],
    [],
    [`KONTEKS BASELINE SURABAYA (${SURABAYA_BASELINE_SOURCE})`, "NILAI", "DETAIL"],
    ...SURABAYA_BASELINE_ITEMS.map((item) => [item.label, item.value, item.detail]),
    [],
    [
      "batch_id",
      "unit_id",
      "unit_name",
      "city",
      "material_type",
      "grade",
      "weight_kg",
      "co2e_saved_ton",
      "status",
      "events_count",
      "latest_hash",
      "created_at",
    ],
  ];

  for (const b of batches) {
    rows.push([
      b.batch_id,
      b.unit_id,
      b.unit?.name ?? b.unit_id,
      b.unit?.city ?? "-",
      b.material_type,
      b.grade,
      String(b.weight_kg),
      String(b.co2e_saved_ton),
      b.status,
      String(b.events_count),
      b.latest_hash ?? "",
      b.created_at,
    ]);
  }

  const csvContent =
    "\uFEFF" + rows.map((r) => r.map(escapeCsv).join(",")).join("\n");
  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `SIKLUS-TRACE-Laporan-Rantai-Pasok-${new Date().toISOString().slice(0, 10)}.csv`;
  link.click();
  URL.revokeObjectURL(url);
}

export async function exportDashboardPdf(
  metrics: DashboardMetrics,
  batches: EnrichedBatch[]
): Promise<void> {
  const [{ jsPDF }, { default: autoTable }] = await Promise.all([
    import("jspdf"),
    import("jspdf-autotable"),
  ]);

  const doc = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });

  // Clean high-contrast editorial report header
  doc.setFillColor(12, 18, 15);
  doc.rect(0, 0, 297, 24, "F");
  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(14);
  doc.text("SIKLUS-TRACE — Laporan Ketertelusuran Rantai Pasok Hijau", 14, 11);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.text(
    `Platform Ketertelusuran Material Ekonomi Sirkular Digital · Dicetak ${formatDateShortID(new Date().toISOString())}`,
    14,
    18
  );

  // KPI Summary table
  doc.setTextColor(12, 18, 15);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.text("1. Indikator Kinerja Utama (KPI)", 14, 34);

  autoTable(doc, {
    startY: 37,
    theme: "grid",
    headStyles: {
      fillColor: [15, 81, 50],
      textColor: [255, 255, 255],
      fontStyle: "bold",
      fontSize: 9,
    },
    bodyStyles: { fontSize: 9, textColor: [12, 18, 15] },
    head: [
      [
        "Total Tonase Terkelola",
        "Diversion Rate",
        "Estimasi Reduksi Emisi CO2e",
        "Jumlah Batch",
        "Transaksi Terverifikasi",
      ],
    ],
    body: [
      [
        `${formatNumberID(metrics.total_tonnage, 2)} ton (${formatNumberID(metrics.total_weight_kg, 0)} kg)`,
        `${formatNumberID(metrics.diversion_rate_pct, 1)}% (${formatNumberID(metrics.diverted_weight_kg, 0)} kg sudah diproses)`,
        `${formatNumberID(metrics.co2e_reduction_ton, 2)} ton CO2e (1,5 tCO2e/ton plastik)`,
        `${metrics.total_batches} batch (${metrics.active_units_count} unit TPS3R/BSI)`,
        `${metrics.verified_transactions_count} transaksi`,
      ],
    ],
  });

  // Methodology & Surabaya baseline notes beneath KPI table
  const afterKpiTableY =
    (doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable
      ?.finalY ?? 58;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(7.5);
  doc.setTextColor(70, 86, 77);
  const methodologyLines = doc.splitTextToSize(
    `Metodologi CO2e: ${CO2E_METHODOLOGY_NOTE}`,
    269
  );
  doc.text(methodologyLines, 14, afterKpiTableY + 5);

  const baselineNoteY = afterKpiTableY + 5 + methodologyLines.length * 3.5;
  const baselineLines = doc.splitTextToSize(SURABAYA_BASELINE_SUMMARY, 269);
  doc.text(baselineLines, 14, baselineNoteY + 1.5);

  // Breakdown by material
  const afterKpiY = baselineNoteY + 1.5 + baselineLines.length * 3.5;
  doc.setTextColor(12, 18, 15);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.text("2. Distribusi per Jenis Material", 14, afterKpiY + 7);

  autoTable(doc, {
    startY: afterKpiY + 10,
    theme: "grid",
    headStyles: {
      fillColor: [239, 242, 238],
      textColor: [12, 18, 15],
      fontStyle: "bold",
      fontSize: 8.5,
    },
    bodyStyles: { fontSize: 8.5, textColor: [12, 18, 15] },
    head: [
      [
        "Jenis Material",
        "Jumlah Batch",
        "Berat (kg)",
        "Tonase (ton)",
        "Porsi (%)",
        "Reduksi Emisi (ton CO2e)",
      ],
    ],
    body: metrics.by_material.map((m) => [
      m.material_type,
      String(m.batch_count),
      formatNumberID(m.weight_kg, 0),
      formatNumberID(m.tonnage, 2),
      `${formatNumberID(m.share_pct, 1)}%`,
      formatNumberID(m.co2e_ton, 2),
    ]),
  });

  // Full Batch Ledger
  const afterMatY =
    (doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable
      ?.finalY ?? 110;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.text("3. Buku Besar Batch Material & Hash SHA-256", 14, afterMatY + 9);

  autoTable(doc, {
    startY: afterMatY + 12,
    theme: "grid",
    headStyles: {
      fillColor: [12, 18, 15],
      textColor: [255, 255, 255],
      fontStyle: "bold",
      fontSize: 8,
    },
    bodyStyles: { fontSize: 8, textColor: [12, 18, 15] },
    head: [
      [
        "Batch ID",
        "Unit Asal",
        "Kota",
        "Material",
        "Grade",
        "Berat (kg)",
        "CO2e (ton)",
        "Status",
        "Hash Terkini (Prefix)",
      ],
    ],
    body: batches.map((b) => [
      b.batch_id,
      b.unit?.name ?? b.unit_id,
      b.unit?.city ?? "-",
      b.material_type,
      b.grade,
      formatNumberID(b.weight_kg, 0),
      formatNumberID(b.co2e_saved_ton, 2),
      b.status,
      b.latest_hash ? `${b.latest_hash.slice(0, 18)}...` : "-",
    ]),
  });

  doc.save(
    `SIKLUS-TRACE-Laporan-Rantai-Pasok-${new Date().toISOString().slice(0, 10)}.pdf`
  );
}
