/**
 * SIKLUS-TRACE mark (see DESIGN.md, "Logo"): a ring of five segments, one per batch
 * status from Terkumpul to Diterima Industri. The ring is the cycle, the gaps are the
 * separate hash-chain blocks, and the center dot is the batch being traced.
 * Geometry matches src/app/icon.svg; keep both in sync.
 */
const RING_RADIUS = 8.5;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS; // 53.41
const SEGMENT_GAP = 2.4;
const SEGMENT_LENGTH = RING_CIRCUMFERENCE / 5 - SEGMENT_GAP;

export function BrandMark({ size = 32, className = "" }: { size?: number; className?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      aria-hidden="true"
      className={`shrink-0 ${className}`}
    >
      <rect width="32" height="32" rx="8" fill="var(--primary)" />
      <circle
        cx="16"
        cy="16"
        r={RING_RADIUS}
        stroke="#ffffff"
        strokeWidth="3.2"
        strokeDasharray={`${SEGMENT_LENGTH.toFixed(2)} ${SEGMENT_GAP}`}
        transform="rotate(-90 16 16)"
      />
      <circle cx="16" cy="16" r="2.4" fill="#ffffff" />
    </svg>
  );
}
