"use client";

import React from "react";
import {
  ChevronDown,
  Heart,
  ListMusic,
  Loader2,
  Maximize2,
  Pause,
  Play,
  Repeat,
  Repeat1,
  Shuffle,
  SkipBack,
  SkipForward,
  Zap,
} from "lucide-react";
import { useMusic } from "@/context/MusicContext";
import { CoverArt } from "@/components/CoverArt";
import { formatDuration } from "@/lib/format";
import { getSpotifyTrackTheme } from "@/lib/trackTheme";
import { useTrackLyrics } from "@/hooks/useTrackLyrics";

interface NowPlayingModalProps {
  onOpenQueue: () => void;
}

export default function NowPlayingModal({ onOpenQueue }: NowPlayingModalProps) {
  const {
    nowPlayingOpen,
    closeNowPlaying,
    currentTrack,
    queueContextLabel,
    isPlaying,
    isBuffering,
    currentTime,
    duration,
    shuffle,
    repeatMode,
    playbackRate,
    volumeBoost,
    canBoostCurrentTrack,
    activeYouTubeId,
    togglePlay,
    nextTrack,
    prevTrack,
    seekTo,
    toggleShuffle,
    cycleRepeatMode,
    setPlaybackRate,
    setVolumeBoost,
    isLiked,
    openSaveToFolderModal,
    openCaptions,
  } = useMusic();

  const { data: lyricsData, isLoading: lyricsLoading, activeIndex } =
    useTrackLyrics(currentTrack, activeYouTubeId, nowPlayingOpen, currentTime);

  if (!nowPlayingOpen || !currentTrack) return null;

  const theme = getSpotifyTrackTheme(currentTrack.id || currentTrack.title);
  const liked = isLiked(currentTrack.id);
  const maxDur = duration > 0 ? duration : currentTrack.duration || 0;
  const progressPercent =
    maxDur > 0 ? Math.min(100, (currentTime / maxDur) * 100) : 0;
  const boostPercent = Math.round(volumeBoost * 100);

  let previewLines: string[] = [];
  if (lyricsData?.syncedLines?.length) {
    const start = Math.max(0, activeIndex >= 0 ? activeIndex : 0);
    previewLines = lyricsData.syncedLines
      .slice(start, start + 4)
      .map((l) => l.text);
  } else if (lyricsData?.plainLines?.length) {
    previewLines = lyricsData.plainLines.slice(0, 4);
  }

  return (
    <div
      className="fixed inset-0 z-40 overflow-y-auto overflow-x-hidden text-white"
      style={{ background: theme.pageGradient }}
    >
      <div className="min-h-[100dvh] w-full max-w-xl mx-auto px-4 sm:px-8 pt-[max(0.75rem,env(safe-area-inset-top))] pb-[max(2rem,env(safe-area-inset-bottom))] flex flex-col">
        {/* Top Bar: Minimize + Context Label + Queue */}
        <div className="flex items-center justify-between gap-2 py-2 shrink-0">
          <button
            type="button"
            onClick={closeNowPlaying}
            aria-label="Minimize player"
            className="p-2 -ml-2 rounded-full hover:bg-white/10 text-white cursor-pointer shrink-0"
          >
            <ChevronDown className="w-6 h-6" />
          </button>

          <div className="text-center min-w-0 flex-1 px-2">
            <p className="text-[10px] font-semibold uppercase tracking-widest text-white/65">
              Playing From
            </p>
            <p className="text-xs sm:text-sm font-bold text-white truncate">
              {queueContextLabel || "PureBeat"}
            </p>
          </div>

          <button
            type="button"
            onClick={() => {
              closeNowPlaying();
              onOpenQueue();
            }}
            title="Open Queue"
            aria-label="Open Queue"
            className="p-2 -mr-2 rounded-full text-white/80 hover:text-white hover:bg-white/10 cursor-pointer shrink-0"
          >
            <ListMusic className="w-5 h-5" />
          </button>
        </div>

        {/* Big Centered Album Artwork — Responsive for Mobile & Desktop */}
        <div className="my-4 sm:my-6 flex items-center justify-center shrink-0">
          <div className="w-[min(76vw,300px)] sm:w-[340px] aspect-square rounded-2xl overflow-hidden shadow-[0_20px_56px_rgba(0,0,0,0.65)] ring-1 ring-white/10">
            <CoverArt
              id={currentTrack.id}
              artworkUrl={currentTrack.artworkUrl}
              title={currentTrack.title}
              source={currentTrack.source}
              size="xl"
              className="!w-full !h-full !rounded-none"
            />
          </div>
        </div>

        {/* Track Title, Artist & Save to Folder (Heart) */}
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0 flex-1">
            <h1 className="text-lg sm:text-2xl font-bold text-white truncate">
              {currentTrack.title.replace(/_/g, " ")}
            </h1>
            <p className="text-xs sm:text-base text-white/75 truncate mt-0.5">
              {currentTrack.artist}
            </p>
          </div>
          <button
            type="button"
            onClick={() => openSaveToFolderModal(currentTrack)}
            title={liked ? "Saved (Manage Folders)" : "Save to Folder"}
            className="p-2 rounded-full hover:bg-white/10 cursor-pointer shrink-0 transition-transform active:scale-95"
          >
            <Heart
              className={`w-6 h-6 ${
                liked ? "fill-indigo-400 text-indigo-400" : "text-white/80"
              }`}
            />
          </button>
        </div>

        {/* Seek Bar */}
        <div className="mt-4 sm:mt-5 space-y-1.5">
          {currentTrack.isLive ? (
            <div className="h-1.5 rounded-full bg-white/20 overflow-hidden">
              <div className="h-full w-full bg-gradient-to-r from-rose-400 via-white to-rose-400 animate-pulse" />
            </div>
          ) : (
            <input
              type="range"
              min={0}
              max={maxDur || 100}
              step={0.5}
              value={Math.min(currentTime, maxDur || 100)}
              disabled={maxDur <= 0}
              onChange={(e) => seekTo(Number(e.target.value))}
              aria-label="Seek track"
              className="w-full h-1.5 accent-white rounded-full cursor-pointer"
              style={{
                background: `linear-gradient(to right, #ffffff ${progressPercent}%, rgba(255,255,255,0.24) ${progressPercent}%)`,
              }}
            />
          )}
          <div className="flex items-center justify-between text-[11px] sm:text-xs font-mono text-white/70 tabular-nums">
            <span>
              {currentTrack.isLive ? "LIVE" : formatDuration(currentTime)}
            </span>
            <span>{currentTrack.isLive ? "●" : formatDuration(maxDur)}</span>
          </div>
        </div>

        {/* Spotify Transport Controls */}
        <div className="mt-3 sm:mt-4 flex items-center justify-between">
          <button
            type="button"
            onClick={toggleShuffle}
            title={shuffle ? "Shuffle ON" : "In List Order"}
            className={`p-2 rounded-full cursor-pointer transition-colors ${
              shuffle
                ? "text-indigo-300 bg-white/15"
                : "text-white/65 hover:text-white"
            }`}
          >
            <Shuffle className="w-5 h-5" />
          </button>

          <button
            type="button"
            onClick={prevTrack}
            aria-label="Previous track"
            className="p-2 text-white hover:scale-105 cursor-pointer"
          >
            <SkipBack className="w-6 h-6 sm:w-7 sm:h-7 fill-current" />
          </button>

          <button
            type="button"
            onClick={togglePlay}
            aria-label={isPlaying ? "Pause" : "Play"}
            className="w-14 h-14 sm:w-16 sm:h-16 rounded-full bg-white text-black hover:scale-105 active:scale-95 transition-transform flex items-center justify-center shadow-2xl cursor-pointer shrink-0"
          >
            {isBuffering ? (
              <Loader2 className="w-6 h-6 sm:w-7 sm:h-7 animate-spin" />
            ) : isPlaying ? (
              <Pause className="w-6 h-6 sm:w-7 sm:h-7 fill-current" />
            ) : (
              <Play className="w-6 h-6 sm:w-7 sm:h-7 fill-current ml-0.5" />
            )}
          </button>

          <button
            type="button"
            onClick={nextTrack}
            aria-label="Next track"
            className="p-2 text-white hover:scale-105 cursor-pointer"
          >
            <SkipForward className="w-6 h-6 sm:w-7 sm:h-7 fill-current" />
          </button>

          <button
            type="button"
            onClick={cycleRepeatMode}
            title={`Repeat: ${repeatMode}`}
            className={`p-2 rounded-full cursor-pointer transition-colors ${
              repeatMode !== "off"
                ? "text-indigo-300 bg-white/15"
                : "text-white/65 hover:text-white"
            }`}
          >
            {repeatMode === "one" ? (
              <Repeat1 className="w-5 h-5" />
            ) : (
              <Repeat className="w-5 h-5" />
            )}
          </button>
        </div>

        {/* Utility Row: Boost & Speed */}
        <div className="mt-4 flex items-center justify-between gap-2 text-xs text-white/75">
          {canBoostCurrentTrack ? (
            <button
              type="button"
              onClick={() => {
                const steps = [1, 1.5, 2, 2.5];
                const nextIdx =
                  (steps.findIndex((s) => Math.abs(s - volumeBoost) < 0.1) +
                    1) %
                  steps.length;
                setVolumeBoost(steps[nextIdx]);
              }}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full font-semibold cursor-pointer ${
                boostPercent > 100
                  ? "bg-amber-400/25 text-amber-200 border border-amber-300/30"
                  : "bg-white/10 hover:bg-white/15 text-white/85"
              }`}
            >
              <Zap className="w-3.5 h-3.5" />
              Boost {boostPercent}%
            </button>
          ) : (
            <span />
          )}

          <button
            type="button"
            disabled={Boolean(currentTrack.isLive)}
            onClick={() => {
              const rates = [0.75, 1, 1.25, 1.5];
              setPlaybackRate(
                rates[(rates.indexOf(playbackRate) + 1) % rates.length]
              );
            }}
            className="px-3 py-1.5 rounded-full bg-white/10 hover:bg-white/15 font-mono font-semibold text-white/90 disabled:opacity-40 cursor-pointer"
          >
            {playbackRate}x Speed
          </button>
        </div>

        {/* Embedded Spotify Lyrics Card */}
        <div
          role="button"
          tabIndex={0}
          onClick={openCaptions}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              openCaptions();
            }
          }}
          className="mt-6 rounded-2xl p-4 sm:p-5 shadow-xl cursor-pointer transition-transform hover:scale-[1.01] active:scale-[0.99]"
          style={{
            backgroundColor: theme.cardBg,
            border: `1px solid ${theme.borderTint}`,
          }}
        >
          <div className="flex items-center justify-between gap-2 mb-2.5 sm:mb-3">
            <span className="text-sm font-bold text-white tracking-wide">
              Lyrics
            </span>
            <span className="w-8 h-8 rounded-full bg-black/25 hover:bg-black/40 flex items-center justify-center text-white shrink-0">
              <Maximize2 className="w-4 h-4" />
            </span>
          </div>

          {lyricsLoading ? (
            <div className="flex items-center gap-2 py-4 text-white/80 text-sm">
              <Loader2 className="w-4 h-4 animate-spin" />
              Loading lyrics...
            </div>
          ) : previewLines.length > 0 ? (
            <div className="space-y-1.5">
              {previewLines.map((line, i) => (
                <p
                  key={i}
                  className={`text-base sm:text-xl font-bold leading-snug break-words ${
                    i === 0 ? "text-white" : "text-white/85"
                  }`}
                >
                  {line}
                </p>
              ))}
            </div>
          ) : (
            <p className="text-sm sm:text-base font-bold text-white/85 py-2">
              Tap to open Lyrics
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
