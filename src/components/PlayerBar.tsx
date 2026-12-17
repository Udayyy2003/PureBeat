"use client";

import React, { useState } from "react";
import {
  AlertCircle,
  Captions,
  Heart,
  ListOrdered,
  Loader2,
  Moon,
  Music2,
  Pause,
  Play,
  Repeat,
  Repeat1,
  Shuffle,
  SkipBack,
  SkipForward,
  Video,
  Volume2,
  VolumeX,
  Zap,
} from "lucide-react";
import { useMusic } from "@/context/MusicContext";
import { CoverArt } from "@/components/CoverArt";
import { formatDuration } from "@/lib/format";

interface PlayerBarProps {
  queueOpen: boolean;
  onToggleQueue: () => void;
}

export function PlayerBar({ queueOpen, onToggleQueue }: PlayerBarProps) {
  const {
    currentTrack,
    queue,
    isPlaying,
    isBuffering,
    audioError,
    currentTime,
    duration,
    volume,
    volumeBoost,
    canBoostCurrentTrack,
    muted,
    shuffle,
    repeatMode,
    playbackRate,
    sleepTimerMinutes,
    sleepRemainingSeconds,
    activeYouTubeId,
    showYouTubeVideo,
    toggleYouTubeVideo,
    setSleepTimer,
    togglePlay,
    nextTrack,
    prevTrack,
    seekTo,
    setVolume,
    setVolumeBoost,
    toggleMute,
    toggleShuffle,
    cycleRepeatMode,
    setPlaybackRate,
    isLiked,
    openSaveToFolderModal,
    captionsOpen,
    toggleCaptions,
    openNowPlaying,
  } = useMusic();

  const [sleepMenuOpen, setSleepMenuOpen] = useState(false);
  const [boostMenuOpen, setBoostMenuOpen] = useState(false);

  const liked = currentTrack ? isLiked(currentTrack.id) : false;
  const maxDur = duration > 0 ? duration : currentTrack?.duration || 0;
  const progressPercent =
    maxDur > 0 ? Math.min(100, (currentTime / maxDur) * 100) : 0;
  const boostPercent = Math.round(volumeBoost * 100);

  return (
    <footer className="shrink-0 z-30">
      {audioError && (
        <div className="mx-2.5 md:mx-6 mb-2 flex items-center justify-between gap-2 px-3 py-1.5 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-200 text-xs">
          <span className="flex items-center gap-2 min-w-0 truncate">
            <AlertCircle className="w-4 h-4 shrink-0 text-rose-400" />
            <span className="truncate">{audioError}</span>
          </span>
          <button
            type="button"
            onClick={nextTrack}
            className="px-2.5 py-1 rounded-lg bg-rose-500/20 hover:bg-rose-500/35 text-white font-medium cursor-pointer shrink-0"
          >
            Skip
          </button>
        </div>
      )}

      {/* Mobile Spotify-style Single-Row Mini Player */}
      <div className="md:hidden px-2.5 pb-1.5">
        {currentTrack ? (
          <div className="rounded-2xl bg-[#161a2c]/95 backdrop-blur-xl border border-white/10 shadow-2xl overflow-hidden">
            {/* Thin Top Progress Indicator */}
            <div className="w-full h-[2px] bg-white/10">
              <div
                className="h-full bg-indigo-400 transition-[width] duration-200"
                style={{
                  width: currentTrack.isLive ? "100%" : `${progressPercent}%`,
                }}
              />
            </div>
            <div className="flex items-center gap-2.5 px-2.5 py-2">
              <button
                type="button"
                onClick={openNowPlaying}
                title="Expand Now Playing"
                className="flex items-center gap-2.5 min-w-0 flex-1 text-left cursor-pointer"
              >
                <CoverArt
                  id={currentTrack.id}
                  artworkUrl={currentTrack.artworkUrl}
                  title={currentTrack.title}
                  source={currentTrack.source}
                  size="sm"
                  isActive
                  isPlaying={isPlaying}
                />
                <div className="min-w-0 flex-1">
                  <p className="text-[13px] font-semibold text-white truncate">
                    {currentTrack.title.replace(/_/g, " ")}
                  </p>
                  <p className="text-[11px] text-slate-400 truncate">
                    {currentTrack.artist}
                  </p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => openSaveToFolderModal(currentTrack)}
                title={liked ? "Saved (Manage Folders)" : "Save to Folder"}
                className={`p-1.5 rounded-full cursor-pointer shrink-0 ${
                  liked
                    ? "text-indigo-400"
                    : "text-slate-300 hover:text-white"
                }`}
              >
                <Heart
                  className={`w-4 h-4 ${liked ? "fill-indigo-400" : ""}`}
                />
              </button>

              <button
                type="button"
                onClick={togglePlay}
                aria-label={isPlaying ? "Pause" : "Play"}
                className="w-9 h-9 rounded-full bg-white text-black flex items-center justify-center shadow-md active:scale-95 transition-transform cursor-pointer shrink-0"
              >
                {isBuffering ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : isPlaying ? (
                  <Pause className="w-4 h-4 fill-current" />
                ) : (
                  <Play className="w-4 h-4 fill-current ml-0.5" />
                )}
              </button>

              <button
                type="button"
                onClick={nextTrack}
                disabled={queue.length <= 1}
                aria-label="Next track"
                className="p-1.5 text-slate-300 hover:text-white disabled:opacity-30 cursor-pointer shrink-0"
              >
                <SkipForward className="w-4 h-4 fill-current" />
              </button>
            </div>
          </div>
        ) : (
          <div className="flex items-center justify-between gap-2 px-3.5 py-2 rounded-2xl bg-[#131726]/90 border border-white/[0.07] text-xs text-slate-400">
            <span className="flex items-center gap-2 min-w-0 truncate">
              <Music2 className="w-4 h-4 text-indigo-400 shrink-0" />
              <span className="truncate">Tap any song to start playing</span>
            </span>
          </div>
        )}
      </div>

      {/* Desktop Full Player Bar */}
      <div className="hidden md:block bg-[#0e111a]/95 backdrop-blur-xl border-t border-white/[0.08] px-6 py-3">
      <div className="flex items-center justify-between gap-4">
        {/* Left: Track Info */}
        <div className="flex items-center gap-2.5 sm:gap-3 min-w-0 md:w-[27%]">
          {currentTrack ? (
            <>
              <button
                type="button"
                onClick={openNowPlaying}
                title="Expand Now Playing"
                className="flex items-center gap-2.5 sm:gap-3 min-w-0 flex-1 text-left rounded-xl p-1 -m-1 hover:bg-white/[0.06] transition-colors cursor-pointer group"
              >
                <CoverArt
                  id={currentTrack.id}
                  artworkUrl={currentTrack.artworkUrl}
                  title={currentTrack.title}
                  source={currentTrack.source}
                  size="sm"
                  className="sm:w-12 sm:h-12 sm:rounded-lg"
                  isActive
                  isPlaying={isPlaying}
                />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-white truncate group-hover:text-indigo-200 transition-colors">
                    {currentTrack.title.replace(/_/g, " ")}
                  </p>
                  <p className="text-xs text-slate-400 truncate mt-0.5">
                    {currentTrack.artist}
                  </p>
                </div>
              </button>
              <button
                type="button"
                onClick={() => openSaveToFolderModal(currentTrack)}
                title={liked ? "Saved (Manage Folders)" : "Save to Folder"}
                className={`p-1.5 rounded-lg cursor-pointer shrink-0 transition-colors ${
                  liked
                    ? "text-indigo-400"
                    : "text-slate-400 hover:text-white"
                }`}
              >
                <Heart
                  className={`w-4 h-4 ${liked ? "fill-indigo-400" : ""}`}
                />
              </button>
            </>
          ) : (
            <div className="flex items-center gap-2.5 sm:gap-3 text-slate-500">
              <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-xl bg-white/[0.04] border border-white/[0.06] flex items-center justify-center shrink-0">
                <ListOrdered className="w-4 h-4 sm:w-5 sm:h-5 text-slate-600" />
              </div>
              <div>
                <p className="text-xs sm:text-sm font-medium text-slate-300">
                  Nothing Playing
                </p>
                <p className="text-[11px] sm:text-xs text-slate-500">
                  Pick a song or playlist
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Center: Controls & Seekbar */}
        <div className="flex flex-col items-center flex-1 w-full md:max-w-2xl">
          <div className="flex items-center justify-center gap-2 sm:gap-4 w-full">
            <button
              type="button"
              onClick={toggleShuffle}
              title={
                shuffle
                  ? "Shuffle ON (click for list order)"
                  : "Playing in your list order"
              }
              className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium border transition-colors cursor-pointer ${
                shuffle
                  ? "bg-amber-500/15 text-amber-300 border-amber-500/30"
                  : "bg-indigo-500/12 text-indigo-300 border-indigo-500/25 hover:bg-indigo-500/20"
              }`}
            >
              {shuffle ? (
                <>
                  <Shuffle className="w-3 h-3" />
                  <span className="hidden sm:inline">Shuffle</span>
                </>
              ) : (
                <>
                  <ListOrdered className="w-3 h-3" />
                  <span className="hidden sm:inline">In Order</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={prevTrack}
              disabled={queue.length === 0}
              title="Previous track"
              className="p-2 rounded-full text-slate-300 hover:text-white disabled:opacity-30 cursor-pointer transition-colors"
            >
              <SkipBack className="w-4 h-4 fill-current" />
            </button>

            <button
              type="button"
              onClick={togglePlay}
              disabled={queue.length === 0}
              title={isPlaying ? "Pause (Space)" : "Play (Space)"}
              className="w-10 h-10 rounded-full bg-indigo-500 hover:bg-indigo-400 text-white flex items-center justify-center shadow-lg shadow-indigo-500/25 disabled:opacity-40 transition-all active:scale-95 cursor-pointer"
            >
              {isBuffering ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : isPlaying ? (
                <Pause className="w-4 h-4 fill-current" />
              ) : (
                <Play className="w-4 h-4 fill-current ml-0.5" />
              )}
            </button>

            <button
              type="button"
              onClick={nextTrack}
              disabled={queue.length === 0}
              title="Next track"
              className="p-2 rounded-full text-slate-300 hover:text-white disabled:opacity-30 cursor-pointer transition-colors"
            >
              <SkipForward className="w-4 h-4 fill-current" />
            </button>

            <button
              type="button"
              onClick={cycleRepeatMode}
              title={`Repeat: ${repeatMode}`}
              className={`p-2 rounded-full transition-colors cursor-pointer ${
                repeatMode !== "off"
                  ? "text-indigo-400 bg-indigo-500/10"
                  : "text-slate-400 hover:text-white"
              }`}
            >
              {repeatMode === "one" ? (
                <Repeat1 className="w-4 h-4" />
              ) : (
                <Repeat className="w-4 h-4" />
              )}
            </button>
          </div>

          {/* Seek Bar */}
          <div className="w-full flex items-center gap-2.5 mt-1.5">
            <span className="text-[11px] font-mono text-slate-400 tabular-nums w-10 text-right">
              {currentTrack?.isLive ? "LIVE" : formatDuration(currentTime)}
            </span>

            {currentTrack?.isLive ? (
              <div className="flex-1 h-1 rounded-full bg-slate-800 overflow-hidden">
                <div className="h-full w-full bg-gradient-to-r from-rose-500 via-indigo-400 to-rose-500 animate-pulse" />
              </div>
            ) : (
              <div className="relative flex-1 flex items-center">
                <input
                  type="range"
                  min={0}
                  max={maxDur || 100}
                  step={0.5}
                  value={Math.min(currentTime, maxDur || 100)}
                  disabled={!currentTrack || maxDur <= 0}
                  onChange={(e) => seekTo(Number(e.target.value))}
                  aria-label="Seek audio position"
                  className="w-full h-1 accent-indigo-400 bg-slate-800 rounded-full cursor-pointer"
                  style={{
                    background: `linear-gradient(to right, #818cf8 ${progressPercent}%, #1e293b ${progressPercent}%)`,
                  }}
                />
              </div>
            )}

            <span className="text-[11px] font-mono text-slate-400 tabular-nums w-10">
              {currentTrack?.isLive ? (
                <span className="text-rose-400 font-semibold">●</span>
              ) : (
                formatDuration(maxDur)
              )}
            </span>
          </div>
        </div>

        {/* Right: Video Toggle (YT only), Speed, Sleep, Queue, Volume + Boost */}
        <div className="flex items-center justify-between md:justify-end gap-1 sm:gap-1.5 md:w-[31%] w-full">
          {activeYouTubeId && (
            <button
              type="button"
              onClick={toggleYouTubeVideo}
              title={showYouTubeVideo ? "Hide video (audio only)" : "Show video"}
              className={`flex items-center gap-1 px-2 py-1 rounded-lg text-xs font-medium cursor-pointer transition-colors ${
                showYouTubeVideo
                  ? "bg-indigo-500/20 text-indigo-300"
                  : "text-slate-400 hover:text-white hover:bg-white/[0.06]"
              }`}
            >
              <Video className="w-3.5 h-3.5" />
              <span className="hidden xl:inline">Video</span>
            </button>
          )}

          {/* Captions / Lyrics */}
          <button
            type="button"
            disabled={!currentTrack}
            onClick={toggleCaptions}
            title={captionsOpen ? "Hide Captions / Lyrics" : "Show Captions / Lyrics"}
            className={`flex items-center gap-1 px-2 py-1 rounded-lg text-xs font-medium cursor-pointer transition-colors disabled:opacity-30 ${
              captionsOpen
                ? "bg-indigo-500/25 text-indigo-200 border border-indigo-400/30"
                : "text-slate-400 hover:text-white hover:bg-white/[0.06]"
            }`}
          >
            <Captions className="w-3.5 h-3.5" />
            <span className="hidden xl:inline">Lyrics</span>
          </button>

          {/* Speed */}
          <button
            type="button"
            disabled={Boolean(currentTrack?.isLive)}
            onClick={() => {
              const rates = [0.75, 1, 1.25, 1.5];
              const next =
                rates[(rates.indexOf(playbackRate) + 1) % rates.length];
              setPlaybackRate(next);
            }}
            title="Playback speed"
            className="px-2 py-1 rounded-lg text-xs font-mono text-slate-400 hover:text-white hover:bg-white/[0.06] disabled:opacity-30 cursor-pointer tabular-nums"
          >
            {playbackRate}x
          </button>

          {/* Sleep Timer */}
          <div className="relative">
            <button
              type="button"
              onClick={() => {
                setSleepMenuOpen((o) => !o);
                setBoostMenuOpen(false);
              }}
              title="Sleep Timer"
              className={`flex items-center gap-1 px-2 py-1 rounded-lg text-xs font-medium cursor-pointer ${
                sleepTimerMinutes
                  ? "bg-indigo-500/20 text-indigo-300"
                  : "text-slate-400 hover:text-white hover:bg-white/[0.06]"
              }`}
            >
              <Moon className="w-3.5 h-3.5" />
              {sleepRemainingSeconds !== null && (
                <span className="tabular-nums font-mono">
                  {Math.ceil(sleepRemainingSeconds / 60)}m
                </span>
              )}
            </button>

            {sleepMenuOpen && (
              <>
                <div
                  className="fixed inset-0 z-30"
                  onClick={() => setSleepMenuOpen(false)}
                />
                <div className="absolute left-1/2 -translate-x-1/2 sm:left-auto sm:translate-x-0 sm:right-0 bottom-9 z-40 w-40 max-w-[calc(100vw-1.5rem)] rounded-xl bg-[#151826] border border-white/10 shadow-2xl p-1.5 text-xs">
                  <p className="px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                    Sleep Timer
                  </p>
                  {[15, 30, 45, 60].map((mins) => (
                    <button
                      key={mins}
                      type="button"
                      onClick={() => {
                        setSleepTimer(mins);
                        setSleepMenuOpen(false);
                      }}
                      className={`w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-white/[0.07] cursor-pointer ${
                        sleepTimerMinutes === mins
                          ? "text-indigo-400 font-semibold"
                          : "text-slate-200"
                      }`}
                    >
                      {mins} minutes
                    </button>
                  ))}
                  {sleepTimerMinutes !== null && (
                    <button
                      type="button"
                      onClick={() => {
                        setSleepTimer(null);
                        setSleepMenuOpen(false);
                      }}
                      className="w-full text-left px-2.5 py-1.5 rounded-lg text-rose-400 hover:bg-rose-500/15 cursor-pointer"
                    >
                      Cancel timer
                    </button>
                  )}
                </div>
              </>
            )}
          </div>

          {/* Queue Button */}
          <button
            type="button"
            onClick={onToggleQueue}
            title="Open Play Queue"
            className={`flex items-center gap-1.5 px-2 py-1 rounded-lg text-xs font-medium cursor-pointer transition-colors ${
              queueOpen
                ? "bg-indigo-500/20 text-indigo-300"
                : "text-slate-300 hover:text-white hover:bg-white/[0.06]"
            }`}
          >
            <ListOrdered className="w-4 h-4" />
            <span className="tabular-nums font-mono">{queue.length}</span>
          </button>

          {/* Volume + Boost Control */}
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={toggleMute}
              title={muted ? "Unmute (M)" : "Mute (M)"}
              className="p-1.5 rounded-lg text-slate-300 hover:text-white cursor-pointer"
            >
              {muted || volume === 0 ? (
                <VolumeX className="w-4 h-4 text-rose-400" />
              ) : (
                <Volume2 className="w-4 h-4" />
              )}
            </button>
            <input
              type="range"
              min={0}
              max={1}
              step={0.02}
              value={muted ? 0 : volume}
              onChange={(e) => setVolume(Number(e.target.value))}
              aria-label="Volume"
              className="w-16 sm:w-20 h-1 accent-indigo-400 bg-slate-800 rounded-full cursor-pointer hidden sm:block"
            />

            {/* Volume Boost Popover */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setBoostMenuOpen((o) => !o);
                  setSleepMenuOpen(false);
                }}
                title="Volume Boost (up to 250%)"
                className={`flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-semibold cursor-pointer transition-colors ${
                  volumeBoost > 1
                    ? "bg-amber-500/20 text-amber-300 border border-amber-500/30"
                    : "text-slate-400 hover:text-white hover:bg-white/[0.06] border border-transparent"
                }`}
              >
                <Zap className="w-3 h-3" />
                <span className="font-mono tabular-nums">{boostPercent}%</span>
              </button>

              {boostMenuOpen && (
                <>
                  <div
                    className="fixed inset-0 z-30"
                    onClick={() => setBoostMenuOpen(false)}
                  />
                  <div className="absolute right-0 bottom-9 z-40 w-60 max-w-[calc(100vw-1.5rem)] rounded-2xl bg-[#151826] border border-white/10 shadow-2xl p-3.5 text-xs space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-white flex items-center gap-1.5">
                        <Zap className="w-3.5 h-3.5 text-amber-400" />
                        Volume Boost
                      </span>
                      <span className="font-mono font-semibold text-indigo-300">
                        {boostPercent}%
                      </span>
                    </div>

                    <input
                      type="range"
                      min={1}
                      max={2.5}
                      step={0.1}
                      value={volumeBoost}
                      onChange={(e) => setVolumeBoost(Number(e.target.value))}
                      aria-label="Volume Boost Level"
                      className="w-full h-1.5 accent-amber-400 bg-slate-800 rounded-full cursor-pointer"
                    />

                    <div className="grid grid-cols-4 gap-1.5">
                      {[1, 1.5, 2, 2.5].map((lvl) => (
                        <button
                          key={lvl}
                          type="button"
                          onClick={() => setVolumeBoost(lvl)}
                          className={`py-1 rounded-lg font-mono text-[11px] font-medium cursor-pointer transition-colors ${
                            Math.abs(volumeBoost - lvl) < 0.05
                              ? "bg-indigo-500 text-white font-semibold"
                              : "bg-white/[0.06] text-slate-300 hover:bg-white/10"
                          }`}
                        >
                          {Math.round(lvl * 100)}%
                        </button>
                      ))}
                    </div>

                    <p className="text-[11px] text-slate-400 leading-relaxed">
                      {canBoostCurrentTrack || !currentTrack
                        ? "Uses Web Audio gain + anti-clipping limiter for extra loudness."
                        : "Active for Local, Audius & Archive songs. YouTube/Radio cap at 100% due to browser embed rules."}
                    </p>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      </div>
      </div>
    </footer>
  );
}
