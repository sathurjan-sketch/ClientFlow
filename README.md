# ClientFlow — Your business. Your schedule. Simplified.

ClientFlow is a full-stack SaaS appointment booking, client CRM, and cash/bank-transfer ledger platform built for solo service providers, consultants, tutors, studios, and salons—tailored with Sri Lankan localization (`LKR / Rs.`, `Asia/Colombo`, `+94` WhatsApp workflows, and PDPA privacy controls) alongside `USD` support.

---

## Key Capabilities

- **Public Storefront & 4-Step Mobile Scheduler (`/[slug]`, `/[slug]/[serviceId]`):** Responsive service catalog displaying `LKR (Rs.)` / `USD ($)` fees, session locations (`In-Person`, `Online`, `Client Location`), payment terms (`Pay Later`, `Deposit Required`, `Full Payment at Session`), and a 4-step slot-to-confirmation booking flow with zero client sign-in required.
- **Zero Double-Bookings & Cross-Service Overlap Prevention:** Every online booking, manual entry, and reschedule executes inside a `Serializable` PostgreSQL transaction backed by unified `queryAvailableSlots()` checks, accounting for existing bookings across *all* services plus `bufferBeforeMinutes` / `bufferAfterMinutes`, `minNoticeMinutes`, and `maxHorizonDays`.
- **Self-Service Guest Manage Links (`/booking/manage/[token]` & `/booking/confirmation/[id]`):** Cryptographic 48-hex `manageToken` URLs let clients inspect receipts, view Google Maps directions, send WhatsApp confirmations, reschedule atomically without forfeiting their existing slot on failure, or cancel within configurable notice windows.
- **Multi-Interval Weekly Schedules & Holiday Overrides (`/dashboard/schedule`, `/dashboard/calendar`):** Split daily shifts for lunch/prayer breaks, apply full-day or partial-hour overrides, load upcoming Sri Lankan public/Poya holiday closures in one click, and view appointments across Day, Week, Month, and Agenda calendar modes.
- **Walk-In / Phone / WhatsApp Bookings (`/dashboard/bookings`):** Providers record manual bookings directly into open calendar slots alongside tagged public link reservations.
- **Cash, Bank Transfer & Deposit Payment Ledger (`/dashboard/payments`):** Log `PAYMENT`, `DEPOSIT`, and `REFUND` entries with `CASH`, `BANK_TRANSFER`, `ONLINE_DEPOSIT`, or `OTHER` methods and slip references. Booking `paymentStatus` updates automatically (`UNPAID` &rarr; `DEPOSIT_PAID` &rarr; `PAID`), LKR and USD totals stay strictly segregated, and dashboard **Recorded Revenue** only counts actual logged transactions (`Payments + Deposits - Refunds`).
- **Client CRM Directory & PDPA Data Rights (`/dashboard/clients`, `/dashboard/settings`):** Groups repeat clients automatically by normalized `+94` phone or email, shows visit stats and recorded spending, stores private notes and WhatsApp opt-in status, exports formula-safe CSV sheets (`/api/dashboard/clients/export`) or full JSON backups (`/api/dashboard/account/export`), and supports irreversible PDPA client PII anonymization while keeping accounting totals intact.
- **Durable Email & Reminder Queue:** Persists `NotificationJob` audit records (`CONFIRMATION`, `RESCHEDULE`, `CANCELLATION`, `REMINDER_24H`, `REMINDER_1H`) processed by `/api/cron/reminders` with automatic pending-reminder cancellation on reschedule/cancel/no-show.
- **Abuse & Bot Hardening:** Memory-bounded sliding-window rate limiter on `/api/public/slots` (`60/min/IP`), booking submissions (`10/10m/IP`, `5/10m/contact`), guest manage actions (`15/10m`), plus a silent form honeypot field.

---

## Tech Stack

| Layer | Technology |
| --- | --- |
| Framework | **Next.js 16** (App Router, `cacheComponents: true` with `<Suspense>` streaming) & **React 19** |
| Language & Validation | **TypeScript** (strict) & **Zod v4** |
| Styling & Icons | **Tailwind CSS v4**, custom semantic Teal Light / Midnight Dark CSS tokens, **lucide-react**, **next-themes**, **qrcode** |
| ORM & Database | **Prisma 7** (`@prisma/adapter-pg`) & **Neon PostgreSQL** |
| Authentication | **Clerk (`@clerk/nextjs` v7)** |
| Email & Hosting | **Resend** transactional email & **Vercel** |

---

## Architecture Highlights

1. **Tenant Isolation Everywhere:** All authenticated server actions and `/api/dashboard/*` exports call `requireCurrentUser()` (backed by Clerk `auth()`) and scope every Prisma `findFirst`, `updateMany`, `deleteMany`, and `create` by `userId: user.id`, including validating booking ownership before attaching `PaymentRecord` rows or running PDPA erasure.
2. **Serializable Slot Engine (`src/lib/slots.ts`, `src/lib/booking-slots.ts`):** DST-safe UTC conversion (`zonedWallTimeToUtc`), multi-interval availability parsing, service buffer expansion, and `Serializable` transactions prevent concurrent race conditions (`P2034` handled gracefully).
3. **Public Projection Hygiene:** Storefront, slot API, receipt, and manage-link queries use explicit Prisma `select` projections that omit internal identifiers (`clerkId`, private provider email on public views, `ClientNote.privateNotes`, and `NotificationJob` tables).

---

## Database Schema Summary

Defined in [prisma/schema.prisma](prisma/schema.prisma):

- `User`: Provider identity (`clerkId`, `email`, `slug`, `timezone`, `currency`, `phone`, `bio`, `businessAddress`, `mapUrl`, `cancellationNoticeHours`).
- `Service`: Bookable services (`durationInMinutes`, `price` in minor units, `currency`, `locationType`, `paymentPolicy`, `depositAmount`, buffer/notice/horizon rules, `isActive`).
- `Availability` & `ScheduleOverride`: Multi-interval weekly working windows plus date-specific full closures or partial blocks.
- `Booking`: Appointments with `priceSnapshot`, `currency`, `manageToken`, `source` (`PUBLIC_LINK`, `MANUAL_PHONE`, `WHATSAPP`, `WALK_IN`), `status` (`PENDING`, `CONFIRMED`, `COMPLETED`, `CANCELLED`, `NO_SHOW`), and `paymentStatus`.
- `PaymentRecord`: Ledger entries (`PAYMENT`, `DEPOSIT`, `REFUND`; `CASH`, `BANK_TRANSFER`, `ONLINE_DEPOSIT`, `OTHER`, slip `reference`, `recordedAt`).
- `ClientNote`: Per-provider CRM profile notes (`userId + contactKey`, `whatsappOptIn`, `privateNotes`).
- `NotificationJob`: Durable notification audit & 24h/1h email reminder queue (`PENDING`, `SENT`, `FAILED`, `SKIPPED`).

---

## Local Setup & Commands

### 1. Environment Variables

Copy `.env.example` to `.env` and populate your credentials:

```env
DATABASE_URL="postgresql://USER:PASSWORD@HOST:5432/clientflow?sslmode=verify-full"

NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY="pk_test_..."
CLERK_SECRET_KEY="sk_test_..."
NEXT_PUBLIC_CLERK_SIGN_IN_URL="/sign-in"
NEXT_PUBLIC_CLERK_SIGN_UP_URL="/sign-up"
NEXT_PUBLIC_CLERK_SIGN_IN_FALLBACK_REDIRECT_URL=/dashboard
NEXT_PUBLIC_CLERK_SIGN_UP_FALLBACK_REDIRECT_URL=/dashboard

NEXT_PUBLIC_APP_URL="http://localhost:3000"
RESEND_API_KEY="re_..."
RESEND_FROM_EMAIL="ClientFlow <bookings@yourdomain.com>"
CRON_SECRET="your_optional_bearer_secret_for_api_cron_reminders"
```

### 2. Install, Migrate, Seed & Verify

```bash
# Install dependencies
pnpm install

# Apply PostgreSQL migrations and generate Prisma Client
pnpm prisma migrate deploy
pnpm prisma generate

# Seed idempotent demo provider (/sarah-jenkins in LKR / Asia/Colombo)
pnpm db:seed

# Typecheck, lint, automated Neon acceptance tests, and production build
pnpm tsc --noEmit
pnpm lint
pnpm test:acceptance
pnpm build

# Start development server
pnpm dev
```

Automated acceptance tests (`scripts/acceptance-tests.ts`) verify cross-tenant isolation, `Serializable` booking concurrency & cross-service partial overlap rejection, price snapshot immutability, atomic reschedule & cancellation slot release, PDPA PII erasure, and sliding-window rate limiting with automatic cleanup of all temporary records.
