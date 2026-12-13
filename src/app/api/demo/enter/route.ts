import { NextResponse } from "next/server";
import { ensureDemoWorkspaceInitialized } from "@/lib/demo-seed";
import {
  createSignedDemoToken,
  DEMO_SESSION_COOKIE_NAME,
  DEMO_SESSION_MAX_AGE_SECONDS,
} from "@/lib/demo-session";

export async function POST(request: Request) {
  await ensureDemoWorkspaceInitialized();

  const token = await createSignedDemoToken();
  if (!token) {
    return NextResponse.json(
      { error: "Demo session signing is unavailable." },
      { status: 500 }
    );
  }

  const redirectUrl = new URL("/dashboard", request.url);
  const response = NextResponse.redirect(redirectUrl, { status: 303 });
  response.cookies.set(DEMO_SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: DEMO_SESSION_MAX_AGE_SECONDS,
  });
  return response;
}
