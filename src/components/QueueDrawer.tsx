"use client";

import React, { useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  ListOrdered,
  Shuffle,
  Trash2,
  X,
} from "lucide-react";
import { useMusic } from "@/context/MusicContext";
import { CoverArt } from "@/components/CoverArt";
import { formatDuration } from "@/lib/format";

interface QueueDrawerProps {
  open: boolean;
  onClose: () => void;
}

export function QueueDrawer({ open, onClose }: QueueDrawerProps) {
  const {
    queue,
    queueIndex,
    queueContextLabel,
    shuffle,
    isPlaying,
    toggleShuffle,
    jumpToQueueIndex,
    moveQueueItem,
    removeFromQueue,
    clearQueue,
  } = useMusic();

  const [dragIdx, setDragIdx] = useState<number | null>(null);
  const [overIdx, setOverIdx] = useState<number | null>(null);

  if (!open) return null;

  return (
    <aside className="fixed inset-y-0 right-0 z-40 w-full max-w-sm bg-[#0e111a]/95 backdrop-blur-xl border-l border-white/10 shadow-2xl flex flex-col">
      <div className="flex items-center justify-between px-5 py-4 border-b border-white/[0.08]">
        <div>
          <h2 className="text-base font-bold text-white flex items-center gap-2">
            <ListOrdered className="w-4 h-4 text-indigo-400" />
            Play Queue
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            {queueContextLabel} · {queue.length} track
            {queue.length === 1 ? "" : "s"}
          </p>
        </div>
        <div className="flex items-center gap-1.5">
          {queue.length > 0 && (
            <button
              type="button"
              onClick={clearQueue}
              className="px-2.5 py-1 rounded-lg text-xs text-slate-400 hover:text-rose-300 hover:bg-rose-500/10 cursor-pointer"
            >
              Clear
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/[0.06] cursor-pointer"
            aria-label="Close queue"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      </div>

      <div className="px-4 py-2.5 border-b border-white/[0.08] bg-white/[0.02] flex items-center justify-between gap-2">
        <div className="text-xs">
          {shuffle ? (
            <span className="text-amber-300 flex items-center gap-1.5 font-medium">
              <Shuffle className="w-3.5 h-3.5" />
              Shuffle active
            </span>
          ) : (
            <span className="text-indigo-300 flex items-center gap-1.5 font-medium">
              <ListOrdered className="w-3.5 h-3.5" />
              Playing in list order
            </span>
          )}
        </div>
        <button
          type="button"
          onClick={toggleShuffle}
          className="text-xs px-2.5 py-1 rounded-lg bg-white/[0.08] hover:bg-white/15 text-slate-200 cursor-pointer shrink-0"
        >
          {shuffle ? "Restore Order" : "Shuffle"}
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-3 space-y-1">
        {queue.length === 0 ? (
          <div className="text-center py-16 px-6 text-slate-500 text-sm">
            Your queue is empty. Click any song to play.
          </div>
        ) : (
          queue.map((track, idx) => {
            const active = idx === queueIndex;
            return (
              <div
                key={`${track.id}-${idx}`}
                draggable
                onDragStart={() => setDragIdx(idx)}
                onDragOver={(e) => {
                  e.preventDefault();
                  setOverIdx(idx);
                }}
                onDrop={() => {
                  if (dragIdx !== null && dragIdx !== idx) {
                    moveQueueItem(dragIdx, idx);
                  }
                  setDragIdx(null);
                  setOverIdx(null);
                }}
                onDragEnd={() => {
                  setDragIdx(null);
                  setOverIdx(null);
                }}
                className={`flex items-center gap-2.5 p-2 rounded-xl transition-colors ${
                  active
                    ? "bg-indigo-500/15 border border-indigo-500/25"
                    : "hover:bg-white/[0.05] border border-transparent"
                } ${overIdx === idx ? "ring-2 ring-indigo-400/60" : ""}`}
              >
                <span className="w-5 text-center text-xs font-mono text-slate-500 tabular-nums shrink-0">
                  {idx + 1}
                </span>
                <button
                  type="button"
                  onClick={() => jumpToQueueIndex(idx)}
                  className="flex items-center gap-2.5 min-w-0 flex-1 text-left cursor-pointer"
                >
                  <CoverArt
                    id={track.id}
                    artworkUrl={track.artworkUrl}
                    title={track.title}
                    source={track.source}
                    size="sm"
                    isActive={active}
                    isPlaying={isPlaying}
                  />
                  <div className="min-w-0 flex-1">
                    <p
                      className={`text-sm font-medium truncate ${
                        active ? "text-indigo-300" : "text-slate-100"
                      }`}
                    >
                      {track.title.replace(/_/g, " ")}
                    </p>
                    <p className="text-xs text-slate-400 truncate">
                      {track.artist}
                      {track.duration > 0
                        ? ` · ${formatDuration(track.duration)}`
                        : ""}
                    </p>
                  </div>
                </button>

                <div className="flex items-center gap-0.5 shrink-0">
                  <button
                    type="button"
                    disabled={idx === 0}
                    onClick={() => moveQueueItem(idx, idx - 1)}
                    title="Move up"
                    className="p-1 rounded text-slate-400 hover:text-white disabled:opacity-25 cursor-pointer"
                  >
                    <ArrowUp className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={idx === queue.length - 1}
                    onClick={() => moveQueueItem(idx, idx + 1)}
                    title="Move down"
                    className="p-1 rounded text-slate-400 hover:text-white disabled:opacity-25 cursor-pointer"
                  >
                    <ArrowDown className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => removeFromQueue(idx)}
                    title="Remove from queue"
                    className="p-1 rounded text-slate-500 hover:text-rose-400 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>
    </aside>
  );
}
