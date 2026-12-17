import { NextRequest, NextResponse } from "next/server";
import {
  buildLocalAuthSession,
  encryptSession,
  getRequestOrigin,
  SESSION_COOKIE_NAME,
} from "@/lib/auth";
import { createLocalUser, sanitizePublicUser } from "@/lib/db";

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as {
      name?: string;
      username?: string;
      email?: string;
      password?: string;
      recoveryPin?: string;
    };

    const result = await createLocalUser({
      name: body.name || "",
      username: body.username || "",
      email: body.email || "",
      password: body.password || "",
      recoveryPin: body.recoveryPin || "",
    });

    if (result.error || !result.user) {
      return NextResponse.json(
        { error: result.error || "Could not create account." },
        { status: 400 }
      );
    }

    const origin = getRequestOrigin(request);
    const session = buildLocalAuthSession(result.user);
    const response = NextResponse.json({
      authenticated: true,
      user: sanitizePublicUser(result.user),
    });

    response.cookies.set(SESSION_COOKIE_NAME, encryptSession(session), {
      httpOnly: true,
      sameSite: "lax",
      secure: origin.startsWith("https://"),
      path: "/",
      maxAge: 60 * 60 * 24 * 30,
    });

    return response;
  } catch {
    return NextResponse.json(
      { error: "Unable to create account right now." },
      { status: 500 }
    );
  }
}
