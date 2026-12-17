import { NextRequest, NextResponse } from "next/server";
import { searchAllPlatforms } from "@/lib/search-aggregator";
import {
  getRequestOrigin,
  getValidSession,
  SESSION_COOKIE_NAME,
} from "@/lib/auth";

export async function GET(request: NextRequest) {
  const query = request.nextUrl.searchParams.get("q") || "";
  if (!query.trim()) {
    return NextResponse.json({
      tracks: [],
      authenticated: false,
      requiresAuth: false,
    });
  }

  try {
    const { googleAccessToken, refreshedCookieValue } = await getValidSession();
    const result = await searchAllPlatforms(query, googleAccessToken);

    const response = NextResponse.json({
      ...result,
      authenticated: Boolean(googleAccessToken),
    });

    if (refreshedCookieValue) {
      const origin = getRequestOrigin(request);
      response.cookies.set(SESSION_COOKIE_NAME, refreshedCookieValue, {
        httpOnly: true,
        sameSite: "lax",
        secure: origin.startsWith("https://"),
        path: "/",
        maxAge: 60 * 60 * 24 * 30,
      });
    }

    return response;
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to search music";
    return NextResponse.json(
      {
        error: message,
        tracks: [],
        authenticated: false,
        requiresAuth: false,
      },
      { status: 502 }
    );
  }
}
