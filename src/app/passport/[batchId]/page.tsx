import Link from "next/link";
import { PassportAuditClient } from "@/components/PassportAuditClient";
import { loadPassportPageData } from "@/lib/passport-loader";
import { ModernCard } from "@/components/ui/card";

export const dynamic = "force-dynamic";

export default async function PassportDetailPage({
  params,
}: {
  params: Promise<{ batchId: string }>;
}) {
  const { batchId } = await params;
  const initialData = await loadPassportPageData(decodeURIComponent(batchId));

  if (!initialData) {
    return (
      <ModernCard className="max-w-xl space-y-3">
        <h1 className="text-heading font-bold text-text-primary">Paspor batch tidak ditemukan</h1>
        <p className="text-body text-text-secondary">
          Tidak ada batch dengan ID{" "}
          <code className="rounded-[4px] bg-muted px-1.5 py-0.5 font-mono text-caption font-semibold text-text-primary">
            {batchId}
          </code>
          . Periksa kembali ID pada label QR, atau buka daftar paspor yang tersedia.
        </p>
        <Link
          href="/passport"
          className="modern-focus inline-flex h-9 items-center rounded-[8px] bg-primary px-3.5 text-body font-medium text-white hover:bg-primary-hover transition-colors"
        >
          Buka daftar paspor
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
