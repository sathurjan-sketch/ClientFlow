"use server";

import { revalidatePath } from "next/cache";
import { requireCurrentUser } from "@/lib/auth";
import {
  DEMO_WORKSPACE_CLERK_ID,
  resetAndSeedDemoWorkspace,
} from "@/lib/demo-seed";

export type ResetDemoActionResult = {
  success: boolean;
  message: string;
};

/**
 * Strictly backend-enforced reset action that restores the Demo Workspace to
 * its original realistic sample dataset and rejects any non-demo account.
 */
export async function resetDemoWorkspaceAction(): Promise<ResetDemoActionResult> {
  const user = await requireCurrentUser();

  if (!user.isDemo || user.clerkId !== DEMO_WORKSPACE_CLERK_ID) {
    return {
      success: false,
      message: "Unauthorized: Reset is only permitted for the Demo Workspace.",
    };
  }

  await resetAndSeedDemoWorkspace();

  revalidatePath("/dashboard");
  revalidatePath("/dashboard/calendar");
  revalidatePath("/dashboard/bookings");
  revalidatePath("/dashboard/clients");
  revalidatePath("/dashboard/services");
  revalidatePath("/dashboard/schedule");
  revalidatePath("/dashboard/payments");
  revalidatePath("/dashboard/settings");

  return {
    success: true,
    message: "Demo workspace restored to original sample data.",
  };
}
