export interface YouTubeInfo {
  videoId: string | null;
  playlistId: string | null;
  isYouTubeDomain: boolean;
}

/**
 * Extracts an actual URL if the user pasted share text (e.g. "Song https://youtu.be/...")
 * or an iframe snippet (<iframe src="https://www.youtube.com/embed/...">).
 */
export function cleanIncomingUrl(raw?: string | null): string {
  if (!raw) return "";
  const decoded = raw.trim().replace(/&amp;/g, "&");
  if (!decoded) return "";

  const iframeSrcMatch = decoded.match(/src=["']([^"']+)["']/i);
  if (iframeSrcMatch?.[1]) {
    return iframeSrcMatch[1].trim();
  }

  const httpMatch = decoded.match(/https?:\/\/[^\s"'<>]+/i);
  if (httpMatch?.[0]) {
    return httpMatch[0].trim();
  }

  const ytBareMatch = decoded.match(
    /(?:www\.|m\.|music\.)?(?:youtube\.com|youtu\.be)\/[^\s"'<>]+/i
  );
  if (ytBareMatch?.[0]) {
    return `https://${ytBareMatch[0].trim()}`;
  }

  return decoded;
}

function tryParseUrl(raw: string): URL | null {
  const cleaned = cleanIncomingUrl(raw);
  if (!cleaned) return null;
  try {
    return new URL(cleaned);
  } catch {
    try {
      return new URL(`https://${cleaned}`);
    } catch {
      return null;
    }
  }
}

export function extractYouTubeInfo(rawUrl?: string | null): YouTubeInfo {
  const cleaned = cleanIncomingUrl(rawUrl);
  if (!cleaned) {
    return { videoId: null, playlistId: null, isYouTubeDomain: false };
  }

  let parsed = tryParseUrl(cleaned);
  if (!parsed) {
    return { videoId: null, playlistId: null, isYouTubeDomain: false };
  }

  // Unwrap Google redirect links like https://www.google.com/url?q=https://youtu.be/...
  const initialHost = parsed.hostname.replace(/^www\./, "").toLowerCase();
  if (initialHost.endsWith("google.com") && parsed.pathname === "/url") {
    const inner = parsed.searchParams.get("url") || parsed.searchParams.get("q");
    const innerParsed = inner ? tryParseUrl(inner) : null;
    if (innerParsed) parsed = innerParsed;
  }

  const host = parsed.hostname.replace(/^www\./, "").toLowerCase();
  const isYtHost =
    host === "youtu.be" ||
    host === "youtube.com" ||
    host === "m.youtube.com" ||
    host === "music.youtube.com" ||
    host === "youtube-nocookie.com";

  if (!isYtHost) {
    return { videoId: null, playlistId: null, isYouTubeDomain: false };
  }

  // Handle /attribution_link?u=/watch?v=...
  if (parsed.pathname === "/attribution_link") {
    const innerPath = parsed.searchParams.get("u");
    if (innerPath) {
      const innerParsed = tryParseUrl(`https://www.youtube.com${innerPath}`);
      if (innerParsed) parsed = innerParsed;
    }
  }

  let videoId: string | null = null;
  const playlistId = parsed.searchParams.get("list")?.trim() || null;

  if (host === "youtu.be") {
    const seg = parsed.pathname.split("/").filter(Boolean)[0];
    if (seg && /^[a-zA-Z0-9_-]{8,16}$/.test(seg)) {
      videoId = seg;
    }
  } else {
    const v = parsed.searchParams.get("v")?.trim();
    if (v && /^[a-zA-Z0-9_-]{8,16}$/.test(v)) {
      videoId = v;
    } else {
      const parts = parsed.pathname.split("/").filter(Boolean);
      if (
        parts.length >= 2 &&
        ["shorts", "embed", "live", "v", "watch"].includes(parts[0]) &&
        /^[a-zA-Z0-9_-]{8,16}$/.test(parts[1])
      ) {
        videoId = parts[1];
      }
    }
  }

  // YouTube Mix URLs (youtube.com/playlist?list=RD<11-char-video-id>) embed the seed song ID right after "RD"
  if (!videoId && playlistId) {
    const rdMatch = playlistId.match(/^RD([a-zA-Z0-9_-]{11})$/);
    if (rdMatch?.[1]) {
      videoId = rdMatch[1];
    }
  }

  return { videoId, playlistId, isYouTubeDomain: true };
}

export function extractYouTubeId(rawUrl?: string | null): string | null {
  return extractYouTubeInfo(rawUrl).videoId;
}

export function getYouTubeThumbnail(videoId: string): string {
  return `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`;
}

export function formatUrlHostPreview(rawUrl?: string | null): string {
  const parsed = rawUrl ? tryParseUrl(rawUrl) : null;
  if (!parsed) return rawUrl || "Invalid URL";
  const host = parsed.hostname.replace(/^www\./, "");
  const shortPath =
    parsed.pathname && parsed.pathname !== "/"
      ? parsed.pathname.slice(0, 24)
      : "";
  return `${host}${shortPath}`;
}

export function isKnownNonAudioWebpage(rawUrl?: string | null): string | null {
  if (!rawUrl) return null;
  const parsed = tryParseUrl(rawUrl);
  if (!parsed) return "Saved URL is not a valid web address.";
  const host = parsed.hostname.replace(/^www\./, "").toLowerCase();

  if (host.includes("youtube.com") || host === "youtu.be") {
    const info = extractYouTubeInfo(rawUrl);
    if (!info.videoId && !info.playlistId) {
      return `Saved link (${host}${parsed.pathname}) is a YouTube search/channel page, not a video link. Copy a video URL like youtube.com/watch?v=... or youtu.be/...`;
    }
    return null;
  }

  if (
    host.includes("spotify.com") ||
    host.includes("jiosaavn.com") ||
    host.includes("saavn.com") ||
    host.includes("gaana.com") ||
    host.includes("wynk.in") ||
    host.includes("google.")
  ) {
    return `"${host}" links to a webpage, not a direct MP3/audio stream or YouTube video. Use a YouTube video link or direct .mp3 file URL.`;
  }

  return null;
}
