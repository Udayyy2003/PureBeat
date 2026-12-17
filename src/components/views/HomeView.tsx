"use client";

import React, { useEffect, useState } from "react";
import {
  Compass,
  FolderUp,
  Heart,
  ListOrdered,
  Play,
  Plus,
  Radio,
} from "lucide-react";
import type { AppView, Track } from "@/types/music";
import { useMusic } from "@/context/MusicContext";
import { TrackRow } from "@/components/TrackRow";
import { CoverArt } from "@/components/CoverArt";

interface HomeViewProps {
  onNavigate: (view: AppView, playlistId?: string) => void;
}

export function HomeView({ onNavigate }: HomeViewProps) {
  const {
    recentTracks,
    playlists,
    likedTracks,
    localTracks,
    tracksById,
    playTrackList,
    createPlaylist,
  } = useMusic();

  const [trendingPreview, setTrendingPreview] = useState<Track[]>([]);
  const [loadingTrending, setLoadingTrending] = useState(true);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/music/trending?limit=6")
      .then((r) => r.json())
      .then((data) => {
        if (!cancelled && Array.isArray(data.tracks)) {
          setTrendingPreview(data.tracks);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setLoadingTrending(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <div className="space-y-6 sm:space-y-8 pb-6 sm:pb-8">
      {/* Clean Minimal Hero */}
      <section className="rounded-2xl sm:rounded-3xl bg-gradient-to-br from-[#191d32] via-[#131622] to-[#0e1019] border border-white/[0.08] p-4 sm:p-8">
        <h2 className="text-xl sm:text-3xl font-bold text-white tracking-tight">
          Listen in your exact order.
        </h2>
        <p className="text-xs sm:text-sm text-slate-400 mt-1.5 sm:mt-2 max-w-xl leading-relaxed">
          Ad-free personal music player for your uploaded tracks, YouTube links,
          free full streams, and live radio.
        </p>
        <div className="flex flex-wrap items-center gap-2 sm:gap-2.5 mt-4 sm:mt-5">
          <button
            type="button"
            onClick={() => onNavigate("library")}
            className="inline-flex items-center gap-2 px-3.5 sm:px-4 py-2 sm:py-2.5 rounded-xl bg-indigo-500 hover:bg-indigo-400 text-white font-semibold text-xs sm:text-sm transition-colors cursor-pointer"
          >
            <FolderUp className="w-4 h-4" />
            Add Music
          </button>
          <button
            type="button"
            onClick={() => onNavigate("discover")}
            className="inline-flex items-center gap-2 px-3.5 sm:px-4 py-2 sm:py-2.5 rounded-xl bg-white/[0.07] hover:bg-white/[0.12] text-slate-100 font-medium text-xs sm:text-sm transition-colors cursor-pointer"
          >
            <Compass className="w-4 h-4 text-indigo-400" />
            Discover
          </button>
          <button
            type="button"
            onClick={() => onNavigate("radio")}
            className="inline-flex items-center gap-2 px-3.5 sm:px-4 py-2 sm:py-2.5 rounded-xl bg-white/[0.07] hover:bg-white/[0.12] text-slate-100 font-medium text-xs sm:text-sm transition-colors cursor-pointer"
          >
            <Radio className="w-4 h-4 text-rose-400" />
            Radio
          </button>
        </div>
      </section>

      {/* Playlists & Quick Collections */}
      <section>
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-base font-semibold text-white">Your Library</h3>
          <button
            type="button"
            onClick={() => {
              const pl = createPlaylist(`Folder ${playlists.length + 1}`);
              onNavigate("playlist", pl.id);
            }}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-indigo-400 hover:text-indigo-300 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            New Folder
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          <button
            type="button"
            onClick={() => onNavigate("liked")}
            className="flex items-center gap-3.5 p-3 rounded-2xl bg-[#131622] hover:bg-[#191d2e] border border-white/[0.07] text-left transition-colors cursor-pointer"
          >
            <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center shrink-0">
              <Heart className="w-5 h-5 text-white fill-white" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="font-semibold text-sm text-white truncate">
                Liked Songs
              </p>
              <p className="text-xs text-slate-400 mt-0.5">
                {likedTracks.length} track{likedTracks.length === 1 ? "" : "s"}
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => onNavigate("library")}
            className="flex items-center gap-3.5 p-3 rounded-2xl bg-[#131622] hover:bg-[#191d2e] border border-white/[0.07] text-left transition-colors cursor-pointer"
          >
            <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-sky-500 to-indigo-600 flex items-center justify-center shrink-0">
              <FolderUp className="w-5 h-5 text-white" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="font-semibold text-sm text-white truncate">
                My Music
              </p>
              <p className="text-xs text-slate-400 mt-0.5">
                {localTracks.length} local file
                {localTracks.length === 1 ? "" : "s"}
              </p>
            </div>
          </button>

          {playlists.map((pl) => {
            const firstTrack = pl.trackIds
              .map((id) => tracksById[id])
              .find(Boolean);
            return (
              <div
                key={pl.id}
                onClick={() => onNavigate("playlist", pl.id)}
                className="group flex items-center gap-3.5 p-3 rounded-2xl bg-[#131622] hover:bg-[#191d2e] border border-white/[0.07] transition-colors cursor-pointer"
              >
                <CoverArt
                  id={pl.id}
                  artworkUrl={firstTrack?.artworkUrl}
                  title={pl.name}
                  size="md"
                />
                <div className="min-w-0 flex-1">
                  <p className="font-semibold text-sm text-white truncate">
                    {pl.name}
                  </p>
                  <p className="text-xs text-slate-400 mt-0.5 flex items-center gap-1">
                    <ListOrdered className="w-3 h-3 text-indigo-400" />
                    {pl.trackIds.length} track
                    {pl.trackIds.length === 1 ? "" : "s"}
                  </p>
                </div>
                {pl.trackIds.length > 0 && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      const tracks = pl.trackIds
                        .map((id) => tracksById[id])
                        .filter((t): t is Track => Boolean(t));
                      if (tracks.length > 0) {
                        playTrackList(tracks, 0, pl.name);
                      }
                    }}
                    title={`Play ${pl.name}`}
                    className="w-9 h-9 rounded-full bg-indigo-500 hover:bg-indigo-400 text-white flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity shadow-lg cursor-pointer shrink-0"
                  >
                    <Play className="w-4 h-4 fill-current ml-0.5" />
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Recently Played */}
      {recentTracks.length > 0 && (
        <section>
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-base font-semibold text-white">
              Recently Played
            </h3>
            <button
              type="button"
              onClick={() =>
                playTrackList(recentTracks, 0, "Recently Played")
              }
              className="text-xs font-medium text-indigo-400 hover:text-indigo-300 cursor-pointer"
            >
              Play All
            </button>
          </div>
          <div className="space-y-0.5 bg-[#111420] border border-white/[0.06] rounded-2xl p-2">
            {recentTracks.slice(0, 5).map((track, idx) => (
              <TrackRow
                key={track.id}
                track={track}
                index={idx}
                onPlay={() =>
                  playTrackList(recentTracks, idx, "Recently Played")
                }
              />
            ))}
          </div>
        </section>
      )}

      {/* Trending Preview */}
      <section>
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-base font-semibold text-white">Trending</h3>
          <button
            type="button"
            onClick={() => onNavigate("discover")}
            className="text-xs font-medium text-indigo-400 hover:text-indigo-300 cursor-pointer"
          >
            See All
          </button>
        </div>

        {loadingTrending ? (
          <div className="space-y-2">
            {[0, 1, 2, 3].map((n) => (
              <div
                key={n}
                className="h-14 rounded-xl bg-white/[0.04] animate-pulse"
              />
            ))}
          </div>
        ) : trendingPreview.length === 0 ? (
          <div className="p-6 rounded-2xl bg-[#111420] border border-white/[0.06] text-sm text-slate-400">
            Trending stream preview is currently offline. Upload your own songs
            or tune into Live Radio anytime.
          </div>
        ) : (
          <div className="space-y-0.5 bg-[#111420] border border-white/[0.06] rounded-2xl p-2">
            {trendingPreview.map((track, idx) => (
              <TrackRow
                key={track.id}
                track={track}
                index={idx}
                onPlay={() =>
                  playTrackList(trendingPreview, idx, "Trending")
                }
              />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
