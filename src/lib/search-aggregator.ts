import type { Track } from "@/types/music";
import { searchAudiusTracks } from "@/lib/audius";
import { searchArchiveTracks } from "@/lib/archive";
import { searchYouTubeSongs } from "@/lib/youtube-search";

const FILLER_QUERY_WORDS = /\b(from|song|songs|full|audio|mp3|video|lyrics)\b/gi;

/**
 * Generates clean search variants by stripping filler words ("from", "song", "full")
 * and applying common Hindi/English transliteration variants.
 */
export function expandQueryVariants(rawQuery: string): string[] {
  const base = rawQuery.trim().replace(/\s+/g, " ");
  if (!base) return [];

  const lower = base.toLowerCase();
  const stripped = lower
    .replace(FILLER_QUERY_WORDS, " ")
    .replace(/\s+/g, " ")
    .trim();

  const variants = new Set<string>();
  if (stripped) variants.add(stripped);
  variants.add(base);

  const sourceForPhonetic = stripped || lower;
  const expanded = sourceForPhonetic
    .replace(/\barjit\b/g, "arijit")
    .replace(/\bkailsho\b/g, "kailasho")
    .replace(/\btere\b/g, "teri")
    .replace(/\bwasi\b/g, "vasi")
    .replace(/\blage\b/g, "laage")
    .replace(/\bman\b/g, "manwa")
    .replace(/\bmann\b/g, "manwa")
    .replace(/\bpardesh\b/g, "pardes")
    .replace(/\bsajna\b/g, "sajana");

  if (expanded !== sourceForPhonetic) {
    variants.add(expanded);
  }

  return Array.from(variants).slice(0, 3);
}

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

function consonantSkeleton(word: string): string {
  if (word.length <= 2) return word;
  const normalized = word
    .toLowerCase()
    .replace(/ph/g, "f")
    .replace(/sh/g, "s")
    .replace(/w/g, "v")
    .replace(/(.)\1+/g, "$1");
  return normalized[0] + normalized.slice(1).replace(/[aeiouy]/g, "");
}

function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  if (Math.abs(a.length - b.length) > 2) return 99;
  const dp = Array.from({ length: a.length + 1 }, () =>
    new Array<number>(b.length + 1).fill(0)
  );
  for (let i = 0; i <= a.length; i++) dp[i][0] = i;
  for (let j = 0; j <= b.length; j++) dp[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(
        dp[i - 1][j] + 1,
        dp[i][j - 1] + 1,
        dp[i - 1][j - 1] + cost
      );
    }
  }
  return dp[a.length][b.length];
}

function tokenMatchesWords(queryTok: string, targetWords: string[]): boolean {
  const qSkel = consonantSkeleton(queryTok);
  for (const w of targetWords) {
    if (w === queryTok) return true;
    if (
      queryTok.length >= 3 &&
      w.startsWith(queryTok) &&
      queryTok.length / w.length >= 0.55
    ) {
      return true;
    }
    if (
      w.length >= 3 &&
      queryTok.startsWith(w) &&
      w.length / queryTok.length >= 0.55
    ) {
      return true;
    }
    if (qSkel.length >= 3 && consonantSkeleton(w) === qSkel) {
      return true;
    }
    if (queryTok.length >= 5 && w.length >= 5 && levenshtein(queryTok, w) <= 1) {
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
  /\breaction\b/i,
];

function isSpamTrack(track: Track, rawQuery: string): boolean {
  const qLower = rawQuery.toLowerCase();
  if (
    qLower.includes("ringtone") ||
    qLower.includes("status") ||
    qLower.includes("reaction")
  ) {
    return false;
  }
  const text = `${track.title} ${track.artist}`;
  return SPAM_PATTERNS.some((re) => re.test(text));
}

function scoreTrackRelevance(
  track: Track,
  variants: string[],
  rawQuery: string
): number {
  if (!track.isLive && track.duration > 0 && track.duration < 60) {
    return 0;
  }
  if (isSpamTrack(track, rawQuery)) {
    return 0;
  }

  const titleNorm = normalizeForMatch(track.title);
  const artistNorm = normalizeForMatch(track.artist);
  const titleWords = titleNorm.split(" ").filter(Boolean);
  const artistWords = artistNorm.split(" ").filter(Boolean);
  const allWords = [...titleWords, ...artistWords];

  let bestScore = 0;

  for (const v of variants) {
    const vNorm = normalizeForMatch(v);
    if (!vNorm) continue;

    if (titleNorm === vNorm || artistNorm === vNorm) {
      bestScore = Math.max(bestScore, 100);
    } else if (titleNorm.includes(vNorm) || artistNorm.includes(vNorm)) {
      bestScore = Math.max(bestScore, 88);
    }

    const tokens = vNorm
      .split(" ")
      .filter((t) => !["ke", "ki", "ka", "the", "of", "from"].includes(t));
    if (tokens.length === 0) continue;

    let matchedCount = 0;
    let matchedTitleCount = 0;
    let matchedArtistCount = 0;

    for (const tok of tokens) {
      const inTitle = tokenMatchesWords(tok, titleWords);
      const inArtist = tokenMatchesWords(tok, artistWords);
      if (inTitle || inArtist) matchedCount++;
      if (inTitle) matchedTitleCount++;
      if (inArtist) matchedArtistCount++;
    }

    if (matchedCount > 0) {
      const coverage = matchedCount / tokens.length;
      const bonus =
        matchedArtistCount === tokens.length || matchedTitleCount === tokens.length
          ? 40
          : Math.max(matchedTitleCount, matchedArtistCount) * 15;
      bestScore = Math.max(bestScore, Math.round(coverage * 55 + bonus));
    }
  }

  if (bestScore === 0) return 0;

  const primaryTokens = normalizeForMatch(variants[0])
    .split(" ")
    .filter((t) => !["ke", "ki", "ka", "the", "of", "from"].includes(t));
  if (primaryTokens.length >= 2) {
    const hits = primaryTokens.filter((t) => tokenMatchesWords(t, allWords)).length;
    if (hits < Math.ceil(primaryTokens.length * 0.6)) {
      return 0;
    }
  }

  // Prefer YouTube music matches when relevance is tied, since it carries official/lyric songs
  if (track.source === "youtube") bestScore += 8;
  return bestScore;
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
  rawQuery: string
): Promise<{ tracks: Track[] }> {
  const variants = expandQueryVariants(rawQuery);
  if (variants.length === 0) {
    return { tracks: [] };
  }

  const primaryQuery = variants[0];
  const altQuery = variants.find((v) => v !== primaryQuery);

  const [ytPrimary, ytAlt, audiusPrimary, archiveTracks] = await Promise.all([
    withTimeout(searchYouTubeSongs(primaryQuery, 24), 4500, []),
    altQuery
      ? withTimeout(searchYouTubeSongs(altQuery, 15), 4500, [])
      : Promise.resolve([]),
    withTimeout(searchAudiusTracks(primaryQuery, 15), 4000, []),
    withTimeout(searchArchiveTracks(altQuery || primaryQuery, 8), 4000, []),
  ]);

  const allCandidates = [
    ...ytPrimary,
    ...ytAlt,
    ...audiusPrimary,
    ...archiveTracks,
  ];

  const scored = allCandidates
    .map((track) => ({
      track,
      score: scoreTrackRelevance(track, variants, rawQuery),
    }))
    .filter(({ score }) => score >= 45)
    .sort((a, b) => b.score - a.score);

  const seen = new Set<string>();
  const finalTracks: Track[] = [];
  for (const { track } of scored) {
    const cleanTitleKey = normalizeForMatch(track.title);
    const cleanArtistKey = normalizeForMatch(track.artist);
    const key =
      track.source === "youtube"
        ? `yt|${track.externalId || cleanTitleKey}`
        : track.source === "audius"
        ? `audius|${cleanTitleKey}`
        : `${track.source}|${cleanTitleKey}|${cleanArtistKey}`;
    if (seen.has(key)) continue;
    seen.add(key);
    finalTracks.push(track);
  }

  return {
    tracks: finalTracks.slice(0, 40),
  };
}
