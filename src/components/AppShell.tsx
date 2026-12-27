"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import React, { useState, useSyncExternalStore } from "react";
import {
  Compass,
  GitCompareArrows,
  LayoutDashboard,
  Leaf,
  Menu,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  QrCode,
  RotateCcw,
  ShieldCheck,
  Sun,
  X,
} from "lucide-react";
import { Toaster, toast } from "sonner";
import { GUIDE_STEPS, GuidedTour } from "./GuidedTour";
import { ConfirmDialog } from "./ui/confirm-dialog";

interface NavItem {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
  match: (path: string) => boolean;
}

interface NavGroup {
  heading: string;
  items: NavItem[];
}

const NAV_GROUPS: NavGroup[] = [
  {
    heading: "Utama",
    items: [
      {
        href: "/",
        label: "Dashboard",
        icon: LayoutDashboard,
        match: (path) => path === "/",
      },
      {
        href: "/input-batch",
        label: "Input Batch & QR",
        icon: QrCode,
        match: (path) => path.startsWith("/input-batch"),
      },
    ],
  },
  {
    heading: "Audit & B2B",
    items: [
      {
        href: "/passport",
        label: "Traceability & Audit",
        icon: ShieldCheck,
        match: (path) => path.startsWith("/passport"),
      },
      {
        href: "/matching",
        label: "Smart Matching B2B",
        icon: GitCompareArrows,
        match: (path) => path.startsWith("/matching"),
      },
    ],
  },
];

const emptySubscribe = () => () => {};

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [themeTick, setThemeTick] = useState(0);
  const darkMode = useSyncExternalStore(
    emptySubscribe,
    () => {
      void themeTick;
      const saved = window.localStorage.getItem("siklus-theme");
      const isDark = saved === "dark";
      document.documentElement.classList.toggle("dark", isDark);
      return isDark;
    },
    () => false
  );
  const [confirmReset, setConfirmReset] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);
  const [guideStepIndex, setGuideStepIndex] = useState(0);
  const [visitedGuideIds, setVisitedGuideIds] = useState<string[]>(["dashboard"]);
  const [tooltip, setTooltip] = useState<{
    label: string;
    top: number;
    left: number;
  } | null>(null);

  function openGuide() {
    setGuideOpen(true);
    setMobileOpen(false);
    hideTooltip();
    const matchIndex = GUIDE_STEPS.findIndex((s) =>
      s.navHref === "/" ? pathname === "/" : pathname.startsWith(s.navHref)
    );
    const startIdx = matchIndex >= 0 ? matchIndex : 0;
    setGuideStepIndex(startIdx);
    const startId = GUIDE_STEPS[startIdx]?.id;
    if (startId) {
      setVisitedGuideIds((prev) =>
        prev.includes(startId) ? prev : [...prev, startId]
      );
    }
  }

  function handleGuideStepChange(nextIndex: number) {
    setGuideStepIndex(nextIndex);
    const id = GUIDE_STEPS[nextIndex]?.id;
    if (id) {
      setVisitedGuideIds((prev) => (prev.includes(id) ? prev : [...prev, id]));
    }
  }

  const activeGuideHref = guideOpen
    ? GUIDE_STEPS[guideStepIndex]?.navHref ?? null
    : null;

  function toggleTheme() {
    const next = !darkMode;
    document.documentElement.classList.toggle("dark", next);
    window.localStorage.setItem("siklus-theme", next ? "dark" : "light");
    setThemeTick((t) => t + 1);
  }

  function showTooltip(
    e: React.MouseEvent<HTMLElement> | React.FocusEvent<HTMLElement>,
    label: string
  ) {
    if (!sidebarCollapsed) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const rawTop = rect.top + rect.height / 2;
    const clampedTop = Math.min(Math.max(rawTop, 36), window.innerHeight - 36);
    setTooltip({
      label,
      top: clampedTop,
      left: rect.right + 12,
    });
  }

  function hideTooltip() {
    setTooltip(null);
  }

  async function handleResetSeed() {
    setResetting(true);
    try {
      const res = await fetch("/api/reset", { method: "POST" });
      if (!res.ok) throw new Error("Gagal mereset data.");
      setConfirmReset(false);
      toast.success("Data awal dipulihkan", {
        description: "5 batch seed (B2026-001 s.d. B2026-005) & 2 kebutuhan industri aktif kembali.",
      });
      router.refresh();
      window.dispatchEvent(
        new CustomEvent("siklus:data-updated", { detail: { reset: true } })
      );
    } catch {
      toast.error("Gagal mereset data seed. Coba ulangi.");
    } finally {
      setResetting(false);
    }
  }

  const sidebarContent = (isMobile = false) => {
    const collapsed = sidebarCollapsed && !isMobile;

    return (
      <div className="flex h-full flex-col bg-surface">
        {/* Sidebar Brand + Collapse/Expand Toggle */}
        <div
          className={`flex h-[64px] shrink-0 items-center border-b border-border-subtle ${
            collapsed ? "justify-center px-2" : "justify-between px-4"
          }`}
        >
          {!collapsed ? (
            <Link
              href="/"
              className="flex items-center gap-2.5 overflow-hidden"
              onClick={() => isMobile && setMobileOpen(false)}
            >
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[8px] bg-primary text-white">
                <Leaf className="h-[17px] w-[17px]" strokeWidth={2} />
              </span>
              <span className="text-[15.5px] font-bold tracking-[-0.02em] text-text-primary whitespace-nowrap">
                SIKLUS-TRACE
              </span>
            </Link>
          ) : null}

          {isMobile ? (
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              className="modern-focus flex h-8 w-8 items-center justify-center rounded-[8px] text-text-secondary hover:bg-hover hover:text-text-primary cursor-pointer"
              aria-label="Tutup menu"
            >
              <X className="h-5 w-5" />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                hideTooltip();
                setSidebarCollapsed((prev) => !prev);
              }}
              onMouseEnter={(e) =>
                collapsed && showTooltip(e, "Lebarkan sidebar")
              }
              onMouseLeave={hideTooltip}
              onFocus={(e) => collapsed && showTooltip(e, "Lebarkan sidebar")}
              onBlur={hideTooltip}
              aria-label={collapsed ? "Lebarkan sidebar" : "Ciutkan sidebar"}
              title={collapsed ? "Lebarkan sidebar" : "Ciutkan sidebar"}
              className="modern-focus flex h-8 w-8 shrink-0 items-center justify-center rounded-[8px] text-text-secondary hover:bg-hover hover:text-text-primary cursor-pointer"
            >
              {collapsed ? (
                <PanelLeftOpen className="h-[18px] w-[18px]" strokeWidth={1.85} />
              ) : (
                <PanelLeftClose className="h-[18px] w-[18px]" strokeWidth={1.85} />
              )}
            </button>
          )}
        </div>

        {/* Navigation */}
        <nav onScroll={hideTooltip} className="flex-1 overflow-y-auto px-3 py-3">
          {NAV_GROUPS.map((group) => (
            <div key={group.heading} className="mt-4 first:mt-1">
              {!collapsed && (
                <div className="mb-1.5 px-3 text-[11px] leading-4 font-semibold tracking-[0.05em] text-text-secondary uppercase">
                  {group.heading}
                </div>
              )}
              <ul className="space-y-1">
                {group.items.map((item) => {
                  const active = item.match(pathname);
                  const isGuideTarget = activeGuideHref === item.href;
                  const Icon = item.icon;
                  return (
                    <li key={item.href}>
                      <Link
                        href={item.href}
                        onClick={() => {
                          hideTooltip();
                          if (isMobile) setMobileOpen(false);
                        }}
                        onMouseEnter={(e) =>
                          !isMobile && showTooltip(e, item.label)
                        }
                        onMouseLeave={hideTooltip}
                        onFocus={(e) => !isMobile && showTooltip(e, item.label)}
                        onBlur={hideTooltip}
                        aria-label={collapsed ? item.label : undefined}
                        className={`modern-focus relative flex min-h-[42px] items-center rounded-[8px] px-3 text-[13.5px] font-medium transition-colors ${
                          collapsed ? "justify-center px-0" : "gap-3"
                        } ${
                          active
                            ? "bg-primary text-white"
                            : "text-text-primary hover:bg-hover hover:text-primary-ink"
                        } ${
                          isGuideTarget
                            ? "ring-2 ring-primary ring-offset-2 ring-offset-surface"
                            : ""
                        }`}
                      >
                        <Icon
                          className={`h-[18px] w-[18px] shrink-0 ${
                            active ? "text-white" : "text-text-secondary"
                          }`}
                          strokeWidth={1.85}
                        />
                        {!collapsed && (
                          <span className="flex-1 truncate">{item.label}</span>
                        )}
                        {!collapsed && isGuideTarget ? (
                          <span
                            className={`rounded-full px-1.5 py-0.5 text-[10px] font-semibold ${
                              active
                                ? "bg-white/20 text-white"
                                : "bg-primary-soft text-primary-ink"
                            }`}
                          >
                            {GUIDE_STEPS[guideStepIndex]?.stepNumber}
                          </span>
                        ) : null}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </nav>

        {/* Sidebar Footer: Guide + Theme Switcher + Seed Reset */}
        <div className="shrink-0 border-t border-border-subtle p-3 space-y-2">
          {!collapsed ? (
            <>
              <button
                type="button"
                onClick={openGuide}
                className={`modern-focus flex h-9 w-full items-center gap-2.5 rounded-[8px] px-3 text-[12.5px] font-medium transition-colors cursor-pointer ${
                  guideOpen
                    ? "bg-primary-soft text-primary-ink"
                    : "text-primary-ink bg-primary-soft/65 hover:bg-primary-soft"
                }`}
              >
                <Compass className="h-4 w-4 shrink-0" strokeWidth={1.95} />
                <span>Panduan Penggunaan</span>
              </button>

              <button
                type="button"
                onClick={toggleTheme}
                className="modern-focus flex h-9 w-full items-center justify-between rounded-[8px] px-3 text-[12.5px] font-medium text-text-primary hover:bg-hover transition-colors cursor-pointer"
              >
                <span className="flex items-center gap-2.5">
                  {darkMode ? (
                    <Sun
                      className="h-4 w-4 text-text-secondary"
                      strokeWidth={1.85}
                    />
                  ) : (
                    <Moon
                      className="h-4 w-4 text-text-secondary"
                      strokeWidth={1.85}
                    />
                  )}
                  <span>{darkMode ? "Mode Terang" : "Mode Gelap"}</span>
                </span>
                <span className="text-[11.5px] text-text-secondary">
                  {darkMode ? "Dark" : "Light"}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setConfirmReset(true)}
                className="modern-focus flex h-9 w-full items-center gap-2.5 rounded-[8px] px-3 text-[12.5px] font-medium text-text-secondary hover:bg-hover hover:text-text-primary transition-colors cursor-pointer"
              >
                <RotateCcw className="h-4 w-4 shrink-0" strokeWidth={1.85} />
                <span>Reset Data Seed</span>
              </button>
            </>
          ) : (
            <div className="flex flex-col items-center gap-1.5">
              <button
                type="button"
                onClick={openGuide}
                onMouseEnter={(e) => showTooltip(e, "Panduan Penggunaan")}
                onMouseLeave={hideTooltip}
                onFocus={(e) => showTooltip(e, "Panduan Penggunaan")}
                onBlur={hideTooltip}
                aria-label="Panduan Penggunaan"
                className={`modern-focus flex h-9 w-9 items-center justify-center rounded-[8px] transition-colors cursor-pointer ${
                  guideOpen
                    ? "bg-primary text-white"
                    : "bg-primary-soft text-primary-ink hover:brightness-95"
                }`}
              >
                <Compass className="h-[18px] w-[18px]" strokeWidth={1.95} />
              </button>

              <button
                type="button"
                onClick={toggleTheme}
                onMouseEnter={(e) =>
                  showTooltip(e, darkMode ? "Mode Terang" : "Mode Gelap")
                }
                onMouseLeave={hideTooltip}
                onFocus={(e) =>
                  showTooltip(e, darkMode ? "Mode Terang" : "Mode Gelap")
                }
                onBlur={hideTooltip}
                aria-label={darkMode ? "Mode Terang" : "Mode Gelap"}
                className="modern-focus flex h-9 w-9 items-center justify-center rounded-[8px] text-text-secondary hover:bg-hover hover:text-text-primary cursor-pointer"
              >
                {darkMode ? (
                  <Sun className="h-[18px] w-[18px]" strokeWidth={1.85} />
                ) : (
                  <Moon className="h-[18px] w-[18px]" strokeWidth={1.85} />
                )}
              </button>

              <button
                type="button"
                onClick={() => {
                  hideTooltip();
                  setConfirmReset(true);
                }}
                onMouseEnter={(e) => showTooltip(e, "Reset Data Seed")}
                onMouseLeave={hideTooltip}
                onFocus={(e) => showTooltip(e, "Reset Data Seed")}
                onBlur={hideTooltip}
                aria-label="Reset Data Seed"
                className="modern-focus flex h-9 w-9 items-center justify-center rounded-[8px] text-text-secondary hover:bg-hover hover:text-text-primary cursor-pointer"
              >
                <RotateCcw className="h-[17px] w-[17px]" strokeWidth={1.85} />
              </button>
            </div>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-canvas">
      {/* Desktop Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-30 hidden transition-[width] duration-200 lg:block ${
          sidebarCollapsed ? "w-[74px]" : "w-[256px]"
        }`}
        style={{ boxShadow: "var(--sidebar-shadow)" }}
      >
        {sidebarContent(false)}
      </aside>

      {/* Mobile Drawer Sidebar */}
      {mobileOpen ? (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div
            className="absolute inset-0 bg-[#101713]/45 backdrop-blur-[1px]"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="absolute inset-y-0 left-0 w-[256px] max-w-[85vw] shadow-xl">
            {sidebarContent(true)}
          </aside>
        </div>
      ) : null}

      {/* Main Content Shell (No Desktop Topbar) */}
      <div
        className={`flex min-h-screen flex-col transition-[padding-left] duration-200 ${
          sidebarCollapsed ? "lg:pl-[74px]" : "lg:pl-[256px]"
        }`}
      >
        {/* Compact Mobile Menu Bar Only (< lg) */}
        <div className="sticky top-0 z-20 flex h-14 items-center justify-between border-b border-border-subtle bg-surface/95 px-4 backdrop-blur-sm lg:hidden">
          <Link href="/" className="flex items-center gap-2">
            <span className="flex h-7 w-7 items-center justify-center rounded-[7px] bg-primary text-white">
              <Leaf className="h-4 w-4" strokeWidth={2} />
            </span>
            <span className="text-[14.5px] font-bold tracking-[-0.02em] text-text-primary">
              SIKLUS-TRACE
            </span>
          </Link>

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={openGuide}
              aria-label="Buka panduan penggunaan"
              className="modern-focus inline-flex h-9 items-center gap-1.5 rounded-[8px] bg-primary-soft px-2.5 text-[12px] font-semibold text-primary-ink hover:brightness-95 cursor-pointer"
            >
              <Compass className="h-4 w-4" strokeWidth={2} />
              <span>Panduan</span>
            </button>

            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Buka menu navigasi"
              className="modern-focus flex h-9 w-9 items-center justify-center rounded-[8px] text-text-primary hover:bg-hover cursor-pointer"
            >
              <Menu className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Workspace */}
        <main className="mx-auto w-full max-w-[1380px] flex-1 p-4 sm:p-6 lg:py-7">
          {children}
        </main>
      </div>

      {/* Collapsed Sidebar Tooltip */}
      {tooltip ? (
        <div
          role="tooltip"
          style={{ top: tooltip.top, left: tooltip.left }}
          className="pointer-events-none fixed z-[60] hidden -translate-y-1/2 rounded-[6px] bg-text-primary px-2.5 py-1.5 text-[12px] font-medium text-canvas shadow-md lg:block whitespace-nowrap"
        >
          {tooltip.label}
        </div>
      ) : null}

      {/* Global Reset Confirmation Modal */}
      <ConfirmDialog
        open={confirmReset}
        title="Reset Data Seed?"
        description="Seluruh perubahan batch baru, status tambahan, dan transaksi uji akan dikembalikan ke 5 batch awal (B2026-001 s.d. B2026-005) serta 2 kebutuhan industri."
        confirmLabel="Ya, Reset Data"
        cancelLabel="Batal"
        variant="danger"
        busy={resetting}
        onConfirm={handleResetSeed}
        onCancel={() => setConfirmReset(false)}
      />

      {/* Interactive Spotlight Guided Tour */}
      <GuidedTour
        open={guideOpen}
        stepIndex={guideStepIndex}
        visitedIds={visitedGuideIds}
        onStepChange={handleGuideStepChange}
        onClose={() => setGuideOpen(false)}
      />

      {/* Global Toast Notifications */}
      <Toaster
        theme={darkMode ? "dark" : "light"}
        position="bottom-right"
        richColors
        closeButton
        toastOptions={{
          style: {
            fontFamily: "var(--font-plus-jakarta), sans-serif",
          },
        }}
      />
    </div>
  );
}
