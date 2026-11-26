-- CreateEnum
CREATE TYPE "BookingSource" AS ENUM ('PUBLIC_LINK', 'MANUAL_PHONE', 'WHATSAPP', 'WALK_IN');

-- AlterEnum
ALTER TYPE "BookingStatus" ADD VALUE 'COMPLETED';
ALTER TYPE "BookingStatus" ADD VALUE 'NO_SHOW';

-- DropIndex
DROP INDEX "Availability_userId_dayOfWeek_key";

-- AlterTable
ALTER TABLE "Booking" ADD COLUMN     "manageToken" TEXT,
ADD COLUMN     "source" "BookingSource" NOT NULL DEFAULT 'PUBLIC_LINK',
ADD COLUMN     "statusUpdatedAt" TIMESTAMP(3),
ADD COLUMN     "statusUpdatedBy" TEXT;

UPDATE "Booking"
SET "manageToken" = md5(random()::text || clock_timestamp()::text || "id")
WHERE "manageToken" IS NULL;

ALTER TABLE "Booking" ALTER COLUMN "manageToken" SET NOT NULL;

-- AlterTable
ALTER TABLE "Service" ADD COLUMN     "bufferAfterMinutes" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "bufferBeforeMinutes" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "maxHorizonDays" INTEGER NOT NULL DEFAULT 60,
ADD COLUMN     "minNoticeMinutes" INTEGER NOT NULL DEFAULT 60;

-- AlterTable
ALTER TABLE "User" ADD COLUMN     "cancellationNoticeHours" INTEGER NOT NULL DEFAULT 24;

-- CreateTable
CREATE TABLE "ScheduleOverride" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "date" TEXT NOT NULL,
    "isClosed" BOOLEAN NOT NULL DEFAULT true,
    "startTime" TEXT,
    "endTime" TEXT,
    "reason" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ScheduleOverride_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ScheduleOverride_userId_date_idx" ON "ScheduleOverride"("userId", "date");

-- CreateIndex
CREATE INDEX "Availability_userId_dayOfWeek_idx" ON "Availability"("userId", "dayOfWeek");

-- CreateIndex
CREATE UNIQUE INDEX "Booking_manageToken_key" ON "Booking"("manageToken");

-- AddForeignKey
ALTER TABLE "ScheduleOverride" ADD CONSTRAINT "ScheduleOverride_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
