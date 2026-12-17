import { NextRequest, NextResponse } from "next/server";
import { getValidSession } from "@/lib/auth";

interface LrcLibItem {
  id: number;
  trackName?: string;
  artistName?: string;
  albumName?: string;
  duration?: number;
  instrumental?: boolean;
  plainLyrics?: string;
  syncedLyrics?: string;
}

export interface SyncedLine {
  time: number;
  text: string;
}

function cleanQueryPart(raw: string): string {
  return raw
    .replace(/\[[^\]]*\]/g, " ")
    .replace(/\([^)]*(official|video|audio|lyric|lyrics|4k|hd|full|song|remix|status|slowed|reverb|bass|version|visualizer|mv|ft\.?|feat\.?)[^)]*\)/gi, " ")
    .replace(/#[a-z0-9_]+/gi, " ")
    .replace(/\|.*$/g, " ")
    .replace(/\b(official\s*(music\s*)?(video|audio)|lyric\s*video|full\s*(song|video|audio)|hd|4k|hq|music\s*video)\b/gi, " ")
    .replace(/[【】「」『』]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function extractTitleAndArtist(rawTitle: string, rawArtist: string): {
  searchQueries: string[];
  cleanedTitle: string;
  cleanedArtist: string;
} {
  let title = cleanQueryPart(rawTitle);
  let artist = cleanQueryPart(rawArtist)
    .replace(/\b(topic|vevo|official|music|records|entertainment)\b/gi, "")
    .replace(/\s+/g, " ")
    .trim();

  // If title is "Artist - Song", split it to get cleaner title
  if (title.includes(" - ")) {
    const parts = title.split(" - ").map((p) => p.trim()).filter(Boolean);
    if (parts.length >= 2) {
      if (!artist || artist.length > 30) {
        artist = parts[0];
      }
      title = parts.slice(1).join(" ");
    }
  }

  const queries: string[] = [];
  if (artist && title && !title.toLowerCase().includes(artist.toLowerCase())) {
    queries.push(`${title} ${artist}`);
  }
  if (title) {
    queries.push(title);
  }
  // Fallback: first 4 words if title is still very long
  const words = title.split(/\s+/).filter(Boolean);
  if (words.length > 4) {
    queries.push(words.slice(0, 4).join(" "));
  }

  return {
    searchQueries: Array.from(new Set(queries.filter((q) => q.length >= 2))),
    cleanedTitle: title,
    cleanedArtist: artist,
  };
}

function parseSyncedLyrics(synced: string): SyncedLine[] {
  const lines: SyncedLine[] = [];
  const regex = /\[(\d{1,2}):(\d{2})(?:[.:](\d{1,3}))?\]\s*(.*)/;

  for (const rawLine of synced.split(/\r?\n/)) {
    const match = rawLine.match(regex);
    if (!match) continue;
    const mins = parseInt(match[1], 10);
    const secs = parseInt(match[2], 10);
    const fracRaw = match[3] || "0";
    const frac = parseInt(fracRaw.padEnd(3, "0").slice(0, 3), 10) / 1000;
    const text = match[4].trim();
    if (!text) continue;
    lines.push({
      time: mins * 60 + secs + frac,
      text,
    });
  }

  return lines.sort((a, b) => a.time - b.time);
}

async function searchLrcLib(query: string): Promise<LrcLibItem[]> {
  try {
    const res = await fetch(
      `https://lrclib.net/api/search?q=${encodeURIComponent(query)}`,
      {
        headers: {
          "User-Agent": "PureBeat/1.0 (Personal Music App)",
        },
        next: { revalidate: 3600 },
      }
    );
    if (!res.ok) return [];
    const data = (await res.json()) as LrcLibItem[];
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
}

function pickBestLrcMatch(
  items: LrcLibItem[],
  targetDuration: number
): LrcLibItem | null {
  const withText = items.filter(
    (item) => (item.syncedLyrics && item.syncedLyrics.trim()) || (item.plainLyrics && item.plainLyrics.trim())
  );
  if (withText.length === 0) return null;

  const scored = withText.map((item) => {
    let score = 0;
    if (item.syncedLyrics?.trim()) score += 50;
    if (targetDuration > 0 && typeof item.duration === "number" && item.duration > 0) {
      const diff = Math.abs(item.duration - targetDuration);
      if (diff <= 5) score += 40;
      else if (diff <= 15) score += 25;
      else if (diff <= 30) score += 10;
      else score -= 15;
    }
    return { item, score };
  });

  scored.sort((a, b) => b.score - a.score);
  return scored[0]?.item ?? null;
}

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const title = searchParams.get("title") || "";
  const artist = searchParams.get("artist") || "";
  const duration = Number(searchParams.get("duration") || "0") || 0;
  const videoId = searchParams.get("videoId") || "";

  if (!title.trim()) {
    return NextResponse.json({
      found: false,
      synced: false,
      syncedLines: [],
      plainLines: [],
      hasYouTubeCaptions: false,
      captionLanguages: [],
      source: "none",
    });
  }

  const { searchQueries } = extractTitleAndArtist(title, artist);

  let best: LrcLibItem | null = null;
  for (const q of searchQueries) {
    const candidates = await searchLrcLib(q);
    best = pickBestLrcMatch(candidates, duration);
    if (best) break;
  }

  let hasYouTubeCaptions = false;
  const captionLanguages: string[] = [];

  if (videoId) {
    try {
      const { googleAccessToken } = await getValidSession();
      if (googleAccessToken) {
        const ytRes = await fetch(
          `https://www.googleapis.com/youtube/v3/captions?part=snippet&videoId=${encodeURIComponent(
            videoId
          )}`,
          {
            headers: {
              Authorization: `Bearer ${googleAccessToken}`,
            },
          }
        );
        if (ytRes.ok) {
          const ytData = (await ytRes.json()) as {
            items?: { snippet?: { language?: string; name?: string } }[];
          };
          const tracks = ytData.items || [];
          if (tracks.length > 0) {
            hasYouTubeCaptions = true;
            for (const t of tracks) {
              const lang = t.snippet?.language || t.snippet?.name;
              if (lang && !captionLanguages.includes(lang)) {
                captionLanguages.push(lang);
              }
            }
          }
        }
      }
    } catch {
      // Optional metadata lookup
    }
  }

  if (best) {
    const syncedLines = best.syncedLyrics ? parseSyncedLyrics(best.syncedLyrics) : [];
    const plainLines = best.plainLyrics
      ? best.plainLyrics
          .split(/\r?\n/)
          .map((l) => l.trim())
          .filter(Boolean)
      : syncedLines.map((l) => l.text);

    return NextResponse.json({
      found: syncedLines.length > 0 || plainLines.length > 0,
      trackName: best.trackName || title,
      artistName: best.artistName || artist,
      synced: syncedLines.length > 0,
      syncedLines,
      plainLines,
      hasYouTubeCaptions,
      captionLanguages,
      source: "lrclib",
    });
  }

  return NextResponse.json({
    found: false,
    synced: false,
    syncedLines: [],
    plainLines: [],
    hasYouTubeCaptions,
    captionLanguages,
    source: hasYouTubeCaptions ? "youtube" : "none",
  });
}
