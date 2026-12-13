import { NextResponse } from "next/server";
import { DEMO_SESSION_COOKIE_NAME } from "@/lib/demo-session";

export async function POST(request: Request) {
  const redirectUrl = new URL("/sign-in", request.url);
  const response = NextResponse.redirect(redirectUrl, { status: 303 });
  response.cookies.set(DEMO_SESSION_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  });
  return response;
}
