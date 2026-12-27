import Link from "next/link";
import { PassportAuditClient } from "@/components/PassportAuditClient";
import { loadPassportPageData } from "@/lib/passport-loader";
import { ModernCard } from "@/components/ui/card";

export const dynamic = "force-dynamic";

export default async function PassportIndexPage() {
  const initialData = await loadPassportPageData("B2026-001");
  if (!initialData) {
    return (
      <ModernCard className="max-w-xl space-y-3">
        <h1 className="text-heading font-bold text-text-primary">Belum ada paspor material</h1>
        <p className="text-body text-text-secondary">
          Paspor terbit otomatis saat batch pertama dicatat. Catat batch dari TPS3R untuk
          membuat genesis event dan QR-nya.
        </p>
        <Link
          href="/input-batch"
          className="modern-focus inline-flex h-9 items-center rounded-[8px] bg-primary px-3.5 text-body font-medium text-white hover:bg-primary-hover transition-colors"
        >
          Catat batch pertama
        </Link>
      </ModernCard>
    );
  }
  return (
    <PassportAuditClient
      key={initialData.batch.batch_id}
      initialData={initialData}
    />
  );
}
