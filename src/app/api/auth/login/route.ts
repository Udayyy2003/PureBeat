import { NextRequest, NextResponse } from "next/server";
import {
  buildLocalAuthSession,
  encryptSession,
  getRequestOrigin,
  SESSION_COOKIE_NAME,
} from "@/lib/auth";
import {
  findUserByIdentifier,
  sanitizePublicUser,
  verifySecret,
} from "@/lib/db";

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as {
      identifier?: string;
      password?: string;
    };

    const identifier = body.identifier?.trim() || "";
    const password = body.password || "";

    if (!identifier || !password) {
      return NextResponse.json(
        { error: "Please enter your email or username and password." },
        { status: 400 }
      );
    }

    const user = await findUserByIdentifier(identifier);
    if (!user || !user.passwordHash || !verifySecret(password, user.passwordHash)) {
      return NextResponse.json(
        { error: "Incorrect username or password." },
        { status: 401 }
      );
    }

    const origin = getRequestOrigin(request);
    const session = buildLocalAuthSession(user);
    const response = NextResponse.json({
      authenticated: true,
      user: sanitizePublicUser(user),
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
      { error: "Could not log in right now." },
      { status: 500 }
    );
  }
}
