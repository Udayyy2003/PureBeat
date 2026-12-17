import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import {
  encryptSession,
  getGoogleOAuthEnv,
  getRequestOrigin,
  OAUTH_STATE_COOKIE,
  SESSION_COOKIE_NAME,
  type AuthSession,
} from "@/lib/auth";
import { upsertGoogleUser } from "@/lib/db";

export async function GET(request: NextRequest) {
  const origin = getRequestOrigin(request);
  const { searchParams } = request.nextUrl;
  const code = searchParams.get("code");
  const state = searchParams.get("state");
  const error = searchParams.get("error");

  if (error) {
    return NextResponse.redirect(
      new URL(`/?auth=error&reason=${encodeURIComponent(error)}`, origin)
    );
  }

  const cookieStore = await cookies();
  const expectedState = cookieStore.get(OAUTH_STATE_COOKIE)?.value;

  if (!code || !state || !expectedState || state !== expectedState) {
    return NextResponse.redirect(
      new URL("/?auth=error&reason=invalid_state", origin)
    );
  }

  const { clientId, clientSecret, configured } = getGoogleOAuthEnv();
  if (!configured) {
    return NextResponse.redirect(new URL("/?auth=not_configured", origin));
  }

  const redirectUri = `${origin}/api/auth/google/callback`;

  try {
    const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code,
        client_id: clientId,
        client_secret: clientSecret,
        redirect_uri: redirectUri,
        grant_type: "authorization_code",
      }),
      cache: "no-store",
    });

    if (!tokenRes.ok) {
      return NextResponse.redirect(
        new URL("/?auth=error&reason=token_exchange_failed", origin)
      );
    }

    const tokenData = (await tokenRes.json()) as {
      access_token?: string;
      refresh_token?: string;
      expires_in?: number;
    };

    if (!tokenData.access_token) {
      return NextResponse.redirect(
        new URL("/?auth=error&reason=missing_token", origin)
      );
    }

    const userRes = await fetch(
      "https://www.googleapis.com/oauth2/v3/userinfo",
      {
        headers: { Authorization: `Bearer ${tokenData.access_token}` },
        cache: "no-store",
      }
    );

    const userData = userRes.ok
      ? ((await userRes.json()) as {
          name?: string;
          email?: string;
          picture?: string;
        })
      : {};

    const dbUser = await upsertGoogleUser({
      email: userData.email || `google-${Date.now()}@purebeat.local`,
      name: userData.name || "Google User",
      googlePicture: userData.picture,
    });

    const session: AuthSession = {
      userId: dbUser.id,
      accessToken: tokenData.access_token,
      refreshToken: tokenData.refresh_token,
      expiresAt: Date.now() + (tokenData.expires_in ?? 3600) * 1000,
      user: {
        id: dbUser.id,
        username: dbUser.username,
        name: dbUser.name,
        email: dbUser.email,
      },
    };

    const response = NextResponse.redirect(new URL("/?auth=success", origin));
    response.cookies.delete(OAUTH_STATE_COOKIE);
    response.cookies.set(SESSION_COOKIE_NAME, encryptSession(session), {
      httpOnly: true,
      sameSite: "lax",
      secure: origin.startsWith("https://"),
      path: "/",
      maxAge: 60 * 60 * 24 * 30,
    });
    return response;
  } catch {
    return NextResponse.redirect(
      new URL("/?auth=error&reason=oauth_exception", origin)
    );
  }
}
