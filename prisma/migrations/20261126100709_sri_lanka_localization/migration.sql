-- AlterTable
ALTER TABLE "Booking" ADD COLUMN     "clientPhone" TEXT,
ADD COLUMN     "currency" TEXT NOT NULL DEFAULT 'LKR',
ADD COLUMN     "priceSnapshot" INTEGER NOT NULL DEFAULT 0,
ALTER COLUMN "clientEmail" DROP NOT NULL;

-- AlterTable
ALTER TABLE "Service" ADD COLUMN     "currency" TEXT NOT NULL DEFAULT 'LKR',
ADD COLUMN     "locationDetails" TEXT,
ADD COLUMN     "locationType" TEXT NOT NULL DEFAULT 'IN_PERSON';

-- AlterTable
ALTER TABLE "User" ADD COLUMN     "bio" TEXT,
ADD COLUMN     "businessAddress" TEXT,
ADD COLUMN     "currency" TEXT NOT NULL DEFAULT 'LKR',
ADD COLUMN     "mapUrl" TEXT,
ADD COLUMN     "phone" TEXT,
ALTER COLUMN "timezone" SET DEFAULT 'Asia/Colombo';

-- Preserve pre-migration USD pricing on existing Services and Bookings
UPDATE "Service"
SET "currency" = 'USD';

UPDATE "Booking" AS b
SET
  "currency" = 'USD',
  "priceSnapshot" = COALESCE(s."price", 0)
FROM "Service" AS s
WHERE b."serviceId" = s."id";
