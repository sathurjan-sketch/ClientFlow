"use client";

import { useState, useSyncExternalStore } from "react";
import dynamic from "next/dynamic";
import { Download, Link2, MessageCircle, QrCode } from "lucide-react";
import { ClientFlowLogo } from "@/components/brand/ClientFlowLogo";
import { Button, buttonVariants } from "@/components/ui/Button";
import { CopyLinkButton } from "@/components/ui/CopyLinkButton";
import { Skeleton } from "@/components/ui/Skeleton";
import { buildWhatsAppUrl } from "@/lib/sri-lanka";

const ShareQrModal = dynamic(
  () => import("@/components/ui/ShareQrModal").then((m) => m.ShareQrModal),
  { ssr: false }
);

const QrCanvasPreview = dynamic(
  () => import("@/components/ui/ShareQrModal").then((m) => m.QrCanvasPreview),
  {
    ssr: false,
    loading: () => <Skeleton className="h-[136px] w-[136px]" />,
  }
);

type ShareBookingKitProps = {
  path: string;
  title?: string;
  filenameSlug?: string;
  mode?: "compact" | "full" | "panel";
  compact?: boolean;
};

const emptySubscribe = () => () => {};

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

  const [qrOpen, setQrOpen] = useState(false);
  const [isDownloading, setIsDownloading] = useState(false);

  async function handleDownloadQr() {
    if (!origin) {
      return;
    }

    setIsDownloading(true);
    try {
      const { renderBrandedQrPosterDataUrl } = await import(
        "@/components/ui/ShareQrModal"
      );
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

        {qrOpen ? (
          <ShareQrModal
            open={qrOpen}
            onClose={() => setQrOpen(false)}
            title={title}
            normalizedPath={normalizedPath}
            fullUrl={fullUrl}
            whatsAppShareUrl={whatsAppShareUrl}
            filenameSlug={filenameSlug}
            originReady={Boolean(origin)}
          />
        ) : null}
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
          <QrCanvasPreview fullUrl={fullUrl} size={136} />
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
