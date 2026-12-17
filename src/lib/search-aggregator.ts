import type { Track } from "@/types/music";
import { searchAudiusTracks } from "@/lib/audius";
import { searchArchiveTracks } from "@/lib/archive";
import { searchYouTubeSongs } from "@/lib/youtube-search";

function normalizeForMatch(text: string): string {
  return text
    .toLowerCase()
    .replace(/[_-]+/g, " ")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/aa/g, "a")
    .replace(/ee/g, "i")
    .replace(/oo/g, "u")
    .replace(/w/g, "v")
    .replace(/\s+/g, " ")
    .trim();
}

function tokenMatchesWords(queryTok: string, targetWords: string[]): boolean {
  for (const w of targetWords) {
    if (w === queryTok) return true;
    if (
      queryTok.length >= 3 &&
      w.startsWith(queryTok) &&
      queryTok.length / w.length >= 0.55
    ) {
      return true;
    }
  }
  return false;
}

const SPAM_PATTERNS = [
  /\bringtone\b/i,
  /\bwhatsapp[\s_-]*status\b/i,
  /\bcaller[\s_-]*tune\b/i,
  /\bmarimba[\s_-]*remix\b/i,
  /\bpagalworl+d\b/i,
  /\bmr[\s_-]*jatt\b/i,
  /\bdjpunjab\b/i,
  /\bwapking\b/i,
  /\biphone[\s_-]*xs\b/i,
  /\bstatus[\s_-]*video\b/i,
];

function scoreFallbackTrack(track: Track, rawQuery: string): number {
  if (!track.isLive && track.duration > 0 && track.duration < 60) {
    return 0;
  }
  const text = `${track.title} ${track.artist}`;
  if (SPAM_PATTERNS.some((re) => re.test(text))) {
    return 0;
  }

  const qNorm = normalizeForMatch(rawQuery);
  const titleNorm = normalizeForMatch(track.title);
  const artistNorm = normalizeForMatch(track.artist);
  const allWords = `${titleNorm} ${artistNorm}`.split(" ").filter(Boolean);

  if (titleNorm.includes(qNorm) || artistNorm.includes(qNorm)) return 90;

  const tokens = qNorm.split(" ").filter(Boolean);
  if (tokens.length === 0) return 0;

  const hits = tokens.filter((t) => tokenMatchesWords(t, allWords)).length;
  if (hits < Math.ceil(tokens.length * 0.6)) return 0;
  return Math.round((hits / tokens.length) * 65);
}

function withTimeout<T>(promise: Promise<T>, ms: number, fallback: T): Promise<T> {
  return new Promise((resolve) => {
    const timer = setTimeout(() => resolve(fallback), ms);
    promise
      .then((val) => {
        clearTimeout(timer);
        resolve(val);
      })
      .catch(() => {
        clearTimeout(timer);
        resolve(fallback);
      });
  });
}

export async function searchAllPlatforms(
  rawQuery: string,
  userAccessToken?: string | null
): Promise<{
  tracks: Track[];
  requiresAuth: boolean;
}> {
  const cleanQuery = rawQuery.trim();
  if (!cleanQuery) {
    return { tracks: [], requiresAuth: false };
  }

  // Run YouTube search with user's exact query (using their Google OAuth token when logged in)
  const ytPromise = withTimeout(
    searchYouTubeSongs(cleanQuery, 25, userAccessToken),
    5500,
    { tracks: [], usedAuthenticatedApi: false }
  );

  // If authenticated or API key exists, wait for YouTube's exact results directly
  if (userAccessToken || process.env.YOUTUBE_API_KEY?.trim()) {
    const ytRes = await ytPromise;
    if (ytRes.tracks.length > 0) {
      return {
        tracks: ytRes.tracks,
        requiresAuth: false,
      };
    }
  }

  // Otherwise run YouTube public fallback + Audius + Archive concurrently
  const [ytRes, audiusTracks, archiveTracks] = await Promise.all([
    ytPromise,
    withTimeout(searchAudiusTracks(cleanQuery, 15), 4000, []),
    withTimeout(searchArchiveTracks(cleanQuery, 8), 4000, []),
  ]);

  if (ytRes.tracks.length > 0) {
    return {
      tracks: ytRes.tracks,
      requiresAuth: false,
    };
  }

  // Fallback tracks if YouTube search wasn't available
  const fallback = [...audiusTracks, ...archiveTracks]
    .map((track) => ({
      track,
      score: scoreFallbackTrack(track, cleanQuery),
    }))
    .filter(({ score }) => score >= 40)
    .sort((a, b) => b.score - a.score)
    .map(({ track }) => track);

  return {
    tracks: fallback.slice(0, 30),
    requiresAuth: !userAccessToken && !process.env.YOUTUBE_API_KEY?.trim(),
  };
}
