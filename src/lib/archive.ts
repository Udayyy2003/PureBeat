import type { Track } from "@/types/music";

interface ArchiveDoc {
  identifier?: string;
  title?: string;
  creator?: string | string[];
}

interface ArchiveFile {
  name?: string;
  title?: string;
  length?: string;
  format?: string;
}

function parseArchiveLength(len?: string): number {
  if (!len) return 0;
  if (len.includes(":")) {
    const parts = len.split(":").map((n) => Number(n));
    if (parts.length === 2 && parts.every(Number.isFinite)) {
      return Math.round(parts[0] * 60 + parts[1]);
    }
    if (parts.length === 3 && parts.every(Number.isFinite)) {
      return Math.round(parts[0] * 3600 + parts[1] * 60 + parts[2]);
    }
  }
  const num = Number(len);
  return Number.isFinite(num) && num > 0 ? Math.round(num) : 0;
}

async function resolveArchiveItemTracks(doc: ArchiveDoc): Promise<Track[]> {
  if (!doc.identifier) return [];
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5000);
  try {
    const res = await fetch(
      `https://archive.org/metadata/${encodeURIComponent(doc.identifier)}/files`,
      {
        signal: controller.signal,
        headers: { Accept: "application/json" },
        cache: "no-store",
      }
    );
    clearTimeout(timer);
    if (!res.ok) return [];
    const data = (await res.json()) as { result?: ArchiveFile[] };
    const files = Array.isArray(data.result) ? data.result : [];

    const audioFiles = files.filter((f) => {
      if (!f.name || !/\.(mp3|m4a|ogg)$/i.test(f.name)) return false;
      const dur = parseArchiveLength(f.length);
      return dur === 0 || dur >= 60;
    });
    if (audioFiles.length === 0) return [];

    const creator = Array.isArray(doc.creator)
      ? doc.creator.join(", ")
      : doc.creator || "Internet Archive";

    return audioFiles.slice(0, 3).map((file, idx) => {
      const cleanFileTitle = (file.title || file.name || "")
        .replace(/\.[^/.]+$/, "")
        .replace(/^\d+[\s._-]+/, "")
        .trim();

      return {
        id: `archive:${doc.identifier}:${idx}`,
        externalId: doc.identifier,
        title:
          audioFiles.length === 1
            ? doc.title?.trim() || cleanFileTitle || "Archive Audio"
            : cleanFileTitle || doc.title?.trim() || "Archive Audio",
        artist: creator.trim(),
        album: "Internet Archive (Full Audio)",
        duration: parseArchiveLength(file.length),
        artworkUrl: `https://archive.org/services/img/${encodeURIComponent(doc.identifier!)}`,
        streamUrl: `https://archive.org/download/${encodeURIComponent(doc.identifier!)}/${encodeURIComponent(file.name!)}`,
        source: "archive",
        genre: "Open Audio",
        addedAt: Date.now(),
      };
    });
  } catch {
    clearTimeout(timer);
    return [];
  }
}

const ARCHIVE_STOP_WORDS = new Set([
  "from",
  "song",
  "songs",
  "full",
  "audio",
  "mp3",
  "video",
  "lyrics",
  "by",
  "the",
]);

export async function searchArchiveTracks(
  query: string,
  limit = 10
): Promise<Track[]> {
  const clean = query.trim().replace(/[()":]/g, " ");
  if (!clean) return [];

  const tokens = clean
    .split(/\s+/)
    .filter((t) => t.length >= 2 && !ARCHIVE_STOP_WORDS.has(t.toLowerCase()));
  if (tokens.length === 0) return [];

  const searchExpr = `(${tokens.join(" AND ")}) AND mediatype:audio`;
  const params = new URLSearchParams({
    q: searchExpr,
    "fl[]": "identifier",
    rows: "8",
    output: "json",
  });
  params.append("fl[]", "title");
  params.append("fl[]", "creator");

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 6500);
  try {
    const res = await fetch(
      `https://archive.org/advancedsearch.php?${params.toString()}`,
      {
        signal: controller.signal,
        headers: { Accept: "application/json" },
        cache: "no-store",
      }
    );
    clearTimeout(timer);
    if (!res.ok) return [];
    const data = (await res.json()) as {
      response?: { docs?: ArchiveDoc[] };
    };
    const docs = Array.isArray(data.response?.docs) ? data.response.docs : [];
    const resolvedBatches = await Promise.all(
      docs.slice(0, 6).map(resolveArchiveItemTracks)
    );
    return resolvedBatches.flat().slice(0, limit);
  } catch {
    clearTimeout(timer);
    return [];
  }
}
