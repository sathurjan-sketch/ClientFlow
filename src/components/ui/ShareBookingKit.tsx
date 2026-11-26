"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Download, MessageCircle } from "lucide-react";
import QRCode from "qrcode";
import { Button, buttonVariants } from "@/components/ui/Button";
import { CopyLinkButton } from "@/components/ui/CopyLinkButton";
import { buildWhatsAppUrl } from "@/lib/sri-lanka";

type ShareBookingKitProps = {
  path: string;
  title?: string;
  filenameSlug?: string;
  compact?: boolean;
};

const emptySubscribe = () => () => {};

export function ShareBookingKit({
  path,
  title = "ClientFlow Booking",
  filenameSlug = "clientflow",
  compact = false,
}: ShareBookingKitProps) {
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  const origin = useSyncExternalStore(
    emptySubscribe,
    () => window.location.origin,
    () => ""
  );
  const fullUrl = origin ? `${origin}${normalizedPath}` : normalizedPath;

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [isDownloading, setIsDownloading] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !origin) {
      return;
    }

    let cancelled = false;
    void QRCode.toCanvas(canvas, fullUrl, {
      width: compact ? 112 : 136,
      margin: 1,
      color: {
        dark: "#0F766E",
        light: "#FFFFFF",
      },
    }).catch(() => {
      if (!cancelled) {
        // Ignore transient canvas render failures
      }
    });

    return () => {
      cancelled = true;
    };
  }, [fullUrl, origin, compact]);

  async function handleDownloadQr() {
    if (!origin) {
      return;
    }

    setIsDownloading(true);
    try {
      const dataUrl = await QRCode.toDataURL(fullUrl, {
        width: 600,
        margin: 2,
        color: {
          dark: "#0F766E",
          light: "#FFFFFF",
        },
      });
      const safeSlug = filenameSlug
        .toLowerCase()
        .replace(/[^a-z0-9-]+/g, "-")
        .replace(/^-+|-+$/g, "") || "clientflow";

      const link = document.createElement("a");
      link.href = dataUrl;
      link.download = `${safeSlug}-booking-qr.png`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } finally {
      setIsDownloading(false);
    }
  }

  const whatsAppShareUrl = buildWhatsAppUrl(
    "",
    `Book an appointment online with ${title}: ${fullUrl}`
  );

  return (
    <div
      className={`flex flex-col gap-4 rounded-[12px] border border-border bg-surface p-4 ${
        compact ? "" : "sm:flex-row sm:items-center sm:justify-between"
      }`}
    >
      <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center">
        <div className="shrink-0 overflow-hidden rounded-[10px] border border-border bg-white p-2 shadow-xs">
          <canvas
            ref={canvasRef}
            width={compact ? 112 : 136}
            height={compact ? 112 : 136}
            aria-label={`QR code for ${fullUrl}`}
            className="block"
          />
        </div>

        <div className="min-w-0 space-y-1.5">
          <p className="text-xs font-semibold uppercase tracking-wider text-primary">
            Share &amp; QR Booking Kit
          </p>
          <p className="break-all font-mono text-xs font-medium text-heading sm:text-sm">
            {fullUrl}
          </p>
          <p className="text-xs text-muted">
            Clients can scan this QR code or open your direct link to book in
            seconds.
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 shrink-0">
        <CopyLinkButton
          path={normalizedPath}
          label="Copy Link"
          copiedLabel="Copied"
          variant="outline"
          size="sm"
        />

        <a
          href={whatsAppShareUrl}
          target="_blank"
          rel="noopener noreferrer"
          className={buttonVariants({ variant: "primary", size: "sm" })}
        >
          <MessageCircle className="h-4 w-4" aria-hidden="true" />
          <span>Share on WhatsApp</span>
        </a>

        <Button
          variant="secondary"
          size="sm"
          onClick={handleDownloadQr}
          isLoading={isDownloading}
          disabled={!origin}
        >
          <Download className="h-4 w-4" aria-hidden="true" />
          <span>Download QR</span>
        </Button>
      </div>
    </div>
  );
}
