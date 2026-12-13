"use client";

import {
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  useTransition,
} from "react";
import Link from "next/link";
import {
  MessageCircle,
  MoreHorizontal,
  Pencil,
  Power,
  Trash2,
} from "lucide-react";
import {
  deleteServiceAction,
  toggleServiceStatusAction,
} from "@/actions/service";
import { Alert } from "@/components/ui/Alert";
import { Badge } from "@/components/ui/Badge";
import { Button, buttonVariants } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { CopyLinkButton } from "@/components/ui/CopyLinkButton";
import { Dialog } from "@/components/ui/Dialog";
import { formatDuration, formatPriceFromCents } from "@/lib/format";
import {
  buildWhatsAppUrl,
  getServiceLocationLabel,
} from "@/lib/sri-lanka";

export type ServiceCardItem = {
  id: string;
  title: string;
  description: string | null;
  durationInMinutes: number;
  price: number;
  currency: string;
  locationType: string;
  locationDetails: string | null;
  paymentPolicy: string;
  depositAmount: number;
  maxHorizonDays?: number;
  isActive: boolean;
  _count: {
    bookings: number;
  };
};

type ServiceCardProps = {
  service: ServiceCardItem;
  providerSlug?: string | null;
};

const emptySubscribe = () => () => {};

export function ServiceCard({ service, providerSlug = null }: ServiceCardProps) {
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [isToggling, startToggleTransition] = useTransition();
  const [isDeleting, startDeleteTransition] = useTransition();
  const menuContainerRef = useRef<HTMLDivElement | null>(null);

  const origin = useSyncExternalStore(
    emptySubscribe,
    () => window.location.origin,
    () => ""
  );

  const isBusy = isToggling || isDeleting;

  useEffect(() => {
    if (!menuOpen) {
      return;
    }

    function handleClickOutside(event: MouseEvent) {
      if (
        menuContainerRef.current &&
        !menuContainerRef.current.contains(event.target as Node)
      ) {
        setMenuOpen(false);
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setMenuOpen(false);
      }
    }

    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [menuOpen]);

  function handleToggle() {
    setErrorMessage(null);
    setMenuOpen(false);
    startToggleTransition(async () => {
      const result = await toggleServiceStatusAction(service.id);
      if (!result.success) {
        setErrorMessage(result.message);
      }
    });
  }

  function handleConfirmDelete() {
    setErrorMessage(null);
    startDeleteTransition(async () => {
      const result = await deleteServiceAction(service.id);
      if (!result.success) {
        setErrorMessage(result.message);
        setConfirmDeleteOpen(false);
      } else {
        setConfirmDeleteOpen(false);
      }
    });
  }

  const servicePath = providerSlug
    ? `/${providerSlug}/${service.id}`
    : null;
  const serviceShareUrl =
    servicePath && origin ? `${origin}${servicePath}` : servicePath ?? "";
  const formattedPrice = formatPriceFromCents(service.price, service.currency);

  return (
    <>
      <Card className="flex flex-col justify-between">
        <CardContent className="flex flex-1 flex-col justify-between gap-5 p-5">
          <div className="space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h2 className="truncate text-[15px] font-semibold tracking-[-0.015em] text-heading">
                  {service.title}
                </h2>
                <p className="mt-1 line-clamp-2 text-[12.5px] leading-relaxed text-muted">
                  {service.description || "No description provided."}
                </p>
              </div>

              <Badge
                variant={service.isActive ? "success" : "default"}
                className="shrink-0"
              >
                {service.isActive ? "Active" : "Inactive"}
              </Badge>
            </div>

            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <p className="text-[30px] font-bold leading-none tracking-[-0.025em] text-heading tabular-nums">
                {formattedPrice}
              </p>
              <p className="text-[12.5px] font-medium text-muted tabular-nums">
                {formatDuration(service.durationInMinutes)} &middot;{" "}
                {getServiceLocationLabel(service.locationType)}
                {service.paymentPolicy === "DEPOSIT_REQUIRED" &&
                service.depositAmount > 0
                  ? ` · Deposit ${formatPriceFromCents(
                      service.depositAmount,
                      service.currency
                    )}`
                  : ""}
              </p>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-[12px] text-muted tabular-nums">
              <span>
                {service.isActive
                  ? service.maxHorizonDays
                    ? `Available up to ${service.maxHorizonDays}d ahead`
                    : "Visible on booking page"
                  : "Hidden from storefront"}
              </span>
              <span>
                {service._count.bookings}{" "}
                {service._count.bookings === 1 ? "booking" : "bookings"}
              </span>
            </div>
          </div>

          <div className="space-y-3 border-t border-border pt-4">
            {errorMessage ? (
              <Alert variant="danger">{errorMessage}</Alert>
            ) : null}

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <Link
                  href={`/dashboard/services/${service.id}/edit`}
                  className={buttonVariants({ variant: "secondary", size: "sm" })}
                >
                  <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Edit</span>
                </Link>

                {servicePath ? (
                  <>
                    <CopyLinkButton
                      path={servicePath}
                      label="Copy link"
                      copiedLabel="Copied"
                      variant="secondary"
                      size="sm"
                    />
                    <a
                      href={buildWhatsAppUrl(
                        "",
                        `Book "${service.title}" (${formatDuration(service.durationInMinutes)} · ${formattedPrice}): ${serviceShareUrl}`
                      )}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={buttonVariants({
                        variant: "ghost",
                        size: "sm",
                      })}
                    >
                      <MessageCircle
                        className="h-3.5 w-3.5 text-primary"
                        aria-hidden="true"
                      />
                      <span>WhatsApp</span>
                    </a>
                  </>
                ) : null}
              </div>

              <div className="relative shrink-0" ref={menuContainerRef}>
                <button
                  type="button"
                  onClick={() => setMenuOpen((prev) => !prev)}
                  disabled={isBusy}
                  aria-haspopup="menu"
                  aria-expanded={menuOpen}
                  aria-label={`More actions for ${service.title}`}
                  className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-[8px] border border-border bg-surface text-muted transition-colors hover:bg-surface-elevated hover:text-heading disabled:cursor-not-allowed disabled:opacity-60 dark:border-white/15 dark:bg-white/[0.04] dark:hover:bg-white/[0.10] dark:hover:text-white cursor-pointer"
                >
                  <MoreHorizontal className="h-4 w-4" aria-hidden="true" />
                </button>

                {menuOpen ? (
                  <div
                    role="menu"
                    aria-label="Service actions"
                    className="absolute right-0 z-20 mt-1.5 w-44 rounded-[12px] border border-border bg-surface p-1 shadow-[var(--shadow-popover)] dark:border-white/15"
                  >
                    <button
                      type="button"
                      role="menuitem"
                      onClick={handleToggle}
                      disabled={isBusy}
                      className="flex min-h-[38px] w-full items-center gap-2 rounded-[6px] px-2.5 py-1.5 text-left text-xs font-medium text-heading transition-colors hover:bg-surface-elevated cursor-pointer"
                    >
                      <Power
                        className="h-3.5 w-3.5 text-primary"
                        aria-hidden="true"
                      />
                      <span>
                        {isToggling
                          ? "Updating..."
                          : service.isActive
                            ? "Deactivate"
                            : "Activate"}
                      </span>
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setMenuOpen(false);
                        setConfirmDeleteOpen(true);
                      }}
                      disabled={isBusy}
                      className="flex min-h-[38px] w-full items-center gap-2 rounded-[6px] px-2.5 py-1.5 text-left text-xs font-medium text-danger transition-colors hover:bg-danger-soft cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Delete</span>
                    </button>
                  </div>
                ) : null}
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      <Dialog
        open={confirmDeleteOpen}
        onClose={() => setConfirmDeleteOpen(false)}
        title="Delete Service?"
        subtitle={service.title}
        maxWidthClass="max-w-md"
      >
        <div className="space-y-4">
          <Alert variant="warning">
            Delete &ldquo;{service.title}&rdquo;? Services with existing bookings
            cannot be deleted and should be deactivated instead.
          </Alert>
          <div className="flex justify-end gap-2">
            <Button
              variant="secondary"
              size="sm"
              disabled={isDeleting}
              onClick={() => setConfirmDeleteOpen(false)}
            >
              Cancel
            </Button>
            <Button
              variant="danger-soft"
              size="sm"
              isLoading={isDeleting}
              onClick={handleConfirmDelete}
            >
              {isDeleting ? "Deleting..." : "Confirm Delete"}
            </Button>
          </div>
        </div>
      </Dialog>
    </>
  );
}
