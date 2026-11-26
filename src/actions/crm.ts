"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireCurrentUser } from "@/lib/auth";
import { anonymizeProviderClientData } from "@/lib/crm";
import { prisma } from "@/lib/prisma";
import { normalizeClientPhone } from "@/lib/sri-lanka";

const clientNoteSchema = z.object({
  contactKey: z.string().trim().min(1, "Client identifier is required.").max(160),
  displayName: z
    .string()
    .trim()
    .min(2, "Display name must be at least 2 characters.")
    .max(80, "Display name must be at most 80 characters."),
  phone: z
    .string()
    .trim()
    .optional()
    .nullable()
    .transform((val) => {
      if (!val || val.length === 0) return null;
      return normalizeClientPhone(val) ?? val;
    }),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .optional()
    .nullable()
    .transform((val, ctx) => {
      if (!val || val.length === 0) return null;
      const check = z.email().safeParse(val);
      if (!check.success) {
        ctx.addIssue({
          code: "custom",
          message: "Please enter a valid email address.",
        });
        return z.NEVER;
      }
      return check.data;
    }),
  whatsappOptIn: z.boolean().default(true),
  privateNotes: z
    .string()
    .trim()
    .max(2000, "Private notes must be at most 2,000 characters.")
    .optional()
    .nullable()
    .transform((val) => (val && val.length > 0 ? val : null)),
});

export type ClientNoteActionState = {
  success: boolean;
  message?: string;
};

function getStringField(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value : "";
}

function getBooleanField(formData: FormData, key: string): boolean {
  const entries = formData.getAll(key);
  if (entries.length === 0) return false;
  const last = entries[entries.length - 1];
  if (typeof last !== "string") return false;
  return last.trim().toLowerCase() === "true" || last.trim().toLowerCase() === "on";
}

export async function upsertClientNoteAction(
  _prevState: ClientNoteActionState,
  formData: FormData
): Promise<ClientNoteActionState> {
  const user = await requireCurrentUser();

  const parsed = clientNoteSchema.safeParse({
    contactKey: getStringField(formData, "contactKey"),
    displayName: getStringField(formData, "displayName"),
    phone: getStringField(formData, "phone"),
    email: getStringField(formData, "email"),
    whatsappOptIn: getBooleanField(formData, "whatsappOptIn"),
    privateNotes: getStringField(formData, "privateNotes"),
  });

  if (!parsed.success) {
    return {
      success: false,
      message:
        parsed.error.issues[0]?.message ?? "Unable to save client profile.",
    };
  }

  const { contactKey, displayName, phone, email, whatsappOptIn, privateNotes } =
    parsed.data;

  await prisma.clientNote.upsert({
    where: {
      userId_contactKey: {
        userId: user.id,
        contactKey,
      },
    },
    update: {
      displayName,
      phone,
      email,
      whatsappOptIn,
      privateNotes,
    },
    create: {
      userId: user.id,
      contactKey,
      displayName,
      phone,
      email,
      whatsappOptIn,
      privateNotes,
    },
  });

  revalidatePath("/dashboard/clients");

  return {
    success: true,
    message: "Client details saved.",
  };
}

export async function anonymizeClientRecordAction(
  contactKey: string
): Promise<{ success: boolean; message: string }> {
  const user = await requireCurrentUser();
  const trimmedKey = contactKey.trim();

  if (!trimmedKey) {
    return {
      success: false,
      message: "Client record identifier is required.",
    };
  }

  const outcome = await anonymizeProviderClientData({
    userId: user.id,
    contactKey: trimmedKey,
  });

  if (!outcome.found) {
    return {
      success: false,
      message: "Client record was not found.",
    };
  }

  revalidatePath("/dashboard");
  revalidatePath("/dashboard/clients");
  revalidatePath("/dashboard/bookings");
  revalidatePath("/dashboard/calendar");
  revalidatePath("/dashboard/payments");
  for (const bookingId of outcome.bookingIds) {
    revalidatePath(`/booking/confirmation/${bookingId}`);
  }
  for (const token of outcome.manageTokens) {
    revalidatePath(`/booking/manage/${token}`);
  }

  return {
    success: true,
    message:
      "Client personal data erased under PDPA. Financial ledger totals remain intact.",
  };
}
