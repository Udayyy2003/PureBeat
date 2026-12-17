"use client";

import React, { useEffect, useRef } from "react";
import {
  Captions,
  Heart,
  Loader2,
  Pause,
  Play,
  SkipBack,
  SkipForward,
  X,
} from "lucide-react";
import { useMusic } from "@/context/MusicContext";
import { CoverArt } from "@/components/CoverArt";
import { formatDuration } from "@/lib/format";
import { getSpotifyTrackTheme } from "@/lib/trackTheme";
import { useTrackLyrics } from "@/hooks/useTrackLyrics";

export default function CaptionsDrawer() {
  const {
    captionsOpen,
    closeCaptions,
    currentTrack,
    currentTime,
    duration,
    isPlaying,
    togglePlay,
    nextTrack,
    prevTrack,
    seekTo,
    isLiked,
    openSaveToFolderModal,
    activeYouTubeId,
  } = useMusic();

  const activeLineRef = useRef<HTMLButtonElement | null>(null);

  const { data, isLoading, hasError, activeIndex } = useTrackLyrics(
    currentTrack,
    activeYouTubeId,
    captionsOpen,
    currentTime
  );

  useEffect(() => {
    if (!captionsOpen || activeIndex < 0) return;
    activeLineRef.current?.scrollIntoView({
      behavior: "smooth",
      block: "center",
    });
  }, [captionsOpen, activeIndex]);

  if (!captionsOpen) return null;

  const theme = getSpotifyTrackTheme(
    currentTrack?.id || currentTrack?.title || "purebeat"
  );
  const liked = currentTrack ? isLiked(currentTrack.id) : false;
  const maxDur = duration > 0 ? duration : currentTrack?.duration || 0;
  const progressPercent =
    maxDur > 0 ? Math.min(100, (currentTime / maxDur) * 100) : 0;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-md p-0 sm:p-4"
      onClick={closeCaptions}
    >
      <div
        className="w-full sm:max-w-xl h-[100dvh] sm:h-[88dvh] flex flex-col sm:rounded-3xl shadow-2xl overflow-hidden text-white"
        style={{
          background: theme.lyricsBg,
          border: `1px solid ${theme.borderTint}`,
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Track Header */}
        <div className="flex items-center justify-between gap-3 px-4 sm:px-5 pt-[max(1rem,env(safe-area-inset-top))] pb-3 bg-black/10 shrink-0">
          <div className="flex items-center gap-3 min-w-0 flex-1">
            {currentTrack ? (
              <CoverArt
                id={currentTrack.id}
                artworkUrl={currentTrack.artworkUrl}
                title={currentTrack.title}
                source={currentTrack.source}
                size="sm"
                className="w-10 h-10 sm:w-11 sm:h-11 rounded-lg shadow-md"
              />
            ) : (
              <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-lg bg-white/15 flex items-center justify-center shrink-0">
                <Captions className="w-5 h-5 text-white" />
              </div>
            )}
            <div className="min-w-0 flex-1">
              <h2 className="text-sm sm:text-base font-bold text-white truncate">
                {currentTrack
                  ? currentTrack.title.replace(/_/g, " ")
                  : "Song Lyrics"}
              </h2>
              <p className="text-xs text-white/75 truncate">
                {currentTrack
                  ? currentTrack.artist
                  : "Play any song to read lyrics"}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={closeCaptions}
            aria-label="Close lyrics"
            className="w-8 h-8 rounded-full bg-white/90 hover:bg-white text-black flex items-center justify-center shadow-md cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Lyrics Area */}
        <div className="flex-1 min-h-0 overflow-y-auto px-4 sm:px-7 py-4 sm:py-5">
          {!currentTrack ? (
            <div className="h-full flex flex-col items-center justify-center text-center space-y-2">
              <Captions className="w-10 h-10 text-white/60" />
              <p className="text-base sm:text-lg font-bold text-white">
                No song playing
              </p>
              <p className="text-xs text-white/75 max-w-xs">
                Play any track and open Lyrics to see synced lines.
              </p>
            </div>
          ) : isLoading ? (
            <div className="h-full flex flex-col items-center justify-center gap-3">
              <Loader2 className="w-7 h-7 animate-spin text-white" />
              <p className="text-sm font-semibold text-white/85">
                Loading lyrics...
              </p>
            </div>
          ) : data?.syncedLines && data.syncedLines.length > 0 ? (
            <div className="space-y-3 sm:space-y-3.5 py-2">
              {data.syncedLines.map((line, i) => {
                const isActive = i === activeIndex;
                const isPast = activeIndex >= 0 && i < activeIndex;
                return (
                  <button
                    key={`${line.time}-${i}`}
                    ref={isActive ? activeLineRef : undefined}
                    type="button"
                    onClick={() => seekTo(line.time)}
                    className={`w-full text-left block rounded-xl px-1.5 py-1 transition-all cursor-pointer text-lg sm:text-2xl font-bold leading-snug tracking-tight break-words ${
                      isActive
                        ? "text-white scale-[1.01]"
                        : isPast
                        ? "text-white/50 hover:text-white/85"
                        : "text-white/75 hover:text-white"
                    }`}
                  >
                    {line.text}
                  </button>
                );
              })}
            </div>
          ) : data?.plainLines && data.plainLines.length > 0 ? (
            <div className="space-y-3 sm:space-y-3.5 py-2">
              {data.plainLines.map((line, i) => (
                <p
                  key={i}
                  className="text-white/95 text-lg sm:text-2xl font-bold leading-snug tracking-tight break-words"
                >
                  {line}
                </p>
              ))}
            </div>
          ) : (
            <div className="h-full flex flex-col items-center justify-center text-center space-y-2 py-6">
              <Captions className="w-10 h-10 text-white/60" />
              <p className="text-base sm:text-lg font-bold text-white">
                {hasError
                  ? "Could not load lyrics right now"
                  : "Lyrics aren't available for this song yet"}
              </p>
              {data?.hasYouTubeCaptions && (
                <p className="text-xs text-white/75">
                  YouTube captions ({data.captionLanguages.join(", ")}) exist on
                  this video.
                </p>
              )}
            </div>
          )}
        </div>

        {/* Bottom Spotify Mini Controls inside Lyrics Screen */}
        {currentTrack && (
          <div className="px-4 sm:px-5 pt-2.5 pb-[max(1.25rem,env(safe-area-inset-bottom))] bg-gradient-to-t from-black/35 via-black/20 to-transparent shrink-0">
            {!currentTrack.isLive && (
              <div className="space-y-1 mb-3">
                <input
                  type="range"
                  min={0}
                  max={maxDur || 100}
                  step={0.5}
                  value={Math.min(currentTime, maxDur || 100)}
                  disabled={maxDur <= 0}
                  onChange={(e) => seekTo(Number(e.target.value))}
                  aria-label="Seek song"
                  className="w-full h-1 accent-white rounded-full cursor-pointer"
                  style={{
                    background: `linear-gradient(to right, #ffffff ${progressPercent}%, rgba(255,255,255,0.28) ${progressPercent}%)`,
                  }}
                />
                <div className="flex items-center justify-between text-[11px] font-mono text-white/75 tabular-nums">
                  <span>{formatDuration(currentTime)}</span>
                  <span>{maxDur > 0 ? formatDuration(maxDur) : "--:--"}</span>
                </div>
              </div>
            )}

            <div className="grid grid-cols-3 items-center">
              <div className="flex justify-start">
                <button
                  type="button"
                  onClick={() => openSaveToFolderModal(currentTrack)}
                  title={liked ? "Saved (Manage Folders)" : "Save to Folder"}
                  className="p-2 rounded-full text-white/85 hover:text-white hover:bg-white/10 cursor-pointer"
                >
                  <Heart
                    className={`w-5 h-5 ${
                      liked ? "fill-white text-white" : ""
                    }`}
                  />
                </button>
              </div>

              <div className="flex items-center justify-center gap-4">
                <button
                  type="button"
                  onClick={prevTrack}
                  aria-label="Previous"
                  className="p-2 text-white/85 hover:text-white cursor-pointer"
                >
                  <SkipBack className="w-5 h-5 fill-current" />
                </button>
                <button
                  type="button"
                  onClick={togglePlay}
                  aria-label={isPlaying ? "Pause" : "Play"}
                  className="w-12 h-12 rounded-full bg-white text-black hover:scale-105 active:scale-95 transition-transform flex items-center justify-center shadow-xl cursor-pointer shrink-0"
                >
                  {isPlaying ? (
                    <Pause className="w-5 h-5 fill-current" />
                  ) : (
                    <Play className="w-5 h-5 fill-current ml-0.5" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={nextTrack}
                  aria-label="Next"
                  className="p-2 text-white/85 hover:text-white cursor-pointer"
                >
                  <SkipForward className="w-5 h-5 fill-current" />
                </button>
              </div>

              <div />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
