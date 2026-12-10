import { NextRequest, NextResponse } from "next/server";
import { resolveAudiusStreamUrl } from "@/lib/audius";

export async function GET(
  _request: NextRequest,
  context: RouteContext<"/api/music/stream/[id]">
) {
  const { id } = await context.params;
  if (!id) {
    return NextResponse.json({ error: "Missing track id" }, { status: 400 });
  }

  const streamUrl = await resolveAudiusStreamUrl(id);
  if (!streamUrl) {
    return NextResponse.json(
      { error: "Unable to resolve stream URL" },
      { status: 404 }
    );
  }

  return NextResponse.redirect(streamUrl, { status: 302 });
}
