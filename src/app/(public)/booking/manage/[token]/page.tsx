import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ClientFlowLogo } from "@/components/brand/ClientFlowLogo";
import { GuestBookingManager } from "@/components/public/GuestBookingManager";
import { PublicLegalFooter } from "@/components/public/PublicLegalFooter";
import { ThemeToggle } from "@/components/theme/ThemeToggle";
import { Card, CardContent } from "@/components/ui/Card";
import { Skeleton } from "@/components/ui/Skeleton";
import { prisma } from "@/lib/prisma";

async function ManageBookingContent({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const trimmedToken = token.trim();
  if (!trimmedToken) {
    notFound();
  }

  const booking = await prisma.booking.findUnique({
    where: { manageToken: trimmedToken },
    select: {
      id: true,
      manageToken: true,
      status: true,
      paymentStatus: true,
      startTime: true,
      endTime: true,
      clientName: true,
      clientPhone: true,
      clientEmail: true,
      clientNotes: true,
      currency: true,
      priceSnapshot: true,
      service: {
        select: {
          id: true,
          title: true,
          durationInMinutes: true,
          locationType: true,
          locationDetails: true,
          paymentPolicy: true,
          depositAmount: true,
          maxHorizonDays: true,
        },
      },
      user: {
        select: {
          id: true,
          name: true,
          slug: true,
          timezone: true,
          phone: true,
          businessAddress: true,
          mapUrl: true,
          cancellationNoticeHours: true,
          availabilities: {
            select: { dayOfWeek: true },
          },
        },
      },
    },
  });

  if (!booking) {
    notFound();
  }

  const now = new Date();
  const providerName = booking.user.name || booking.user.slug || "Provider";
  const enabledDaysOfWeek = Array.from(
    new Set(booking.user.availabilities.map((a) => a.dayOfWeek))
  );

  return (
    <GuestBookingManager
      nowMs={now.getTime()}
      booking={{
        id: booking.id,
        manageToken: booking.manageToken,
        status: booking.status,
        paymentStatus: booking.paymentStatus,
        startTimeIso: booking.startTime.toISOString(),
        endTimeIso: booking.endTime.toISOString(),
        clientName: booking.clientName,
        clientPhone: booking.clientPhone,
        clientEmail: booking.clientEmail,
        clientNotes: booking.clientNotes,
        currency: booking.currency,
        priceSnapshot: booking.priceSnapshot,
        service: booking.service,
        provider: {
          id: booking.user.id,
          name: providerName,
          slug: booking.user.slug,
          timezone: booking.user.timezone,
          phone: booking.user.phone,
          businessAddress: booking.user.businessAddress,
          mapUrl: booking.user.mapUrl,
          cancellationNoticeHours: booking.user.cancellationNoticeHours,
          enabledDaysOfWeek,
        },
      }}
    />
  );
}

function ManageBookingSkeleton() {
  return (
    <Card>
      <CardContent className="space-y-6 p-8">
        <Skeleton className="h-8 w-64" />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Skeleton className="h-14" />
          <Skeleton className="h-14" />
          <Skeleton className="h-14" />
          <Skeleton className="h-14" />
        </div>
        <Skeleton className="h-12" />
      </CardContent>
    </Card>
  );
}

export default function GuestManageBookingPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  return (
    <main className="min-h-screen bg-background px-4 py-10 sm:px-6 lg:py-14">
      <div className="mx-auto max-w-2xl space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Link href="/" className="inline-flex items-center">
            <ClientFlowLogo variant="horizontal" theme="auto" size="sm" />
          </Link>
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center rounded-full border border-primary-border bg-primary-soft px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-primary-soft-foreground">
              Manage Booking
            </span>
            <ThemeToggle variant="dropdown" />
          </div>
        </div>
        <Suspense fallback={<ManageBookingSkeleton />}>
          <ManageBookingContent params={params} />
        </Suspense>
        <PublicLegalFooter />
      </div>
    </main>
  );
}
