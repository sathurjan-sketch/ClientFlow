"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Download, Link2, MessageCircle, QrCode } from "lucide-react";
import { ClientFlowLogo } from "@/components/brand/ClientFlowLogo";
import { Button, buttonVariants } from "@/components/ui/Button";
import { CopyLinkButton } from "@/components/ui/CopyLinkButton";
import { Dialog } from "@/components/ui/Dialog";
import { buildWhatsAppUrl } from "@/lib/sri-lanka";

type ShareBookingKitProps = {
  path: string;
  title?: string;
  filenameSlug?: string;
  mode?: "compact" | "full";
  compact?: boolean;
};

const emptySubscribe = () => () => {};

const QR_DARK_NAVY = "#0B1F44";
const QR_ROYAL_BLUE = "#1246A8";
const QR_SKY_BLUE = "#4DB5FF";

const GEAR_PATH =
  "M 19.90 10.08 L 22.86 10.44 L 22.86 13.56 L 19.90 13.92 L 19.52 14.81 L 21.37 17.16 L 19.16 19.37 L 16.81 17.52 L 15.92 17.90 L 15.56 20.86 L 12.44 20.86 L 12.08 17.90 L 11.19 17.52 L 8.84 19.37 L 6.63 17.16 L 8.48 14.81 L 8.10 13.92 L 5.14 13.56 L 5.14 10.44 L 8.10 10.08 L 8.48 9.19 L 6.63 6.84 L 8.84 4.63 L 11.19 6.48 L 12.08 6.10 L 12.44 3.14 L 15.56 3.14 L 15.92 6.10 L 16.81 6.48 L 19.16 4.63 L 21.37 6.84 L 19.52 9.19 Z";

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number
) {
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + width - radius, y);
  ctx.quadraticCurveTo(x + width, y, x + width, y + radius);
  ctx.lineTo(x + width, y + height - radius);
  ctx.quadraticCurveTo(x + width, y + height, x + width - radius, y + height);
  ctx.lineTo(x + radius, y + height);
  ctx.quadraticCurveTo(x, y + height, x, y + height - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

function drawBrandmarkOnCanvas(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.strokeStyle = QR_SKY_BLUE;
  ctx.lineWidth = 2.6;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  if (typeof Path2D !== "undefined") {
    ctx.stroke(new Path2D(GEAR_PATH));
    ctx.stroke(new Path2D("M 22.86 12 H 28"));
    ctx.stroke(
      new Path2D("M 52 12 H 54 A 4 4 0 0 1 58 16 V 24 A 4 4 0 0 1 54 28 H 45")
    );
    ctx.stroke(
      new Path2D("M 21 28 H 10 A 4 4 0 0 0 6 32 V 40 A 4 4 0 0 0 10 44 H 14")
    );
    ctx.stroke(new Path2D("M 38 44 H 43"));
    ctx.stroke(new Path2D("M 46.2 44.3 L 48.3 46.5 L 52.2 41.7"));
  }

  ctx.beginPath();
  ctx.arc(14, 12, 3, 0, Math.PI * 2);
  ctx.stroke();

  drawRoundedRectPath(ctx, 28, 6.8, 24, 10.4, 2.5);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(33, 12);
  ctx.lineTo(39.5, 12);
  ctx.moveTo(42.8, 12);
  ctx.lineTo(46, 12);
  ctx.stroke();

  drawRoundedRectPath(ctx, 21, 22.8, 24, 10.4, 2.5);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(26, 28);
  ctx.lineTo(32.5, 28);
  ctx.moveTo(35.8, 28);
  ctx.lineTo(39, 28);
  ctx.stroke();

  drawRoundedRectPath(ctx, 14, 38.8, 24, 10.4, 2.5);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(19, 44);
  ctx.lineTo(25.5, 44);
  ctx.moveTo(28.8, 44);
  ctx.lineTo(32, 44);
  ctx.stroke();

  drawRoundedRectPath(ctx, 43, 38, 12, 12, 1.8);
  ctx.stroke();

  ctx.restore();
}

async function renderBrandedQrPosterDataUrl(params: {
  fullUrl: string;
  title: string;
}): Promise<string> {
  const QRCode = (await import("qrcode")).default;
  const posterWidth = 720;
  const posterHeight = 880;
  const posterCanvas = document.createElement("canvas");
  posterCanvas.width = posterWidth;
  posterCanvas.height = posterHeight;

  const ctx = posterCanvas.getContext("2d");
  if (!ctx) {
    return QRCode.toDataURL(params.fullUrl, {
      width: 600,
      margin: 2,
      color: {
        dark: QR_DARK_NAVY,
        light: "#FFFFFF",
      },
    });
  }

  ctx.fillStyle = "#F6F8FC";
  ctx.fillRect(0, 0, posterWidth, posterHeight);

  // Main white poster card
  ctx.fillStyle = "#FFFFFF";
  drawRoundedRectPath(ctx, 28, 28, posterWidth - 56, posterHeight - 56, 24);
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = "#DCE3F0";
  ctx.stroke();

  // Deep Navy brand header strip
  ctx.save();
  drawRoundedRectPath(ctx, 28, 28, posterWidth - 56, 112, 24);
  ctx.clip();
  ctx.fillStyle = QR_DARK_NAVY;
  ctx.fillRect(28, 28, posterWidth - 56, 112);
  ctx.fillStyle = QR_ROYAL_BLUE;
  ctx.fillRect(28, 134, posterWidth - 56, 6);
  ctx.restore();

  // Brandmark + wordmark inside header
  drawBrandmarkOnCanvas(ctx, 244, 58, 0.92);
  ctx.fillStyle = "#FFFFFF";
  ctx.font = "700 40px system-ui, -apple-system, 'Segoe UI', sans-serif";
  ctx.textBaseline = "middle";
  ctx.textAlign = "left";
  ctx.fillText("clientflow", 314, 86);

  // Pill badge below header
  ctx.fillStyle = "#E8F0FE";
  drawRoundedRectPath(ctx, 260, 172, 200, 34, 17);
  ctx.fill();
  ctx.fillStyle = QR_ROYAL_BLUE;
  ctx.font = "700 13px system-ui, -apple-system, 'Segoe UI', sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("ONLINE BOOKING", posterWidth / 2, 190);

  // Provider / business title
  ctx.fillStyle = QR_DARK_NAVY;
  ctx.font = "700 30px system-ui, -apple-system, 'Segoe UI', sans-serif";
  const displayTitle =
    params.title.length > 34
      ? `${params.title.slice(0, 31).trimEnd()}...`
      : params.title;
  ctx.fillText(displayTitle, posterWidth / 2, 244);

  // Render QR code onto offscreen canvas and place centered
  const qrSize = 440;
  const qrCanvas = document.createElement("canvas");
  await QRCode.toCanvas(qrCanvas, params.fullUrl, {
    width: qrSize,
    margin: 1,
    color: {
      dark: QR_DARK_NAVY,
      light: "#FFFFFF",
    },
  });

  const qrBoxX = (posterWidth - (qrSize + 36)) / 2;
  const qrBoxY = 282;
  ctx.fillStyle = "#FFFFFF";
  drawRoundedRectPath(ctx, qrBoxX, qrBoxY, qrSize + 36, qrSize + 36, 20);
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = "#DCE3F0";
  ctx.stroke();

  ctx.drawImage(qrCanvas, qrBoxX + 18, qrBoxY + 18, qrSize, qrSize);

  // Footer instructions & booking URL
  ctx.fillStyle = "#5B6B88";
  ctx.font = "500 18px system-ui, -apple-system, 'Segoe UI', sans-serif";
  ctx.fillText(
    "Scan with your phone camera to book an appointment",
    posterWidth / 2,
    788
  );

  ctx.fillStyle = QR_ROYAL_BLUE;
  ctx.font = "600 16px ui-monospace, SFMono-Regular, Menlo, monospace";
  const displayUrl =
    params.fullUrl.length > 56
      ? `${params.fullUrl.slice(0, 53)}...`
      : params.fullUrl;
  ctx.fillText(displayUrl, posterWidth / 2, 822);

  return posterCanvas.toDataURL("image/png");
}

export function ShareBookingKit({
  path,
  title = "ClientFlow Booking",
  filenameSlug = "clientflow",
  mode,
  compact = false,
}: ShareBookingKitProps) {
  const isCompact = mode ? mode === "compact" : compact;
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  const origin = useSyncExternalStore(
    emptySubscribe,
    () => window.location.origin,
    () => ""
  );
  const fullUrl = origin ? `${origin}${normalizedPath}` : normalizedPath;

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [qrOpen, setQrOpen] = useState(false);
  const [isDownloading, setIsDownloading] = useState(false);

  const shouldRenderQr = isCompact ? qrOpen : true;

  useEffect(() => {
    if (!shouldRenderQr) {
      return;
    }
    const canvas = canvasRef.current;
    if (!canvas || !origin) {
      return;
    }

    let cancelled = false;
    void import("qrcode")
      .then((mod) => {
        if (cancelled) return;
        return mod.default.toCanvas(canvas, fullUrl, {
          width: 176,
          margin: 1,
          color: {
            dark: QR_DARK_NAVY,
            light: "#FFFFFF",
          },
        });
      })
      .catch(() => {
        if (!cancelled) {
          // Ignore transient canvas render failures
        }
      });

    return () => {
      cancelled = true;
    };
  }, [fullUrl, origin, shouldRenderQr]);

  async function handleDownloadQr() {
    if (!origin) {
      return;
    }

    setIsDownloading(true);
    try {
      const dataUrl = await renderBrandedQrPosterDataUrl({
        fullUrl,
        title,
      });
      const safeSlug =
        filenameSlug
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

  if (isCompact) {
    return (
      <>
        <div className="flex flex-col gap-3 rounded-[12px] border border-border bg-surface px-4 py-3.5 shadow-xs sm:flex-row sm:items-center sm:justify-between">
          <div className="flex min-w-0 items-center gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[8px] bg-primary-soft text-primary-soft-foreground dark:border dark:border-white/10 dark:bg-white/[0.08] dark:text-white">
              <Link2 className="h-4 w-4" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <p className="text-xs font-medium text-muted">
                Public booking link
              </p>
              <p className="truncate font-mono text-sm font-semibold text-heading">
                clientflow {normalizedPath}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <CopyLinkButton
              path={normalizedPath}
              label="Copy link"
              copiedLabel="Copied"
              variant="secondary"
              size="sm"
            />
            <Button
              type="button"
              variant="primary"
              size="sm"
              onClick={() => setQrOpen(true)}
            >
              <QrCode className="h-4 w-4" aria-hidden="true" />
              <span>Share / QR</span>
            </Button>
          </div>
        </div>

        <Dialog
          open={qrOpen}
          onClose={() => setQrOpen(false)}
          title="Share & QR Booking Kit"
          subtitle={title}
        >
          <div className="flex flex-col items-center space-y-5 text-center">
            <div className="rounded-[12px] border border-border bg-white p-3.5 shadow-xs">
              <div className="mb-2 flex items-center justify-center">
                <ClientFlowLogo variant="horizontal" theme="light" size="xs" />
              </div>
              <canvas
                ref={canvasRef}
                width={176}
                height={176}
                aria-label={`QR code for ${fullUrl}`}
                className="block"
              />
            </div>

            <div className="w-full space-y-1">
              <p className="text-xs font-medium text-muted">
                Direct client booking link
              </p>
              <p className="break-all rounded-[8px] border border-border bg-surface-elevated px-3 py-2 font-mono text-xs font-medium text-heading">
                {fullUrl}
              </p>
            </div>

            <div className="flex w-full flex-wrap items-center justify-center gap-2.5">
              <CopyLinkButton
                path={normalizedPath}
                label="Copy Link"
                copiedLabel="Copied"
                variant="secondary"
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
                type="button"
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
        </Dialog>
      </>
    );
  }

  return (
    <div className="flex flex-col gap-4 rounded-[12px] border border-border bg-surface p-5 shadow-xs sm:flex-row sm:items-center sm:justify-between">
      <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center">
        <div className="shrink-0 overflow-hidden rounded-[10px] border border-border bg-white p-2.5 shadow-xs">
          <div className="mb-1.5 flex items-center justify-center">
            <ClientFlowLogo variant="horizontal" theme="light" size="xs" />
          </div>
          <canvas
            ref={canvasRef}
            width={136}
            height={136}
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
          variant="secondary"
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
