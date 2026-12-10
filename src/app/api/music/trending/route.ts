import { NextRequest, NextResponse } from "next/server";
import { getTrendingAudiusTracks } from "@/lib/audius";

export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const genre = searchParams.get("genre") || undefined;
  const limitParam = Number(searchParams.get("limit") || "24");
  const limit = Number.isFinite(limitParam) ? limitParam : 24;

  try {
    const tracks = await getTrendingAudiusTracks(genre, limit);
    return NextResponse.json({ tracks });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to load trending music";
    return NextResponse.json(
      { error: message, tracks: [] },
      { status: 502 }
    );
  }
}
