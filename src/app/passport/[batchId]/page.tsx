import Link from "next/link";
import { PassportAuditClient } from "@/components/PassportAuditClient";
import { loadPassportPageData } from "@/lib/passport-loader";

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
      <div className="p-8 bg-white border border-[#D3D9D3] rounded-sm space-y-3">
        <h1 className="text-xl font-bold text-[#0C120F]">
          Paspor Batch Tidak Ditemukan
        </h1>
        <p className="text-sm text-[#3E4A43]">
          Batch dengan ID <code className="font-mono font-semibold">{batchId}</code> tidak
          tersedia di basis data.
        </p>
        <Link
          href="/passport"
          className="inline-flex px-4 py-2 text-xs font-semibold bg-[#0F5132] text-white rounded-sm"
        >
          Kembali ke Paspor B2026-001
        </Link>
      </div>
    );
  }

  return (
    <PassportAuditClient
      key={initialData.batch.batch_id}
      initialData={initialData}
    />
  );
}
