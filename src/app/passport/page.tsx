import { PassportAuditClient } from "@/components/PassportAuditClient";
import { loadPassportPageData } from "@/lib/passport-loader";

export const dynamic = "force-dynamic";

export default async function PassportIndexPage() {
  const initialData = await loadPassportPageData("B2026-001");
  if (!initialData) {
    return (
      <div className="p-8 bg-white border border-[#D3D9D3] rounded-sm text-sm text-[#3E4A43]">
        Belum ada batch material terdaftar. Tambahkan batch baru melalui menu Input Batch.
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
