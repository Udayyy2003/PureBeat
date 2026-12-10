"use client";

import React, { useMemo, useRef, useState } from "react";
import {
  Download,
  FolderOpen,
  FolderUp,
  Link2,
  Play,
  Plus,
  Search,
  Upload,
} from "lucide-react";
import { useMusic } from "@/context/MusicContext";
import { TrackRow } from "@/components/TrackRow";
import {
  cleanIncomingUrl,
  extractYouTubeId,
  extractYouTubeInfo,
  isKnownNonAudioWebpage,
} from "@/lib/youtube";

export function LibraryView() {
  const {
    localTracks,
    urlTracks,
    playlists,
    importLocalFiles,
    addUrlTrack,
    removeFromLibrary,
    playTrackList,
    exportBackup,
    importBackup,
    pushToast,
  } = useMusic();

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const folderInputRef = useRef<HTMLInputElement | null>(null);
  const backupInputRef = useRef<HTMLInputElement | null>(null);

  const [draggingOver, setDraggingOver] = useState(false);
  const [importing, setImporting] = useState(false);
  const [targetPlaylistId, setTargetPlaylistId] = useState<string>("");
  const [searchTerm, setSearchTerm] = useState("");

  const [showUrlForm, setShowUrlForm] = useState(false);
  const [urlTitle, setUrlTitle] = useState("");
  const [urlArtist, setUrlArtist] = useState("");
  const [streamUrl, setStreamUrl] = useState("");
  const [savingUrl, setSavingUrl] = useState(false);

  const combinedTracks = useMemo(() => {
    const all = [...localTracks, ...urlTracks].sort(
      (a, b) => b.addedAt - a.addedAt
    );
    if (!searchTerm.trim()) return all;
    const q = searchTerm.toLowerCase();
    return all.filter(
      (t) =>
        t.title.toLowerCase().includes(q) || t.artist.toLowerCase().includes(q)
    );
  }, [localTracks, urlTracks, searchTerm]);

  const handleFiles = async (files: FileList | File[]) => {
    setImporting(true);
    try {
      await importLocalFiles(files, targetPlaylistId || undefined);
    } finally {
      setImporting(false);
    }
  };

  const handleAddUrl = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedUrl = cleanIncomingUrl(streamUrl);
    if (!trimmedUrl) return;

    let finalTitle = urlTitle.trim();
    let finalArtist = urlArtist.trim();
    let artworkUrl: string | undefined;

    if (extractYouTubeId(trimmedUrl) && (!finalTitle || !finalArtist)) {
      setSavingUrl(true);
      try {
        const res = await fetch(
          `/api/youtube/oembed?url=${encodeURIComponent(trimmedUrl)}`
        );
        if (res.ok) {
          const meta = (await res.json()) as {
            title?: string;
            artist?: string;
            artworkUrl?: string;
          };
          if (!finalTitle && meta.title) finalTitle = meta.title;
          if (!finalArtist && meta.artist) finalArtist = meta.artist;
          if (meta.artworkUrl) artworkUrl = meta.artworkUrl;
        }
      } catch {
        // Fallback to defaults inside addUrlTrack
      } finally {
        setSavingUrl(false);
      }
    }

    addUrlTrack({
      title: finalTitle,
      artist: finalArtist,
      url: trimmedUrl,
      artworkUrl,
      playlistId: targetPlaylistId || undefined,
    });
    setUrlTitle("");
    setUrlArtist("");
    setStreamUrl("");
    setShowUrlForm(false);
  };

  const handleExport = () => {
    const json = exportBackup();
    const blob = new Blob([json], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `purebeat-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    pushToast("Exported backup", "success");
  };

  const handleImportBackup = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const res = importBackup(text);
    if (!res.ok) {
      pushToast(res.message, "error");
    }
    e.target.value = "";
  };

  return (
    <div className="space-y-6 pb-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-white">My Music</h2>
          <p className="text-sm text-slate-400 mt-0.5">
            Upload local audio files or save YouTube &amp; MP3 links.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleExport}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/[0.05] hover:bg-white/10 border border-white/[0.08] text-xs font-medium text-slate-200 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Backup
          </button>
          <button
            type="button"
            onClick={() => backupInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/[0.05] hover:bg-white/10 border border-white/[0.08] text-xs font-medium text-slate-200 cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5" />
            Restore
          </button>
          <input
            ref={backupInputRef}
            type="file"
            accept=".json,application/json"
            className="hidden"
            onChange={handleImportBackup}
          />
        </div>
      </div>

      {/* Upload Dropzone */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDraggingOver(true);
        }}
        onDragLeave={() => setDraggingOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDraggingOver(false);
          if (e.dataTransfer.files?.length) {
            void handleFiles(e.dataTransfer.files);
          }
        }}
        className={`rounded-3xl border border-dashed p-6 text-center transition-colors ${
          draggingOver
            ? "border-indigo-400 bg-indigo-500/10"
            : "border-white/15 bg-[#111420] hover:border-white/25"
        }`}
      >
        <div className="w-11 h-11 rounded-2xl bg-indigo-500/15 border border-indigo-500/25 flex items-center justify-center mx-auto mb-3">
          <FolderUp className="w-5 h-5 text-indigo-400" />
        </div>
        <h3 className="text-sm font-semibold text-white">
          {importing
            ? "Importing songs..."
            : "Drop MP3, M4A, WAV, FLAC, or OGG files here"}
        </h3>

        <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
          <select
            value={targetPlaylistId}
            onChange={(e) => setTargetPlaylistId(e.target.value)}
            aria-label="Target playlist"
            className="w-full sm:w-auto bg-[#0b0d14] border border-white/10 rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-indigo-500"
          >
            <option value="">Library only</option>
            {playlists.map((pl) => (
              <option key={pl.id} value={pl.id}>
                Add to: {pl.name}
              </option>
            ))}
          </select>

          <button
            type="button"
            disabled={importing}
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-500 hover:bg-indigo-400 text-white font-semibold text-xs cursor-pointer disabled:opacity-50"
          >
            <Plus className="w-4 h-4" />
            Select Files
          </button>

          <button
            type="button"
            disabled={importing}
            onClick={() => folderInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white/[0.08] hover:bg-white/[0.13] text-white font-medium text-xs cursor-pointer disabled:opacity-50"
          >
            <FolderOpen className="w-4 h-4" />
            Folder
          </button>

          <button
            type="button"
            onClick={() => setShowUrlForm((v) => !v)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white/[0.08] hover:bg-white/[0.13] text-white font-medium text-xs cursor-pointer"
          >
            <Link2 className="w-4 h-4 text-indigo-400" />
            Add Link
          </button>
        </div>

        <input
          ref={fileInputRef}
          type="file"
          multiple
          accept="audio/*,.mp3,.m4a,.wav,.ogg,.flac,.aac,.opus"
          className="hidden"
          onChange={(e) => {
            if (e.target.files?.length) {
              void handleFiles(e.target.files);
            }
            e.target.value = "";
          }}
        />
        <input
          ref={folderInputRef}
          type="file"
          multiple
          webkitdirectory=""
          className="hidden"
          onChange={(e) => {
            if (e.target.files?.length) {
              void handleFiles(e.target.files);
            }
            e.target.value = "";
          }}
        />
      </div>

      {/* Add Link Form */}
      {showUrlForm && (
        <form
          onSubmit={(e) => void handleAddUrl(e)}
          className="rounded-2xl bg-[#131622] border border-white/10 p-5 space-y-3"
        >
          <h4 className="text-sm font-semibold text-white flex items-center gap-2">
            <Link2 className="w-4 h-4 text-indigo-400" />
            Add Song Link (YouTube or Direct Audio URL)
          </h4>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <input
              type="text"
              value={streamUrl}
              onChange={(e) => setStreamUrl(e.target.value)}
              placeholder="YouTube link or https://.../song.mp3"
              required
              className="bg-[#0b0d14] border border-white/10 rounded-xl px-3 py-2 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-indigo-500"
            />
            <input
              type="text"
              value={urlTitle}
              onChange={(e) => setUrlTitle(e.target.value)}
              placeholder={
                extractYouTubeId(streamUrl)
                  ? "Title (auto-fills if empty)"
                  : "Song Title"
              }
              required={!extractYouTubeId(streamUrl)}
              className="bg-[#0b0d14] border border-white/10 rounded-xl px-3 py-2 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-indigo-500"
            />
            <input
              type="text"
              value={urlArtist}
              onChange={(e) => setUrlArtist(e.target.value)}
              placeholder="Artist (optional)"
              className="bg-[#0b0d14] border border-white/10 rounded-xl px-3 py-2 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-indigo-500"
            />
          </div>
          {streamUrl.trim() && (
            <div className="text-xs">
              {extractYouTubeId(streamUrl) ? (
                <span className="text-indigo-300">
                  ✓ YouTube song detected — plays audio directly in PureBeat.
                </span>
              ) : extractYouTubeInfo(streamUrl).playlistId ? (
                <span className="text-indigo-300">
                  ✓ YouTube playlist detected — plays directly in PureBeat.
                </span>
              ) : isKnownNonAudioWebpage(streamUrl) ? (
                <span className="text-amber-300">
                  ⚠ {isKnownNonAudioWebpage(streamUrl)}
                </span>
              ) : (
                <span className="text-slate-400">
                  Direct audio stream link (.mp3, .m4a, .ogg).
                </span>
              )}
            </div>
          )}
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowUrlForm(false)}
              className="px-3.5 py-2 rounded-xl text-xs text-slate-400 hover:text-white cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={savingUrl}
              className="px-4 py-2 rounded-xl bg-indigo-500 hover:bg-indigo-400 text-white font-semibold text-xs cursor-pointer disabled:opacity-50"
            >
              {savingUrl ? "Saving..." : "Save Song"}
            </button>
          </div>
        </form>
      )}

      {/* Library Search & List */}
      <div className="space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="relative w-full sm:w-72">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Filter your songs..."
              className="w-full bg-[#131622] border border-white/10 rounded-xl pl-9 pr-3 py-2 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-indigo-500"
            />
          </div>

          {combinedTracks.length > 0 && (
            <button
              type="button"
              onClick={() => playTrackList(combinedTracks, 0, "My Music")}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-500 hover:bg-indigo-400 text-white font-semibold text-xs cursor-pointer"
            >
              <Play className="w-3.5 h-3.5 fill-current" />
              Play All ({combinedTracks.length})
            </button>
          )}
        </div>

        {combinedTracks.length === 0 ? (
          <div className="p-10 rounded-2xl bg-[#111420] border border-white/[0.07] text-center text-sm text-slate-500">
            {localTracks.length + urlTracks.length === 0
              ? "No songs yet. Drop MP3 files or add a link above."
              : "No songs match your filter."}
          </div>
        ) : (
          <div className="space-y-0.5 bg-[#111420] border border-white/[0.06] rounded-2xl p-2">
            {combinedTracks.map((track, idx) => (
              <TrackRow
                key={track.id}
                track={track}
                index={idx}
                onPlay={() => playTrackList(combinedTracks, idx, "My Music")}
                onRemove={() => void removeFromLibrary(track.id)}
                removeLabel="Delete from My Music"
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
