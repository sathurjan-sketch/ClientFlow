"use client";

import { useEffect, useRef, useState } from "react";
import { Download, MessageCircle } from "lucide-react";
import { ClientFlowLogo } from "@/components/brand/ClientFlowLogo";
import { Button, buttonVariants } from "@/components/ui/Button";
import { CopyLinkButton } from "@/components/ui/CopyLinkButton";
import { Dialog } from "@/components/ui/Dialog";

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

  drawRoundedRectPath(ctx, 2, 2, 36, 36, 10);
  ctx.fillStyle = "#1F2E47";
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = "#7995FF";
  ctx.stroke();

  ctx.fillStyle = "#7995FF";
  drawRoundedRectPath(ctx, 8.25, 8.25, 12.75, 5.5, 2.75);
  ctx.fill();
  ctx.fillStyle = QR_TEAL;
  drawRoundedRectPath(ctx, 19.5, 23, 11.75, 9.75, 3);
  ctx.fill();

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

  ctx.fillStyle = "#FFFFFF";
  drawRoundedRectPath(ctx, 28, 28, posterWidth - 56, posterHeight - 56, 24);
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = "#E6EAF2";
  ctx.stroke();

  ctx.save();
  drawRoundedRectPath(ctx, 28, 28, posterWidth - 56, 112, 24);
  ctx.clip();
  ctx.fillStyle = QR_MIDNIGHT_NAVY;
  ctx.fillRect(28, 28, posterWidth - 56, 112);
  ctx.fillStyle = QR_ROYAL_BLUE;
  ctx.fillRect(28, 134, posterWidth - 56, 6);
  ctx.restore();

  drawBrandmarkOnCanvas(ctx, 236, 56, 1.35);
  ctx.fillStyle = "#FFFFFF";
  ctx.font = "700 40px Inter, system-ui, -apple-system, 'Segoe UI', sans-serif";
  ctx.textBaseline = "middle";
  ctx.textAlign = "left";
  ctx.fillText("clientflow", 304, 84);
  const wordWidth = ctx.measureText("clientflow").width;
  ctx.fillStyle = QR_TEAL;
  ctx.fillText(".", 304 + wordWidth, 84);

  ctx.fillStyle = "#EBF0FF";
  drawRoundedRectPath(ctx, 260, 172, 200, 34, 17);
  ctx.fill();
  ctx.fillStyle = QR_ROYAL_BLUE;
  ctx.font = "700 13px Inter, system-ui, -apple-system, 'Segoe UI', sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("ONLINE BOOKING", posterWidth / 2, 190);

  ctx.fillStyle = QR_MIDNIGHT_NAVY;
  ctx.font = "700 30px Inter, system-ui, -apple-system, 'Segoe UI', sans-serif";
  const displayTitle =
    params.title.length > 34
      ? `${params.title.slice(0, 31).trimEnd()}...`
      : params.title;
  ctx.fillText(displayTitle, posterWidth / 2, 244);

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

export function QrCanvasPreview({
  fullUrl,
  size = 176,
}: {
  fullUrl: string;
  size?: number;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !fullUrl) {
      return;
    }

    let cancelled = false;
    void import("qrcode")
      .then((mod) => {
        if (cancelled) return;
        return mod.default.toCanvas(canvas, fullUrl, {
          width: size,
          margin: 1,
          color: {
            dark: QR_MIDNIGHT_NAVY,
            light: "#FFFFFF",
          },
        });
      })
      .catch(() => {
        if (!cancelled) {
          // Ignore transient canvas failures
        }
      });

    return () => {
      cancelled = true;
    };
  }, [fullUrl, size]);

  return (
    <canvas
      ref={canvasRef}
      width={size}
      height={size}
      aria-label={`QR code for ${fullUrl}`}
      className="block"
    />
  );
}

export function ShareQrModal({
  open,
  onClose,
  title,
  normalizedPath,
  fullUrl,
  whatsAppShareUrl,
  filenameSlug,
  originReady,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  normalizedPath: string;
  fullUrl: string;
  whatsAppShareUrl: string;
  filenameSlug: string;
  originReady: boolean;
}) {
  const [isDownloading, setIsDownloading] = useState(false);

  async function handleDownloadQr() {
    if (!originReady) {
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

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Share & QR Booking Kit"
      subtitle={title}
    >
      <div className="flex flex-col items-center space-y-5 text-center">
        <div className="rounded-[12px] border border-border bg-white p-3.5 shadow-xs">
          <div className="mb-2 flex items-center justify-center">
            <ClientFlowLogo variant="horizontal" theme="light" size="xs" />
          </div>
          <QrCanvasPreview fullUrl={fullUrl} size={176} />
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
            disabled={!originReady}
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            <span>Download QR</span>
          </Button>
        </div>
      </div>
    </Dialog>
  );
}

export { renderBrandedQrPosterDataUrl };
