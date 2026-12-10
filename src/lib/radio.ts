import type { Track } from "@/types/music";

const RADIO_HOSTS = [
  "https://de1.api.radio-browser.info",
  "https://fi1.api.radio-browser.info",
  "https://nl1.api.radio-browser.info",
];

interface RadioBrowserStation {
  stationuuid: string;
  name?: string;
  url_resolved?: string;
  url?: string;
  favicon?: string;
  tags?: string;
  country?: string;
  codec?: string;
  bitrate?: number;
  lastcheckok?: number;
}

async function fetchRadioJson(pathAndQuery: string): Promise<RadioBrowserStation[]> {
  let lastError: unknown = null;
  for (const host of RADIO_HOSTS) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    try {
      const res = await fetch(`${host}${pathAndQuery}`, {
        signal: controller.signal,
        headers: {
          Accept: "application/json",
          "User-Agent": "PureBeatMusicApp/1.0",
        },
        cache: "no-store",
      });
      clearTimeout(timer);
      if (!res.ok) {
        lastError = new Error(`Radio Browser HTTP ${res.status}`);
        continue;
      }
      const data = await res.json();
      return Array.isArray(data) ? (data as RadioBrowserStation[]) : [];
    } catch (err) {
      clearTimeout(timer);
      lastError = err;
    }
  }
  throw lastError ?? new Error("Failed to reach Radio Browser API");
}

function normalizeStation(station: RadioBrowserStation): Track | null {
  const streamUrl = (station.url_resolved || station.url || "").trim();
  // Prefer HTTPS streams so browsers on Vercel HTTPS never block mixed content
  if (!streamUrl.startsWith("https://")) return null;

  const cleanTags = (station.tags || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, 3)
    .join(" · ");

  const subtitleParts = [
    station.country?.trim(),
    station.codec ? `${station.codec}${station.bitrate ? ` ${station.bitrate}k` : ""}` : "",
    cleanTags,
  ].filter(Boolean);

  const favicon = station.favicon?.trim();
  return {
    id: `radio:${station.stationuuid}`,
    externalId: station.stationuuid,
    title: station.name?.trim() || "Live Radio",
    artist: subtitleParts.join(" • ") || "Live Internet Radio",
    album: "Live Radio",
    duration: 0,
    artworkUrl: favicon && favicon.startsWith("https://") ? favicon : undefined,
    streamUrl,
    source: "radio",
    genre: cleanTags || "Radio",
    isLive: true,
    addedAt: Date.now(),
  };
}

export async function searchRadioStations(options: {
  query?: string;
  tag?: string;
  limit?: number;
}): Promise<Track[]> {
  const limit = Math.min(Math.max(options.limit ?? 24, 1), 60);
  const params = new URLSearchParams({
    hidebroken: "true",
    is_https: "true",
    order: "votes",
    reverse: "true",
    limit: String(limit * 2),
  });

  if (options.query?.trim()) {
    params.set("name", options.query.trim());
  }
  if (options.tag?.trim() && options.tag.trim().toLowerCase() !== "top") {
    params.set("tag", options.tag.trim().toLowerCase());
  }

  const rawStations = await fetchRadioJson(
    `/json/stations/search?${params.toString()}`
  );

  const seen = new Set<string>();
  const normalized: Track[] = [];
  for (const s of rawStations) {
    if (s.lastcheckok === 0) continue;
    const item = normalizeStation(s);
    if (!item || !item.streamUrl || seen.has(item.streamUrl)) continue;
    seen.add(item.streamUrl);
    normalized.push(item);
    if (normalized.length >= limit) break;
  }
  return normalized;
}
