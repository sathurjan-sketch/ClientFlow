import { NextResponse } from "next/server";
import { getAvailableSlotsForService } from "@/lib/booking-slots";
import { checkRateLimit, getClientIpFromHeaders } from "@/lib/rate-limit";
import { parseDateString } from "@/lib/slots";

export async function GET(request: Request) {
  try {
    const clientIp = getClientIpFromHeaders(request.headers);
    const rate = checkRateLimit({
      key: `public-slots:${clientIp}`,
      limit: 60,
      windowMs: 60_000,
    });

    if (!rate.allowed) {
      return NextResponse.json(
        { error: "Too many requests. Please wait a moment." },
        {
          status: 429,
          headers: {
            "Retry-After": String(rate.retryAfterSeconds),
          },
        }
      );
    }

    const { searchParams } = new URL(request.url);
    const providerId = searchParams.get("providerId")?.trim() ?? "";
    const serviceId = searchParams.get("serviceId")?.trim() ?? "";
    const date = searchParams.get("date")?.trim() ?? "";
    const manageToken = searchParams.get("manageToken")?.trim() || undefined;

    if (!providerId || !serviceId || !parseDateString(date)) {
      return NextResponse.json(
        { error: "Invalid query parameters." },
        { status: 400 }
      );
    }

    const result = await getAvailableSlotsForService({
      providerId,
      serviceId,
      dateStr: date,
      manageToken,
    });

    if (!result) {
      return NextResponse.json(
        { error: "Service not found." },
        { status: 404 }
      );
    }

    return NextResponse.json(
      {
        slots: result.slots,
        providerTimezone: result.providerTimezone,
      },
      { status: 200 }
    );
  } catch {
    return NextResponse.json(
      { error: "Unable to load available slots." },
      { status: 500 }
    );
  }
}
