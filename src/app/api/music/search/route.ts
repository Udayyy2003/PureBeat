import { NextRequest, NextResponse } from "next/server";
import { searchAllPlatforms } from "@/lib/search-aggregator";

export async function GET(request: NextRequest) {
  const query = request.nextUrl.searchParams.get("q") || "";
  if (!query.trim()) {
    return NextResponse.json({ tracks: [] });
  }

  try {
    const result = await searchAllPlatforms(query);
    return NextResponse.json(result);
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to search music";
    return NextResponse.json(
      { error: message, tracks: [] },
      { status: 502 }
    );
  }
}
