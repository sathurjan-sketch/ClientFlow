"use server";

import { revalidatePath } from "next/cache";
import { Prisma } from "@/generated/prisma/client";
import { requireCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
  type ServiceActionState,
  type ServiceField,
  type ServiceInput,
  serviceSchema,
} from "@/lib/validations/service";

const SERVICE_FIELDS = new Set<ServiceField>([
  "title",
  "description",
  "durationInMinutes",
  "currency",
  "priceInDollars",
  "locationType",
  "locationDetails",
  "paymentPolicy",
  "depositAmount",
  "bufferBeforeMinutes",
  "bufferAfterMinutes",
  "minNoticeMinutes",
  "maxHorizonDays",
  "isActive",
]);

function getStringField(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value : "";
}

function getOptionalBooleanField(
  formData: FormData,
  key: string
): boolean | undefined {
  const entries = formData.getAll(key);
  if (entries.length === 0) {
    return undefined;
  }

  const lastEntry = entries[entries.length - 1];
  if (typeof lastEntry !== "string") {
    return undefined;
  }

  const normalized = lastEntry.trim().toLowerCase();
  if (normalized === "true" || normalized === "on" || normalized === "1") {
    return true;
  }
  if (normalized === "false" || normalized === "off" || normalized === "0") {
    return false;
  }
  return undefined;
}

function parseServiceFormData(
  formData: FormData,
  defaultCurrency: string
):
  | { success: true; data: ServiceInput }
  | { success: false; state: ServiceActionState } {
  const rawCurrency = getStringField(formData, "currency").trim().toUpperCase();
  const rawLocationType = getStringField(formData, "locationType")
    .trim()
    .toUpperCase();
  const rawPaymentPolicy = getStringField(formData, "paymentPolicy")
    .trim()
    .toUpperCase();

  const parsed = serviceSchema.safeParse({
    title: getStringField(formData, "title"),
    description: getStringField(formData, "description"),
    durationInMinutes: getStringField(formData, "durationInMinutes"),
    currency:
      rawCurrency ||
      (defaultCurrency.toUpperCase() === "USD" ? "USD" : "LKR"),
    priceInDollars: getStringField(formData, "priceInDollars"),
    locationType: rawLocationType || "IN_PERSON",
    locationDetails: getStringField(formData, "locationDetails"),
    paymentPolicy: rawPaymentPolicy || "PAY_LATER",
    depositAmount: getStringField(formData, "depositAmount") || "0",
    bufferBeforeMinutes: getStringField(formData, "bufferBeforeMinutes") || "0",
    bufferAfterMinutes: getStringField(formData, "bufferAfterMinutes") || "0",
    minNoticeMinutes: getStringField(formData, "minNoticeMinutes") || "60",
    maxHorizonDays: getStringField(formData, "maxHorizonDays") || "60",
    isActive: getOptionalBooleanField(formData, "isActive"),
  });

  if (parsed.success) {
    return { success: true, data: parsed.data };
  }

  const fieldErrors: ServiceActionState["fieldErrors"] = {};
  for (const issue of parsed.error.issues) {
    const field = issue.path[0];
    if (
      typeof field === "string" &&
      SERVICE_FIELDS.has(field as ServiceField) &&
      !fieldErrors[field as ServiceField]
    ) {
      fieldErrors[field as ServiceField] = issue.message;
    }
  }

  return {
    success: false,
    state: {
      success: false,
      message: "Please review the highlighted fields.",
      fieldErrors,
    },
  };
}

function revalidateServicePaths(slug: string | null) {
  revalidatePath("/dashboard/services");
  revalidatePath("/dashboard");
  if (slug) {
    revalidatePath(`/${slug}`);
  }
}

export async function createServiceAction(
  _prevState: ServiceActionState,
  formData: FormData
): Promise<ServiceActionState> {
  const user = await requireCurrentUser();

  const result = parseServiceFormData(formData, user.currency);
  if (!result.success) {
    return result.state;
  }

  const {
    title,
    description,
    durationInMinutes,
    currency,
    priceInCents,
    locationType,
    locationDetails,
    paymentPolicy,
    depositAmountInCents,
    bufferBeforeMinutes,
    bufferAfterMinutes,
    minNoticeMinutes,
    maxHorizonDays,
    isActive,
  } = result.data;

  await prisma.service.create({
    data: {
      userId: user.id,
      title,
      description,
      durationInMinutes,
      currency,
      price: priceInCents,
      locationType,
      locationDetails,
      paymentPolicy,
      depositAmount: depositAmountInCents,
      bufferBeforeMinutes,
      bufferAfterMinutes,
      minNoticeMinutes,
      maxHorizonDays,
      isActive,
    },
  });

  revalidateServicePaths(user.slug);

  return {
    success: true,
    message: "Service created successfully.",
  };
}

export async function updateServiceAction(
  serviceId: string,
  _prevState: ServiceActionState,
  formData: FormData
): Promise<ServiceActionState> {
  const user = await requireCurrentUser();

  const existing = await prisma.service.findFirst({
    where: { id: serviceId, userId: user.id },
    select: { id: true, currency: true },
  });

  if (!existing) {
    return {
      success: false,
      message: "Service not found.",
    };
  }

  const result = parseServiceFormData(formData, existing.currency);
  if (!result.success) {
    return result.state;
  }

  const {
    title,
    description,
    durationInMinutes,
    currency,
    priceInCents,
    locationType,
    locationDetails,
    paymentPolicy,
    depositAmountInCents,
    bufferBeforeMinutes,
    bufferAfterMinutes,
    minNoticeMinutes,
    maxHorizonDays,
    isActive,
  } = result.data;

  await prisma.service.update({
    where: { id: existing.id },
    data: {
      title,
      description,
      durationInMinutes,
      currency,
      price: priceInCents,
      locationType,
      locationDetails,
      paymentPolicy,
      depositAmount: depositAmountInCents,
      bufferBeforeMinutes,
      bufferAfterMinutes,
      minNoticeMinutes,
      maxHorizonDays,
      isActive,
    },
  });

  revalidateServicePaths(user.slug);

  return {
    success: true,
    message: "Service updated successfully.",
  };
}

export async function toggleServiceStatusAction(
  serviceId: string
): Promise<{ success: boolean; message: string }> {
  const user = await requireCurrentUser();

  const existing = await prisma.service.findFirst({
    where: { id: serviceId, userId: user.id },
    select: { id: true, isActive: true },
  });

  if (!existing) {
    return {
      success: false,
      message: "Service not found.",
    };
  }

  await prisma.service.update({
    where: { id: existing.id },
    data: { isActive: !existing.isActive },
  });

  revalidateServicePaths(user.slug);

  return {
    success: true,
    message: existing.isActive
      ? "Service deactivated."
      : "Service activated.",
  };
}

export async function deleteServiceAction(
  serviceId: string
): Promise<{ success: boolean; message: string }> {
  const user = await requireCurrentUser();

  const existing = await prisma.service.findFirst({
    where: { id: serviceId, userId: user.id },
    select: {
      id: true,
      _count: {
        select: { bookings: true },
      },
    },
  });

  if (!existing) {
    return {
      success: false,
      message: "Service not found.",
    };
  }

  if (existing._count.bookings > 0) {
    return {
      success: false,
      message:
        "Cannot delete a service with existing bookings. Deactivate it instead.",
    };
  }

  try {
    await prisma.service.delete({
      where: { id: existing.id },
    });
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2003"
    ) {
      return {
        success: false,
        message:
          "Cannot delete a service with existing bookings. Deactivate it instead.",
      };
    }

    throw error;
  }

  revalidateServicePaths(user.slug);

  return {
    success: true,
    message: "Service deleted successfully.",
  };
}
