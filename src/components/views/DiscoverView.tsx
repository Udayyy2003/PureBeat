"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { FolderUp, LogIn, Play, Search, X } from "lucide-react";
import type { AppView, Track } from "@/types/music";
import { useMusic } from "@/context/MusicContext";
import { TrackRow } from "@/components/TrackRow";

interface DiscoverViewProps {
  onNavigate?: (view: AppView, playlistId?: string) => void;
}

export function DiscoverView({ onNavigate }: DiscoverViewProps) {
  const { playTrackList, authenticated, openAuthModal } = useMusic();
  const [query, setQuery] = useState("");
  const [tracks, setTracks] = useState<Track[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [requiresAuth, setRequiresAuth] = useState(false);
  const [heading, setHeading] = useState("Trending");
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const loadTrending = useCallback(async () => {
    setLoading(true);
    setError(null);
    setRequiresAuth(false);
    try {
      const res = await fetch("/api/music/trending?limit=30");
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to load tracks");
      setTracks(Array.isArray(data.tracks) ? data.tracks : []);
      setHeading("Trending");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not load trending music"
      );
      setTracks([]);
    } finally {
      setLoading(false);
    }
  }, []);

  const runSearch = useCallback(
    async (q: string) => {
      const trimmed = q.trim();
      if (!trimmed) {
        void loadTrending();
        return;
      }
      setLoading(true);
      setError(null);
      try {
        const res = await fetch(
          `/api/music/search?q=${encodeURIComponent(trimmed)}`,
          { cache: "no-store" }
        );
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Search failed");
        setTracks(Array.isArray(data.tracks) ? data.tracks : []);
        setRequiresAuth(Boolean(data.requiresAuth));
        setHeading(`Top results for "${trimmed}"`);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Search failed");
        setTracks([]);
      } finally {
        setLoading(false);
      }
    },
    [loadTrending]
  );

  // Initial trending fetch
  useEffect(() => {
    let cancelled = false;
    fetch("/api/music/trending?limit=30")
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Failed to load tracks");
        return data;
      })
      .then((data) => {
        if (cancelled) return;
        setTracks(Array.isArray(data.tracks) ? data.tracks : []);
        setHeading("Trending");
        setError(null);
      })
      .catch((err) => {
        if (cancelled) return;
        setError(
          err instanceof Error ? err.message : "Could not load trending music"
        );
        setTracks([]);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const handleQueryChange = (value: string) => {
    setQuery(value);
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      void runSearch(value);
    }, 450);
  };

  return (
    <div className="space-y-5 pb-8">
      {/* Clean Spotify-like Search Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-2xl font-bold text-white">Search</h2>
          {!authenticated && (
            <button
              type="button"
              onClick={openAuthModal}
              className="sm:hidden inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-indigo-500/15 border border-indigo-500/30 text-indigo-300 text-xs font-medium cursor-pointer"
            >
              <LogIn className="w-3.5 h-3.5" />
              Connect Google
            </button>
          )}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (debounceRef.current) clearTimeout(debounceRef.current);
            inputRef.current?.blur();
            void runSearch(query);
          }}
          className="relative flex items-center gap-2 w-full sm:w-96"
        >
          <div className="relative flex-1 min-w-0">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              ref={inputRef}
              type="search"
              enterKeyHint="search"
              autoComplete="off"
              autoCorrect="off"
              spellCheck={false}
              value={query}
              onChange={(e) => handleQueryChange(e.target.value)}
              placeholder="What do you want to listen to?"
              className="w-full bg-[#151826] border border-white/10 rounded-full pl-10 pr-9 py-2.5 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-indigo-500 transition-colors [&::-webkit-search-cancel-button]:hidden"
            />
            {query && (
              <button
                type="button"
                onClick={() => {
                  if (debounceRef.current) clearTimeout(debounceRef.current);
                  setQuery("");
                  void loadTrending();
                }}
                aria-label="Clear search"
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
          <button
            type="submit"
            className="sm:hidden px-4 py-2.5 rounded-full bg-indigo-500 hover:bg-indigo-400 text-white font-semibold text-xs cursor-pointer shrink-0"
          >
            Go
          </button>
        </form>
      </div>

      {/* Results Header */}
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm font-semibold text-slate-200 truncate">
          {heading}
          {!loading && tracks.length > 0 && (
            <span className="text-xs font-mono text-slate-500 ml-2">
              {tracks.length}
            </span>
          )}
        </p>

        {tracks.length > 0 && !loading && (
          <button
            type="button"
            onClick={() => playTrackList(tracks, 0, heading)}
            className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-indigo-500 hover:bg-indigo-400 text-white font-semibold text-xs cursor-pointer shrink-0"
          >
            <Play className="w-3.5 h-3.5 fill-current" />
            Play All
          </button>
        )}
      </div>

      {/* Prompt if search needs Google sign-in */}
      {requiresAuth && !authenticated && !loading && (
        <div className="p-4 rounded-2xl bg-indigo-500/10 border border-indigo-500/25 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="text-xs sm:text-sm text-indigo-100">
            Sign in with your Google account to search full YouTube songs
            directly in the background.
          </div>
          <button
            type="button"
            onClick={openAuthModal}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-500 hover:bg-indigo-400 text-white font-semibold text-xs cursor-pointer shrink-0"
          >
            <LogIn className="w-3.5 h-3.5" />
            Sign in with Google
          </button>
        </div>
      )}

      {/* Track List */}
      {loading ? (
        <div className="space-y-2">
          {Array.from({ length: 8 }).map((_, i) => (
            <div
              key={i}
              className="h-14 rounded-xl bg-white/[0.04] animate-pulse"
            />
          ))}
        </div>
      ) : error ? (
        <div className="p-6 rounded-2xl bg-rose-500/10 border border-rose-500/25 text-sm text-rose-200 flex items-center justify-between gap-4">
          <span>{error}</span>
          <button
            type="button"
            onClick={() => void runSearch(query)}
            className="px-3 py-1.5 rounded-lg bg-rose-500/25 hover:bg-rose-500/40 text-white text-xs font-semibold cursor-pointer shrink-0"
          >
            Retry
          </button>
        </div>
      ) : tracks.length === 0 ? (
        <div className="p-8 sm:p-10 rounded-2xl bg-[#111420] border border-white/[0.07] text-center space-y-3">
          <p className="text-sm text-slate-300">
            No results found for &ldquo;{query}&rdquo;.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2.5">
            {!authenticated && (
              <button
                type="button"
                onClick={openAuthModal}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-indigo-500 hover:bg-indigo-400 text-white font-semibold text-xs cursor-pointer"
              >
                <LogIn className="w-4 h-4" />
                Sign in with Google
              </button>
            )}
            {onNavigate && (
              <button
                type="button"
                onClick={() => onNavigate("library")}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white/[0.08] hover:bg-white/[0.13] text-white font-semibold text-xs cursor-pointer"
              >
                <FolderUp className="w-4 h-4" />
                Add Song in My Music
              </button>
            )}
          </div>
        </div>
      ) : (
        <div className="space-y-0.5 bg-[#111420] border border-white/[0.06] rounded-2xl p-2">
          {tracks.map((track, idx) => (
            <TrackRow
              key={track.id}
              track={track}
              index={idx}
              onPlay={() => playTrackList(tracks, idx, heading)}
            />
          ))}
        </div>
      )}
    </div>
  );
}
