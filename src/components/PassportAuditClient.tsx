"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import {
  AlertOctagon,
  CheckCircle2,
  ChevronRight,
  Clock,
  MapPin,
  Plus,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import { GradeBadge, StatusBadge } from "./StatusBadge";

const QrCodeDisplay = dynamic(
  () => import("./QrCodeDisplay").then((m) => m.QrCodeDisplay),
  {
    ssr: false,
    loading: () => (
      <div
        className="h-[156px] w-[156px] motion-safe:animate-pulse rounded-[12px] border border-border-subtle bg-muted"
        aria-label="Memuat QR Code"
      />
    ),
  }
);
import { Button, inputClassName } from "./ui/button";
import { CardHeader, ModernCard } from "./ui/card";
import { HashSeal } from "./HashSeal";
import { verifyBatchChain } from "@/lib/crypto";
import { formatNumberID, formatTimestampID } from "@/lib/format";
import {
  BATCH_STATUS_ORDER,
  type BatchStatus,
  type ChainVerificationReport,
  type MatchTransaction,
  type MaterialBatch,
  type PassportEvent,
  type TamperRecord,
  type WasteUnit,
} from "@/lib/types";

const emptySubscribe = () => () => {};

export interface PassportPageData {
  batch: MaterialBatch;
  unit: WasteUnit | null;
  co2e_saved_ton: number;
  events: PassportEvent[];
  verification: ChainVerificationReport;
  tamper: TamperRecord | null;
  transactions: MatchTransaction[];
  all_batches: Array<{
    batch_id: string;
    material_type: string;
    grade: string;
    weight_kg: number;
    status: BatchStatus;
    unit_name: string;
  }>;
  storage_mode: "supabase" | "local-fallback";
}

export function PassportAuditClient({
  initialData,
}: {
  initialData: PassportPageData;
}) {
  const router = useRouter();
  const [data, setData] = useState<PassportPageData>(initialData);
  const [verification, setVerification] = useState<ChainVerificationReport>(
    initialData.verification
  );
  const [tamperMode, setTamperMode] = useState<"batch_weight" | "event_field">(
    "batch_weight"
  );
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [nextActorRole, setNextActorRole] = useState<string>("");
  const [actionError, setActionError] = useState<string | null>(null);
  const [lastAuditNote, setLastAuditNote] = useState<string | null>(null);
  const origin = useSyncExternalStore(
    emptySubscribe,
    () => window.location.origin,
    () => "https://siklus-trace.local"
  );

  const reloadBatch = useCallback(async (batchId: string) => {
    const res = await fetch(`/api/batches/${encodeURIComponent(batchId)}`, {
      cache: "no-store",
    });
    if (res.ok) {
      const json = (await res.json()) as PassportPageData;
      setData(json);
      setVerification(json.verification);
    }
  }, []);

  useEffect(() => {
    const handler = () => {
      void reloadBatch(data.batch.batch_id);
    };
    window.addEventListener("siklus:data-updated", handler);
    return () => window.removeEventListener("siklus:data-updated", handler);
  }, [data.batch.batch_id, reloadBatch]);

  async function handleVerifyChain() {
    setBusyAction("verify");
    setActionError(null);
    try {
      const res = await fetch(
        `/api/batches/${encodeURIComponent(data.batch.batch_id)}`,
        { cache: "no-store" }
      );
      if (!res.ok) throw new Error("Gagal mengambil data terbaru dari server.");
      const fresh = (await res.json()) as PassportPageData;
      setData(fresh);

      const clientReport = await verifyBatchChain(fresh.batch, fresh.events);
      setVerification(clientReport);
      setLastAuditNote(
        clientReport.is_valid
          ? `Verifikasi Web Crypto API selesai (${clientReport.duration_ms} ms). Seluruh ${clientReport.total_events} hash SHA-256 cocok.`
          : `Audit Web Crypto API menemukan ketidakcocokan pada blok #${(clientReport.first_broken_index ?? 0) + 1} (${clientReport.duration_ms} ms).`
      );
      if (clientReport.is_valid) {
        toast.success("Rantai integritas terverifikasi", {
          description: `${clientReport.total_events} blok SHA-256 cocok (${clientReport.duration_ms} ms).`,
        });
      } else {
        toast.error("Manipulasi data terdeteksi!", {
          description: `Ketidakcocokan pada blok #${(clientReport.first_broken_index ?? 0) + 1} (${clientReport.duration_ms} ms).`,
        });
      }
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : "Gagal memverifikasi integritas.";
      setActionError(msg);
      toast.error(msg);
    } finally {
      setBusyAction(null);
    }
  }

  async function handleSimulateTamper() {
    setBusyAction("tamper");
    setActionError(null);
    try {
      const res = await fetch(
        `/api/batches/${encodeURIComponent(data.batch.batch_id)}/tamper`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "tamper", mode: tamperMode }),
        }
      );
      const json = (await res.json()) as {
        batch?: MaterialBatch;
        events?: PassportEvent[];
        tamper?: TamperRecord | null;
        error?: string;
      };
      if (!res.ok || !json.batch || !json.events) {
        throw new Error(json.error || "Gagal menjalankan simulasi tamper.");
      }

      const clientReport = await verifyBatchChain(json.batch, json.events);
      setData((prev) => ({
        ...prev,
        batch: json.batch!,
        events: json.events!,
        tamper: json.tamper ?? null,
        verification: clientReport,
      }));
      setVerification(clientReport);
      setLastAuditNote(
        `1 karakter data diubah tanpa memperbarui hash, terdeteksi dalam ${clientReport.duration_ms} ms.`
      );
      toast.error("Simulasi tamper aktif: hash tidak cocok", {
        description: `Manipulasi 1 karakter terdeteksi dalam ${clientReport.duration_ms} ms.`,
      });
      window.dispatchEvent(new CustomEvent("siklus:data-updated"));
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : "Gagal mensimulasikan tamper.";
      setActionError(msg);
      toast.error(msg);
    } finally {
      setBusyAction(null);
    }
  }

  async function handleRestoreTamper() {
    setBusyAction("restore");
    setActionError(null);
    try {
      const res = await fetch(
        `/api/batches/${encodeURIComponent(data.batch.batch_id)}/tamper`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "restore" }),
        }
      );
      const json = (await res.json()) as {
        batch?: MaterialBatch;
        events?: PassportEvent[];
        tamper?: TamperRecord | null;
        error?: string;
      };
      if (!res.ok || !json.batch || !json.events) {
        throw new Error(json.error || "Gagal memulihkan data asli.");
      }
      const clientReport = await verifyBatchChain(json.batch, json.events);
      setData((prev) => ({
        ...prev,
        batch: json.batch!,
        events: json.events!,
        tamper: json.tamper ?? null,
        verification: clientReport,
      }));
      setVerification(clientReport);
      setLastAuditNote(
        `Data asli dipulihkan. Seluruh ${clientReport.total_events} blok kembali valid (${clientReport.duration_ms} ms).`
      );
      toast.success("Data asli dipulihkan", {
        description: `Seluruh ${clientReport.total_events} blok SHA-256 kembali valid (${clientReport.duration_ms} ms).`,
      });
      window.dispatchEvent(new CustomEvent("siklus:data-updated"));
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : "Gagal memulihkan data asli.";
      setActionError(msg);
      toast.error(msg);
    } finally {
      setBusyAction(null);
    }
  }

  async function handleAdvanceStage() {
    setBusyAction("advance");
    setActionError(null);
    try {
      const res = await fetch(
        `/api/batches/${encodeURIComponent(data.batch.batch_id)}/events`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ actor_role: nextActorRole }),
        }
      );
      const json = (await res.json()) as {
        batch?: MaterialBatch;
        events?: PassportEvent[];
        error?: string;
      };
      if (!res.ok || !json.batch || !json.events) {
        throw new Error(json.error || "Gagal mencatat tahap berikutnya.");
      }
      const clientReport = await verifyBatchChain(json.batch, json.events);
      setData((prev) => ({
        ...prev,
        batch: json.batch!,
        events: json.events!,
        verification: clientReport,
      }));
      setVerification(clientReport);
      setNextActorRole("");
      setLastAuditNote(
        `Tahap "${json.batch.status}" tercatat dengan SHA-256 baru.`
      );
      toast.success(`Tahap "${json.batch.status}" tercatat`, {
        description: "Rantai hash SHA-256 diperbarui.",
      });
      window.dispatchEvent(new CustomEvent("siklus:data-updated"));
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : "Gagal menambah event baru.";
      setActionError(msg);
      toast.error(msg);
    } finally {
      setBusyAction(null);
    }
  }

  const currentStageIndex = BATCH_STATUS_ORDER.indexOf(data.batch.status);
  const nextStatus: BatchStatus | null =
    currentStageIndex >= 0 && currentStageIndex < BATCH_STATUS_ORDER.length - 1
      ? BATCH_STATUS_ORDER[currentStageIndex + 1]
      : null;

  const isChainValid = verification.is_valid;

  return (
    <div className="space-y-6">
      {/* Header + Batch Switcher */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <h1 className="text-heading sm:text-display leading-tight font-bold tracking-[-0.02em] text-text-primary">
          Traceability &amp; Tamper Detection Test
        </h1>

        <div
          data-tour="passport-switcher"
          className="flex flex-col sm:flex-row sm:items-center gap-1.5 sm:gap-2 shrink-0"
        >
          <label
            htmlFor="batch-switcher"
            className="text-body font-medium text-text-secondary whitespace-nowrap"
          >
            Pilih Batch:
          </label>
          <select
            id="batch-switcher"
            value={data.batch.batch_id}
            onChange={(e) => router.push(`/passport/${e.target.value}`)}
            className="h-9 w-full sm:w-auto sm:min-w-[260px] border border-border-input text-body font-medium text-text-primary transition-[border-color,box-shadow] duration-150 hover:border-text-secondary/50"
          >
            {data.all_batches.map((item) => (
              <option key={item.batch_id} value={item.batch_id}>
                {item.batch_id} · {item.material_type} ({item.status})
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Integrity Verdict & Test Controls */}
      <section
        aria-label="Verifikasi dan Simulasi Tamper"
        className={`rounded-[12px] border p-5 space-y-4 ${
          isChainValid
            ? "border-primary/20 bg-success-soft"
            : "border-error/30 bg-error-soft"
        }`}
      >
        <div className="flex items-start gap-3">
          {isChainValid ? (
            <ShieldCheck
              className="mt-0.5 h-5 w-5 shrink-0 text-success-ink"
              strokeWidth={2}
            />
          ) : (
            <ShieldAlert
              className="mt-0.5 h-5 w-5 shrink-0 text-error-ink"
              strokeWidth={2}
            />
          )}

          <div className="flex-1 min-w-0 space-y-1">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2
                className={`text-title font-semibold ${
                  isChainValid ? "text-success-ink" : "text-error-ink"
                }`}
              >
                {isChainValid
                  ? "Rantai Integritas Terverifikasi"
                  : "Manipulasi Data Terdeteksi"}
              </h2>
              <span className="text-caption tabular-nums text-text-secondary">
                {verification.duration_ms} ms · Web Crypto SHA-256
              </span>
            </div>
            <p
              className={`text-body ${
                isChainValid ? "text-success-ink/90" : "text-error-ink/90"
              }`}
            >
              {verification.reason}
            </p>

            {data.tamper ? (
              <div className="mt-2 rounded-[8px] border border-error/25 bg-surface p-3 text-body text-text-primary space-y-1.5">
                <div className="flex items-center gap-1.5 font-semibold text-error-ink">
                  <AlertOctagon className="h-3.5 w-3.5 shrink-0" />
                  Perubahan 1 karakter pada {data.tamper.target_id} ({data.tamper.field}):
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-[5px] bg-success-soft px-2 py-0.5 text-success-ink">
                    Asli: {String(data.tamper.original_value)}
                  </span>
                  <span className="text-text-secondary">→</span>
                  <span className="rounded-[5px] bg-error-soft px-2 py-0.5 font-semibold text-error-ink">
                    Diubah: {String(data.tamper.tampered_value)}
                  </span>
                </div>
              </div>
            ) : null}

            {lastAuditNote ? (
              <p role="status" className="pt-0.5 text-caption text-text-primary">
                {lastAuditNote}
              </p>
            ) : null}
          </div>
        </div>

        {/* Action Bar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-t border-black/10 pt-3.5">
          <div className="flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center gap-2">
            <Button
              variant="primary"
              size="md"
              data-tour="passport-verify"
              className="w-full sm:w-auto"
              disabled={busyAction !== null}
              onClick={handleVerifyChain}
            >
              <ShieldCheck className="h-4 w-4 shrink-0" strokeWidth={1.9} />
              {busyAction === "verify"
                ? "Memverifikasi..."
                : "Verifikasi Integritas Rantai"}
            </Button>

            {!data.tamper ? (
              <Button
                variant="danger-solid"
                size="md"
                data-tour="passport-tamper"
                className="w-full sm:w-auto"
                disabled={busyAction !== null}
                onClick={handleSimulateTamper}
              >
                <ShieldAlert className="h-4 w-4 shrink-0" strokeWidth={1.9} />
                {busyAction === "tamper"
                  ? "Mengubah 1 Karakter..."
                  : "Simulasikan Tamper (Ubah 1 Karakter Data)"}
              </Button>
            ) : (
              <Button
                variant="outline"
                size="md"
                data-tour="passport-tamper"
                className="w-full sm:w-auto"
                disabled={busyAction !== null}
                onClick={handleRestoreTamper}
              >
                <RotateCcw className="h-4 w-4 shrink-0" strokeWidth={1.9} />
                {busyAction === "restore"
                  ? "Memulihkan..."
                  : "Pulihkan Data Asli"}
              </Button>
            )}
          </div>

          {!data.tamper ? (
            <div className="flex flex-wrap items-center gap-3 text-caption text-text-secondary">
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input
                  type="radio"
                  name="tamper_mode"
                  checked={tamperMode === "batch_weight"}
                  onChange={() => setTamperMode("batch_weight")}
                  className="accent-primary"
                />
                1 Digit Berat
              </label>
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input
                  type="radio"
                  name="tamper_mode"
                  checked={tamperMode === "event_field"}
                  onChange={() => setTamperMode("event_field")}
                  className="accent-primary"
                />
                1 Huruf Aktor Event
              </label>
            </div>
          ) : null}
        </div>

        {actionError ? (
          <div className="rounded-[8px] bg-surface p-3 text-body font-medium text-error-ink">
            {actionError}
          </div>
        ) : null}
      </section>

      {/* Batch Specification & QR */}
      <ModernCard className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-center">
        <div className="lg:col-span-9 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-start gap-4">
            <div className="w-full aspect-[16/10] sm:aspect-auto sm:w-52 sm:h-[130px] rounded-[10px] border border-border-subtle bg-hover overflow-hidden shrink-0">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={data.batch.photo_url || "/samples/pet-batch.svg"}
                alt={`Material ${data.batch.batch_id}`}
                loading="lazy"
                decoding="async"
                className="w-full h-full object-cover"
              />
            </div>

            <div className="flex-1 min-w-0 space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-heading font-bold tabular-nums text-text-primary">
                  {data.batch.batch_id}
                </span>
                <GradeBadge grade={data.batch.grade} />
                <StatusBadge status={data.batch.status} />
              </div>

              <div className="text-body font-medium text-text-primary">
                {data.unit?.name ?? data.batch.unit_id}{" "}
                <span className="font-normal text-text-secondary">
                  ({data.unit?.unit_type} · {data.unit?.city})
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-caption text-text-secondary">
                {data.unit ? (
                  <span className="inline-flex items-center gap-1 tabular-nums">
                    <MapPin className="h-3.5 w-3.5 text-primary" />
                    {data.unit.lat.toFixed(4)}, {data.unit.lng.toFixed(4)}
                  </span>
                ) : null}
                <span>PIC: {data.unit?.pic_contact ?? "-"}</span>
                <span className="inline-flex items-center gap-1 tabular-nums">
                  <Clock className="h-3.5 w-3.5" />
                  {formatTimestampID(data.batch.created_at)} WIB
                </span>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="rounded-[8px] border border-border-subtle bg-hover/70 p-3">
              <div className="text-caption text-text-secondary">Material</div>
              <div className="mt-0.5 text-title font-semibold text-text-primary">
                {data.batch.material_type}
              </div>
            </div>
            <div
              className={`rounded-[8px] border p-3 ${
                data.tamper?.field === "weight_kg"
                  ? "border-error/35 bg-error-soft"
                  : "border-border-subtle bg-hover/70"
              }`}
            >
              <div className="text-caption text-text-secondary">
                Berat Tercatat
              </div>
              <div
                className={`mt-0.5 text-title font-semibold tabular-nums ${
                  data.tamper?.field === "weight_kg"
                    ? "text-error-ink"
                    : "text-text-primary"
                }`}
              >
                {formatNumberID(data.batch.weight_kg, 0)} kg
              </div>
            </div>
            <div className="rounded-[8px] border border-border-subtle bg-hover/70 p-3">
              <div className="text-caption text-text-secondary">
                Reduksi CO2e
              </div>
              <div className="mt-0.5 text-title font-semibold tabular-nums text-primary-ink">
                {formatNumberID(data.co2e_saved_ton, 2)} ton
              </div>
            </div>
            <div className="rounded-[8px] border border-border-subtle bg-hover/70 p-3">
              <div className="text-caption text-text-secondary">
                Tahap Tercatat
              </div>
              <div className="mt-0.5 text-title font-semibold tabular-nums text-text-primary">
                {data.events.length} / 5
              </div>
            </div>
          </div>
        </div>

        <div className="lg:col-span-3 flex flex-col items-center justify-center rounded-[10px] bg-hover/70 p-4">
          <QrCodeDisplay
            value={`${origin}/passport/${data.batch.batch_id}`}
            batchId={data.batch.batch_id}
            size={136}
          />
        </div>
      </ModernCard>

      {/* 5-Status Stepper */}
      <ModernCard data-tour="passport-stepper" className="space-y-4">
        <CardHeader
          title="Progres 5 Status Rantai Pasok"
          className="mb-0"
          action={
            data.transactions.length > 0 ? (
              <Link
                href="/matching"
                className="text-body font-medium text-primary-ink hover:underline"
              >
                Transaksi {data.transactions[0].match_id} →
              </Link>
            ) : null
          }
        />

        <ol className="grid grid-cols-1 sm:grid-cols-5 gap-2.5">
          {BATCH_STATUS_ORDER.map((status, idx) => {
            const eventForStage = data.events.find(
              (ev) => ev.action_type === status
            );
            const completed = Boolean(eventForStage);
            const isCurrent = data.batch.status === status;

            return (
              <li
                key={status}
                className={`rounded-[10px] border p-3.5 space-y-1 ${
                  completed
                    ? isCurrent
                      ? "border-primary bg-primary text-white"
                      : "border-primary/25 bg-primary-soft/60 text-primary-ink"
                    : "border-border-subtle bg-hover/50 text-text-secondary"
                }`}
              >
                <div className="flex items-center justify-between text-caption font-medium">
                  <span>Tahap {idx + 1}</span>
                  {completed ? (
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0" strokeWidth={2} />
                  ) : null}
                </div>
                <div className="text-body font-semibold leading-tight">
                  {status}
                </div>
                <div
                  className={`truncate text-caption ${
                    completed
                      ? isCurrent
                        ? "text-white/85"
                        : "text-primary-ink/80"
                      : "text-text-secondary"
                  }`}
                >
                  {eventForStage ? eventForStage.actor_role : "Belum tercatat"}
                </div>
                {eventForStage ? (
                  <HashSeal
                    hash={eventForStage.current_hash}
                    tone={isCurrent ? "inverse" : "neutral"}
                    className="mt-1"
                  />
                ) : null}
              </li>
            );
          })}
        </ol>

        {nextStatus ? (
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-t border-border-subtle pt-4">
            <span className="text-body text-text-secondary">
              Catat event tahap berikutnya:{" "}
              <strong className="text-text-primary">{nextStatus}</strong>
            </span>
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="text"
                value={nextActorRole}
                onChange={(e) => setNextActorRole(e.target.value)}
                placeholder={`Aktor (default tahap ${nextStatus})`}
                disabled={Boolean(data.tamper)}
                className={`${inputClassName} h-9 w-60 text-body`}
              />
              <Button
                variant="primary"
                size="md"
                disabled={busyAction !== null || Boolean(data.tamper)}
                onClick={handleAdvanceStage}
              >
                <Plus className="h-4 w-4" strokeWidth={2} />
                {busyAction === "advance"
                  ? "Menyimpan..."
                  : `Catat: ${nextStatus}`}
              </Button>
            </div>
          </div>
        ) : null}
      </ModernCard>

      {/* Cryptographic Hash Chain Timeline */}
      <ModernCard className="space-y-4">
        <CardHeader
          title="Rantai Hash Kriptografis (prev_hash → current_hash)"
          className="mb-0"
          action={
            <span className="text-body text-text-secondary">
              {verification.events.length} event
            </span>
          }
        />

        <div className="divide-y divide-border-subtle">
          {verification.events.map((ev, index) => {
            const isGenesis = index === 0;
            const blockOk = ev.hash_valid && ev.prev_hash_valid;
            const isDownstreamCompromised = blockOk && !ev.chain_valid;

            return (
              <article
                key={ev.event_id}
                className={`py-4 first:pt-1 last:pb-1 space-y-3 ${
                  !blockOk
                    ? "rounded-[10px] bg-error-soft/60 px-4 my-2 border border-error/30"
                    : isDownstreamCompromised
                      ? "rounded-[10px] bg-warning-soft/50 px-4 my-2 border border-warning/30"
                      : ""
                }`}
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2 text-body">
                    <span className="font-semibold text-text-primary">
                      #{index + 1} {isGenesis ? "Genesis" : ""}
                    </span>
                    <StatusBadge status={ev.action_type} />
                    <span className="text-caption tabular-nums text-text-secondary">
                      {ev.event_id}
                    </span>
                    <span className="text-text-secondary">·</span>
                    <span
                      className={
                        data.tamper?.target_id === ev.event_id
                          ? "font-semibold text-error-ink underline"
                          : "text-text-primary"
                      }
                    >
                      {ev.actor_role}
                    </span>
                  </div>

                  <div className="flex items-center gap-3 text-caption">
                    <span className="tabular-nums text-text-secondary">
                      {formatTimestampID(ev.timestamp)}
                    </span>
                    {!blockOk ? (
                      <span className="inline-flex items-center gap-1 font-semibold text-error-ink">
                        <XCircle className="h-3.5 w-3.5" />
                        Hash tidak cocok
                      </span>
                    ) : isDownstreamCompromised ? (
                      <span className="font-medium text-warning-ink">
                        Rantai terdampak
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 font-medium text-primary-ink">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Valid
                      </span>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-2 font-mono text-caption">
                  <div className="rounded-[6px] border border-border-subtle bg-hover/60 px-3 py-2">
                    <span className="text-text-secondary">prev_hash: </span>
                    <span className="break-all text-text-secondary">
                      {ev.stored_prev_hash}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-2">
                    <div className="rounded-[6px] border border-border-subtle bg-surface px-3 py-2">
                      <div className="text-caption font-medium text-text-secondary">
                        current_hash (tersimpan)
                      </div>
                      <div className="mt-0.5 break-all text-text-primary">
                        {ev.stored_hash}
                      </div>
                    </div>

                    <div
                      className={`rounded-[6px] border px-3 py-2 ${
                        ev.hash_valid
                          ? "border-border-subtle bg-surface"
                          : "border-error/40 bg-error-soft"
                      }`}
                    >
                      <div
                        className={`text-caption font-medium ${
                          ev.hash_valid
                            ? "text-text-secondary"
                            : "font-semibold text-error-ink"
                        }`}
                      >
                        SHA-256 terhitung ulang
                      </div>
                      <div
                        className={`mt-0.5 break-all ${
                          ev.hash_valid
                            ? "text-primary-ink"
                            : "font-semibold text-error-ink"
                        }`}
                      >
                        {ev.computed_hash}
                      </div>
                    </div>
                  </div>
                </div>

                <details className="group text-caption">
                  <summary className="inline-flex cursor-pointer items-center gap-1 text-text-secondary hover:text-text-primary select-none list-none">
                    <ChevronRight className="h-3.5 w-3.5 transition-transform duration-150 group-open:rotate-90" />
                    Payload input SHA-256
                  </summary>
                  <pre className="mt-2 overflow-x-auto whitespace-pre-wrap break-all rounded-[6px] border border-border-subtle bg-hover p-2.5 font-mono text-caption text-text-primary">
                    {ev.payload_snapshot}
                  </pre>
                </details>
              </article>
            );
          })}
        </div>
      </ModernCard>
    </div>
  );
}
