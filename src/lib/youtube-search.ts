import type { Track } from "@/types/music";
import { getYouTubeThumbnail } from "@/lib/youtube";

interface InvidiousVideoResult {
  type?: string;
  title?: string;
  videoId?: string;
  author?: string;
  lengthSeconds?: number;
  liveNow?: boolean;
}

interface YouTubeApiSearchItem {
  id?: { videoId?: string };
  snippet?: {
    title?: string;
    channelTitle?: string;
    thumbnails?: {
      high?: { url?: string };
      medium?: { url?: string };
      default?: { url?: string };
    };
  };
}

let cachedInstances: { hosts: string[]; expiresAt: number } | null = null;
const FALLBACK_INVIDIOUS_HOSTS = [
  "https://yt.chocolatemoo53.com",
  "https://inv.nadeko.net",
  "https://invidious.nerdvpn.de",
];

async function getHealthyInvidiousHosts(): Promise<string[]> {
  if (cachedInstances && cachedInstances.expiresAt > Date.now()) {
    return cachedInstances.hosts;
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 2000);
  try {
    const res = await fetch(
      "https://api.invidious.io/instances.json?sort_by=health",
      { signal: controller.signal, cache: "no-store" }
    );
    clearTimeout(timer);
    if (res.ok) {
      const list = (await res.json()) as Array<
        [string, { api?: boolean; type?: string; uri?: string }]
      >;
      const healthy = list
        .filter((entry) => entry[1]?.api && entry[1]?.type === "https" && entry[1]?.uri)
        .slice(0, 3)
        .map((entry) => entry[1].uri!.replace(/\/$/, ""));

      const merged = Array.from(new Set([...healthy, ...FALLBACK_INVIDIOUS_HOSTS]));
      cachedInstances = { hosts: merged, expiresAt: Date.now() + 10 * 60 * 1000 };
      return merged;
    }
  } catch {
    clearTimeout(timer);
  }
  return FALLBACK_INVIDIOUS_HOSTS;
}

function parseIsoDuration(iso?: string): number {
  if (!iso) return 0;
  const match = iso.match(/PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/);
  if (!match) return 0;
  const hours = Number(match[1] || 0);
  const mins = Number(match[2] || 0);
  const secs = Number(match[3] || 0);
  return hours * 3600 + mins * 60 + secs;
}

function decodeHtmlEntities(text: string): string {
  return text
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">");
}

async function searchWithYouTubeDataApi(
  query: string,
  auth: { accessToken?: string; apiKey?: string },
  limit: number
): Promise<Track[]> {
  const params = new URLSearchParams({
    part: "snippet",
    type: "video",
    videoEmbeddable: "true",
    maxResults: String(Math.min(limit, 25)),
    q: query,
  });

  const headers: Record<string, string> = { Accept: "application/json" };
  if (auth.accessToken) {
    headers.Authorization = `Bearer ${auth.accessToken}`;
  } else if (auth.apiKey) {
    params.set("key", auth.apiKey);
  } else {
    return [];
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5000);
  try {
    const res = await fetch(
      `https://www.googleapis.com/youtube/v3/search?${params.toString()}`,
      { signal: controller.signal, headers, cache: "no-store" }
    );
    clearTimeout(timer);
    if (!res.ok) return [];
    const data = (await res.json()) as { items?: YouTubeApiSearchItem[] };
    const items = Array.isArray(data.items) ? data.items : [];
    const ids = items
      .map((item) => item.id?.videoId)
      .filter((id): id is string => Boolean(id));
    if (ids.length === 0) return [];

    // Fetch exact durations
    const durMap = new Map<string, number>();
    const detailsParams = new URLSearchParams({
      part: "contentDetails",
      id: ids.join(","),
    });
    if (!auth.accessToken && auth.apiKey) {
      detailsParams.set("key", auth.apiKey);
    }
    const detailsRes = await fetch(
      `https://www.googleapis.com/youtube/v3/videos?${detailsParams.toString()}`,
      { headers, cache: "no-store" }
    ).catch(() => null);

    if (detailsRes?.ok) {
      const detailsData = (await detailsRes.json()) as {
        items?: Array<{ id?: string; contentDetails?: { duration?: string } }>;
      };
      for (const d of detailsData.items ?? []) {
        if (d.id) durMap.set(d.id, parseIsoDuration(d.contentDetails?.duration));
      }
    }

    return items
      .filter((item) => Boolean(item.id?.videoId))
      .map((item) => {
        const videoId = item.id!.videoId!;
        const dur = durMap.get(videoId) ?? 0;
        return {
          id: `youtube:${videoId}`,
          externalId: videoId,
          title: decodeHtmlEntities(item.snippet?.title?.trim() || "Untitled Song"),
          artist: decodeHtmlEntities(item.snippet?.channelTitle?.trim() || "YouTube"),
          album: "Music",
          duration: dur,
          artworkUrl: `https://i.ytimg.com/vi/${videoId}/mqdefault.jpg`,
          streamUrl: `https://www.youtube.com/watch?v=${videoId}`,
          source: "youtube" as const,
          addedAt: Date.now(),
        };
      })
      .filter((t) => t.duration === 0 || (t.duration >= 45 && t.duration <= 3600));
  } catch {
    clearTimeout(timer);
    return [];
  }
}

async function searchWithInvidious(query: string, limit: number): Promise<Track[]> {
  const hosts = await getHealthyInvidiousHosts();
  for (const host of hosts.slice(0, 2)) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 2500);
    try {
      const url = `${host}/api/v1/search?q=${encodeURIComponent(query)}&type=video`;
      const res = await fetch(url, {
        signal: controller.signal,
        headers: { Accept: "application/json" },
        cache: "no-store",
      });
      clearTimeout(timer);
      if (!res.ok) continue;
      const items = (await res.json()) as InvidiousVideoResult[];
      if (!Array.isArray(items)) continue;

      const tracks: Track[] = [];
      for (const item of items) {
        if (!item.videoId || item.liveNow) continue;
        const dur = typeof item.lengthSeconds === "number" ? item.lengthSeconds : 0;
        if (dur > 0 && (dur < 45 || dur > 3600)) continue;

        tracks.push({
          id: `youtube:${item.videoId}`,
          externalId: item.videoId,
          title: item.title?.trim() || "Untitled Song",
          artist: item.author?.trim() || "Music",
          album: "Music",
          duration: dur,
          artworkUrl: `https://i.ytimg.com/vi/${item.videoId}/mqdefault.jpg`,
          streamUrl: `https://www.youtube.com/watch?v=${item.videoId}`,
          source: "youtube",
          addedAt: Date.now(),
        });
        if (tracks.length >= limit) break;
      }

      if (tracks.length > 0) return tracks;
    } catch {
      clearTimeout(timer);
    }
  }
  return [];
}

export async function searchYouTubeSongs(
  query: string,
  limit = 25,
  userAccessToken?: string | null
): Promise<{ tracks: Track[]; usedAuthenticatedApi: boolean }> {
  const clean = query.trim();
  if (!clean) return { tracks: [], usedAuthenticatedApi: false };

  // 1. User's authenticated Google / YouTube account (primary when logged in)
  if (userAccessToken) {
    const userResults = await searchWithYouTubeDataApi(
      clean,
      { accessToken: userAccessToken },
      limit
    );
    if (userResults.length > 0) {
      return { tracks: userResults, usedAuthenticatedApi: true };
    }
  }

  // 2. Server API key fallback (if configured)
  const apiKey = process.env.YOUTUBE_API_KEY?.trim();
  if (apiKey) {
    const keyResults = await searchWithYouTubeDataApi(clean, { apiKey }, limit);
    if (keyResults.length > 0) {
      return { tracks: keyResults, usedAuthenticatedApi: false };
    }
  }

  // 3. Public Invidious fallback when unauthenticated
  const publicResults = await searchWithInvidious(clean, limit);
  return { tracks: publicResults, usedAuthenticatedApi: false };
}

export { getYouTubeThumbnail };
