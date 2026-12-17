"use client";

import React, { useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  Folder,
  FolderInput,
  GripVertical,
  Heart,
  ListPlus,
  MoreHorizontal,
  Pause,
  Pencil,
  Play,
  Plus,
  Trash2,
} from "lucide-react";
import type { Track } from "@/types/music";
import { useMusic } from "@/context/MusicContext";
import { CoverArt } from "@/components/CoverArt";
import { formatDuration } from "@/lib/format";
import { extractYouTubeInfo, getYouTubeThumbnail } from "@/lib/youtube";

interface TrackRowProps {
  track: Track;
  index: number;
  totalCount?: number;
  currentPlaylistId?: string;
  onPlay: () => void;
  reorderable?: boolean;
  onMoveUp?: () => void;
  onMoveDown?: () => void;
  onRemove?: () => void;
  removeLabel?: string;
  draggableProps?: {
    onDragStart: (e: React.DragEvent<HTMLDivElement>) => void;
    onDragOver: (e: React.DragEvent<HTMLDivElement>) => void;
    onDrop: (e: React.DragEvent<HTMLDivElement>) => void;
    onDragEnd?: () => void;
  };
  isDragTarget?: boolean;
}

export function TrackRow({
  track,
  index,
  totalCount = 0,
  currentPlaylistId,
  onPlay,
  reorderable = false,
  onMoveUp,
  onMoveDown,
  onRemove,
  removeLabel = "Remove",
  draggableProps,
  isDragTarget = false,
}: TrackRowProps) {
  const {
    currentTrack,
    isPlaying,
    togglePlay,
    isLiked,
    openSaveToFolderModal,
    playlists,
    addTrackToPlaylist,
    moveTrackBetweenFolders,
    playNextInQueue,
    addToQueue,
    createPlaylist,
    updateUrlTrack,
  } = useMusic();

  const [menuOpen, setMenuOpen] = useState(false);
  const [newPlName, setNewPlName] = useState("");
  const [editingUrl, setEditingUrl] = useState(false);
  const [editTitle, setEditTitle] = useState(track.title);
  const [editArtist, setEditArtist] = useState(track.artist);
  const [editLink, setEditLink] = useState(track.streamUrl || "");

  const isActive = currentTrack?.id === track.id;
  const liked = isLiked(track.id);
  const ytInfo =
    track.source === "url" ? extractYouTubeInfo(track.streamUrl) : null;
  const ytId =
    track.source === "youtube"
      ? track.externalId || extractYouTubeInfo(track.streamUrl).videoId
      : ytInfo?.videoId || null;
  const resolvedArtwork =
    track.artworkUrl || (ytId ? getYouTubeThumbnail(ytId) : undefined);

  const displayTitle = track.title.replace(/_/g, " ").trim();
  const sourceLabel =
    track.source === "radio"
      ? "Radio"
      : track.source === "local"
      ? "Local"
      : null;

  const handleRowPlay = () => {
    if (isActive) {
      togglePlay();
    } else {
      onPlay();
    }
  };

  return (
    <div className="space-y-1">
      <div
        draggable={Boolean(reorderable && draggableProps)}
        onDragStart={draggableProps?.onDragStart}
        onDragOver={draggableProps?.onDragOver}
        onDrop={draggableProps?.onDrop}
        onDragEnd={draggableProps?.onDragEnd}
        className={`group relative flex items-center gap-2 sm:gap-3 px-2 sm:px-3 py-2 rounded-xl transition-colors ${
          isActive
            ? "bg-indigo-500/12 border border-indigo-500/25"
            : "hover:bg-white/[0.04] border border-transparent"
        } ${isDragTarget ? "ring-2 ring-indigo-400/70 bg-indigo-500/10" : ""}`}
      >
        {/* Drag Handle & Index / Play Trigger */}
        <div className="flex items-center gap-0.5 sm:gap-1 shrink-0">
          {reorderable && (
            <span
              title="Drag to reorder"
              className="cursor-grab active:cursor-grabbing text-slate-600 hover:text-slate-300 hidden sm:inline-flex"
            >
              <GripVertical className="w-4 h-4" />
            </span>
          )}
          <button
            type="button"
            onClick={handleRowPlay}
            className="w-5 sm:w-7 h-7 flex items-center justify-center rounded-md text-[11px] sm:text-xs font-mono text-slate-500 hover:text-white cursor-pointer"
            aria-label={
              isActive && isPlaying ? `Pause ${displayTitle}` : `Play ${displayTitle}`
            }
          >
            <span className="group-hover:hidden">
              {isActive ? (
                <span className="text-indigo-400 font-semibold">{index + 1}</span>
              ) : (
                index + 1
              )}
            </span>
            <span className="hidden group-hover:inline-flex text-white">
              {isActive && isPlaying ? (
                <Pause className="w-4 h-4 fill-current text-indigo-400" />
              ) : (
                <Play className="w-4 h-4 fill-current" />
              )}
            </span>
          </button>
        </div>

        {/* Artwork & Title/Artist */}
        <button
          type="button"
          onClick={handleRowPlay}
          className="flex items-center gap-3 min-w-0 flex-1 text-left cursor-pointer"
        >
          <CoverArt
            id={track.id}
            artworkUrl={resolvedArtwork}
            title={displayTitle}
            source={track.source}
            size="sm"
            isActive={isActive}
            isPlaying={isPlaying}
          />
          <div className="min-w-0 flex-1">
            <p
              className={`text-sm font-medium truncate ${
                isActive ? "text-indigo-300" : "text-slate-100"
              }`}
            >
              {displayTitle}
            </p>
            <p className="text-xs text-slate-400 truncate mt-0.5">
              {track.artist}
              {sourceLabel ? ` · ${sourceLabel}` : ""}
            </p>
          </div>
        </button>

        {/* Reorder Up/Down Buttons */}
        {reorderable && (
          <div className="flex items-center gap-0.5 shrink-0">
            <button
              type="button"
              disabled={index === 0}
              onClick={onMoveUp}
              title="Move up in order"
              className="p-1 sm:p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/[0.06] disabled:opacity-25 disabled:pointer-events-none cursor-pointer"
            >
              <ArrowUp className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              disabled={totalCount > 0 && index === totalCount - 1}
              onClick={onMoveDown}
              title="Move down in order"
              className="p-1 sm:p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/[0.06] disabled:opacity-25 disabled:pointer-events-none cursor-pointer"
            >
              <ArrowDown className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Quick Edit button for URL tracks (shown on sm+, accessible via ••• menu on mobile) */}
        {track.source === "url" && (
          <button
            type="button"
            onClick={() => {
              setEditTitle(track.title);
              setEditArtist(track.artist);
              setEditLink(track.streamUrl || "");
              setEditingUrl((v) => !v);
            }}
            title="Edit saved link"
            className="hidden sm:inline-flex p-1.5 rounded-lg text-slate-500 hover:text-indigo-300 hover:bg-white/[0.06] opacity-70 group-hover:opacity-100 cursor-pointer shrink-0"
          >
            <Pencil className="w-3.5 h-3.5" />
          </button>
        )}

        {/* Like Button */}
        <button
          type="button"
          onClick={() => openSaveToFolderModal(track)}
          title={liked ? "Saved (Manage Folders)" : "Save to Folder"}
          className={`p-1.5 rounded-lg transition-colors cursor-pointer shrink-0 ${
            liked
              ? "text-indigo-400 hover:text-indigo-300"
              : "text-slate-500 hover:text-white opacity-60 group-hover:opacity-100"
          }`}
        >
          <Heart className={`w-4 h-4 ${liked ? "fill-indigo-400" : ""}`} />
        </button>

        {/* Duration */}
        <span className="hidden sm:inline-block w-12 text-right text-xs font-mono text-slate-500 tabular-nums shrink-0">
          {track.isLive ? (
            <span className="text-rose-400 font-semibold">LIVE</span>
          ) : track.duration > 0 ? (
            formatDuration(track.duration)
          ) : (
            "--:--"
          )}
        </span>

        {/* Context Menu */}
        <div className="relative shrink-0">
          <button
            type="button"
            onClick={() => setMenuOpen((o) => !o)}
            title="More options"
            className="p-1.5 rounded-lg text-slate-500 hover:text-white hover:bg-white/[0.06] cursor-pointer"
          >
            <MoreHorizontal className="w-4 h-4" />
          </button>

          {menuOpen && (
            <>
              <div
                className="fixed inset-0 z-30"
                onClick={() => setMenuOpen(false)}
              />
              <div className="absolute right-0 top-9 z-40 w-56 max-w-[calc(100vw-2rem)] max-h-[65vh] overflow-y-auto rounded-xl bg-[#151826] border border-white/10 shadow-2xl p-1.5 text-sm">
                <button
                  type="button"
                  onClick={() => {
                    playNextInQueue(track);
                    setMenuOpen(false);
                  }}
                  className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-slate-200 hover:bg-white/[0.07] text-left cursor-pointer"
                >
                  <ListPlus className="w-4 h-4 text-indigo-400" />
                  Play Next
                </button>
                <button
                  type="button"
                  onClick={() => {
                    addToQueue(track);
                    setMenuOpen(false);
                  }}
                  className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-slate-200 hover:bg-white/[0.07] text-left cursor-pointer"
                >
                  <Plus className="w-4 h-4 text-slate-400" />
                  Add to Queue
                </button>

                <div className="my-1 border-t border-white/10" />
                <p className="px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                  {currentPlaylistId ? (
                    <>
                      <FolderInput className="w-3 h-3" />
                      Move to Folder
                    </>
                  ) : (
                    <>
                      <Folder className="w-3 h-3" />
                      Save to Folder
                    </>
                  )}
                </p>
                <div className="max-h-36 overflow-y-auto space-y-0.5">
                  {playlists
                    .filter((pl) => pl.id !== currentPlaylistId)
                    .map((pl) => (
                      <button
                        key={pl.id}
                        type="button"
                        onClick={() => {
                          if (currentPlaylistId) {
                            moveTrackBetweenFolders(
                              currentPlaylistId,
                              index,
                              pl.id
                            );
                          } else {
                            addTrackToPlaylist(pl.id, track);
                          }
                          setMenuOpen(false);
                        }}
                        className="w-full flex items-center justify-between px-3 py-1.5 rounded-lg text-slate-200 hover:bg-white/[0.07] text-left cursor-pointer"
                      >
                        <span className="flex items-center gap-2 min-w-0">
                          <Folder className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                          <span className="truncate">{pl.name}</span>
                        </span>
                        <span className="text-xs font-mono text-slate-500 ml-2">
                          {pl.trackIds.length}
                        </span>
                      </button>
                    ))}
                </div>

                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!newPlName.trim()) return;
                    const pl = createPlaylist(newPlName);
                    if (currentPlaylistId) {
                      moveTrackBetweenFolders(currentPlaylistId, index, pl.id);
                    } else {
                      addTrackToPlaylist(pl.id, track);
                    }
                    setNewPlName("");
                    setMenuOpen(false);
                  }}
                  className="mt-1.5 flex items-center gap-1 px-1.5"
                >
                  <input
                    type="text"
                    value={newPlName}
                    onChange={(e) => setNewPlName(e.target.value)}
                    placeholder={
                      currentPlaylistId ? "New folder & move..." : "New folder..."
                    }
                    className="flex-1 min-w-0 bg-[#0b0d14] border border-white/10 rounded-lg px-2.5 py-1 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-indigo-500"
                  />
                  <button
                    type="submit"
                    className="px-2.5 py-1 rounded-lg bg-indigo-500 hover:bg-indigo-400 text-white font-semibold text-xs cursor-pointer"
                  >
                    {currentPlaylistId ? "Move" : "Add"}
                  </button>
                </form>

                {track.source === "url" && (
                  <>
                    <div className="my-1 border-t border-white/10" />
                    <button
                      type="button"
                      onClick={() => {
                        setEditTitle(track.title);
                        setEditArtist(track.artist);
                        setEditLink(track.streamUrl || "");
                        setEditingUrl(true);
                        setMenuOpen(false);
                      }}
                      className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-indigo-300 hover:bg-indigo-500/15 text-left cursor-pointer"
                    >
                      <Pencil className="w-4 h-4" />
                      Edit URL / Details
                    </button>
                  </>
                )}

                {onRemove && (
                  <>
                    <div className="my-1 border-t border-white/10" />
                    <button
                      type="button"
                      onClick={() => {
                        onRemove();
                        setMenuOpen(false);
                      }}
                      className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-rose-400 hover:bg-rose-500/15 text-left cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                      {removeLabel}
                    </button>
                  </>
                )}
              </div>
            </>
          )}
        </div>
      </div>

      {editingUrl && track.source === "url" && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!editLink.trim()) return;
            updateUrlTrack(track.id, {
              title: editTitle,
              artist: editArtist,
              url: editLink,
            });
            setEditingUrl(false);
          }}
          className="mx-3 mb-2 p-3 rounded-xl bg-[#131622] border border-white/10 space-y-2"
        >
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <input
              type="text"
              value={editLink}
              onChange={(e) => setEditLink(e.target.value)}
              placeholder="YouTube link or .mp3 URL"
              required
              className="bg-[#0b0d14] border border-white/10 rounded-lg px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-indigo-500"
            />
            <input
              type="text"
              value={editTitle}
              onChange={(e) => setEditTitle(e.target.value)}
              placeholder="Song Title"
              required
              className="bg-[#0b0d14] border border-white/10 rounded-lg px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-indigo-500"
            />
            <input
              type="text"
              value={editArtist}
              onChange={(e) => setEditArtist(e.target.value)}
              placeholder="Artist"
              className="bg-[#0b0d14] border border-white/10 rounded-lg px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-indigo-500"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setEditingUrl(false)}
              className="px-2.5 py-1 rounded-lg text-xs text-slate-400 hover:text-white cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-3 py-1 rounded-lg bg-indigo-500 hover:bg-indigo-400 text-white font-semibold text-xs cursor-pointer"
            >
              Save Changes
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
