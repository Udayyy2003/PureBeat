import { NextRequest, NextResponse } from "next/server";
import {
  getGoogleOAuthEnv,
  getRequestOrigin,
  getValidSession,
  SESSION_COOKIE_NAME,
} from "@/lib/auth";
import { getDbBackendName } from "@/lib/db";

export async function GET(request: NextRequest) {
  const { configured } = getGoogleOAuthEnv();
  const { session, publicUser, refreshedCookieValue } = await getValidSession();
  const origin = getRequestOrigin(request);

  const response = NextResponse.json({
    configured,
    dbBackend: getDbBackendName(),
    authenticated: Boolean(session && publicUser),
    user: publicUser ?? null,
    redirectUri: `${origin}/api/auth/google/callback`,
  });

  if (refreshedCookieValue) {
    response.cookies.set(SESSION_COOKIE_NAME, refreshedCookieValue, {
      httpOnly: true,
      sameSite: "lax",
      secure: origin.startsWith("https://"),
      path: "/",
      maxAge: 60 * 60 * 24 * 30,
    });
  }

  return response;
}

export async function POST() {
  const response = NextResponse.json({ ok: true });
  response.cookies.delete(SESSION_COOKIE_NAME);
  return response;
}
