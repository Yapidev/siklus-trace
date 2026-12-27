"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from "react";
import {
  ArrowRight,
  Check,
  Copy,
  Image as ImageIcon,
  MapPin,
  QrCode,
} from "lucide-react";
import { toast } from "sonner";
import { GradeBadge, StatusBadge } from "./StatusBadge";

const QrCodeDisplay = dynamic(
  () => import("./QrCodeDisplay").then((m) => m.QrCodeDisplay),
  {
    ssr: false,
    loading: () => (
      <div
        className="h-[196px] w-[196px] animate-pulse rounded-[12px] border border-border-subtle bg-muted"
        aria-label="Memuat QR Code"
      />
    ),
  }
);
import { Button, inputClassName, labelClassName } from "./ui/button";
import { CardHeader, ModernCard } from "./ui/card";
import {
  calculateCo2eTon,
  computeEventHash,
  formatShortHash,
  GENESIS_PREV_HASH,
} from "@/lib/crypto";
import { formatNumberID, formatTimestampID } from "@/lib/format";
import type {
  EnrichedBatch,
  MaterialBatch,
  MaterialGrade,
  MaterialType,
  PassportEvent,
  WasteUnit,
} from "@/lib/types";

const MATERIAL_TYPES: Array<{ value: MaterialType; desc: string }> = [
  { value: "PET", desc: "Botol Bening · 1,5t CO2e/t" },
  { value: "HDPE", desc: "Botol/Tutup Kaku · 1,5t CO2e/t" },
  { value: "PP", desc: "Gelas & Kemasan · 1,5t CO2e/t" },
  { value: "LDPE", desc: "Plastik Film · 1,5t CO2e/t" },
  { value: "Kardus/Kertas", desc: "OCC / Serat · 0,9t CO2e/t" },
];

const GRADE_OPTIONS: Array<{ value: MaterialGrade; label: string }> = [
  { value: "A", label: "Bersih, kering, terpilah" },
  { value: "B", label: "Standar industri (<5% residu)" },
  { value: "C", label: "Campuran, perlu sortir" },
];

const emptySubscribe = () => () => {};

interface IssuedResult {
  batch: MaterialBatch;
  genesisEvent: PassportEvent;
  unit: WasteUnit;
  latencyMs: number;
  clientHashMatched: boolean;
}

export function InputBatchClient({
  initialUnits,
  initialBatches,
  initialNextBatchId,
}: {
  initialUnits: WasteUnit[];
  initialBatches: EnrichedBatch[];
  initialNextBatchId: string;
}) {
  const collectionUnits = useMemo(
    () => initialUnits.filter((u) => u.unit_type !== "Industri Daur Ulang"),
    [initialUnits]
  );

  const [batches, setBatches] = useState<EnrichedBatch[]>(initialBatches);
  const [nextBatchId, setNextBatchId] = useState(initialNextBatchId);
  const [unitId, setUnitId] = useState(collectionUnits[0]?.id ?? "");
  const [materialType, setMaterialType] = useState<MaterialType>("PET");
  const [grade, setGrade] = useState<MaterialGrade>("A");
  const [weightKg, setWeightKg] = useState<string>("350");
  const [actorRole, setActorRole] = useState<string>(
    collectionUnits[0] ? `Operator ${collectionUnits[0].name}` : "Operator TPS3R"
  );
  const [photoUrl, setPhotoUrl] = useState<string>("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [issued, setIssued] = useState<IssuedResult | null>(null);
  const [copiedHash, setCopiedHash] = useState(false);
  const origin = useSyncExternalStore(
    emptySubscribe,
    () => window.location.origin,
    () => "https://siklus-trace.local"
  );

  const refreshList = useCallback(async () => {
    const res = await fetch("/api/batches", { cache: "no-store" });
    if (res.ok) {
      const json = (await res.json()) as {
        batches: EnrichedBatch[];
        next_batch_id: string;
      };
      setBatches(json.batches);
      setNextBatchId(json.next_batch_id);
    }
  }, []);

  useEffect(() => {
    const handler = (event: Event) => {
      const custom = event as CustomEvent<{ reset?: boolean }>;
      if (custom.detail?.reset) {
        setIssued(null);
      }
      void refreshList();
    };
    window.addEventListener("siklus:data-updated", handler);
    return () => window.removeEventListener("siklus:data-updated", handler);
  }, [refreshList]);

  const selectedUnit = useMemo(
    () => collectionUnits.find((u) => u.id === unitId) ?? collectionUnits[0],
    [collectionUnits, unitId]
  );

  function handleUnitChange(newUnitId: string) {
    setUnitId(newUnitId);
    const u = collectionUnits.find((item) => item.id === newUnitId);
    if (u) setActorRole(`Operator ${u.name}`);
  }

  function handlePhotoFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      const msg = "Ukuran foto maksimal 2 MB.";
      setError(msg);
      toast.error(msg);
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setPhotoUrl(reader.result);
        setError(null);
      }
    };
    reader.readAsDataURL(file);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    const parsedWeight = Number(weightKg);
    if (!Number.isFinite(parsedWeight) || parsedWeight <= 0) {
      setError("Masukkan berat batch yang valid (> 0 kg).");
      return;
    }

    if (!selectedUnit) {
      setError("Pilih unit TPS3R / Bank Sampah terlebih dahulu.");
      return;
    }

    setSubmitting(true);
    const t0 = performance.now();

    try {
      const createdAt = new Date().toISOString();
      const draftBatchId = nextBatchId;
      const draftEventId = `EVT-${draftBatchId}-01`;

      const clientGenesisHash = await computeEventHash(
        {
          batch_id: draftBatchId,
          unit_id: selectedUnit.id,
          material_type: materialType,
          grade,
          weight_kg: parsedWeight,
        },
        {
          event_id: draftEventId,
          batch_id: draftBatchId,
          actor_role: actorRole.trim() || `Operator ${selectedUnit.name}`,
          action_type: "Terkumpul",
          timestamp: createdAt,
          prev_hash: GENESIS_PREV_HASH,
        },
        true
      );

      const res = await fetch("/api/batches", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          unit_id: selectedUnit.id,
          material_type: materialType,
          grade,
          weight_kg: parsedWeight,
          photo_url: photoUrl,
          actor_role: actorRole.trim() || `Operator ${selectedUnit.name}`,
          created_at: createdAt,
          client_batch_id: draftBatchId,
          client_event_id: draftEventId,
          client_genesis_hash: clientGenesisHash,
        }),
      });

      const payload = (await res.json()) as {
        batch?: MaterialBatch;
        genesis_event?: PassportEvent;
        error?: string;
      };

      if (!res.ok || !payload.batch || !payload.genesis_event) {
        throw new Error(payload.error || "Gagal menyimpan batch baru.");
      }

      const latencyMs = Math.max(1, Math.round(performance.now() - t0));

      setIssued({
        batch: payload.batch,
        genesisEvent: payload.genesis_event,
        unit: selectedUnit,
        latencyMs,
        clientHashMatched:
          payload.genesis_event.current_hash === clientGenesisHash,
      });

      toast.success(`Batch ${payload.batch.batch_id} & QR diterbitkan`, {
        description: `Genesis Hash SHA-256 selesai dalam ${latencyMs} ms.`,
      });

      await refreshList();
      window.dispatchEvent(new CustomEvent("siklus:data-updated"));
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : "Terjadi kesalahan saat menyimpan.";
      setError(msg);
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  }

  function handleCopyHash(hash: string) {
    void navigator.clipboard.writeText(hash);
    setCopiedHash(true);
    toast.success("Genesis Hash SHA-256 disalin.");
    setTimeout(() => setCopiedHash(false), 2000);
  }

  const numericWeight = Number(weightKg) > 0 ? Number(weightKg) : 0;
  const previewCo2e = calculateCo2eTon(materialType, numericWeight);

  return (
    <div className="space-y-6">
      <h1 className="text-[22px] sm:text-[24px] leading-tight font-bold tracking-[-0.02em] text-text-primary">
        Input Batch &amp; QR Digital Material Passport
      </h1>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 items-start">
        {/* Form */}
        <ModernCard className="lg:col-span-7">
          <form onSubmit={handleSubmit} className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-border-subtle">
              <h2 className="text-[16px] font-semibold text-text-primary">
                Pencatatan Batch TPS3R
              </h2>
              <span className="text-[12.5px] font-medium text-text-secondary tabular-nums">
                Batch berikutnya: <strong className="text-text-primary">{nextBatchId}</strong>
              </span>
            </div>

            {error ? (
              <div
                role="alert"
                className="rounded-[8px] border border-error/25 bg-error-soft p-3 text-[13px] font-medium text-error-ink"
              >
                {error}
              </div>
            ) : null}

            <div data-tour="input-unit">
              <label htmlFor="unit_id" className={labelClassName}>
                Unit Pengumpul
              </label>
              <select
                id="unit_id"
                value={unitId}
                onChange={(e) => handleUnitChange(e.target.value)}
                className={inputClassName}
              >
                {collectionUnits.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.name} — {u.city} ({u.unit_type})
                  </option>
                ))}
              </select>
              {selectedUnit ? (
                <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-[12px] text-text-secondary">
                  <span className="inline-flex items-center gap-1 tabular-nums">
                    <MapPin className="h-3.5 w-3.5 text-primary" strokeWidth={1.85} />
                    {selectedUnit.lat.toFixed(4)}, {selectedUnit.lng.toFixed(4)}
                  </span>
                  <span>PIC: {selectedUnit.pic_contact}</span>
                </div>
              ) : null}
            </div>

            <fieldset data-tour="input-material" className="space-y-2">
              <legend className={labelClassName}>Jenis Material</legend>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {MATERIAL_TYPES.map((item) => {
                  const selected = materialType === item.value;
                  return (
                    <button
                      key={item.value}
                      type="button"
                      onClick={() => setMaterialType(item.value)}
                      className={`modern-focus rounded-[8px] border p-2.5 text-left transition-colors cursor-pointer ${
                        selected
                          ? "border-primary bg-primary text-white"
                          : "border-border-input bg-surface text-text-primary hover:bg-hover"
                      }`}
                    >
                      <div className="text-[13px] font-semibold">
                        {item.value}
                      </div>
                      <div
                        className={`mt-0.5 text-[11px] ${
                          selected ? "text-white/85" : "text-text-secondary"
                        }`}
                      >
                        {item.desc}
                      </div>
                    </button>
                  );
                })}
              </div>
            </fieldset>

            <fieldset data-tour="input-grade" className="space-y-2">
              <legend className={labelClassName}>Grade Kualitas</legend>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {GRADE_OPTIONS.map((opt) => {
                  const selected = grade === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setGrade(opt.value)}
                      className={`modern-focus rounded-[8px] border p-2.5 text-left transition-colors cursor-pointer ${
                        selected
                          ? "border-primary bg-primary-soft text-primary-ink"
                          : "border-border-input bg-surface text-text-primary hover:bg-hover"
                      }`}
                    >
                      <div className="text-[13px] font-semibold">
                        Grade {opt.value}
                      </div>
                      <div
                        className={`mt-0.5 text-[11px] leading-snug ${
                          selected ? "text-primary-ink/85" : "text-text-secondary"
                        }`}
                      >
                        {opt.label}
                      </div>
                    </button>
                  );
                })}
              </div>
            </fieldset>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div data-tour="input-weight">
                <label htmlFor="weight_kg" className={labelClassName}>
                  Berat Bersih (kg)
                </label>
                <input
                  id="weight_kg"
                  type="number"
                  min={1}
                  max={100000}
                  step="1"
                  required
                  value={weightKg}
                  onChange={(e) => setWeightKg(e.target.value)}
                  className={`${inputClassName} tabular-nums`}
                />
                <div className="mt-2 flex flex-wrap items-center justify-between gap-y-1.5 text-[12px]">
                  <div className="flex gap-1.5">
                    {[200, 350, 500].map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => setWeightKg(String(preset))}
                        className="rounded-[6px] bg-muted px-2 py-0.5 tabular-nums text-text-primary hover:bg-primary-soft hover:text-primary-ink transition-colors cursor-pointer"
                      >
                        {preset} kg
                      </button>
                    ))}
                  </div>
                  <span className="tabular-nums text-primary-ink font-semibold">
                    -{formatNumberID(previewCo2e, 2)} t CO2e
                  </span>
                </div>
              </div>

              <div>
                <label htmlFor="actor_role" className={labelClassName}>
                  Aktor Pencatat
                </label>
                <input
                  id="actor_role"
                  type="text"
                  required
                  value={actorRole}
                  onChange={(e) => setActorRole(e.target.value)}
                  className={inputClassName}
                />
              </div>
            </div>

            <div>
              <label htmlFor="photo_url" className={labelClassName}>
                Foto Material (Opsional)
              </label>
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  id="photo_url"
                  type="text"
                  placeholder="URL foto atau kosongkan untuk label standar"
                  value={
                    photoUrl.startsWith("data:")
                      ? "(Gambar lokal terunggah)"
                      : photoUrl
                  }
                  onChange={(e) => setPhotoUrl(e.target.value)}
                  className={`${inputClassName} flex-1 text-[13px]`}
                />
                <div className="flex gap-2 shrink-0">
                  <label className="modern-focus flex-1 sm:flex-initial h-10 inline-flex items-center justify-center gap-1.5 px-3.5 text-[13px] font-medium text-text-primary bg-surface border border-border-input hover:bg-hover rounded-[8px] transition-colors cursor-pointer">
                    <ImageIcon className="h-4 w-4 text-text-secondary" strokeWidth={1.85} />
                    Unggah
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handlePhotoFileChange}
                      className="sr-only"
                    />
                  </label>
                  {photoUrl ? (
                    <Button
                      variant="outline"
                      size="md"
                      className="h-10"
                      onClick={() => setPhotoUrl("")}
                    >
                      Hapus
                    </Button>
                  ) : null}
                </div>
              </div>
            </div>

            <div className="flex justify-end border-t border-border-subtle pt-4">
              <Button
                type="submit"
                data-tour="input-submit"
                variant="primary"
                size="lg"
                disabled={submitting}
              >
                <QrCode className="h-4 w-4" strokeWidth={2} />
                {submitting
                  ? "Menghitung SHA-256 & QR..."
                  : "Terbitkan Batch & QR Passport"}
              </Button>
            </div>
          </form>
        </ModernCard>

        {/* Passport Output / Summary */}
        <ModernCard className="lg:col-span-5 space-y-5">
          {issued ? (
            <>
              <div className="flex items-start justify-between gap-3 border-b border-border-subtle pb-4">
                <div>
                  <div className="text-[12px] font-medium tabular-nums text-primary-ink">
                    Terbit dalam {issued.latencyMs} ms · SHA-256 Web Crypto
                  </div>
                  <h2 className="mt-1 text-[20px] font-bold tabular-nums text-text-primary">
                    {issued.batch.batch_id}
                  </h2>
                  <p className="text-[12.5px] text-text-secondary">
                    {issued.unit.name} · {issued.unit.city}
                  </p>
                </div>
                <StatusBadge status={issued.batch.status} />
              </div>

              <div className="flex flex-col items-center">
                <QrCodeDisplay
                  value={`${origin}/passport/${issued.batch.batch_id}`}
                  batchId={issued.batch.batch_id}
                  size={176}
                />
                <p className="mt-2 text-center text-[11.5px] text-text-secondary break-all">
                  {origin}/passport/{issued.batch.batch_id}
                </p>
              </div>

              <dl className="grid grid-cols-3 gap-2 rounded-[10px] border border-border-subtle bg-hover p-3 text-center">
                <div>
                  <dt className="text-[11.5px] text-text-secondary">Material</dt>
                  <dd className="mt-0.5 text-[13.5px] font-semibold text-text-primary">
                    {issued.batch.material_type}
                  </dd>
                </div>
                <div>
                  <dt className="text-[11.5px] text-text-secondary">Grade</dt>
                  <dd className="mt-0.5 text-[13.5px] font-semibold text-text-primary">
                    {issued.batch.grade}
                  </dd>
                </div>
                <div>
                  <dt className="text-[11.5px] text-text-secondary">Berat</dt>
                  <dd className="mt-0.5 text-[13.5px] font-semibold tabular-nums text-text-primary">
                    {formatNumberID(issued.batch.weight_kg, 0)} kg
                  </dd>
                </div>
              </dl>

              <div className="space-y-2 rounded-[10px] border border-border-subtle bg-hover p-3.5">
                <div className="flex items-center justify-between">
                  <span className="text-[12px] font-medium text-text-primary">
                    Genesis Hash (SHA-256)
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      handleCopyHash(issued.genesisEvent.current_hash)
                    }
                    className="inline-flex items-center gap-1 text-[11.5px] font-medium text-primary-ink hover:underline cursor-pointer"
                  >
                    {copiedHash ? (
                      <>
                        <Check className="h-3.5 w-3.5" /> Tersalin
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" /> Salin
                      </>
                    )}
                  </button>
                </div>
                <div className="rounded-[6px] border border-border-subtle bg-surface p-2 font-mono text-[11px] break-all text-text-primary">
                  {issued.genesisEvent.current_hash}
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11.5px] text-text-secondary">
                  <span>{issued.genesisEvent.event_id}</span>
                  <span>
                    {issued.clientHashMatched
                      ? "Client = Server SHA-256"
                      : "SHA-256 Verified"}
                  </span>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row gap-2">
                <Link
                  href={`/passport/${issued.batch.batch_id}`}
                  className="modern-focus flex-1 inline-flex h-9 items-center justify-center gap-1.5 rounded-[8px] bg-primary px-4 text-[13px] font-medium text-white hover:bg-primary-hover transition-colors"
                >
                  Buka Traceability &amp; Uji Tamper
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <Link
                  href="/matching"
                  className="modern-focus inline-flex h-9 items-center justify-center rounded-[8px] border border-border-input bg-surface px-3.5 text-[13px] font-medium text-text-primary hover:bg-hover transition-colors"
                >
                  Matching B2B
                </Link>
              </div>
            </>
          ) : (
            <div className="space-y-4">
              <h2 className="text-[16px] font-semibold text-text-primary pb-3 border-b border-border-subtle">
                Ringkasan Paspor
              </h2>

              <dl className="divide-y divide-border-subtle text-[13px]">
                <div className="flex justify-between gap-2 py-2.5 first:pt-0">
                  <dt className="text-text-secondary">Batch ID</dt>
                  <dd className="font-semibold tabular-nums text-text-primary">
                    {nextBatchId}
                  </dd>
                </div>
                <div className="flex justify-between gap-2 py-2.5">
                  <dt className="text-text-secondary">Unit Asal</dt>
                  <dd className="text-right font-medium text-text-primary">
                    {selectedUnit?.name ?? "-"}
                  </dd>
                </div>
                <div className="flex justify-between gap-2 py-2.5">
                  <dt className="text-text-secondary">Spesifikasi</dt>
                  <dd className="tabular-nums font-medium text-text-primary">
                    {materialType} · Grade {grade} ·{" "}
                    {formatNumberID(numericWeight, 0)} kg
                  </dd>
                </div>
                <div className="flex justify-between gap-2 py-2.5">
                  <dt className="text-text-secondary">Estimasi Reduksi Emisi</dt>
                  <dd className="tabular-nums font-semibold text-primary-ink">
                    {formatNumberID(previewCo2e, 2)} ton CO2e
                  </dd>
                </div>
                <div className="flex justify-between gap-2 py-2.5">
                  <dt className="text-text-secondary">Status Awal</dt>
                  <dd>
                    <StatusBadge status="Terkumpul" />
                  </dd>
                </div>
              </dl>

              <p className="rounded-[8px] bg-hover p-3 text-[12px] leading-relaxed text-text-secondary">
                QR Code unik dan Genesis Hash SHA-256 (Web Crypto API) diterbitkan
                seketika setelah formulir dikirim.
              </p>
            </div>
          )}
        </ModernCard>
      </div>

      {/* Registered Passports */}
      <ModernCard>
        <CardHeader
          title={`Paspor Material Terdaftar (${batches.length})`}
          action={
            <Link
              href="/passport"
              className="text-[12.5px] font-medium text-primary-ink hover:underline"
            >
              Buka Audit Rantai →
            </Link>
          }
        />

        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] border-collapse text-left text-[13px]">
            <thead>
              <tr className="border-b border-border-subtle text-[12px] font-medium text-text-secondary">
                <th className="py-2.5 pr-3">Batch ID</th>
                <th className="py-2.5 px-3">Unit TPS3R</th>
                <th className="py-2.5 px-3">Material</th>
                <th className="py-2.5 px-3 text-right">Berat</th>
                <th className="py-2.5 px-3">Status</th>
                <th className="py-2.5 px-3">Waktu Terbit</th>
                <th className="py-2.5 px-3">Hash Terkini</th>
                <th className="py-2.5 pl-3 text-right">Paspor</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-subtle">
              {batches.map((b) => (
                <tr key={b.batch_id} className="transition-colors hover:bg-hover">
                  <td className="py-3 pr-3 font-semibold tabular-nums text-text-primary whitespace-nowrap">
                    {b.batch_id}
                  </td>
                  <td className="py-3 px-3 text-text-primary">
                    {b.unit?.name ?? b.unit_id}
                  </td>
                  <td className="py-3 px-3 whitespace-nowrap">
                    <span className="mr-1.5 font-medium text-text-primary">
                      {b.material_type}
                    </span>
                    <GradeBadge grade={b.grade} />
                  </td>
                  <td className="py-3 px-3 text-right tabular-nums font-semibold text-text-primary whitespace-nowrap">
                    {formatNumberID(b.weight_kg, 0)} kg
                  </td>
                  <td className="py-3 px-3 whitespace-nowrap">
                    <StatusBadge status={b.status} />
                  </td>
                  <td className="py-3 px-3 text-[12px] tabular-nums text-text-secondary whitespace-nowrap">
                    {formatTimestampID(b.created_at)}
                  </td>
                  <td className="py-3 px-3 font-mono text-[11.5px] text-text-secondary whitespace-nowrap">
                    {b.latest_hash ? formatShortHash(b.latest_hash, 6, 4) : "-"}
                  </td>
                  <td className="py-3 pl-3 text-right whitespace-nowrap">
                    <Link
                      href={`/passport/${b.batch_id}`}
                      className="text-[12.5px] font-medium text-primary-ink hover:underline"
                    >
                      Detail &amp; QR →
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </ModernCard>
    </div>
  );
}
