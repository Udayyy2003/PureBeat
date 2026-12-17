import { NextRequest, NextResponse } from "next/server";
import { getValidSession } from "@/lib/auth";
import { getUserLibrary, saveUserLibrary } from "@/lib/db";

export async function GET() {
  const { session } = await getValidSession();
  if (!session?.userId) {
    return NextResponse.json({ library: null }, { status: 401 });
  }

  const library = await getUserLibrary(session.userId);
  return NextResponse.json({ library });
}

export async function PUT(request: NextRequest) {
  const { session } = await getValidSession();
  if (!session?.userId) {
    return NextResponse.json({ error: "Not signed in." }, { status: 401 });
  }

  try {
    const body = (await request.json()) as {
      tracksById?: Record<string, unknown>;
      playlists?: unknown[];
      likedIds?: string[];
      recentIds?: string[];
    };

    const library = await saveUserLibrary(session.userId, {
      tracksById: body.tracksById ?? {},
      playlists: Array.isArray(body.playlists) ? body.playlists : [],
      likedIds: Array.isArray(body.likedIds) ? body.likedIds : [],
      recentIds: Array.isArray(body.recentIds) ? body.recentIds : [],
    });

    return NextResponse.json({ ok: true, updatedAt: library.updatedAt });
  } catch {
    return NextResponse.json(
      { error: "Failed to save library." },
      { status: 500 }
    );
  }
}
