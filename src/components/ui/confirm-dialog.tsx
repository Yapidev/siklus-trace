"use client";

import { useEffect } from "react";
import { AlertTriangle, X } from "lucide-react";
import { Button } from "./button";

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  variant?: "primary" | "danger";
  busy?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel = "Ya, Lanjutkan",
  cancelLabel = "Batal",
  variant = "primary",
  busy = false,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !busy) {
        onCancel();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, busy, onCancel]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center p-4"
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="confirm-dialog-title"
      aria-describedby="confirm-dialog-desc"
    >
      <div
        className="absolute inset-0 bg-[#101713]/50 backdrop-blur-[2px]"
        onClick={() => !busy && onCancel()}
      />

      <div className="relative z-10 w-full max-w-[420px] rounded-[14px] border border-border-subtle bg-surface p-5 shadow-xl space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <span
              className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] ${
                variant === "danger"
                  ? "bg-error-soft text-error-ink"
                  : "bg-primary-soft text-primary-ink"
              }`}
            >
              <AlertTriangle className="h-4.5 w-4.5" strokeWidth={2} />
            </span>
            <div className="space-y-1">
              <h2
                id="confirm-dialog-title"
                className="text-[15.5px] font-semibold leading-snug text-text-primary"
              >
                {title}
              </h2>
              <p
                id="confirm-dialog-desc"
                className="text-[13px] leading-relaxed text-text-secondary"
              >
                {description}
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={busy}
            onClick={onCancel}
            aria-label="Tutup dialog"
            className="modern-focus flex h-7 w-7 shrink-0 items-center justify-center rounded-[7px] text-text-secondary hover:bg-hover hover:text-text-primary disabled:opacity-40 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-border-subtle pt-3.5">
          <Button
            variant="outline"
            size="md"
            disabled={busy}
            onClick={onCancel}
          >
            {cancelLabel}
          </Button>
          <Button
            variant={variant === "danger" ? "danger-solid" : "primary"}
            size="md"
            disabled={busy}
            onClick={onConfirm}
          >
            {busy ? "Memproses..." : confirmLabel}
          </Button>
        </div>
      </div>
    </div>
  );
}
