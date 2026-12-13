import { cache } from "react";
import { cookies } from "next/headers";
import { auth, currentUser } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";
import { ensureDemoWorkspaceInitialized } from "@/lib/demo-seed";
import {
  DEMO_SESSION_COOKIE_NAME,
  verifySignedDemoToken,
} from "@/lib/demo-session";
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
  isDemo: true,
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
 * Request-deduplicated authenticated user lookup; returns the seeded Demo
 * Workspace user when a signed demo session cookie is active, else the Clerk user.
 */
export const getCurrentUser = cache(async () => {
  const cookieStore = await cookies();
  const demoCookie = cookieStore.get(DEMO_SESSION_COOKIE_NAME)?.value;
  if (await verifySignedDemoToken(demoCookie)) {
    const demoUser = await ensureDemoWorkspaceInitialized();
    return {
      id: demoUser.id,
      clerkId: demoUser.clerkId,
      email: demoUser.email,
      name: demoUser.name,
      slug: demoUser.slug,
      timezone: demoUser.timezone,
      currency: demoUser.currency,
      phone: demoUser.phone,
      bio: demoUser.bio,
      businessAddress: demoUser.businessAddress,
      mapUrl: demoUser.mapUrl,
      cancellationNoticeHours: demoUser.cancellationNoticeHours,
      isDemo: demoUser.isDemo,
    };
  }

  const { userId } = await auth();
  if (!userId) {
    return null;
  }

  return fetchAndProvisionUser(userId);
});

/**
 * Ensures an authenticated Clerk session (or signed Demo Workspace session)
 * and returns the request-cached PostgreSQL User record. Redirects to /sign-in otherwise.
 */
export const requireCurrentUser = cache(async () => {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/sign-in");
  }

  return user;
});
