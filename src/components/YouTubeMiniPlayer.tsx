"use client";

import React from "react";
import { PlaySquare, X } from "lucide-react";
import { useMusic } from "@/context/MusicContext";

export function YouTubeMiniPlayer() {
  const {
    activeYouTubeId,
    setYouTubeHost,
    currentTrack,
    showYouTubeVideo,
    toggleYouTubeVideo,
  } = useMusic();

  if (!activeYouTubeId) return null;

  return (
    <div
      aria-hidden={!showYouTubeVideo}
      className={
        showYouTubeVideo
          ? "fixed bottom-44 md:bottom-24 right-3 sm:right-4 z-20 w-56 sm:w-72 max-w-[calc(100vw-1.5rem)] rounded-2xl overflow-hidden bg-[#131622] border border-white/10 shadow-2xl"
          : "fixed bottom-0 right-0 w-48 h-28 opacity-0 pointer-events-none -z-10"
      }
    >
      {showYouTubeVideo && (
        <div className="flex items-center justify-between px-3 py-1.5 bg-[#181c2b] border-b border-white/10">
          <span className="flex items-center gap-1.5 text-[11px] font-medium text-indigo-300 truncate">
            <PlaySquare className="w-3.5 h-3.5 text-indigo-400 shrink-0" />
            <span className="truncate">{currentTrack?.title || "Video"}</span>
          </span>
          <button
            type="button"
            onClick={toggleYouTubeVideo}
            title="Hide video (keep playing audio)"
            className="p-1 rounded text-slate-400 hover:text-white cursor-pointer shrink-0"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Non-zero dimensions keep browser audio playback uninterrupted in audio-only mode */}
      <div className="w-full aspect-video bg-black">
        <div ref={setYouTubeHost} className="w-full h-full" />
      </div>
    </div>
  );
}
