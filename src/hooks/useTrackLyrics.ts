"use client";

import { useEffect, useMemo, useState } from "react";
import type { Track } from "@/types/music";

export interface SyncedLine {
  time: number;
  text: string;
}

export interface LyricsResponse {
  found: boolean;
  trackName?: string;
  artistName?: string;
  synced: boolean;
  syncedLines: SyncedLine[];
  plainLines: string[];
  hasYouTubeCaptions: boolean;
  captionLanguages: string[];
  source: "lrclib" | "youtube" | "none";
}

export function useTrackLyrics(
  track: Track | null,
  activeYouTubeId: string | null,
  enabled: boolean,
  currentTime: number,
  customQuery = ""
) {
  const [result, setResult] = useState<{
    key: string;
    data: LyricsResponse;
  } | null>(null);
  const [errorKey, setErrorKey] = useState<string | null>(null);

  const requestKey =
    enabled && track
      ? `${track.id}|${customQuery || track.title}|${customQuery ? "" : track.artist}`
      : null;

  useEffect(() => {
    if (!requestKey || !track) return;
    let cancelled = false;

    const params = new URLSearchParams({
      title: customQuery || track.title,
      artist: customQuery ? "" : track.artist,
      duration: String(Math.round(track.duration || 0)),
    });
    if (activeYouTubeId) {
      params.set("videoId", activeYouTubeId);
    }

    fetch(`/api/lyrics?${params.toString()}`)
      .then((res) => {
        if (!res.ok) throw new Error("Failed to load lyrics");
        return res.json() as Promise<LyricsResponse>;
      })
      .then((data) => {
        if (!cancelled) {
          setResult({ key: requestKey, data });
        }
      })
      .catch(() => {
        if (!cancelled) {
          setErrorKey(requestKey);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [requestKey, track, customQuery, activeYouTubeId]);

  const data = result?.key === requestKey ? result.data : null;
  const hasError = errorKey === requestKey;
  const isLoading = Boolean(requestKey) && !data && !hasError;

  const activeIndex = useMemo(() => {
    if (!data?.syncedLines?.length) return -1;
    let idx = -1;
    for (let i = 0; i < data.syncedLines.length; i++) {
      if (data.syncedLines[i].time <= currentTime + 0.35) {
        idx = i;
      } else {
        break;
      }
    }
    return idx;
  }, [data, currentTime]);

  return { data, isLoading, hasError, activeIndex };
}
