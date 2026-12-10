import type { Track } from "@/types/music";
import { getYouTubeThumbnail } from "@/lib/youtube";

interface InvidiousVideoResult {
  type?: string;
  title?: string;
  videoId?: string;
  author?: string;
  lengthSeconds?: number;
  liveNow?: boolean;
  videoThumbnails?: Array<{
    quality?: string;
    url?: string;
    width?: number;
  }>;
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
  const timer = setTimeout(() => controller.abort(), 3000);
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
        .slice(0, 4)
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

async function searchWithYouTubeDataApi(
  query: string,
  apiKey: string,
  limit: number
): Promise<Track[]> {
  const params = new URLSearchParams({
    part: "snippet",
    type: "video",
    videoEmbeddable: "true",
    videoCategoryId: "10",
    maxResults: String(Math.min(limit, 25)),
    q: query,
    key: apiKey,
  });

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 4500);
  try {
    const res = await fetch(
      `https://www.googleapis.com/youtube/v3/search?${params.toString()}`,
      { signal: controller.signal, cache: "no-store" }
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
    const detailsRes = await fetch(
      `https://www.googleapis.com/youtube/v3/videos?part=contentDetails&id=${ids.join(",")}&key=${apiKey}`,
      { cache: "no-store" }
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
          title: item.snippet?.title?.trim() || "Untitled Song",
          artist: item.snippet?.channelTitle?.trim() || "YouTube",
          album: "Music",
          duration: dur,
          artworkUrl:
            item.snippet?.thumbnails?.high?.url ||
            item.snippet?.thumbnails?.medium?.url ||
            getYouTubeThumbnail(videoId),
          streamUrl: `https://www.youtube.com/watch?v=${videoId}`,
          source: "youtube" as const,
          addedAt: Date.now(),
        };
      })
      .filter((t) => t.duration === 0 || (t.duration >= 60 && t.duration <= 1800));
  } catch {
    clearTimeout(timer);
    return [];
  }
}

async function searchWithInvidious(query: string, limit: number): Promise<Track[]> {
  const hosts = await getHealthyInvidiousHosts();
  for (const host of hosts.slice(0, 3)) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3800);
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
        // Keep full-length songs (1 min to 30 mins), skip YouTube Shorts & multi-hour mixes
        if (dur > 0 && (dur < 60 || dur > 1800)) continue;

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
  limit = 25
): Promise<Track[]> {
  const clean = query.trim();
  if (!clean) return [];

  const apiKey = process.env.YOUTUBE_API_KEY?.trim();
  if (apiKey) {
    const official = await searchWithYouTubeDataApi(clean, apiKey, limit);
    if (official.length > 0) return official;
  }

  return searchWithInvidious(clean, limit);
}
