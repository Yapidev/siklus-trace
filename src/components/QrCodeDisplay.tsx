"use client";

import { useEffect, useState } from "react";
import QRCode from "qrcode";
import { Download } from "lucide-react";
import { toast } from "sonner";

interface QrCodeDisplayProps {
  value: string;
  batchId: string;
  size?: number;
  showDownload?: boolean;
}

export function QrCodeDisplay({
  value,
  batchId,
  size = 180,
  showDownload = true,
}: QrCodeDisplayProps) {
  const [dataUrl, setDataUrl] = useState<string>("");

  useEffect(() => {
    let active = true;
    QRCode.toDataURL(value, {
      width: size * 2,
      margin: 1,
      errorCorrectionLevel: "M",
      color: {
        dark: "#14532D",
        light: "#FFFFFF",
      },
    })
      .then((url) => {
        if (active) setDataUrl(url);
      })
      .catch(() => {
        if (active) setDataUrl("");
      });
    return () => {
      active = false;
    };
  }, [value, size]);

  function handleDownload() {
    if (!dataUrl) return;
    const link = document.createElement("a");
    link.href = dataUrl;
    link.download = `SIKLUS-TRACE-QR-${batchId}.png`;
    link.click();
    toast.success(`QR Code ${batchId} berhasil diunduh.`);
  }

  return (
    <div className="inline-flex flex-col items-center gap-2.5">
      <div
        className="bg-white border border-border-subtle p-2.5 rounded-[12px] shadow-sm flex items-center justify-center"
        style={{ width: size + 20, height: size + 20 }}
      >
        {dataUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={dataUrl}
            alt={`QR Code Digital Material Passport ${batchId}`}
            width={size}
            height={size}
            loading="lazy"
            decoding="async"
            className="block rounded-[4px]"
          />
        ) : (
          <div
            className="bg-muted motion-safe:animate-pulse rounded-[6px]"
            style={{ width: size, height: size }}
          />
        )}
      </div>

      {showDownload ? (
        <button
          type="button"
          onClick={handleDownload}
          disabled={!dataUrl}
          className="modern-focus inline-flex items-center gap-1.5 h-8 px-3 text-caption font-semibold text-primary-ink bg-primary-soft rounded-[8px] hover:brightness-96 disabled:opacity-40 transition-colors cursor-pointer"
        >
          <Download className="w-3.5 h-3.5" strokeWidth={1.85} />
          Unduh QR PNG
        </button>
      ) : null}
    </div>
  );
}
