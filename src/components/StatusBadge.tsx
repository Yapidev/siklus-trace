import type { BatchStatus, MaterialGrade } from "@/lib/types";

const STATUS_STYLES: Record<BatchStatus, string> = {
  Terkumpul: "bg-muted text-text-secondary",
  Terpilah: "bg-secondary-soft text-secondary-ink",
  Terverifikasi: "bg-primary-soft text-primary-ink",
  Dikirim: "bg-warning-soft text-warning-ink",
  "Diterima Industri": "bg-primary text-white",
};

export function StatusBadge({ status }: { status: BatchStatus }) {
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 text-[11.5px] leading-5 font-medium rounded-[6px] whitespace-nowrap ${STATUS_STYLES[status] ?? "bg-muted text-text-secondary"}`}
    >
      {status}
    </span>
  );
}

export function GradeBadge({ grade }: { grade: MaterialGrade }) {
  return (
    <span className="inline-flex items-center justify-center px-2 py-0.5 text-[11.5px] font-semibold rounded-[6px] bg-muted text-text-primary">
      Grade {grade}
    </span>
  );
}
