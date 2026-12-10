import { NextRequest, NextResponse } from "next/server";
import { searchRadioStations } from "@/lib/radio";

export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const query = searchParams.get("q") || undefined;
  const tag = searchParams.get("tag") || undefined;
  const limitParam = Number(searchParams.get("limit") || "24");
  const limit = Number.isFinite(limitParam) ? limitParam : 24;

  try {
    const stations = await searchRadioStations({ query, tag, limit });
    return NextResponse.json({ stations });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to load radio stations";
    return NextResponse.json(
      { error: message, stations: [] },
      { status: 502 }
    );
  }
}
