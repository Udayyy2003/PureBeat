import { NextRequest, NextResponse } from "next/server";
import { extractYouTubeId, getYouTubeThumbnail } from "@/lib/youtube";

export async function GET(request: NextRequest) {
  const url = request.nextUrl.searchParams.get("url") || "";
  const videoId = extractYouTubeId(url);
  if (!videoId) {
    return NextResponse.json(
      { error: "Not a valid YouTube URL" },
      { status: 400 }
    );
  }

  const canonicalUrl = `https://www.youtube.com/watch?v=${videoId}`;
  try {
    const res = await fetch(
      `https://www.youtube.com/oembed?url=${encodeURIComponent(canonicalUrl)}&format=json`,
      { cache: "no-store" }
    );
    if (!res.ok) {
      return NextResponse.json({
        videoId,
        title: "YouTube Track",
        artist: "YouTube",
        artworkUrl: getYouTubeThumbnail(videoId),
      });
    }
    const data = (await res.json()) as {
      title?: string;
      author_name?: string;
      thumbnail_url?: string;
    };
    return NextResponse.json({
      videoId,
      title: data.title?.trim() || "YouTube Track",
      artist: data.author_name?.trim() || "YouTube",
      artworkUrl: data.thumbnail_url || getYouTubeThumbnail(videoId),
    });
  } catch {
    return NextResponse.json({
      videoId,
      title: "YouTube Track",
      artist: "YouTube",
      artworkUrl: getYouTubeThumbnail(videoId),
    });
  }
}
