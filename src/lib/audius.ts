import type { Track } from "@/types/music";

const AUDIUS_HOSTS = [
  "https://api.audius.co",
  "https://discoveryprovider.audius.co",
  "https://discoveryprovider2.audius.co",
];

const APP_NAME = "PureBeat";

interface AudiusRawTrack {
  id: string;
  title?: string;
  duration?: number;
  genre?: string;
  mood?: string;
  is_streamable?: boolean;
  access?: {
    stream?: boolean;
  };
  artwork?: {
    "150x150"?: string;
    "480x480"?: string;
    "1000x1000"?: string;
  };
  user?: {
    name?: string;
    handle?: string;
  };
  stream?: {
    url?: string;
    mirrors?: string[];
  } | null;
}

async function fetchAudiusJson<T>(pathAndQuery: string): Promise<T> {
  let lastError: unknown = null;
  for (const host of AUDIUS_HOSTS) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 7000);
    try {
      const sep = pathAndQuery.includes("?") ? "&" : "?";
      const url = `${host}${pathAndQuery}${sep}app_name=${APP_NAME}`;
      const res = await fetch(url, {
        signal: controller.signal,
        headers: { Accept: "application/json" },
        cache: "no-store",
      });
      clearTimeout(timer);
      if (!res.ok) {
        lastError = new Error(`Audius HTTP ${res.status} from ${host}`);
        continue;
      }
      return (await res.json()) as T;
    } catch (err) {
      clearTimeout(timer);
      lastError = err;
    }
  }
  throw lastError ?? new Error("Failed to reach Audius discovery API");
}

function isPlayableAudiusTrack(raw: AudiusRawTrack): boolean {
  if (!raw.id) return false;
  if (raw.is_streamable === false) return false;
  if (raw.access && raw.access.stream === false) return false;
  // Filter out < 60s short clips / ringtones so only full-length songs appear
  if (typeof raw.duration === "number" && raw.duration > 0 && raw.duration < 60) {
    return false;
  }
  // Critically: only list tracks that actually have a stream URL available
  return Boolean(raw.stream?.url);
}

function cleanAudiusTitle(rawTitle?: string): string {
  if (!rawTitle) return "Untitled Track";
  const trimmed = rawTitle.trim();
  // Clean up underscore-separated filenames like "_Teri_Meri_Prem_Kahani_"
  if ((trimmed.match(/_/g) || []).length >= 3) {
    return trimmed
      .replace(/_/g, " ")
      .replace(/\s+/g, " ")
      .trim();
  }
  return trimmed;
}

function normalizeAudiusTrack(raw: AudiusRawTrack): Track {
  const artwork =
    raw.artwork?.["480x480"] ||
    raw.artwork?.["1000x1000"] ||
    raw.artwork?.["150x150"];

  return {
    id: `audius:${raw.id}`,
    externalId: raw.id,
    title: cleanAudiusTitle(raw.title),
    artist: raw.user?.name?.trim() || raw.user?.handle || "Independent Artist",
    album: raw.genre || "Audius Free Music",
    duration: typeof raw.duration === "number" ? raw.duration : 0,
    artworkUrl: artwork,
    streamUrl: `/api/music/stream/${encodeURIComponent(raw.id)}`,
    source: "audius",
    genre: raw.genre,
    addedAt: Date.now(),
  };
}

export async function getTrendingAudiusTracks(
  genre?: string,
  limit = 24
): Promise<Track[]> {
  const params = new URLSearchParams({
    limit: String(Math.min(Math.max(limit * 2, 10), 50)),
  });
  if (genre && genre.toLowerCase() !== "all") {
    params.set("genre", genre);
  }
  const payload = await fetchAudiusJson<{ data?: AudiusRawTrack[] }>(
    `/v1/tracks/trending?${params.toString()}`
  );
  const items = Array.isArray(payload.data) ? payload.data : [];
  return items
    .filter(isPlayableAudiusTrack)
    .slice(0, limit)
    .map(normalizeAudiusTrack);
}

export async function searchAudiusTracks(
  query: string,
  limit = 24
): Promise<Track[]> {
  const cleanQuery = query.trim();
  if (!cleanQuery) return [];
  const params = new URLSearchParams({
    query: cleanQuery,
    limit: String(Math.min(Math.max(limit * 2, 12), 50)),
  });
  const payload = await fetchAudiusJson<{ data?: AudiusRawTrack[] }>(
    `/v1/tracks/search?${params.toString()}`
  );
  const items = Array.isArray(payload.data) ? payload.data : [];
  return items
    .filter(isPlayableAudiusTrack)
    .slice(0, limit)
    .map(normalizeAudiusTrack);
}

async function isStreamReachable(url: string): Promise<boolean> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 3000);
  try {
    const res = await fetch(url, {
      method: "HEAD",
      signal: controller.signal,
      redirect: "follow",
    });
    clearTimeout(timer);
    return res.ok;
  } catch {
    clearTimeout(timer);
    return false;
  }
}

export async function resolveAudiusStreamUrl(
  id: string
): Promise<string | null> {
  try {
    const payload = await fetchAudiusJson<{ data?: AudiusRawTrack }>(
      `/v1/tracks/${encodeURIComponent(id)}`
    );
    const track = payload.data;
    if (!track || track.access?.stream === false) return null;

    const primary = track.stream?.url;
    if (primary) {
      if (await isStreamReachable(primary)) {
        return primary;
      }
      // Try mirror nodes if the primary CDN node is unreachable
      const mirrors = track.stream?.mirrors ?? [];
      const pathMatch = primary.match(/(\/tracks\/cidstream\/.+)$/);
      if (pathMatch) {
        for (const mirror of mirrors) {
          const candidate = `${mirror.replace(/\/$/, "")}${pathMatch[1]}`;
          if (await isStreamReachable(candidate)) {
            return candidate;
          }
        }
      }
      return primary;
    }
  } catch {
    // fallback below
  }

  const fallback = `https://api.audius.co/v1/tracks/${encodeURIComponent(id)}/stream?app_name=${APP_NAME}`;
  if (await isStreamReachable(fallback)) {
    return fallback;
  }
  return null;
}
