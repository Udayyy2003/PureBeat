"use client";

import React, { useState } from "react";
import { Folder, FolderPlus, Check, X, HeartOff, Music2 } from "lucide-react";
import type { Track } from "@/types/music";
import { useMusic } from "@/context/MusicContext";

function SaveToFolderInner({ track }: { track: Track }) {
  const {
    closeSaveToFolderModal,
    saveTrackToFolder,
    removeFromLikedOnly,
    isLiked,
    playlists,
    createPlaylist,
  } = useMusic();

  const [creating, setCreating] = useState(false);
  const [newFolderName, setNewFolderName] = useState("");
  const [imgError, setImgError] = useState(false);

  const liked = isLiked(track.id);

  const handleSelectFolder = (playlistId: string) => {
    saveTrackToFolder(track, playlistId);
    closeSaveToFolderModal();
  };

  const handleCreateAndSave = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newFolderName.trim();
    if (!trimmed) return;
    const created = createPlaylist(trimmed);
    saveTrackToFolder(track, created.id);
    closeSaveToFolderModal();
  };

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-black/75 backdrop-blur-sm p-3"
      onClick={closeSaveToFolderModal}
    >
      <div
        className="w-full max-w-md max-h-[85dvh] flex flex-col rounded-2xl border border-white/10 bg-[#121624] shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 px-5 pt-5 pb-3 border-b border-white/[0.07]">
          <div className="min-w-0">
            <h2 className="text-base sm:text-lg font-bold text-white leading-tight">
              Where do you want to save this song?
            </h2>
            <p className="text-xs text-slate-400 mt-1">
              Choose an existing folder or create a new one
            </p>
          </div>
          <button
            type="button"
            onClick={closeSaveToFolderModal}
            aria-label="Close"
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Track Preview */}
        <div className="flex items-center gap-3 px-5 py-3 bg-white/[0.02] border-b border-white/[0.06]">
          <div className="w-10 h-10 rounded-lg overflow-hidden bg-indigo-500/20 flex items-center justify-center shrink-0">
            {track.artworkUrl && !imgError ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={track.artworkUrl}
                alt={track.title}
                onError={() => setImgError(true)}
                className="w-full h-full object-cover"
              />
            ) : (
              <Music2 className="w-5 h-5 text-indigo-400" />
            )}
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-white truncate">
              {track.title}
            </p>
            <p className="text-xs text-slate-400 truncate">{track.artist}</p>
          </div>
        </div>

        {/* Folder List + Create New Folder */}
        <div className="flex-1 overflow-y-auto px-5 py-3 space-y-2">
          {!creating ? (
            <button
              type="button"
              onClick={() => setCreating(true)}
              className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl border border-dashed border-indigo-400/50 bg-indigo-500/10 hover:bg-indigo-500/20 text-indigo-200 transition-colors cursor-pointer"
            >
              <FolderPlus className="w-4 h-4 text-indigo-400 shrink-0" />
              <span className="text-sm font-semibold">Create New Folder</span>
            </button>
          ) : (
            <form
              onSubmit={handleCreateAndSave}
              className="p-3 rounded-xl border border-indigo-400/40 bg-indigo-500/10 space-y-2.5"
            >
              <label className="block text-xs font-medium text-indigo-200">
                New folder name
              </label>
              <input
                type="text"
                value={newFolderName}
                onChange={(e) => setNewFolderName(e.target.value)}
                placeholder="e.g., Gujarati, Hindi Songs, Gym..."
                autoFocus
                className="w-full px-3 py-2 rounded-lg bg-[#0b0d14] border border-white/15 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-indigo-400"
              />
              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setCreating(false);
                    setNewFolderName("");
                  }}
                  className="px-3 py-1.5 rounded-lg text-xs font-medium text-slate-300 hover:bg-white/10 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={!newFolderName.trim()}
                  className="px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-indigo-500 hover:bg-indigo-400 disabled:opacity-40 text-white cursor-pointer"
                >
                  Create &amp; Save
                </button>
              </div>
            </form>
          )}

          {playlists.length === 0 ? (
            <p className="text-xs text-slate-500 text-center py-4">
              No folders yet. Create your first folder above!
            </p>
          ) : (
            <div className="space-y-1.5 pt-1">
              {playlists.map((pl) => {
                const alreadyIn = pl.trackIds.includes(track.id);
                return (
                  <button
                    key={pl.id}
                    type="button"
                    onClick={() => handleSelectFolder(pl.id)}
                    className={`w-full flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl border transition-colors cursor-pointer text-left ${
                      alreadyIn
                        ? "border-indigo-500/40 bg-indigo-500/15 text-white"
                        : "border-white/[0.06] bg-white/[0.03] hover:bg-white/[0.08] text-slate-200"
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <Folder
                        className={`w-4 h-4 shrink-0 ${
                          alreadyIn ? "text-indigo-400" : "text-slate-400"
                        }`}
                      />
                      <div className="min-w-0">
                        <p className="text-sm font-medium truncate">{pl.name}</p>
                        <p className="text-[11px] text-slate-400">
                          {pl.trackIds.length}{" "}
                          {pl.trackIds.length === 1 ? "song" : "songs"}
                        </p>
                      </div>
                    </div>
                    {alreadyIn && (
                      <span className="flex items-center gap-1 text-[11px] font-medium text-indigo-300 shrink-0">
                        <Check className="w-3.5 h-3.5" />
                        Saved
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between gap-2 px-5 py-3 border-t border-white/[0.07] bg-white/[0.02]">
          {liked ? (
            <button
              type="button"
              onClick={() => {
                removeFromLikedOnly(track.id);
                closeSaveToFolderModal();
              }}
              className="flex items-center gap-1.5 text-xs font-medium text-rose-400 hover:text-rose-300 px-2.5 py-1.5 rounded-lg hover:bg-rose-500/10 cursor-pointer"
            >
              <HeartOff className="w-3.5 h-3.5" />
              Remove Like
            </button>
          ) : (
            <span />
          )}
          <button
            type="button"
            onClick={closeSaveToFolderModal}
            className="px-4 py-1.5 rounded-lg text-xs font-semibold text-slate-300 hover:text-white bg-white/[0.06] hover:bg-white/10 cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}

export default function SaveToFolderModal() {
  const { saveFolderModalTrack } = useMusic();
  if (!saveFolderModalTrack) return null;
  return <SaveToFolderInner key={saveFolderModalTrack.id} track={saveFolderModalTrack} />;
}
