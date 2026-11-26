import { NextResponse } from "next/server";
import { getAvailableSlotsForService } from "@/lib/booking-slots";
import { parseDateString } from "@/lib/slots";

export async function GET(request: Request) {
  try {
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
