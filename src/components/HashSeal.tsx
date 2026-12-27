import { Link2 } from "lucide-react";
import { formatShortHash } from "@/lib/crypto";

/**
 * Identity motif (see DESIGN.md): every place that shows a link of the SHA-256 chain
 * renders it the same way, a mono hash fragment with a chain-link glyph.
 * `inverse` is for use on a solid primary background.
 */
export function HashSeal({
  hash,
  tone = "neutral",
  className = "",
}: {
  hash: string | null | undefined;
  tone?: "neutral" | "inverse";
  className?: string;
}) {
  if (!hash) {
    return <span className="font-mono text-caption text-text-secondary">-</span>;
  }

  return (
    <span
      title={hash}
      // relative: keeps the absolutely positioned sr-only label inside table scroll containers
      className={`relative inline-flex items-center gap-1 rounded-[4px] px-1.5 py-0.5 font-mono text-caption whitespace-nowrap ${
        tone === "inverse" ? "bg-black/20 text-white" : "bg-muted text-text-secondary"
      } ${className}`}
    >
      <Link2 className="h-3 w-3 shrink-0" strokeWidth={2} aria-hidden="true" />
      <span className="sr-only">Hash SHA-256 </span>
      {formatShortHash(hash, 6, 4)}
    </span>
  );
}
