"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ArrowRight,
  Building2,
  CheckCircle2,
  Layers,
  MapPin,
  Plus,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { GradeBadge, StatusBadge } from "./StatusBadge";
import { Button, inputClassName, labelClassName } from "./ui/button";
import { CardHeader, ModernCard } from "./ui/card";
import {
  formatCurrencyIDR,
  formatNumberID,
  formatTimestampID,
} from "@/lib/format";
import type {
  AggregationRecommendation,
  BuyerDemand,
  MatchCandidate,
  MaterialGrade,
  WasteUnit,
} from "@/lib/types";
import type { MapMarkerNode, MapRouteLine } from "./SupplyChainMap";

const SupplyChainMap = dynamic(
  () => import("./SupplyChainMap").then((m) => m.SupplyChainMap),
  {
    ssr: false,
    loading: () => (
      <div
        className="h-[280px] sm:h-[320px] w-full animate-pulse rounded-[10px] border border-border-subtle bg-muted"
        aria-label="Memuat peta jarak matching"
      />
    ),
  }
);

export interface EnrichedMatchTransaction {
  match_id: string;
  batch_id: string;
  demand_id: string;
  match_score: number;
  agreed_price: number;
  verified_at: string;
  batch_material: string;
  batch_grade: string;
  batch_weight_kg: number;
  unit_name: string;
  industry_name: string;
  total_value_idr: number;
}

export interface MatchingPayload {
  demands: BuyerDemand[];
  industries: WasteUnit[];
  matrix: Record<
    string,
    {
      demand: BuyerDemand;
      industry: WasteUnit;
      candidates: MatchCandidate[];
      aggregation: AggregationRecommendation | null;
      fulfilled_weight_kg: number;
    }
  >;
  transactions: EnrichedMatchTransaction[];
  storage_mode: "supabase" | "local-fallback";
}

export function MatchingClient({
  initialData,
}: {
  initialData: MatchingPayload;
}) {
  const [data, setData] = useState<MatchingPayload>(initialData);
  const [selectedDemandId, setSelectedDemandId] = useState<string>(
    initialData.demands[0]?.demand_id ?? ""
  );
  const [priceDrafts, setPriceDrafts] = useState<Record<string, string>>({});
  const [busyKey, setBusyKey] = useState<string | null>(null);

  const [showAddDemand, setShowAddDemand] = useState(false);
  const [newIndustryId, setNewIndustryId] = useState(
    initialData.industries[0]?.id ?? ""
  );
  const [newMaterial, setNewMaterial] = useState("PP");
  const [newMinGrade, setNewMinGrade] = useState<MaterialGrade>("B");
  const [newTargetKg, setNewTargetKg] = useState("700");
  const [newMaxPrice, setNewMaxPrice] = useState("7800");

  const refreshData = useCallback(async () => {
    const res = await fetch("/api/matching", { cache: "no-store" });
    if (res.ok) {
      const json = (await res.json()) as MatchingPayload;
      setData(json);
      if (
        json.demands.length > 0 &&
        !json.demands.some((d) => d.demand_id === selectedDemandId)
      ) {
        setSelectedDemandId(json.demands[0].demand_id);
      }
    }
  }, [selectedDemandId]);

  useEffect(() => {
    const handler = () => {
      void refreshData();
    };
    window.addEventListener("siklus:data-updated", handler);
    return () => window.removeEventListener("siklus:data-updated", handler);
  }, [refreshData]);

  const activeEntry =
    data.matrix[selectedDemandId] ??
    data.matrix[data.demands[0]?.demand_id ?? ""];

  const { matchingNodes, matchingRoutes } = useMemo(() => {
    if (!activeEntry) return { matchingNodes: [], matchingRoutes: [] };

    const aggBatchIds = new Set(
      activeEntry.aggregation?.batches.map((b) => b.batch.batch_id) ?? []
    );

    const nodes: MapMarkerNode[] = [
      {
        id: activeEntry.industry.id,
        name: activeEntry.industry.name,
        unit_type: "Pembeli Industri",
        city: activeEntry.industry.city,
        lat: activeEntry.industry.lat,
        lng: activeEntry.industry.lng,
        role: "active-industry",
        meta: `Target: ${activeEntry.demand.material_type} · ${formatNumberID(activeEntry.demand.target_weight_kg, 0)} kg`,
        submeta: `Min. Grade ${activeEntry.demand.min_grade} · Maks ${formatCurrencyIDR(activeEntry.demand.max_price_per_kg)}/kg`,
      },
    ];

    const routes: MapRouteLine[] = [];
    const seenUnits = new Set<string>();

    for (const cand of activeEntry.candidates) {
      const isAgg = aggBatchIds.has(cand.batch.batch_id);
      if (!seenUnits.has(cand.unit.id)) {
        seenUnits.add(cand.unit.id);
        nodes.push({
          id: cand.unit.id,
          name: cand.unit.name,
          unit_type: cand.unit.unit_type,
          city: cand.unit.city,
          lat: cand.unit.lat,
          lng: cand.unit.lng,
          role: "supplier",
          highlight: isAgg,
          meta: `${cand.batch.batch_id} · ${cand.batch.material_type} Grade ${cand.batch.grade} (${formatNumberID(cand.batch.weight_kg, 0)} kg)`,
          submeta: `Skor ${formatNumberID(cand.match_score, 1)}/100 · Jarak ${cand.breakdown.distance_km} km`,
          href: `/passport/${cand.batch.batch_id}`,
          hrefLabel: `Buka Paspor ${cand.batch.batch_id} →`,
        });
      }

      routes.push({
        id: `${activeEntry.demand.demand_id}-${cand.batch.batch_id}`,
        from: [cand.unit.lat, cand.unit.lng],
        to: [activeEntry.industry.lat, activeEntry.industry.lng],
        variant: isAgg ? "aggregation" : "candidate",
        label: `${cand.breakdown.distance_km} km`,
      });
    }

    return { matchingNodes: nodes, matchingRoutes: routes };
  }, [activeEntry]);

  function getPriceValue(candidate: MatchCandidate): number {
    const key = `${candidate.demand.demand_id}:${candidate.batch.batch_id}`;
    if (priceDrafts[key] !== undefined) {
      const parsed = Number(priceDrafts[key]);
      return Number.isFinite(parsed) ? parsed : candidate.recommended_price;
    }
    return candidate.recommended_price;
  }

  async function handleConfirmSingle(candidate: MatchCandidate) {
    const key = `${candidate.demand.demand_id}:${candidate.batch.batch_id}`;
    const agreedPrice = getPriceValue(candidate);
    if (agreedPrice <= 0) {
      toast.error("Harga kesepakatan harus lebih dari 0.");
      return;
    }

    setBusyKey(key);
    try {
      const res = await fetch("/api/matching", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "confirm_match",
          items: [
            {
              batch_id: candidate.batch.batch_id,
              demand_id: candidate.demand.demand_id,
              match_score: candidate.match_score,
              agreed_price: agreedPrice,
            },
          ],
        }),
      });
      const json = (await res.json()) as {
        transactions?: Array<{ match_id: string }>;
        error?: string;
      };
      if (!res.ok) throw new Error(json.error || "Gagal konfirmasi transaksi.");
      const txId = json.transactions?.[0]?.match_id ?? "MTX";
      toast.success(`Transaksi ${txId} dikonfirmasi`, {
        description: `${candidate.batch.batch_id} → ${candidate.industry.name} @ ${formatCurrencyIDR(agreedPrice)}/kg.`,
      });
      await refreshData();
      window.dispatchEvent(new CustomEvent("siklus:data-updated"));
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Gagal mengonfirmasi transaksi."
      );
    } finally {
      setBusyKey(null);
    }
  }

  async function handleConfirmAggregation(agg: AggregationRecommendation) {
    setBusyKey(`agg:${agg.demand_id}`);
    try {
      const items = agg.batches.map((c) => ({
        batch_id: c.batch.batch_id,
        demand_id: agg.demand_id,
        match_score: agg.combined_score,
        agreed_price: agg.recommended_price,
      }));
      const res = await fetch("/api/matching", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "confirm_match", items }),
      });
      const json = (await res.json()) as {
        transactions?: Array<{ match_id: string }>;
        error?: string;
      };
      if (!res.ok) throw new Error(json.error || "Gagal konfirmasi agregasi.");
      toast.success(`Agregasi ${agg.batches.length} batch dikonfirmasi`, {
        description: `${formatNumberID(agg.combined_weight_kg, 0)} kg tercatat dalam ${json.transactions?.length ?? agg.batches.length} transaksi.`,
      });
      await refreshData();
      window.dispatchEvent(new CustomEvent("siklus:data-updated"));
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Gagal konfirmasi agregasi."
      );
    } finally {
      setBusyKey(null);
    }
  }

  async function handleCreateDemand(e: React.FormEvent) {
    e.preventDefault();
    setBusyKey("create-demand");
    try {
      const res = await fetch("/api/matching", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "create_demand",
          demand: {
            industry_id: newIndustryId,
            material_type: newMaterial,
            min_grade: newMinGrade,
            target_weight_kg: Number(newTargetKg),
            max_price_per_kg: Number(newMaxPrice),
          },
        }),
      });
      const json = (await res.json()) as {
        demand?: BuyerDemand;
        error?: string;
      };
      if (!res.ok || !json.demand) {
        throw new Error(json.error || "Gagal menambah kebutuhan industri.");
      }
      setShowAddDemand(false);
      setSelectedDemandId(json.demand.demand_id);
      toast.success(`Kebutuhan pembeli ${json.demand.demand_id} ditambahkan.`);
      await refreshData();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Gagal menambah kebutuhan baru."
      );
    } finally {
      setBusyKey(null);
    }
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-[22px] sm:text-[24px] leading-tight font-bold tracking-[-0.02em] text-text-primary">
            Smart Matching B2B
          </h1>
          <p className="mt-0.5 text-[12.5px] text-text-secondary">
            Bobot skor: Material 35% · Grade 25% · Volume 20% · Jarak Haversine 20%
          </p>
        </div>

        <Button
          variant="outline"
          size="md"
          onClick={() => setShowAddDemand((prev) => !prev)}
        >
          {showAddDemand ? (
            <>
              <X className="h-4 w-4" /> Tutup Form
            </>
          ) : (
            <>
              <Plus className="h-4 w-4" /> Tambah Kebutuhan Industri
            </>
          )}
        </Button>
      </div>

      {/* Inline Add Demand Form */}
      {showAddDemand ? (
        <ModernCard>
          <form onSubmit={handleCreateDemand} className="space-y-4">
            <h2 className="text-[15.5px] font-semibold text-text-primary">
              Kebutuhan Bahan Baku Baru
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
              <div>
                <label className={labelClassName}>Industri Pembeli</label>
                <select
                  value={newIndustryId}
                  onChange={(e) => setNewIndustryId(e.target.value)}
                  className={inputClassName}
                >
                  {data.industries.map((ind) => (
                    <option key={ind.id} value={ind.id}>
                      {ind.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className={labelClassName}>Material</label>
                <select
                  value={newMaterial}
                  onChange={(e) => setNewMaterial(e.target.value)}
                  className={inputClassName}
                >
                  {["PET", "HDPE", "PP", "LDPE", "Kardus/Kertas"].map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className={labelClassName}>Min. Grade</label>
                <select
                  value={newMinGrade}
                  onChange={(e) =>
                    setNewMinGrade(e.target.value as MaterialGrade)
                  }
                  className={inputClassName}
                >
                  <option value="A">Grade A</option>
                  <option value="B">Grade B</option>
                  <option value="C">Grade C</option>
                </select>
              </div>
              <div>
                <label className={labelClassName}>Target Volume (kg)</label>
                <input
                  type="number"
                  min={50}
                  required
                  value={newTargetKg}
                  onChange={(e) => setNewTargetKg(e.target.value)}
                  className={`${inputClassName} tabular-nums`}
                />
              </div>
              <div>
                <label className={labelClassName}>Harga Maks (Rp/kg)</label>
                <input
                  type="number"
                  min={500}
                  step={50}
                  required
                  value={newMaxPrice}
                  onChange={(e) => setNewMaxPrice(e.target.value)}
                  className={`${inputClassName} tabular-nums`}
                />
              </div>
            </div>
            <div className="flex justify-end">
              <Button
                type="submit"
                variant="primary"
                size="md"
                disabled={busyKey === "create-demand"}
              >
                {busyKey === "create-demand" ? "Menyimpan..." : "Simpan Demand"}
              </Button>
            </div>
          </form>
        </ModernCard>
      ) : null}

      {/* Industry Buyer Demand Selector */}
      <section data-tour="matching-demands" aria-label="Kebutuhan Pembeli Industri">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {data.demands.map((demand) => {
            const entry = data.matrix[demand.demand_id];
            const isSelected = activeEntry?.demand.demand_id === demand.demand_id;
            const fulfilledPct = Math.min(
              100,
              Math.round(
                ((entry?.fulfilled_weight_kg ?? 0) / demand.target_weight_kg) * 100
              )
            );
            const unmatchedCount =
              entry?.candidates.filter((c) => !c.already_matched).length ?? 0;

            return (
              <button
                key={demand.demand_id}
                type="button"
                onClick={() => setSelectedDemandId(demand.demand_id)}
                className={`modern-card modern-focus p-5 text-left transition-colors cursor-pointer space-y-4 ${
                  isSelected
                    ? "ring-2 ring-primary border-primary"
                    : "hover:border-primary/40"
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-2.5 min-w-0">
                    <span
                      className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-[8px] ${
                        isSelected
                          ? "bg-primary text-white"
                          : "bg-primary-soft text-primary-ink"
                      }`}
                    >
                      <Building2 className="h-4 w-4" strokeWidth={1.9} />
                    </span>
                    <div className="min-w-0">
                      <div className="text-[15.5px] font-semibold leading-snug text-text-primary">
                        {entry?.industry.name ?? demand.industry_id}
                      </div>
                      <div className="mt-0.5 text-[12px] text-text-secondary">
                        <span>{demand.demand_id}</span> ·{" "}
                        {entry?.industry.city} · {unmatchedCount} kandidat
                      </div>
                    </div>
                  </div>

                  <span
                    className={`rounded-[6px] px-2.5 py-0.5 text-[12px] font-semibold ${
                      isSelected
                        ? "bg-primary text-white"
                        : "bg-muted text-text-primary"
                    }`}
                  >
                    {demand.material_type}
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-2 border-t border-border-subtle pt-3 text-[12.5px]">
                  <div>
                    <div className="text-[12px] text-text-secondary">Min. Grade</div>
                    <div className="mt-0.5 font-semibold text-text-primary">
                      Grade {demand.min_grade}
                    </div>
                  </div>
                  <div>
                    <div className="text-[12px] text-text-secondary">Target Volume</div>
                    <div className="mt-0.5 font-semibold tabular-nums text-text-primary">
                      {formatNumberID(demand.target_weight_kg, 0)} kg
                    </div>
                  </div>
                  <div>
                    <div className="text-[12px] text-text-secondary">Maks. Harga</div>
                    <div className="mt-0.5 font-semibold tabular-nums text-primary-ink">
                      {formatCurrencyIDR(demand.max_price_per_kg)}/kg
                    </div>
                  </div>
                </div>

                <div className="space-y-1">
                  <div className="flex justify-between text-[12px] tabular-nums text-text-secondary">
                    <span>
                      Terpenuhi:{" "}
                      {formatNumberID(entry?.fulfilled_weight_kg ?? 0, 0)} kg
                    </span>
                    <span className="font-semibold text-text-primary">
                      {fulfilledPct}%
                    </span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                    <div
                      className="h-full rounded-full bg-primary transition-all duration-300"
                      style={{ width: `${fulfilledPct}%` }}
                    />
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Active Demand Matching */}
      {activeEntry ? (
        <div className="space-y-5">
          {/* Calm Multi-TPS3R Aggregation Card */}
          {activeEntry.aggregation ? (
            <section className="rounded-[12px] border border-primary/25 bg-primary-soft/55 p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div className="space-y-1.5 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <Layers className="h-4 w-4 text-primary-ink shrink-0" strokeWidth={2} />
                  <h2 className="text-[15px] font-semibold text-primary-ink">
                    Rekomendasi Agregasi Multi-TPS3R
                  </h2>
                  <span className="text-[12.5px] font-semibold tabular-nums text-primary-ink">
                    · Skor {formatNumberID(activeEntry.aggregation.combined_score, 1)}/100
                  </span>
                </div>
                <p className="text-[13px] text-text-primary leading-relaxed">
                  Gabungkan{" "}
                  <strong>{activeEntry.aggregation.batches.length} batch</strong> (
                  {activeEntry.aggregation.batches
                    .map(
                      (c) =>
                        `${c.batch.batch_id} · ${c.unit.name} ${c.batch.weight_kg} kg`
                    )
                    .join(" + ")}
                  ) untuk memenuhi{" "}
                  <strong className="tabular-nums">
                    {formatNumberID(activeEntry.aggregation.combined_weight_kg, 0)} kg (
                    {formatNumberID(activeEntry.aggregation.fulfillment_pct, 1)}%)
                  </strong>{" "}
                  target dengan jarak rata-rata{" "}
                  <strong className="tabular-nums">
                    {activeEntry.aggregation.avg_distance_km} km
                  </strong>
                  .
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-4 shrink-0">
                <div className="text-left lg:text-right">
                  <div className="text-[16px] font-bold tabular-nums text-text-primary">
                    {formatCurrencyIDR(activeEntry.aggregation.estimated_total_idr)}
                  </div>
                  <div className="text-[12px] tabular-nums text-text-secondary">
                    @ {formatCurrencyIDR(activeEntry.aggregation.recommended_price)}/kg
                  </div>
                </div>
                <Button
                  variant="primary"
                  size="md"
                  data-tour="matching-agg"
                  disabled={busyKey !== null}
                  onClick={() =>
                    handleConfirmAggregation(activeEntry.aggregation!)
                  }
                >
                  <CheckCircle2 className="h-4 w-4" strokeWidth={2} />
                  {busyKey === `agg:${activeEntry.demand.demand_id}`
                    ? "Mengonfirmasi..."
                    : "Konfirmasi Agregasi"}
                </Button>
              </div>
            </section>
          ) : null}

          {/* Interactive Supply Chain Route Map */}
          {matchingNodes.length > 0 ? (
            <div data-tour="matching-map">
            <ModernCard>
              <CardHeader
                title={`Peta Jarak Garis Lurus (Haversine) — ${activeEntry.industry.name}`}
                action={
                  <div className="flex flex-wrap items-center gap-3 text-[11.5px] text-text-secondary">
                    <span className="inline-flex items-center gap-1.5">
                      <span className="h-0.5 w-4 rounded-full bg-primary" />
                      Rekomendasi Agregasi
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="h-0.5 w-4 border-t-2 border-dashed border-text-secondary/60" />
                      Kandidat Lain
                    </span>
                  </div>
                }
              />
              <SupplyChainMap
                nodes={matchingNodes}
                routes={matchingRoutes}
                heightClass="h-[280px] sm:h-[320px]"
              />
            </ModernCard>
            </div>
          ) : null}

          {/* Ranked Candidates */}
          <ModernCard>
            <CardHeader
              title={`Kandidat Pasokan — ${activeEntry.industry.name} (${activeEntry.demand.material_type})`}
              action={
                <span className="text-[12px] tabular-nums text-text-secondary">
                  {activeEntry.industry.lat.toFixed(4)},{" "}
                  {activeEntry.industry.lng.toFixed(4)}
                </span>
              }
            />

            {activeEntry.candidates.length === 0 ? (
              <div className="py-10 text-center text-[13px] text-text-secondary">
                Belum ada batch pasokan yang kompatibel untuk material{" "}
                <strong className="text-text-primary">
                  {activeEntry.demand.material_type}
                </strong>
                .
              </div>
            ) : (
              <div className="divide-y divide-border-subtle">
                {activeEntry.candidates.map((cand) => {
                  const key = `${cand.demand.demand_id}:${cand.batch.batch_id}`;
                  const agreedPrice = getPriceValue(cand);
                  const overBudget = agreedPrice > cand.demand.max_price_per_kg;
                  const totalValue = Math.round(
                    agreedPrice * cand.batch.weight_kg
                  );

                  return (
                    <div
                      key={key}
                      className={`py-4 first:pt-0 last:pb-0 grid grid-cols-1 lg:grid-cols-12 gap-4 items-center ${
                        cand.already_matched ? "opacity-75" : ""
                      }`}
                    >
                      <div className="lg:col-span-4 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <Link
                            href={`/passport/${cand.batch.batch_id}`}
                            className="text-[14.5px] font-semibold tabular-nums text-text-primary hover:text-primary-ink"
                          >
                            {cand.batch.batch_id}
                          </Link>
                          <span className="text-[13px] font-medium text-text-primary">
                            {cand.batch.material_type}
                          </span>
                          <GradeBadge grade={cand.batch.grade} />
                          <StatusBadge status={cand.batch.status} />
                        </div>
                        <div className="text-[13px] text-text-primary">
                          {cand.unit.name} · {cand.unit.city}
                        </div>
                        <div className="flex flex-wrap items-center gap-3 text-[12.5px] tabular-nums text-text-secondary">
                          <span>
                            {formatNumberID(cand.batch.weight_kg, 0)} kg
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <MapPin className="h-3.5 w-3.5 text-primary" />
                            {cand.breakdown.distance_km} km
                          </span>
                        </div>
                      </div>

                      <div className="lg:col-span-5 space-y-2">
                        <div className="flex items-baseline justify-between">
                          <span className="text-[12px] text-text-secondary">
                            Skor kecocokan
                          </span>
                          <span className="text-[20px] font-bold tabular-nums text-primary-ink">
                            {formatNumberID(cand.match_score, 1)}
                            <span className="text-[12px] font-normal text-text-secondary">
                              /100
                            </span>
                          </span>
                        </div>

                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 text-[12px] tabular-nums">
                          <div className="rounded-[6px] border border-border-subtle bg-hover/70 px-2.5 py-1.5">
                            <div className="text-[11px] text-text-secondary">
                              Material
                            </div>
                            <div className="font-semibold text-text-primary">
                              {cand.breakdown.material_score}/35
                            </div>
                          </div>
                          <div className="rounded-[6px] border border-border-subtle bg-hover/70 px-2.5 py-1.5">
                            <div className="text-[11px] text-text-secondary">
                              Grade
                            </div>
                            <div className="font-semibold text-text-primary">
                              {cand.breakdown.grade_score}/25
                            </div>
                          </div>
                          <div className="rounded-[6px] border border-border-subtle bg-hover/70 px-2.5 py-1.5">
                            <div className="text-[11px] text-text-secondary">
                              Volume
                            </div>
                            <div className="font-semibold text-text-primary">
                              {cand.breakdown.volume_score}/20
                            </div>
                          </div>
                          <div className="rounded-[6px] border border-border-subtle bg-hover/70 px-2.5 py-1.5">
                            <div className="text-[11px] text-text-secondary">
                              Jarak
                            </div>
                            <div className="font-semibold text-text-primary">
                              {cand.breakdown.distance_score}/20
                            </div>
                          </div>
                        </div>
                      </div>

                      <div className="lg:col-span-3 space-y-2 lg:text-right">
                        {cand.already_matched ? (
                          <span className="inline-flex items-center gap-1.5 rounded-[6px] bg-primary-soft px-3 py-1.5 text-[12px] font-medium text-primary-ink">
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            Terkonfirmasi
                          </span>
                        ) : (
                          <>
                            <div className="flex items-center lg:justify-end gap-2">
                              <label
                                htmlFor={`price-${key}`}
                                className="text-[11.5px] text-text-secondary"
                              >
                                Rp/kg:
                              </label>
                              <input
                                id={`price-${key}`}
                                type="number"
                                step={50}
                                min={500}
                                value={
                                  priceDrafts[key] ??
                                  String(cand.recommended_price)
                                }
                                onChange={(e) =>
                                  setPriceDrafts((prev) => ({
                                    ...prev,
                                    [key]: e.target.value,
                                  }))
                                }
                                className={`h-8 w-24 rounded-[8px] border bg-surface px-2.5 text-right text-[13px] tabular-nums transition-[border-color,box-shadow] duration-150 ${
                                  overBudget
                                    ? "border-error text-error-ink"
                                    : "border-border-input hover:border-text-secondary/50 text-text-primary"
                                }`}
                              />
                            </div>
                            <div className="text-[12.5px] tabular-nums text-text-secondary">
                              Total:{" "}
                              <strong className="text-text-primary">
                                {formatCurrencyIDR(totalValue)}
                              </strong>
                            </div>
                            {overBudget ? (
                              <div className="text-[11px] text-error-ink">
                                Maks.{" "}
                                {formatCurrencyIDR(cand.demand.max_price_per_kg)}
                                /kg
                              </div>
                            ) : null}
                            <Button
                              variant="primary"
                              size="sm"
                              className="w-full lg:w-auto h-9 px-3.5"
                              disabled={busyKey !== null || overBudget}
                              onClick={() => handleConfirmSingle(cand)}
                            >
                              {busyKey === key
                                ? "Menyimpan..."
                                : "Konfirmasi Transaksi"}
                              <ArrowRight className="h-3.5 w-3.5" />
                            </Button>
                          </>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </ModernCard>
        </div>
      ) : null}

      {/* Verified Match Transactions */}
      <ModernCard>
        <CardHeader
          title="Riwayat Transaksi Terverifikasi"
          action={
            <span className="text-[12.5px] text-text-secondary">
              {data.transactions.length} transaksi
            </span>
          }
        />

        <div className="overflow-x-auto">
          <table className="w-full min-w-[740px] border-collapse text-left text-[13px]">
            <thead>
              <tr className="border-b border-border-subtle text-[12px] font-medium text-text-secondary">
                <th className="py-2.5 pr-3">Match ID</th>
                <th className="py-2.5 px-3">Batch &amp; Unit Asal</th>
                <th className="py-2.5 px-3">Pembeli Industri</th>
                <th className="py-2.5 px-3 text-right">Berat</th>
                <th className="py-2.5 px-3 text-right">Skor</th>
                <th className="py-2.5 px-3 text-right">Harga/kg</th>
                <th className="py-2.5 px-3 text-right">Total Nilai</th>
                <th className="py-2.5 pl-3">Verifikasi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-subtle">
              {data.transactions.length === 0 ? (
                <tr>
                  <td
                    colSpan={8}
                    className="py-8 text-center text-[13px] text-text-secondary"
                  >
                    Belum ada transaksi terverifikasi.
                  </td>
                </tr>
              ) : (
                data.transactions.map((tx) => (
                  <tr key={tx.match_id} className="transition-colors hover:bg-hover">
                    <td className="py-3 pr-3 font-semibold tabular-nums text-text-primary whitespace-nowrap">
                      {tx.match_id}
                    </td>
                    <td className="py-3 px-3">
                      <Link
                        href={`/passport/${tx.batch_id}`}
                        className="font-semibold tabular-nums text-primary-ink hover:underline"
                      >
                        {tx.batch_id}
                      </Link>
                      <div className="text-[12px] text-text-secondary">
                        {tx.unit_name} · {tx.batch_material} (Grade {tx.batch_grade})
                      </div>
                    </td>
                    <td className="py-3 px-3">
                      <div className="font-medium text-text-primary">
                        {tx.industry_name}
                      </div>
                      <div className="text-[11.5px] text-text-secondary">
                        {tx.demand_id}
                      </div>
                    </td>
                    <td className="py-3 px-3 text-right tabular-nums whitespace-nowrap">
                      {formatNumberID(tx.batch_weight_kg, 0)} kg
                    </td>
                    <td className="py-3 px-3 text-right tabular-nums font-semibold text-primary-ink whitespace-nowrap">
                      {formatNumberID(tx.match_score, 1)}
                    </td>
                    <td className="py-3 px-3 text-right tabular-nums whitespace-nowrap">
                      {formatCurrencyIDR(tx.agreed_price)}
                    </td>
                    <td className="py-3 px-3 text-right tabular-nums font-semibold text-text-primary whitespace-nowrap">
                      {formatCurrencyIDR(tx.total_value_idr)}
                    </td>
                    <td className="py-3 pl-3 text-[12px] tabular-nums text-text-secondary whitespace-nowrap">
                      {formatTimestampID(tx.verified_at)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </ModernCard>
    </div>
  );
}
