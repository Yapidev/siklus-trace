"use client";

import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Compass,
  ListChecks,
  X,
} from "lucide-react";

export interface GuideStep {
  id: string;
  stepNumber: number;
  moduleLabel: string;
  actionTag: string;
  title: string;
  shortLabel: string;
  route: string;
  navHref: string;
  selector: string;
  fallbackSelector?: string;
  description: string;
}

export const GUIDE_STEPS: GuideStep[] = [
  // Dashboard
  {
    id: "dash-kpi",
    stepNumber: 1,
    moduleLabel: "Dashboard",
    actionTag: "Lihat ringkasan",
    title: "Ringkasan KPI Rantai Pasok",
    shortLabel: "Dashboard · KPI",
    route: "/",
    navHref: "/",
    selector: "[data-tour='dash-kpi']",
    description:
      "Empat indikator utama tampil di sini: Total Tonase Terkelola, Diversion Rate, Estimasi Reduksi CO2e, dan Transaksi B2B.",
  },
  {
    id: "dash-co2-info",
    stepNumber: 2,
    moduleLabel: "Dashboard",
    actionTag: "Klik / arahkan kursor",
    title: "Cek Metodologi Emisi CO2e",
    shortLabel: "Dashboard · Info CO2e",
    route: "/",
    navHref: "/",
    selector: "[data-tour='dash-co2-info']",
    description:
      "Klik atau arahkan kursor ke ikon (i) ini untuk membaca acuan faktor emisi UK DESNZ/DEFRA AR5 & US EPA WARM v16.",
  },
  {
    id: "dash-map",
    stepNumber: 3,
    moduleLabel: "Dashboard",
    actionTag: "Geser & zoom peta",
    title: "Peta Sebaran 7 Unit",
    shortLabel: "Dashboard · Peta",
    route: "/",
    navHref: "/",
    selector: "[data-tour='dash-map']",
    description:
      "Pin hijau adalah TPS3R/BSI, pin gelap adalah industri daur ulang. Scroll di dalam peta untuk zoom tanpa menggeser halaman.",
  },
  {
    id: "dash-baseline",
    stepNumber: 4,
    moduleLabel: "Dashboard",
    actionTag: "Lihat acuan daerah",
    title: "Konteks Baseline Surabaya",
    shortLabel: "Dashboard · Baseline Sby",
    route: "/",
    navHref: "/",
    selector: "[data-tour='dash-baseline']",
    description:
      "Data referensi DLH & SIPSN (12 TPS3R, Super Depo Sutorejo, 670 Bank Sampah unit, dan BSIS) — terpisah dari data batch aktif.",
  },
  {
    id: "dash-export",
    stepNumber: 5,
    moduleLabel: "Dashboard",
    actionTag: "Klik tombol aksi",
    title: "Ekspor Laporan & Mulai Input",
    shortLabel: "Dashboard · Ekspor",
    route: "/",
    navHref: "/",
    selector: "[data-tour='dash-export']",
    description:
      "Unduh laporan dalam format CSV atau PDF di sini, atau klik \"+ Input Batch\" untuk langsung mencatat material baru.",
  },

  // Input Batch & QR
  {
    id: "input-unit",
    stepNumber: 6,
    moduleLabel: "Input Batch",
    actionTag: "Pilih dropdown",
    title: "Pilih Unit Pengumpul",
    shortLabel: "Input · Unit TPS3R",
    route: "/input-batch",
    navHref: "/input-batch",
    selector: "[data-tour='input-unit']",
    description:
      "Pilih TPS3R atau Bank Sampah asal material. Koordinat lokasi & kontak PIC akan terisi otomatis.",
  },
  {
    id: "input-material",
    stepNumber: 7,
    moduleLabel: "Input Batch",
    actionTag: "Klik pilihan material",
    title: "Pilih Jenis Material",
    shortLabel: "Input · Material",
    route: "/input-batch",
    navHref: "/input-batch",
    selector: "[data-tour='input-material']",
    description:
      "Tekan salah satu jenis material (PET, HDPE, PP, LDPE, atau Kardus/Kertas) untuk menentukan faktor pengurangan emisi.",
  },
  {
    id: "input-grade",
    stepNumber: 8,
    moduleLabel: "Input Batch",
    actionTag: "Klik grade kualitas",
    title: "Tentukan Grade Kebersihan",
    shortLabel: "Input · Grade",
    route: "/input-batch",
    navHref: "/input-batch",
    selector: "[data-tour='input-grade']",
    description:
      "Pilih Grade A (bersih/kering), Grade B (standar industri), atau Grade C (campuran) sesuai hasil pemilahan.",
  },
  {
    id: "input-weight",
    stepNumber: 9,
    moduleLabel: "Input Batch",
    actionTag: "Isi angka berat",
    title: "Masukkan Berat Bersih (kg)",
    shortLabel: "Input · Berat kg",
    route: "/input-batch",
    navHref: "/input-batch",
    selector: "[data-tour='input-weight']",
    description:
      "Ketik berat batch dalam kilogram atau klik tombol cepat (200 / 350 / 500 kg). Estimasi reduksi CO2e ikut terhitung otomatis.",
  },
  {
    id: "input-submit",
    stepNumber: 10,
    moduleLabel: "Input Batch",
    actionTag: "Klik untuk terbitkan",
    title: "Terbitkan Batch & QR Passport",
    shortLabel: "Input · Terbitkan QR",
    route: "/input-batch",
    navHref: "/input-batch",
    selector: "[data-tour='input-submit']",
    description:
      "Klik tombol hijau ini untuk menyimpan batch, menerbitkan QR Code unik, dan membuat Genesis Hash SHA-256 (< 1 detik).",
  },

  // Traceability & Audit
  {
    id: "passport-switcher",
    stepNumber: 11,
    moduleLabel: "Traceability",
    actionTag: "Pilih dropdown",
    title: "Ganti Paspor Batch",
    shortLabel: "Audit · Pilih Batch",
    route: "/passport/B2026-001",
    navHref: "/passport",
    selector: "[data-tour='passport-switcher']",
    description:
      "Gunakan menu ini kapan saja untuk berpindah dan memeriksa paspor batch material lain.",
  },
  {
    id: "passport-verify",
    stepNumber: 12,
    moduleLabel: "Traceability",
    actionTag: "Klik tombol hijau",
    title: "Verifikasi Integritas Rantai",
    shortLabel: "Audit · Verifikasi",
    route: "/passport/B2026-001",
    navHref: "/passport",
    selector: "[data-tour='passport-verify']",
    description:
      "Tekan tombol ini untuk menghitung ulang seluruh hash SHA-256 langsung di browser lewat Web Crypto API.",
  },
  {
    id: "passport-tamper",
    stepNumber: 13,
    moduleLabel: "Traceability",
    actionTag: "Klik untuk uji coba",
    title: "Simulasikan Tamper / Pulihkan",
    shortLabel: "Audit · Uji Tamper",
    route: "/passport/B2026-001",
    navHref: "/passport",
    selector: "[data-tour='passport-tamper']",
    fallbackSelector: "[data-tour='passport-verify']",
    description:
      "Klik tombol ini untuk mengubah 1 karakter data tanpa memperbarui hash dan lihat sistem langsung mendeteksi manipulasi — lalu pulihkan lagi.",
  },
  {
    id: "passport-stepper",
    stepNumber: 14,
    moduleLabel: "Traceability",
    actionTag: "Lihat progres",
    title: "Timeline 5 Status Rantai Pasok",
    shortLabel: "Audit · 5 Status",
    route: "/passport/B2026-001",
    navHref: "/passport",
    selector: "[data-tour='passport-stepper']",
    description:
      "Pantau posisi batch dari Terkumpul, Terpilah, Terverifikasi, Dikirim, hingga Diterima Industri beserta aktor pencatatnya.",
  },

  // Smart Matching B2B
  {
    id: "matching-demands",
    stepNumber: 15,
    moduleLabel: "Smart Matching",
    actionTag: "Klik kartu pembeli",
    title: "Pilih Kebutuhan Industri",
    shortLabel: "Matching · Pembeli",
    route: "/matching",
    navHref: "/matching",
    selector: "[data-tour='matching-demands']",
    description:
      "Pilih permintaan pembeli (mis. PT Siklus Karya Global / Robries) untuk melihat daftar kandidat batch TPS3R dengan skor 0–100.",
  },
  {
    id: "matching-agg",
    stepNumber: 16,
    moduleLabel: "Smart Matching",
    actionTag: "Klik untuk konfirmasi",
    title: "Konfirmasi Agregasi Multi-TPS3R",
    shortLabel: "Matching · Agregasi",
    route: "/matching",
    navHref: "/matching",
    selector: "[data-tour='matching-agg']",
    fallbackSelector: "[data-tour='matching-demands']",
    description:
      "Jika tersedia rekomendasi penggabungan batch, klik tombol ini untuk langsung mengonfirmasi seluruh transaksi agregasi.",
  },
  {
    id: "matching-map",
    stepNumber: 17,
    moduleLabel: "Smart Matching",
    actionTag: "Lihat jarak",
    title: "Peta Jarak Garis Lurus (Haversine)",
    shortLabel: "Matching · Peta Jarak",
    route: "/matching",
    navHref: "/matching",
    selector: "[data-tour='matching-map']",
    fallbackSelector: "[data-tour='matching-demands']",
    description:
      "Garis hijau solid menandai TPS3R rekomendasi agregasi beserta jarak garis lurus (km) menuju lokasi pembeli industri.",
  },
];

interface TargetRect {
  top: number;
  left: number;
  width: number;
  height: number;
}

interface GuidedTourProps {
  open: boolean;
  stepIndex: number;
  visitedIds: string[];
  onStepChange: (index: number) => void;
  onClose: () => void;
}

const SPOTLIGHT_PAD = 8;

function findTarget(step: GuideStep): HTMLElement | null {
  const primary = document.querySelector<HTMLElement>(step.selector);
  if (primary) return primary;
  if (step.fallbackSelector) {
    return document.querySelector<HTMLElement>(step.fallbackSelector);
  }
  return null;
}

export function GuidedTour({
  open,
  stepIndex,
  visitedIds,
  onStepChange,
  onClose,
}: GuidedTourProps) {
  const router = useRouter();
  const pathname = usePathname();
  const [showList, setShowList] = useState(false);
  // rect = last known target position (kept while the next target loads, so the popover stays put)
  const [rect, setRect] = useState<TargetRect | null>(null);
  const [hasTarget, setHasTarget] = useState(false);
  // glide = animate the spotlight only right after a step change, never while tracking scroll
  // glideKey !== settledKey while a step change is animating; the timer below marks it settled
  const [settledKey, setSettledKey] = useState<string | null>(null);
  const [viewport, setViewport] = useState(() =>
    typeof window === "undefined"
      ? { width: 1440, height: 900 }
      : { width: window.innerWidth, height: window.innerHeight }
  );

  const step = GUIDE_STEPS[stepIndex] ?? GUIDE_STEPS[0];
  const isFirst = stepIndex === 0;
  const isLast = stepIndex === GUIDE_STEPS.length - 1;
  const progressPct = Math.round(((stepIndex + 1) / GUIDE_STEPS.length) * 100);
  const glideKey = `${step.id}|${pathname}`;
  const glide = settledKey !== glideKey;

  const measureCurrentTarget = useCallback((el: HTMLElement | null) => {
    setViewport({ width: window.innerWidth, height: window.innerHeight });
    if (!el) {
      setHasTarget(false);
      return;
    }
    const r = el.getBoundingClientRect();
    if (r.width === 0 && r.height === 0) {
      setHasTarget(false);
      return;
    }
    setHasTarget(true);
    setRect({
      top: r.top,
      left: r.left,
      width: r.width,
      height: r.height,
    });
  }, []);

  // Keyboard shortcuts: Escape closes, ArrowLeft/Right navigates
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  // Locate target element, scroll smoothly into view, and track its rect live
  useEffect(() => {
    if (!open) return;

    let activeEl: HTMLElement | null = null;
    let cancelled = false;
    let scrolled = false;
    let pollTimer: number | null = null;
    const glideTimer = window.setTimeout(() => setSettledKey(`${step.id}|${pathname}`), 380);

    const syncRect = () => {
      if (cancelled) return;
      if (!activeEl || !document.body.contains(activeEl)) {
        activeEl = findTarget(step);
      }
      measureCurrentTarget(activeEl);
    };

    const locateAndFocus = () => {
      if (cancelled) return;
      const el = findTarget(step);
      if (!el) {
        setHasTarget(false);
        pollTimer = window.setTimeout(locateAndFocus, 150);
        return;
      }
      activeEl = el;
      if (!scrolled) {
        scrolled = true;
        const r = el.getBoundingClientRect();
        const needsScroll =
          r.top < 72 || r.bottom > window.innerHeight - 120 || r.height > window.innerHeight * 0.65;
        if (needsScroll) {
          // Jump instantly so the spotlight can glide to the final position
          // (a smooth scroll would make the animated frame trail behind the element)
          el.scrollIntoView({
            behavior: "auto",
            block: r.height > window.innerHeight * 0.55 ? "start" : "center",
          });
        }
      }
      syncRect();
    };

    locateAndFocus();

    window.addEventListener("scroll", syncRect, true);
    window.addEventListener("resize", syncRect);

    return () => {
      cancelled = true;
      if (pollTimer !== null) window.clearTimeout(pollTimer);
      window.clearTimeout(glideTimer);
      window.removeEventListener("scroll", syncRect, true);
      window.removeEventListener("resize", syncRect);
    };
  }, [open, step, pathname, measureCurrentTarget]);

  if (!open) return null;

  function goToStep(nextIndex: number) {
    const target = GUIDE_STEPS[nextIndex];
    if (!target) return;
    setShowList(false);
    onStepChange(nextIndex);
    if (pathname !== target.route) {
      router.push(target.route);
    }
  }

  // Spotlight cutout bounds clamped inside viewport
  const hole = rect
    ? {
        top: Math.max(0, rect.top - SPOTLIGHT_PAD),
        left: Math.max(0, rect.left - SPOTLIGHT_PAD),
        right: Math.min(viewport.width, rect.left + rect.width + SPOTLIGHT_PAD),
        bottom: Math.min(viewport.height, rect.top + rect.height + SPOTLIGHT_PAD),
      }
    : null;
  const holeW = hole ? Math.max(0, hole.right - hole.left) : 0;
  const holeH = hole ? Math.max(0, hole.bottom - hole.top) : 0;

  // Spotlight geometry: the live target, or collapsed to the center while the next target loads
  const spot =
    hasTarget && hole
      ? { top: hole.top, left: hole.left, width: holeW, height: holeH }
      : { top: viewport.height / 2, left: viewport.width / 2, width: 0, height: 0 };
  const spotVisible = hasTarget && hole !== null;

  // Smart popover placement so it never clips off-screen or covers small buttons
  const popoverW = Math.min(340, viewport.width - 24);
  const estimatedH = showList ? 340 : 215;
  let popoverTop = viewport.height - estimatedH - 20;
  let popoverLeft = Math.max(12, (viewport.width - popoverW) / 2);

  if (hole && viewport.width >= 640) {
    const spaceBelow = viewport.height - hole.bottom;
    const spaceAbove = hole.top;
    const spaceRight = viewport.width - hole.right;
    const spaceLeft = hole.left;

    if (spaceBelow >= estimatedH + 18) {
      popoverTop = hole.bottom + 14;
      popoverLeft = Math.min(
        Math.max(12, hole.left),
        viewport.width - popoverW - 12
      );
    } else if (spaceAbove >= estimatedH + 18) {
      popoverTop = hole.top - estimatedH - 14;
      popoverLeft = Math.min(
        Math.max(12, hole.left),
        viewport.width - popoverW - 12
      );
    } else if (spaceRight >= popoverW + 24) {
      popoverLeft = hole.right + 14;
      popoverTop = Math.min(
        Math.max(16, hole.top),
        viewport.height - estimatedH - 16
      );
    } else if (spaceLeft >= popoverW + 24) {
      popoverLeft = hole.left - popoverW - 14;
      popoverTop = Math.min(
        Math.max(16, hole.top),
        viewport.height - estimatedH - 16
      );
    } else {
      // Target is very large; pin cleanly bottom-right inside viewport
      popoverTop = Math.max(16, viewport.height - estimatedH - 18);
      popoverLeft = Math.max(12, viewport.width - popoverW - 20);
    }
  } else if (viewport.width < 640) {
    // On mobile, put card at top if target is in lower half, else bottom
    if (hole && hole.top > viewport.height * 0.48) {
      popoverTop = 12;
    } else {
      popoverTop = Math.max(12, viewport.height - estimatedH - 12);
    }
    popoverLeft = 12;
  }

  return (
    <div
      className="fixed inset-0 z-[55] pointer-events-none"
      aria-live="polite"
    >
      {/* Invisible click blockers around the target (the hole stays clickable); no animation */}
      {spotVisible ? (
        <>
          <div className="fixed left-0 right-0 top-0 pointer-events-auto" style={{ height: spot.top }} />
          <div
            className="fixed left-0 right-0 bottom-0 pointer-events-auto"
            style={{ top: spot.top + spot.height }}
          />
          <div
            className="fixed left-0 pointer-events-auto"
            style={{ top: spot.top, width: spot.left, height: spot.height }}
          />
          <div
            className="fixed right-0 pointer-events-auto"
            style={{ top: spot.top, left: spot.left + spot.width, height: spot.height }}
          />
        </>
      ) : (
        <div className="fixed inset-0 pointer-events-auto" />
      )}

      {/* Spotlight: one element; its huge box-shadow is the dim backdrop, so there are no seams */}
      <div
        className={`fixed left-0 top-0 rounded-[12px] border-2 pointer-events-none will-change-transform ${
          glide
            ? "motion-safe:transition-[transform,width,height,border-color,box-shadow] motion-safe:duration-[360ms] motion-safe:ease-[cubic-bezier(0.22,1,0.36,1)]"
            : ""
        }`}
        style={{
          transform: `translate3d(${spot.left}px, ${spot.top}px, 0)`,
          width: spot.width,
          height: spot.height,
          borderColor: spotVisible ? "#22c55e" : "transparent",
          boxShadow: spotVisible
            ? "0 0 0 4px rgba(34, 197, 94, 0.25), 0 0 24px rgba(21, 128, 61, 0.25), 0 0 0 200vmax rgba(13, 22, 17, 0.55)"
            : "0 0 0 4px rgba(34, 197, 94, 0), 0 0 24px rgba(21, 128, 61, 0), 0 0 0 200vmax rgba(13, 22, 17, 0.55)",
        }}
      />

      {/* Anchored Popover Card */}
      <aside
        aria-label="Panduan Interaktif SIKLUS-TRACE"
        style={{
          top: popoverTop,
          left: popoverLeft,
          width: popoverW,
        }}
        className={`fixed z-[58] pointer-events-auto rounded-[14px] border border-primary/30 bg-surface shadow-2xl overflow-hidden ${
          glide
            ? "motion-safe:transition-[top,left] motion-safe:duration-[360ms] motion-safe:ease-[cubic-bezier(0.22,1,0.36,1)]"
            : ""
        }`}
      >
        {/* Progress bar */}
        <div className="h-1 w-full bg-primary-soft">
          <div
            className="h-full bg-primary transition-all duration-300"
            style={{ width: `${progressPct}%` }}
          />
        </div>

        {/* Header */}
        <div className="flex items-center justify-between gap-2 px-3.5 py-2.5 border-b border-border-subtle">
          <div className="flex items-center gap-2 min-w-0">
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-[6px] bg-primary text-white">
              <Compass className="h-3.5 w-3.5" strokeWidth={2.2} />
            </span>
            <span className="truncate text-[11px] font-semibold uppercase tracking-[0.04em] text-primary-ink">
              {step.moduleLabel} · {step.stepNumber}/{GUIDE_STEPS.length}
            </span>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => setShowList((prev) => !prev)}
              aria-label="Lihat daftar langkah panduan"
              title="Daftar semua langkah"
              className={`modern-focus flex h-7 w-7 items-center justify-center rounded-[7px] transition-colors cursor-pointer ${
                showList
                  ? "bg-primary-soft text-primary-ink"
                  : "text-text-secondary hover:bg-hover hover:text-text-primary"
              }`}
            >
              <ListChecks className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup panduan"
              title="Tutup (Esc)"
              className="modern-focus flex h-7 w-7 items-center justify-center rounded-[7px] text-text-secondary hover:bg-hover hover:text-text-primary cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {showList ? (
          <div className="p-2.5 space-y-1 max-h-[260px] overflow-y-auto">
            {GUIDE_STEPS.map((item, idx) => {
              const active = idx === stepIndex;
              const visited = visitedIds.includes(item.id);
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => goToStep(idx)}
                  className={`modern-focus flex w-full items-center gap-2 rounded-[8px] px-2.5 py-1.5 text-left text-[12px] transition-colors cursor-pointer ${
                    active
                      ? "bg-primary-soft font-semibold text-primary-ink"
                      : "text-text-primary hover:bg-hover"
                  }`}
                >
                  <span
                    className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[10px] font-bold ${
                      active
                        ? "bg-primary text-white"
                        : visited
                          ? "bg-primary-soft text-primary-ink"
                          : "bg-muted text-text-secondary"
                    }`}
                  >
                    {visited && !active ? (
                      <Check className="h-3 w-3" strokeWidth={2.5} />
                    ) : (
                      item.stepNumber
                    )}
                  </span>
                  <span className="flex-1 truncate">{item.shortLabel}</span>
                </button>
              );
            })}
          </div>
        ) : (
          <div className="p-3.5 space-y-2.5">
            <div className="space-y-1">
              <span className="inline-block rounded-full bg-primary-soft px-2 py-0.5 text-[10.5px] font-semibold text-primary-ink">
                {step.actionTag}
              </span>
              <h2 className="text-[14.5px] font-bold leading-snug text-text-primary">
                {step.title}
              </h2>
              <p className="text-[12.5px] leading-relaxed text-text-secondary">
                {step.description}
              </p>
            </div>

            <div className="flex items-center justify-between gap-2 border-t border-border-subtle pt-2.5">
              <button
                type="button"
                disabled={isFirst}
                onClick={() => goToStep(stepIndex - 1)}
                className="modern-focus inline-flex h-8 items-center gap-1 rounded-[7px] border border-border-input bg-surface px-2.5 text-[12px] font-medium text-text-primary hover:bg-hover disabled:opacity-40 cursor-pointer"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Kembali
              </button>

              <span className="text-[11px] tabular-nums text-text-secondary">
                {step.stepNumber} dari {GUIDE_STEPS.length}
              </span>

              {isLast ? (
                <button
                  type="button"
                  onClick={onClose}
                  className="modern-focus inline-flex h-8 items-center gap-1 rounded-[7px] bg-primary px-3 text-[12px] font-medium text-white hover:bg-primary-hover cursor-pointer"
                >
                  Selesai
                  <Check className="h-3.5 w-3.5" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => goToStep(stepIndex + 1)}
                  className="modern-focus inline-flex h-8 items-center gap-1 rounded-[7px] bg-primary px-3 text-[12px] font-medium text-white hover:bg-primary-hover cursor-pointer"
                >
                  Lanjut
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>
        )}
      </aside>
    </div>
  );
}
