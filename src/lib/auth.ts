import { cache } from "react";
import { auth, currentUser } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";

const USER_AUTH_SELECT = {
  id: true,
  clerkId: true,
  email: true,
  name: true,
  slug: true,
  timezone: true,
  currency: true,
  phone: true,
  bio: true,
  businessAddress: true,
  mapUrl: true,
  cancellationNoticeHours: true,
} as const;

const fetchAndProvisionUser = cache(async (userId: string) => {
  const existing = await prisma.user.findUnique({
    where: { clerkId: userId },
    select: USER_AUTH_SELECT,
  });

  if (existing) {
    return existing;
  }

  const clerkUser = await currentUser();
  if (!clerkUser) {
    return null;
  }

  const primaryEmail =
    clerkUser.emailAddresses.find(
      (email) => email.id === clerkUser.primaryEmailAddressId
    )?.emailAddress ?? clerkUser.emailAddresses[0]?.emailAddress;

  if (!primaryEmail) {
    throw new Error("Authenticated user does not have an email address.");
  }

  const fullName =
    [clerkUser.firstName, clerkUser.lastName]
      .filter(Boolean)
      .join(" ")
      .trim() ||
    clerkUser.username ||
    null;

  return prisma.user.upsert({
    where: { clerkId: userId },
    update: {
      email: primaryEmail,
    },
    create: {
      clerkId: userId,
      email: primaryEmail,
      name: fullName,
    },
    select: USER_AUTH_SELECT,
  });
});

/**
 * Request-deduplicated authenticated user lookup; returns null when signed out.
 */
export const getCurrentUser = cache(async () => {
  const { userId } = await auth();
  if (!userId) {
    return null;
  }

  return fetchAndProvisionUser(userId);
});

/**
 * Ensures an authenticated Clerk session and returns the request-cached
 * PostgreSQL User record. Redirects to /sign-in when unauthenticated.
 */
export const requireCurrentUser = cache(async () => {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/sign-in");
  }

  return user;
});
