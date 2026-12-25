import { NextResponse } from "next/server";
import { resetSeedData } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function POST() {
  try {
    await resetSeedData();
    return NextResponse.json({
      ok: true,
      message: "Data seed awal (B2026-001 s.d. B2026-005 & 2 kebutuhan industri) berhasil dipulihkan.",
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Gagal mereset data seed.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
