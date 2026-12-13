import { cache, Suspense } from "react";
import Link from "next/link";
import { UserButton } from "@clerk/nextjs";
import { ExternalLink, Search, Bell, Sparkles } from "lucide-react";
import { ClientFlowLogo } from "@/components/brand/ClientFlowLogo";
import {
  CommandPalette,
  type CommandPaletteBookingItem,
  type CommandPaletteClientItem,
} from "@/components/dashboard/CommandPalette";
import {
  DashboardNav,
  WorkspaceBreadcrumb,
} from "@/components/dashboard/DashboardNav";
import { DemoWorkspaceBanner } from "@/components/dashboard/DemoWorkspaceBanner";
import {
  NotificationCenter,
  type NotificationActivityItem,
} from "@/components/dashboard/NotificationCenter";
import { ThemeToggle } from "@/components/theme/ThemeToggle";
import { Skeleton } from "@/components/ui/Skeleton";
import { getCurrentUser } from "@/lib/auth";
import { buildClientContactKey } from "@/lib/crm";
import { formatPriceFromCents } from "@/lib/format";
import { prisma } from "@/lib/prisma";
import {
  formatDateDDMMYYYY,
  formatDateYYYYMMDDInZone,
  formatUtcTimeInZone,
} from "@/lib/slots";
import { formatSriLankanPhone, getPaymentMethodLabel } from "@/lib/sri-lanka";

const getOptionalWorkspaceSummary = cache(
  async (): Promise<{
    slug: string | null;
    name: string | null;
    isDemo: boolean;
  }> => {
    const user = await getCurrentUser();
    return {
      slug: user?.slug ?? null,
      name: user?.name ?? null,
      isDemo: Boolean(user?.isDemo),
    };
  }
);

function formatRelativeActivityTime(
  date: Date,
  nowMs: number,
  timezone: string
): string {
  const diffMs = Math.max(0, nowMs - date.getTime());
  if (diffMs < 60_000) {
    return "Just now";
  }
  const minutes = Math.floor(diffMs / 60_000);
  if (minutes < 60) {
    return `${minutes}m ago`;
  }
  const hours = Math.floor(minutes / 60);
  if (hours < 24) {
    return `${hours}h ago`;
  }
  const days = Math.floor(hours / 24);
  if (days < 7) {
    return `${days}d ago`;
  }
  return formatDateDDMMYYYY(date, timezone);
}

async function SidebarNavWithProfile() {
  const { slug, name } = await getOptionalWorkspaceSummary();
  return (
    <DashboardNav variant="sidebar" bookingSlug={slug} providerName={name} />
  );
}

async function MobileNavWithProfile() {
  const { slug, name } = await getOptionalWorkspaceSummary();
  return (
    <DashboardNav variant="mobile" bookingSlug={slug} providerName={name} />
  );
}

async function HeaderPublicLink() {
  const { slug } = await getOptionalWorkspaceSummary();
  if (!slug) {
    return null;
  }

  return (
    <Link
      href={`/${slug}`}
      className="hidden items-center gap-1.5 rounded-[8px] border border-border bg-surface-elevated/70 px-2.5 h-9 text-[12px] font-medium text-heading transition-colors duration-150 hover:border-primary/40 hover:text-primary xl:inline-flex"
    >
      <span className="max-w-[136px] truncate font-mono">/{slug}</span>
      <ExternalLink className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
    </Link>
  );
}

async function HeaderDemoBanner() {
  const { isDemo } = await getOptionalWorkspaceSummary();
  if (!isDemo) {
    return null;
  }

  return <DemoWorkspaceBanner />;
}

async function HeaderUserMenu() {
  const { isDemo } = await getOptionalWorkspaceSummary();
  if (isDemo) {
    return (
      <Link
        href="/dashboard/settings"
        className="inline-flex h-9 items-center gap-1.5 rounded-[8px] border border-accent-border bg-accent-soft px-2.5 text-xs font-semibold text-accent-soft-foreground transition-colors hover:opacity-90"
        title="Demo Visitor session"
      >
        <Sparkles className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span className="hidden sm:inline">Demo Visitor</span>
      </Link>
    );
  }

  return <UserButton />;
}

async function HeaderCommandPalette() {
  const user = await getCurrentUser();
  if (!user) {
    return (
      <CommandPalette
        bookingSlug={null}
        providerId={null}
        providerTimezone="Asia/Colombo"
        todayDateStr=""
        services={[]}
        enabledDaysOfWeek={[]}
        recentBookings={[]}
        recentClients={[]}
      />
    );
  }

  const todayDateStr = formatDateYYYYMMDDInZone(new Date(), user.timezone);
  const [services, availabilities, bookings, clientNotes] = await Promise.all([
    prisma.service.findMany({
      where: { userId: user.id, isActive: true },
      select: {
        id: true,
        title: true,
        durationInMinutes: true,
        price: true,
        currency: true,
        maxHorizonDays: true,
      },
      orderBy: { createdAt: "asc" },
    }),
    prisma.availability.findMany({
      where: { userId: user.id },
      select: { dayOfWeek: true },
    }),
    prisma.booking.findMany({
      where: { userId: user.id },
      select: {
        id: true,
        clientName: true,
        clientPhone: true,
        clientEmail: true,
        startTime: true,
        status: true,
        currency: true,
        priceSnapshot: true,
        service: {
          select: { title: true },
        },
      },
      orderBy: { createdAt: "desc" },
      take: 25,
    }),
    prisma.clientNote.findMany({
      where: { userId: user.id },
      select: {
        contactKey: true,
        displayName: true,
        phone: true,
        email: true,
      },
      orderBy: { updatedAt: "desc" },
      take: 20,
    }),
  ]);

  const enabledDaysOfWeek = Array.from(
    new Set(availabilities.map((item) => item.dayOfWeek))
  );

  const recentBookings: CommandPaletteBookingItem[] = bookings
    .slice(0, 15)
    .map((booking) => ({
      id: booking.id,
      clientName: booking.clientName,
      serviceTitle: booking.service.title,
      dateLabel: formatDateDDMMYYYY(booking.startTime, user.timezone),
      timeLabel: formatUtcTimeInZone(booking.startTime, user.timezone),
      status: booking.status,
      priceLabel: formatPriceFromCents(booking.priceSnapshot, booking.currency),
    }));

  const notesByKey = new Map(
    clientNotes.map((note) => [note.contactKey, note])
  );
  const clientMap = new Map<string, CommandPaletteClientItem>();

  for (const booking of bookings) {
    const contactKey = buildClientContactKey({
      clientPhone: booking.clientPhone,
      clientEmail: booking.clientEmail,
      clientName: booking.clientName,
    });
    const existing = clientMap.get(contactKey);
    if (existing) {
      existing.totalBookings += 1;
      continue;
    }

    const note = notesByKey.get(contactKey);
    const displayName = note?.displayName || booking.clientName;
    const formattedPhone = formatSriLankanPhone(
      note?.phone ?? booking.clientPhone
    );
    const email = note?.email ?? booking.clientEmail;

    clientMap.set(contactKey, {
      contactKey,
      displayName,
      secondaryLabel:
        [formattedPhone || null, email].filter(Boolean).join(" · ") ||
        "No contact details",
      totalBookings: 1,
    });
  }

  for (const note of clientNotes) {
    if (clientMap.has(note.contactKey)) continue;
    const formattedPhone = formatSriLankanPhone(note.phone);
    clientMap.set(note.contactKey, {
      contactKey: note.contactKey,
      displayName: note.displayName,
      secondaryLabel:
        [formattedPhone || null, note.email].filter(Boolean).join(" · ") ||
        "Saved contact",
      totalBookings: 0,
    });
  }

  const recentClients = Array.from(clientMap.values()).slice(0, 15);

  return (
    <CommandPalette
      bookingSlug={user.slug}
      providerId={user.id}
      providerTimezone={user.timezone}
      todayDateStr={todayDateStr}
      services={services}
      enabledDaysOfWeek={enabledDaysOfWeek}
      recentBookings={recentBookings}
      recentClients={recentClients}
    />
  );
}

async function HeaderNotificationCenter() {
  const user = await getCurrentUser();
  if (!user) {
    return null;
  }

  const nowMs = new Date().getTime();

  const [bookings, payments] = await Promise.all([
    prisma.booking.findMany({
      where: { userId: user.id },
      select: {
        id: true,
        clientName: true,
        status: true,
        startTime: true,
        createdAt: true,
        updatedAt: true,
        statusUpdatedAt: true,
        currency: true,
        priceSnapshot: true,
        service: {
          select: { title: true },
        },
      },
      orderBy: { updatedAt: "desc" },
      take: 15,
    }),
    prisma.paymentRecord.findMany({
      where: { userId: user.id },
      select: {
        id: true,
        type: true,
        method: true,
        amount: true,
        currency: true,
        createdAt: true,
        booking: {
          select: {
            clientName: true,
            service: {
              select: { title: true },
            },
          },
        },
      },
      orderBy: [{ createdAt: "desc" }, { recordedAt: "desc" }],
      take: 12,
    }),
  ]);

  const bookingActivities: NotificationActivityItem[] = bookings.map(
    (booking) => {
      const slotDate = formatDateDDMMYYYY(booking.startTime, user.timezone);
      const slotTime = formatUtcTimeInZone(booking.startTime, user.timezone);

      if (booking.status === "CANCELLED") {
        const eventDate = booking.statusUpdatedAt ?? booking.updatedAt;
        return {
          id: `cancel-${booking.id}-${eventDate.getTime()}`,
          kind: "CANCELLATION",
          title: "Booking cancelled",
          description: `${booking.clientName} · ${booking.service.title} (${slotDate}, ${slotTime})`,
          timeLabel: formatRelativeActivityTime(
            eventDate,
            nowMs,
            user.timezone
          ),
          timestampMs: eventDate.getTime(),
          href: `/dashboard/bookings?filter=cancelled&q=${encodeURIComponent(
            booking.clientName
          )}`,
          badgeText: "Cancelled",
        };
      }

      const eventDate = booking.createdAt;
      const isPending = booking.status === "PENDING";
      return {
        id: `booking-${booking.id}`,
        kind: "BOOKING",
        title: isPending ? "Pending booking request" : "New booking",
        description: `${booking.clientName} · ${booking.service.title} (${slotDate}, ${slotTime})`,
        timeLabel: formatRelativeActivityTime(eventDate, nowMs, user.timezone),
        timestampMs: eventDate.getTime(),
        href: `/dashboard/bookings?filter=${
          isPending ? "pending" : "all"
        }&q=${encodeURIComponent(booking.clientName)}`,
        badgeText: formatPriceFromCents(booking.priceSnapshot, booking.currency),
      };
    }
  );

  const paymentActivities: NotificationActivityItem[] = payments.map(
    (payment) => {
      const formattedAmount = formatPriceFromCents(
        payment.amount,
        payment.currency
      );
      const isRefund = payment.type === "REFUND";
      const isDeposit = payment.type === "DEPOSIT";
      const clientLabel = payment.booking?.clientName ?? "Standalone payment";
      const servicePart = payment.booking?.service.title
        ? ` · ${payment.booking.service.title}`
        : "";

      return {
        id: `payment-${payment.id}`,
        kind: "PAYMENT",
        title: isRefund
          ? "Refund issued"
          : isDeposit
            ? "Deposit received"
            : "Payment recorded",
        description: `${clientLabel} · ${getPaymentMethodLabel(
          payment.method
        )}${servicePart}`,
        timeLabel: formatRelativeActivityTime(
          payment.createdAt,
          nowMs,
          user.timezone
        ),
        timestampMs: payment.createdAt.getTime(),
        href: "/dashboard/payments",
        badgeText: isRefund ? `-${formattedAmount}` : formattedAmount,
      };
    }
  );

  const items = [...bookingActivities, ...paymentActivities]
    .sort((a, b) => b.timestampMs - a.timestampMs)
    .slice(0, 15);

  return <NotificationCenter userId={user.id} items={items} />;
}

function SidebarFallback() {
  return (
    <div className="flex flex-1 flex-col justify-between gap-6">
      <div className="space-y-4">
        <div className="space-y-1.5">
          <Skeleton className="h-3.5 w-16" />
          <Skeleton className="h-9 w-full" />
          <Skeleton className="h-9 w-full" />
          <Skeleton className="h-9 w-full" />
          <Skeleton className="h-9 w-full" />
        </div>
        <div className="space-y-1.5">
          <Skeleton className="h-3.5 w-16" />
          <Skeleton className="h-9 w-full" />
          <Skeleton className="h-9 w-full" />
          <Skeleton className="h-9 w-full" />
          <Skeleton className="h-9 w-full" />
        </div>
      </div>
      <Skeleton className="h-12 w-full" />
    </div>
  );
}

function CommandTriggerFallback() {
  return (
    <span
      aria-hidden="true"
      className="inline-flex h-9 w-9 items-center justify-center rounded-[8px] border border-border bg-surface text-muted sm:w-52 md:w-60 sm:justify-start sm:px-2.5"
    >
      <Search className="h-3.5 w-3.5" />
    </span>
  );
}

function NotificationTriggerFallback() {
  return (
    <span
      aria-hidden="true"
      className="inline-flex h-9 w-9 items-center justify-center rounded-[8px] border border-border bg-surface text-muted"
    >
      <Bell className="h-4 w-4" />
    </span>
  );
}

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen overflow-x-hidden bg-background text-foreground lg:flex">
      <aside className="hidden lg:flex lg:w-[250px] lg:shrink-0 lg:flex-col lg:border-r lg:border-border lg:bg-sidebar print:hidden">
        <div className="flex h-16 items-center gap-2.5 border-b border-border px-5">
          <Link
            href="/dashboard"
            className="inline-flex items-center rounded-[8px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
          >
            <ClientFlowLogo variant="horizontal" theme="auto" size="md" />
          </Link>
        </div>

        <div className="flex flex-1 flex-col p-4">
          <Suspense fallback={<SidebarFallback />}>
            <SidebarNavWithProfile />
          </Suspense>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-border bg-surface/95 px-4 backdrop-blur-md sm:px-6 lg:px-8 print:hidden">
          <div className="flex min-w-0 items-center gap-2.5 lg:hidden">
            <Link
              href="/dashboard"
              className="inline-flex items-center rounded-[8px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
            >
              <ClientFlowLogo variant="horizontal" theme="auto" size="sm" />
            </Link>
          </div>

          <div className="hidden min-w-0 lg:flex">
            <Suspense fallback={<Skeleton className="h-5 w-36" />}>
              <WorkspaceBreadcrumb />
            </Suspense>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <Suspense fallback={<CommandTriggerFallback />}>
              <HeaderCommandPalette />
            </Suspense>
            <Suspense fallback={<NotificationTriggerFallback />}>
              <HeaderNotificationCenter />
            </Suspense>
            <ThemeToggle variant="dropdown" />
            <Suspense fallback={null}>
              <HeaderPublicLink />
            </Suspense>
            <Suspense fallback={<Skeleton className="h-8 w-8 rounded-full" />}>
              <HeaderUserMenu />
            </Suspense>
          </div>
        </header>

        <Suspense fallback={null}>
          <HeaderDemoBanner />
        </Suspense>

        <main className="mx-auto w-full max-w-6xl flex-1 px-4 pt-6 pb-24 sm:px-6 lg:px-8 lg:py-8">
          {children}
        </main>
      </div>

      <Suspense fallback={null}>
        <MobileNavWithProfile />
      </Suspense>
    </div>
  );
}
