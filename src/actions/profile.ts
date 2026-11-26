"use server";

import { revalidatePath } from "next/cache";
import { Prisma } from "@/generated/prisma/client";
import { requireCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
  type ProfileActionState,
  type ProfileField,
  profileSchema,
} from "@/lib/validations/profile";

const PROFILE_FIELDS = new Set<ProfileField>([
  "name",
  "slug",
  "timezone",
  "currency",
  "cancellationNoticeHours",
  "phone",
  "bio",
  "businessAddress",
  "mapUrl",
]);

function getStringField(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value : "";
}

export async function updateProfileAction(
  _prevState: ProfileActionState,
  formData: FormData
): Promise<ProfileActionState> {
  const user = await requireCurrentUser();

  const parsed = profileSchema.safeParse({
    name: getStringField(formData, "name"),
    slug: getStringField(formData, "slug"),
    timezone: getStringField(formData, "timezone"),
    currency: getStringField(formData, "currency") || user.currency || "LKR",
    cancellationNoticeHours:
      getStringField(formData, "cancellationNoticeHours") ||
      String(user.cancellationNoticeHours),
    phone: getStringField(formData, "phone"),
    bio: getStringField(formData, "bio"),
    businessAddress: getStringField(formData, "businessAddress"),
    mapUrl: getStringField(formData, "mapUrl"),
  });

  if (!parsed.success) {
    const fieldErrors: ProfileActionState["fieldErrors"] = {};
    for (const issue of parsed.error.issues) {
      const field = issue.path[0];
      if (
        typeof field === "string" &&
        PROFILE_FIELDS.has(field as ProfileField) &&
        !fieldErrors[field as ProfileField]
      ) {
        fieldErrors[field as ProfileField] = issue.message;
      }
    }

    return {
      success: false,
      message: "Please review the highlighted fields.",
      fieldErrors,
    };
  }

  const {
    name,
    slug,
    timezone,
    currency,
    cancellationNoticeHours,
    phone,
    bio,
    businessAddress,
    mapUrl,
  } = parsed.data;

  const existingSlugOwner = await prisma.user.findFirst({
    where: {
      slug,
      id: { not: user.id },
    },
    select: { id: true },
  });

  if (existingSlugOwner) {
    return {
      success: false,
      fieldErrors: {
        slug: "This booking URL is already taken.",
      },
    };
  }

  try {
    await prisma.user.update({
      where: { id: user.id },
      data: {
        name,
        slug,
        timezone,
        currency,
        cancellationNoticeHours,
        phone,
        bio,
        businessAddress,
        mapUrl,
      },
    });
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      return {
        success: false,
        fieldErrors: {
          slug: "This booking URL is already taken.",
        },
      };
    }

    throw error;
  }

  revalidatePath("/dashboard");
  revalidatePath("/dashboard/settings");
  revalidatePath("/dashboard/services");
  revalidatePath(`/${slug}`);
  if (user.slug && user.slug !== slug) {
    revalidatePath(`/${user.slug}`);
  }

  return {
    success: true,
    message: "Settings updated successfully.",
  };
}
