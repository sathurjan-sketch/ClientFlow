import { auth, currentUser } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";

/**
 * Ensures an authenticated Clerk session and syncs the corresponding
 * PostgreSQL User record. Redirects to /sign-in when unauthenticated.
 */
export async function requireCurrentUser() {
  const { userId } = await auth();
  if (!userId) {
    redirect("/sign-in");
  }

  const clerkUser = await currentUser();
  if (!clerkUser) {
    redirect("/sign-in");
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
  });
}
