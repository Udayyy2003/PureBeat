"use client";

import React, { useMemo, useState } from "react";
import {
  Check,
  Compass,
  FolderUp,
  Heart,
  ListOrdered,
  Pencil,
  Play,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import type { AppView, Track } from "@/types/music";
import { useMusic } from "@/context/MusicContext";
import { CoverArt } from "@/components/CoverArt";
import { TrackRow } from "@/components/TrackRow";
import { formatDuration } from "@/lib/format";

interface PlaylistViewProps {
  mode: "playlist" | "liked";
  playlistId?: string | null;
  onNavigate: (view: AppView, playlistId?: string) => void;
}

export function PlaylistView({
  mode,
  playlistId,
  onNavigate,
}: PlaylistViewProps) {
  const {
    playlists,
    tracksById,
    likedTracks,
    shuffle,
    toggleShuffle,
    playTrackList,
    renamePlaylist,
    deletePlaylist,
    addTrackToPlaylist,
    removeTrackFromPlaylist,
    moveTrackInPlaylist,
    toggleLike,
  } = useMusic();

  const [editing, setEditing] = useState(false);
  const [editName, setEditName] = useState("");
  const [editDesc, setEditDesc] = useState("");
  const [pickerOpen, setPickerOpen] = useState(false);
  const [dragIdx, setDragIdx] = useState<number | null>(null);
  const [overIdx, setOverIdx] = useState<number | null>(null);

  const playlist = useMemo(
    () =>
      mode === "playlist"
        ? playlists.find((p) => p.id === playlistId) ?? null
        : null,
    [mode, playlistId, playlists]
  );

  const tracks: Track[] = useMemo(() => {
    if (mode === "liked") return likedTracks;
    if (!playlist) return [];
    return playlist.trackIds
      .map((id) => tracksById[id])
      .filter((t): t is Track => Boolean(t));
  }, [likedTracks, mode, playlist, tracksById]);

  const allKnownTracks = useMemo(
    () => Object.values(tracksById).sort((a, b) => b.addedAt - a.addedAt),
    [tracksById]
  );

  const totalSeconds = useMemo(
    () => tracks.reduce((sum, t) => sum + (t.duration || 0), 0),
    [tracks]
  );

  if (mode === "playlist" && !playlist) {
    return (
      <div className="p-10 rounded-2xl bg-[#111420] border border-white/[0.08] text-center space-y-3">
        <p className="text-slate-300 font-medium">Playlist not found.</p>
        <button
          type="button"
          onClick={() => onNavigate("home")}
          className="px-4 py-2 rounded-xl bg-indigo-500 text-white font-semibold text-sm cursor-pointer"
        >
          Back to Home
        </button>
      </div>
    );
  }

  const title = mode === "liked" ? "Liked Songs" : playlist!.name;
  const description =
    mode === "liked"
      ? "Songs and stations you saved."
      : playlist!.description || "Plays in your exact arrangement.";

  const startPlayStrictOrder = (startIndex = 0) => {
    if (tracks.length === 0) return;
    if (shuffle) {
      toggleShuffle();
    }
    playTrackList(tracks, startIndex, title);
  };

  return (
    <div className="space-y-6 pb-8">
      <div className="flex flex-col sm:flex-row sm:items-end gap-4 sm:gap-5 p-4 sm:p-6 rounded-2xl sm:rounded-3xl bg-gradient-to-br from-[#191d32] via-[#131622] to-[#0e1019] border border-white/[0.08]">
        {mode === "liked" ? (
          <div className="w-24 h-24 sm:w-40 sm:h-40 rounded-2xl bg-gradient-to-br from-indigo-500 to-purple-700 flex items-center justify-center shadow-2xl shrink-0">
            <Heart className="w-10 h-10 sm:w-14 sm:h-14 text-white fill-white" />
          </div>
        ) : (
          <CoverArt
            id={playlist!.id}
            artworkUrl={tracks[0]?.artworkUrl}
            title={title}
            size="xl"
            className="!w-24 !h-24 sm:!w-40 sm:!h-40"
          />
        )}

        <div className="flex-1 min-w-0">
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-400 uppercase tracking-wider">
            <ListOrdered className="w-3.5 h-3.5" />
            {mode === "liked" ? "Collection" : "Ordered Folder"}
          </span>

          {editing && playlist ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                renamePlaylist(playlist.id, editName, editDesc);
                setEditing(false);
              }}
              className="mt-2 space-y-2 max-w-md"
            >
              <input
                type="text"
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                required
                className="w-full bg-[#0b0d14] border border-white/15 rounded-xl px-3 py-2 text-lg font-bold text-white focus:outline-none focus:border-indigo-500"
              />
              <input
                type="text"
                value={editDesc}
                onChange={(e) => setEditDesc(e.target.value)}
                placeholder="Description (optional)"
                className="w-full bg-[#0b0d14] border border-white/10 rounded-xl px-3 py-1.5 text-sm text-slate-200 focus:outline-none focus:border-indigo-500"
              />
              <div className="flex items-center gap-2">
                <button
                  type="submit"
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-indigo-500 text-white text-xs font-semibold cursor-pointer"
                >
                  <Check className="w-3.5 h-3.5" />
                  Save
                </button>
                <button
                  type="button"
                  onClick={() => setEditing(false)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white/10 text-slate-300 text-xs cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                  Cancel
                </button>
              </div>
            </form>
          ) : (
            <>
              <h2 className="text-2xl sm:text-4xl font-bold text-white mt-1 truncate">
                {title}
              </h2>
              <p className="text-sm text-slate-400 mt-1.5">{description}</p>
            </>
          )}

          <div className="flex flex-wrap items-center gap-3 mt-4">
            <button
              type="button"
              disabled={tracks.length === 0}
              onClick={() => startPlayStrictOrder(0)}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-indigo-500 hover:bg-indigo-400 text-white font-semibold text-sm shadow-lg shadow-indigo-500/25 disabled:opacity-40 cursor-pointer"
            >
              <Play className="w-4 h-4 fill-current" />
              Play in Order
            </button>

            {mode === "playlist" && playlist && (
              <>
                <button
                  type="button"
                  onClick={() => setPickerOpen((o) => !o)}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-white/[0.08] hover:bg-white/[0.14] text-white text-xs font-semibold cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  Add Songs
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setEditName(playlist.name);
                    setEditDesc(playlist.description || "");
                    setEditing(true);
                  }}
                  title="Rename folder"
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-white/[0.08] hover:bg-white/15 text-slate-200 text-xs font-semibold cursor-pointer"
                >
                  <Pencil className="w-3.5 h-3.5" />
                  Rename
                </button>

                {playlists.length > 1 && (
                  <button
                    type="button"
                    onClick={() => {
                      deletePlaylist(playlist.id);
                      onNavigate("home");
                    }}
                    title="Delete folder"
                    className="p-2.5 rounded-full bg-white/[0.06] hover:bg-rose-500/20 text-slate-300 hover:text-rose-300 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </>
            )}

            <span className="text-xs font-mono text-slate-400 w-full sm:w-auto sm:ml-auto">
              {tracks.length} song{tracks.length === 1 ? "" : "s"}
              {totalSeconds > 0 ? ` · ${formatDuration(totalSeconds)}` : ""}
            </span>
          </div>
        </div>
      </div>

      {mode === "playlist" && playlist && pickerOpen && (
        <div className="rounded-2xl bg-[#131622] border border-white/10 p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-white">
              Add from your songs
            </h3>
            <button
              type="button"
              onClick={() => setPickerOpen(false)}
              className="text-xs text-slate-400 hover:text-white cursor-pointer"
            >
              Done
            </button>
          </div>
          {allKnownTracks.length === 0 ? (
            <p className="text-xs text-slate-400">
              No saved songs yet. Upload MP3s or search Discover first.
            </p>
          ) : (
            <div className="max-h-60 overflow-y-auto space-y-1">
              {allKnownTracks.map((t) => {
                const alreadyIn = playlist.trackIds.includes(t.id);
                return (
                  <div
                    key={t.id}
                    className="flex items-center justify-between gap-3 px-3 py-2 rounded-xl bg-white/[0.03] hover:bg-white/[0.06]"
                  >
                    <div className="min-w-0">
                      <p className="text-sm text-white truncate">
                        {t.title.replace(/_/g, " ")}
                      </p>
                      <p className="text-xs text-slate-400 truncate">
                        {t.artist}
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={alreadyIn}
                      onClick={() => addTrackToPlaylist(playlist.id, t)}
                      className="px-3 py-1 rounded-lg bg-indigo-500 hover:bg-indigo-400 text-white font-semibold text-xs disabled:bg-slate-800 disabled:text-slate-500 cursor-pointer shrink-0"
                    >
                      {alreadyIn ? "Added" : "Add"}
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {tracks.length === 0 ? (
        <div className="p-10 rounded-3xl bg-[#111420] border border-white/[0.07] text-center space-y-4">
          <p className="text-sm text-slate-400">
            {mode === "liked"
              ? "Tap the heart icon on any song to save it to a folder."
              : "This folder is empty. Add songs and arrange them in your exact order."}
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => onNavigate("library")}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-indigo-500 hover:bg-indigo-400 text-white font-semibold text-xs cursor-pointer"
            >
              <FolderUp className="w-4 h-4" />
              Add Music
            </button>
            <button
              type="button"
              onClick={() => onNavigate("discover")}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white/[0.08] hover:bg-white/[0.13] text-white font-medium text-xs cursor-pointer"
            >
              <Compass className="w-4 h-4 text-indigo-400" />
              Discover
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-0.5 bg-[#111420] border border-white/[0.06] rounded-2xl p-2">
          {tracks.map((track, idx) => (
            <TrackRow
              key={`${track.id}-${idx}`}
              track={track}
              index={idx}
              totalCount={tracks.length}
              currentPlaylistId={mode === "playlist" ? playlist?.id : undefined}
              onPlay={() => playTrackList(tracks, idx, title)}
              reorderable={mode === "playlist" && Boolean(playlist)}
              onMoveUp={
                playlist
                  ? () => moveTrackInPlaylist(playlist.id, idx, idx - 1)
                  : undefined
              }
              onMoveDown={
                playlist
                  ? () => moveTrackInPlaylist(playlist.id, idx, idx + 1)
                  : undefined
              }
              onRemove={
                mode === "playlist" && playlist
                  ? () => removeTrackFromPlaylist(playlist.id, idx)
                  : () => toggleLike(track)
              }
              removeLabel={
                mode === "playlist" ? "Remove from folder" : "Unlike"
              }
              isDragTarget={overIdx === idx}
              draggableProps={
                mode === "playlist" && playlist
                  ? {
                      onDragStart: () => setDragIdx(idx),
                      onDragOver: (e) => {
                        e.preventDefault();
                        setOverIdx(idx);
                      },
                      onDrop: () => {
                        if (dragIdx !== null && dragIdx !== idx) {
                          moveTrackInPlaylist(playlist.id, dragIdx, idx);
                        }
                        setDragIdx(null);
                        setOverIdx(null);
                      },
                      onDragEnd: () => {
                        setDragIdx(null);
                        setOverIdx(null);
                      },
                    }
                  : undefined
              }
            />
          ))}
        </div>
      )}
    </div>
  );
}
