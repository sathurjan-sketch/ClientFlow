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
  CalendarCheck,
  Clock,
  MapPin,
  MessageCircle,
  MoreVertical,
  Pencil,
  Power,
  Trash2,
} from "lucide-react";
import {
  deleteServiceAction,
  toggleServiceStatusAction,
} from "@/actions/service";
import { Badge } from "@/components/ui/Badge";
import { Button, buttonVariants } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { CopyLinkButton } from "@/components/ui/CopyLinkButton";
import { formatDuration, formatPriceFromCents } from "@/lib/format";
import {
  buildWhatsAppUrl,
  getServiceLocationLabel,
  getServicePaymentPolicyShortLabel,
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
    <Card className="flex flex-col justify-between">
      <CardContent className="flex flex-1 flex-col justify-between gap-5 p-5">
        <div className="space-y-3">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="truncate text-base font-semibold text-heading">
                  {service.title}
                </h2>
                <Badge variant={service.isActive ? "success" : "default"}>
                  {service.isActive ? "Active" : "Inactive"}
                </Badge>
              </div>
            </div>

            <div className="relative shrink-0" ref={menuContainerRef}>
              <button
                type="button"
                onClick={() => setMenuOpen((prev) => !prev)}
                disabled={isBusy}
                aria-haspopup="menu"
                aria-expanded={menuOpen}
                aria-label={`Actions for ${service.title}`}
                className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-[10px] border border-border bg-surface text-muted transition-colors hover:bg-surface-elevated hover:text-heading disabled:cursor-not-allowed disabled:opacity-60 cursor-pointer"
              >
                <MoreVertical className="h-4 w-4" aria-hidden="true" />
              </button>

              {menuOpen ? (
                <div
                  role="menu"
                  aria-label="Service actions"
                  className="absolute right-0 z-20 mt-1.5 w-48 rounded-[12px] border border-border bg-surface p-1.5 shadow-lg"
                >
                  <button
                    type="button"
                    role="menuitem"
                    onClick={handleToggle}
                    disabled={isBusy}
                    className="flex min-h-[44px] w-full items-center gap-2.5 rounded-[8px] px-3 py-2 text-left text-xs font-medium text-heading transition-colors hover:bg-surface-elevated cursor-pointer"
                  >
                    <Power className="h-4 w-4 text-primary" aria-hidden="true" />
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
                    className="flex min-h-[44px] w-full items-center gap-2.5 rounded-[8px] px-3 py-2 text-left text-xs font-medium text-danger transition-colors hover:bg-danger-soft cursor-pointer"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                    <span>Delete Service</span>
                  </button>
                </div>
              ) : null}
            </div>
          </div>

          {service.description ? (
            <p className="line-clamp-2 text-sm leading-relaxed text-muted">
              {service.description}
            </p>
          ) : (
            <p className="text-sm italic text-muted/80">
              No description provided.
            </p>
          )}

          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="outline">
              <Clock className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
              <span>{formatDuration(service.durationInMinutes)}</span>
            </Badge>
            <Badge variant="teal">{formattedPrice}</Badge>
            <Badge variant="outline">
              <MapPin className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
              <span>{getServiceLocationLabel(service.locationType)}</span>
            </Badge>
            <Badge
              variant={
                service.paymentPolicy === "DEPOSIT_REQUIRED"
                  ? "warning"
                  : "outline"
              }
            >
              {service.paymentPolicy === "DEPOSIT_REQUIRED" &&
              service.depositAmount > 0
                ? `Deposit: ${formatPriceFromCents(
                    service.depositAmount,
                    service.currency
                  )}`
                : getServicePaymentPolicyShortLabel(service.paymentPolicy)}
            </Badge>
            <Badge variant="default">
              <CalendarCheck className="h-3.5 w-3.5 text-muted" aria-hidden="true" />
              <span>
                {service._count.bookings}{" "}
                {service._count.bookings === 1 ? "booking" : "bookings"}
              </span>
            </Badge>
          </div>
        </div>

        <div className="space-y-3 border-t border-border pt-4">
          {errorMessage ? (
            <p
              role="alert"
              className="rounded-[10px] border border-danger-border bg-danger-soft px-3 py-2 text-xs font-medium text-danger"
            >
              {errorMessage}
            </p>
          ) : null}

          {confirmDeleteOpen ? (
            <div className="rounded-[10px] border border-danger-border bg-danger-soft p-3">
              <p className="text-xs font-medium text-danger">
                Delete &ldquo;{service.title}&rdquo;? This cannot be undone.
              </p>
              <div className="mt-2.5 flex flex-wrap gap-2">
                <Button
                  variant="danger"
                  size="sm"
                  isLoading={isDeleting}
                  onClick={handleConfirmDelete}
                  className="bg-danger text-white hover:opacity-90"
                >
                  {isDeleting ? "Deleting..." : "Confirm Delete"}
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={isDeleting}
                  onClick={() => setConfirmDeleteOpen(false)}
                >
                  Cancel
                </Button>
              </div>
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-2">
              <Link
                href={`/dashboard/services/${service.id}/edit`}
                className={buttonVariants({ variant: "outline", size: "sm" })}
              >
                <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Edit</span>
              </Link>

              {servicePath ? (
                <>
                  <CopyLinkButton
                    path={servicePath}
                    label="Copy Link"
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
                    className={buttonVariants({ variant: "outline", size: "sm" })}
                  >
                    <MessageCircle className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                    <span>WhatsApp</span>
                  </a>
                </>
              ) : null}
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
