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
  mode?: "compact" | "full" | "panel";
  compact?: boolean;
};

const emptySubscribe = () => () => {};

const QR_MIDNIGHT_NAVY = "#172B4D";
const QR_ROYAL_BLUE = "#3157D5";
const QR_TEAL = "#35C5B9";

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

  // Badge container (40x40 coordinate system)
  drawRoundedRectPath(ctx, 2, 2, 36, 36, 10);
  ctx.fillStyle = "#1F2E47";
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = "#7995FF";
  ctx.stroke();

  // Royal Blue & Teal workflow slot nodes
  ctx.fillStyle = "#7995FF";
  drawRoundedRectPath(ctx, 8.25, 8.25, 12.75, 5.5, 2.75);
  ctx.fill();
  ctx.fillStyle = QR_TEAL;
  drawRoundedRectPath(ctx, 19.5, 23, 11.75, 9.75, 3);
  ctx.fill();

  // Flow path & precision checkmark
  ctx.strokeStyle = "#FFFFFF";
  ctx.lineWidth = 2.4;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  if (typeof Path2D !== "undefined") {
    ctx.stroke(
      new Path2D(
        "M 21 11 H 25.5 A 4.25 4.25 0 0 1 29.75 15.25 A 4.25 4.25 0 0 1 25.5 19.5 H 14.5 A 4.25 4.25 0 0 0 10.25 23.75 A 4.25 4.25 0 0 0 14.5 28 H 19.5"
      )
    );
    ctx.stroke(new Path2D("M 22.6 28.1 L 24.5 29.9 L 28.2 25.9"));
  }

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
        dark: QR_MIDNIGHT_NAVY,
        light: "#FFFFFF",
      },
    });
  }

  ctx.fillStyle = "#F7F8FC";
  ctx.fillRect(0, 0, posterWidth, posterHeight);

  // Main white poster card
  ctx.fillStyle = "#FFFFFF";
  drawRoundedRectPath(ctx, 28, 28, posterWidth - 56, posterHeight - 56, 24);
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = "#E6EAF2";
  ctx.stroke();

  // Midnight Navy brand header strip with Royal Blue accent bar
  ctx.save();
  drawRoundedRectPath(ctx, 28, 28, posterWidth - 56, 112, 24);
  ctx.clip();
  ctx.fillStyle = QR_MIDNIGHT_NAVY;
  ctx.fillRect(28, 28, posterWidth - 56, 112);
  ctx.fillStyle = QR_ROYAL_BLUE;
  ctx.fillRect(28, 134, posterWidth - 56, 6);
  ctx.restore();

  // Brandmark + wordmark inside header
  drawBrandmarkOnCanvas(ctx, 236, 56, 1.35);
  ctx.fillStyle = "#FFFFFF";
  ctx.font = "700 40px Inter, system-ui, -apple-system, 'Segoe UI', sans-serif";
  ctx.textBaseline = "middle";
  ctx.textAlign = "left";
  ctx.fillText("clientflow", 304, 84);
  const wordWidth = ctx.measureText("clientflow").width;
  ctx.fillStyle = QR_TEAL;
  ctx.fillText(".", 304 + wordWidth, 84);

  // Pill badge below header
  ctx.fillStyle = "#EBF0FF";
  drawRoundedRectPath(ctx, 260, 172, 200, 34, 17);
  ctx.fill();
  ctx.fillStyle = QR_ROYAL_BLUE;
  ctx.font = "700 13px Inter, system-ui, -apple-system, 'Segoe UI', sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("ONLINE BOOKING", posterWidth / 2, 190);

  // Provider / business title
  ctx.fillStyle = QR_MIDNIGHT_NAVY;
  ctx.font = "700 30px Inter, system-ui, -apple-system, 'Segoe UI', sans-serif";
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
      dark: QR_MIDNIGHT_NAVY,
      light: "#FFFFFF",
    },
  });

  const qrBoxX = (posterWidth - (qrSize + 36)) / 2;
  const qrBoxY = 282;
  ctx.fillStyle = "#FFFFFF";
  drawRoundedRectPath(ctx, qrBoxX, qrBoxY, qrSize + 36, qrSize + 36, 20);
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = "#E6EAF2";
  ctx.stroke();

  ctx.drawImage(qrCanvas, qrBoxX + 18, qrBoxY + 18, qrSize, qrSize);

  // Footer instructions & booking URL
  ctx.fillStyle = "#667085";
  ctx.font = "500 18px Inter, system-ui, -apple-system, 'Segoe UI', sans-serif";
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
  const isPanel = mode === "panel";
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

  const shouldRenderQr = isCompact || isPanel ? qrOpen : true;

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
            dark: QR_MIDNIGHT_NAVY,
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

  if (isCompact || isPanel) {
    return (
      <>
        {isPanel ? (
          <div className="space-y-4 rounded-[12px] border border-border bg-surface p-5 shadow-[var(--shadow-card)] transition-colors duration-150">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-accent">
                  Public Storefront
                </p>
                <h2 className="mt-0.5 text-[15px] font-semibold tracking-[-0.015em] text-heading">
                  Booking Link &amp; QR Kit
                </h2>
              </div>
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[8px] bg-primary-soft text-primary">
                <Link2 className="h-4 w-4" aria-hidden="true" />
              </span>
            </div>

            <div className="rounded-[8px] border border-border bg-surface-elevated/70 px-3 py-2">
              <p className="truncate font-mono text-xs font-semibold text-heading">
                clientflow{normalizedPath}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <CopyLinkButton
                path={normalizedPath}
                label="Copy link"
                copiedLabel="Copied"
                variant="secondary"
                size="sm"
                className="w-full"
              />
              <a
                href={whatsAppShareUrl}
                target="_blank"
                rel="noopener noreferrer"
                className={buttonVariants({
                  variant: "secondary",
                  size: "sm",
                  className: "w-full",
                })}
              >
                <MessageCircle
                  className="h-4 w-4 text-accent"
                  aria-hidden="true"
                />
                <span>WhatsApp</span>
              </a>
            </div>

            <Button
              type="button"
              variant="primary"
              size="sm"
              className="w-full"
              onClick={() => setQrOpen(true)}
            >
              <QrCode className="h-4 w-4" aria-hidden="true" />
              <span>Preview QR Code</span>
            </Button>
          </div>
        ) : (
          <div className="flex flex-col gap-3 rounded-[12px] border border-border bg-surface px-5 py-3.5 shadow-[var(--shadow-card)] transition-colors duration-150 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex min-w-0 items-center gap-3">
              <Link2 className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
              <div className="min-w-0">
                <p className="text-[12px] font-medium text-muted">
                  Public booking link
                </p>
                <p className="truncate font-mono text-[13px] font-semibold text-heading">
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
              <a
                href={whatsAppShareUrl}
                target="_blank"
                rel="noopener noreferrer"
                className={buttonVariants({ variant: "secondary", size: "sm" })}
              >
                <MessageCircle
                  className="h-4 w-4 text-primary"
                  aria-hidden="true"
                />
                <span>Share</span>
              </a>
              <Button
                type="button"
                variant="primary"
                size="sm"
                onClick={() => setQrOpen(true)}
              >
                <QrCode className="h-4 w-4" aria-hidden="true" />
                <span>QR code</span>
              </Button>
            </div>
          </div>
        )}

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
