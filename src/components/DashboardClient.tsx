"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  Download,
  FileSpreadsheet,
  FileText,
  Handshake,
  Leaf,
  Plus,
  Recycle,
  Scale,
  Search,
} from "lucide-react";
import { GradeBadge, StatusBadge } from "./StatusBadge";
import { Button } from "./ui/button";
import { CardHeader, ModernCard } from "./ui/card";
import { formatShortHash } from "@/lib/crypto";
import { exportDashboardCsv, exportDashboardPdf } from "@/lib/export";
import {
  formatCurrencyIDR,
  formatDateShortID,
  formatNumberID,
} from "@/lib/format";
import type {
  BatchStatus,
  DashboardMetrics,
  EnrichedBatch,
  TamperRecord,
} from "@/lib/types";

interface DashboardPayload {
  metrics: DashboardMetrics;
  batches: EnrichedBatch[];
  tampers: Record<string, TamperRecord>;
}

export function DashboardClient({
  initialData,
}: {
  initialData: DashboardPayload;
}) {
  const [data, setData] = useState<DashboardPayload>(initialData);
  const [search, setSearch] = useState("");
  const [materialFilter, setMaterialFilter] = useState<string>("ALL");
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [exportingPdf, setExportingPdf] = useState(false);

  const refreshData = useCallback(async () => {
    try {
      const res = await fetch("/api/dashboard", { cache: "no-store" });
      if (res.ok) {
        const json = (await res.json()) as DashboardPayload;
        setData(json);
      }
    } catch {
      // Keep current state
    }
  }, []);

  useEffect(() => {
    const handler = () => {
      void refreshData();
    };
    window.addEventListener("siklus:data-updated", handler);
    return () => window.removeEventListener("siklus:data-updated", handler);
  }, [refreshData]);

  const { metrics, batches, tampers } = data;
  const tamperedCount = Object.keys(tampers).length;

  const materialOptions = useMemo(() => {
    const set = new Set(batches.map((b) => b.material_type));
    return Array.from(set).sort();
  }, [batches]);

  const filteredBatches = useMemo(() => {
    const q = search.trim().toLowerCase();
    return batches.filter((b) => {
      if (materialFilter !== "ALL" && b.material_type !== materialFilter) {
        return false;
      }
      if (statusFilter !== "ALL" && b.status !== statusFilter) {
        return false;
      }
      if (!q) return true;
      return (
        b.batch_id.toLowerCase().includes(q) ||
        (b.unit?.name ?? "").toLowerCase().includes(q) ||
        (b.unit?.city ?? "").toLowerCase().includes(q) ||
        b.material_type.toLowerCase().includes(q)
      );
    });
  }, [batches, materialFilter, statusFilter, search]);

  const maxMaterialWeight = useMemo(
    () => Math.max(1, ...metrics.by_material.map((m) => m.weight_kg)),
    [metrics.by_material]
  );

  async function handleExportPdf() {
    setExportingPdf(true);
    try {
      await exportDashboardPdf(metrics, batches);
    } finally {
      setExportingPdf(false);
    }
  }

  const kpiCards = [
    {
      label: "Total Tonase Terkelola",
      value: `${formatNumberID(metrics.total_tonnage, 2)} ton`,
      meta: `${formatNumberID(metrics.total_weight_kg, 0)} kg · ${metrics.total_batches} batch · ${metrics.active_units_count} unit`,
      icon: Scale,
      href: "/input-batch",
    },
    {
      label: "Diversion Rate",
      value: `${formatNumberID(metrics.diversion_rate_pct, 1)}%`,
      meta: `${formatNumberID(metrics.diverted_weight_kg, 0)} kg teralihkan dari TPA`,
      icon: Recycle,
      href: "/passport",
    },
    {
      label: "Reduksi Emisi CO2e",
      value: `${formatNumberID(metrics.co2e_reduction_ton, 2)} ton`,
      meta: `1,5 t CO2e / ton plastik`,
      icon: Leaf,
      href: "/passport",
    },
    {
      label: "Transaksi B2B Terverifikasi",
      value: `${metrics.verified_transactions_count} transaksi`,
      meta: formatCurrencyIDR(metrics.total_transaction_value_idr),
      icon: Handshake,
      href: "/matching",
    },
  ];

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <h1 className="text-[22px] sm:text-[24px] leading-tight font-bold tracking-[-0.02em] text-text-primary">
          Dashboard Rantai Pasok Hijau
        </h1>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <Button
            variant="outline"
            size="md"
            onClick={() => exportDashboardCsv(metrics, batches)}
          >
            <FileSpreadsheet className="h-4 w-4 text-text-secondary" strokeWidth={1.85} />
            Ekspor CSV
          </Button>
          <Button
            variant="outline"
            size="md"
            onClick={handleExportPdf}
            disabled={exportingPdf}
          >
            {exportingPdf ? (
              <Download className="h-4 w-4 animate-bounce text-text-secondary" />
            ) : (
              <FileText className="h-4 w-4 text-text-secondary" strokeWidth={1.85} />
            )}
            {exportingPdf ? "Menyusun PDF..." : "Ekspor PDF"}
          </Button>
          <Link
            href="/input-batch"
            className="modern-focus inline-flex h-9 items-center gap-1.5 rounded-[8px] bg-primary px-3.5 text-[13px] font-medium text-white hover:bg-primary-hover transition-colors whitespace-nowrap"
          >
            <Plus className="h-4 w-4" strokeWidth={2} />
            Input Batch
          </Link>
        </div>
      </div>

      {/* Tamper Warning */}
      {tamperedCount > 0 ? (
        <div
          role="alert"
          className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-[10px] border border-error/25 bg-error-soft px-4 py-3 text-error-ink"
        >
          <div className="flex items-start gap-2.5 text-[13px]">
            <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" strokeWidth={2} />
            <span>
              <strong>Manipulasi terdeteksi ({tamperedCount} batch):</strong>{" "}
              <span className="font-semibold">{Object.keys(tampers).join(", ")}</span>{" "}
              gagal verifikasi SHA-256.
            </span>
          </div>
          <Link
            href={`/passport/${Object.keys(tampers)[0]}`}
            className="inline-flex h-8 items-center gap-1 rounded-[7px] bg-error px-3 text-[12px] font-medium text-white hover:brightness-95 shrink-0"
          >
            Periksa
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      ) : null}

      {/* Row 1: Clean Modernize KPI Strip */}
      <section aria-label="Ringkasan KPI">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4 lg:gap-5">
          {kpiCards.map((card) => {
            const Icon = card.icon;
            return (
              <Link
                key={card.label}
                href={card.href}
                className="modern-card modern-focus p-5 transition-colors hover:border-primary/40 flex flex-col justify-between gap-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[12.5px] font-medium text-text-secondary">
                    {card.label}
                  </span>
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[8px] bg-primary-soft text-primary-ink">
                    <Icon className="h-4 w-4" strokeWidth={1.85} />
                  </span>
                </div>
                <div>
                  <div className="text-[24px] leading-tight font-bold tabular-nums text-text-primary">
                    {card.value}
                  </div>
                  <div className="mt-1 text-[12.5px] tabular-nums text-text-secondary">
                    {card.meta}
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      </section>

      {/* Row 2: Material Chart (7 cols) + 5-Stage Pipeline (5 cols) */}
      <section className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <ModernCard className="lg:col-span-7 flex flex-col justify-between">
          <div>
            <CardHeader
              title="Volume & Reduksi CO2e per Material"
              action={
                <span className="text-[12.5px] font-medium tabular-nums text-text-secondary">
                  Total {formatNumberID(metrics.total_weight_kg, 0)} kg
                </span>
              }
            />

            <div className="space-y-4">
              {metrics.by_material.map((item) => {
                const widthPct = Math.max(
                  6,
                  Math.round((item.weight_kg / maxMaterialWeight) * 100)
                );

                return (
                  <div key={item.material_type} className="space-y-1.5">
                    <div className="flex flex-wrap items-baseline justify-between gap-2 text-[13.5px]">
                      <div className="flex items-baseline gap-2">
                        <span className="font-semibold text-text-primary">
                          {item.material_type}
                        </span>
                        <span className="text-[12px] text-text-secondary">
                          {item.batch_count} batch
                        </span>
                      </div>
                      <div className="flex items-baseline gap-3 text-[12.5px] tabular-nums">
                        <span className="font-semibold text-text-primary">
                          {formatNumberID(item.weight_kg, 0)} kg (
                          {formatNumberID(item.share_pct, 1)}%)
                        </span>
                        <span className="text-primary-ink font-semibold">
                          -{formatNumberID(item.co2e_ton, 2)} t CO2e
                        </span>
                      </div>
                    </div>

                    <div className="h-2.5 w-full overflow-hidden rounded-[4px] bg-muted">
                      <div
                        className={`h-full rounded-[4px] transition-all duration-300 ${
                          item.is_plastic
                            ? "bg-primary"
                            : "bg-text-secondary/55"
                        }`}
                        style={{ width: `${widthPct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="mt-6 flex flex-wrap items-center justify-between gap-2 border-t border-border-subtle pt-3.5 text-[12px] text-text-secondary">
            <span>Plastik: 1,5 t CO2e/ton · Non-plastik: 0,9 t CO2e/ton</span>
            <span>
              {metrics.storage_mode === "supabase"
                ? "Supabase PostgreSQL"
                : "Local Seed"}
            </span>
          </div>
        </ModernCard>

        <ModernCard className="lg:col-span-5 flex flex-col justify-between">
          <div>
            <CardHeader
              title="Sebaran 5 Tahap Paspor"
              action={
                <Link
                  href="/passport"
                  className="text-[12.5px] font-medium text-primary-ink hover:underline"
                >
                  Uji SHA-256 →
                </Link>
              }
            />
            <div className="divide-y divide-border-subtle">
              {metrics.by_status.map((row, idx) => {
                const share =
                  metrics.total_weight_kg > 0
                    ? Math.round((row.weight_kg / metrics.total_weight_kg) * 100)
                    : 0;
                return (
                  <div
                    key={row.status}
                    className="flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="w-4 text-[12px] tabular-nums text-text-secondary">
                        {idx + 1}.
                      </span>
                      <StatusBadge status={row.status} />
                    </div>
                    <div className="text-right tabular-nums shrink-0">
                      <span className="text-[13.5px] font-semibold text-text-primary">
                        {formatNumberID(row.weight_kg, 0)} kg
                      </span>
                      <span className="ml-2 text-[12px] text-text-secondary">
                        {row.batch_count} batch ({share}%)
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </ModernCard>
      </section>

      {/* Row 3: Full-Width Batch Ledger Table */}
      <ModernCard>
        <div className="mb-4 flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <h2 className="text-[16px] font-semibold text-text-primary">
            Buku Besar Batch Material
          </h2>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-text-secondary"
                strokeWidth={1.85}
              />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari batch / TPS3R..."
                aria-label="Cari batch atau unit TPS3R"
                className="h-9 w-48 rounded-[8px] border border-border-input bg-surface pl-8.5 pr-3 text-[12.5px] text-text-primary placeholder:text-text-secondary/70 transition-[border-color,box-shadow] duration-150 hover:border-text-secondary/50"
              />
            </div>

            <select
              value={materialFilter}
              onChange={(e) => setMaterialFilter(e.target.value)}
              aria-label="Filter jenis material"
              className="h-9 border border-border-input text-[12.5px] text-text-primary transition-[border-color,box-shadow] duration-150 hover:border-text-secondary/50"
            >
              <option value="ALL">Semua Material</option>
              {materialOptions.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              aria-label="Filter status batch"
              className="h-9 border border-border-input text-[12.5px] text-text-primary transition-[border-color,box-shadow] duration-150 hover:border-text-secondary/50"
            >
              <option value="ALL">Semua Status</option>
              {(
                [
                  "Terkumpul",
                  "Terpilah",
                  "Terverifikasi",
                  "Dikirim",
                  "Diterima Industri",
                ] as BatchStatus[]
              ).map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[780px] border-collapse text-left text-[13px]">
            <thead>
              <tr className="border-b border-border-subtle text-[12px] font-medium text-text-secondary">
                <th className="py-2.5 pr-3">Batch ID</th>
                <th className="py-2.5 px-3">Unit Pengumpul</th>
                <th className="py-2.5 px-3">Material</th>
                <th className="py-2.5 px-3 text-right">Berat</th>
                <th className="py-2.5 px-3 text-right">Reduksi CO2e</th>
                <th className="py-2.5 px-3">Status</th>
                <th className="py-2.5 px-3">Hash Terkini</th>
                <th className="py-2.5 pl-3 text-right">Paspor</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-subtle">
              {filteredBatches.length === 0 ? (
                <tr>
                  <td
                    colSpan={8}
                    className="py-10 text-center text-[13px] text-text-secondary"
                  >
                    Tidak ada batch yang cocok dengan filter.
                  </td>
                </tr>
              ) : (
                filteredBatches.map((batch) => {
                  const isTampered = Boolean(tampers[batch.batch_id]);
                  return (
                    <tr
                      key={batch.batch_id}
                      className={`transition-colors hover:bg-hover ${
                        isTampered ? "bg-error-soft/50" : ""
                      }`}
                    >
                      <td className="py-3 pr-3 whitespace-nowrap">
                        <div className="flex items-center gap-2">
                          <Link
                            href={`/passport/${batch.batch_id}`}
                            className="font-semibold tabular-nums text-text-primary hover:text-primary-ink"
                          >
                            {batch.batch_id}
                          </Link>
                          {isTampered ? (
                            <span className="rounded-[4px] bg-error px-1.5 py-0.5 text-[10px] font-semibold text-white">
                              TAMPER
                            </span>
                          ) : null}
                        </div>
                        <div className="text-[12px] text-text-secondary">
                          {formatDateShortID(batch.created_at)}
                        </div>
                      </td>

                      <td className="py-3 px-3">
                        <div className="font-medium text-text-primary">
                          {batch.unit?.name ?? batch.unit_id}
                        </div>
                        <div className="text-[12px] text-text-secondary">
                          {batch.unit?.city}
                        </div>
                      </td>

                      <td className="py-3 px-3 whitespace-nowrap">
                        <div className="flex items-center gap-1.5">
                          <span className="font-medium text-text-primary">
                            {batch.material_type}
                          </span>
                          <GradeBadge grade={batch.grade} />
                        </div>
                      </td>

                      <td className="py-3 px-3 text-right tabular-nums font-semibold text-text-primary whitespace-nowrap">
                        {formatNumberID(batch.weight_kg, 0)} kg
                      </td>

                      <td className="py-3 px-3 text-right tabular-nums font-medium text-primary-ink whitespace-nowrap">
                        -{formatNumberID(batch.co2e_saved_ton, 2)} t
                      </td>

                      <td className="py-3 px-3 whitespace-nowrap">
                        <div className="flex items-center gap-2">
                          <StatusBadge status={batch.status} />
                          <span className="text-[12px] tabular-nums text-text-secondary">
                            {batch.events_count}/5
                          </span>
                        </div>
                      </td>

                      <td className="py-3 px-3 font-mono text-[11.5px] text-text-secondary whitespace-nowrap">
                        {batch.latest_hash
                          ? formatShortHash(batch.latest_hash, 6, 4)
                          : "-"}
                      </td>

                      <td className="py-3 pl-3 text-right whitespace-nowrap">
                        <Link
                          href={`/passport/${batch.batch_id}`}
                          className="text-[12.5px] font-medium text-primary-ink hover:underline"
                        >
                          Detail →
                        </Link>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </ModernCard>
    </div>
  );
}
