"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Search } from "lucide-react";
import type { Track } from "@/types/music";
import { useMusic } from "@/context/MusicContext";
import { TrackRow } from "@/components/TrackRow";

const RADIO_TAGS = [
  { label: "Bollywood / Hindi", tag: "hindi" },
  { label: "Lo-Fi", tag: "lofi" },
  { label: "Chill", tag: "chill" },
  { label: "Pop", tag: "pop" },
  { label: "Top Global", tag: "top" },
  { label: "Jazz", tag: "jazz" },
  { label: "Rock", tag: "rock" },
  { label: "Classical", tag: "classical" },
];

export function RadioView() {
  const { playTrackList } = useMusic();
  const [query, setQuery] = useState("");
  const [activeTag, setActiveTag] = useState("hindi");
  const [stations, setStations] = useState<Track[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadStations = useCallback(async (tag: string, q?: string) => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({ limit: "30" });
      if (q?.trim()) {
        params.set("q", q.trim());
      } else if (tag) {
        params.set("tag", tag);
      }
      const res = await fetch(`/api/radio?${params.toString()}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to load radio");
      setStations(Array.isArray(data.stations) ? data.stations : []);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not load radio stations"
      );
      setStations([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/radio?limit=30&tag=hindi")
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Failed to load radio");
        return data;
      })
      .then((data) => {
        if (cancelled) return;
        setStations(Array.isArray(data.stations) ? data.stations : []);
        setError(null);
      })
      .catch((err) => {
        if (cancelled) return;
        setError(
          err instanceof Error ? err.message : "Could not load radio stations"
        );
        setStations([]);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <div className="space-y-5 pb-8">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-white">Live Radio</h2>
          <p className="text-sm text-slate-400 mt-0.5">
            Free internet radio stations worldwide.
          </p>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void loadStations("", query);
          }}
          className="flex items-center gap-2 w-full md:w-96"
        >
          <div className="relative flex-1 min-w-0">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search station..."
              className="w-full bg-[#131622] border border-white/10 rounded-xl pl-10 pr-3 py-2.5 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-indigo-500"
            />
          </div>
          <button
            type="submit"
            className="px-4 py-2.5 rounded-xl bg-indigo-500 hover:bg-indigo-400 text-white font-semibold text-sm cursor-pointer shrink-0"
          >
            Find
          </button>
        </form>
      </div>

      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
        {RADIO_TAGS.map((item) => {
          const active = activeTag === item.tag && !query.trim();
          return (
            <button
              key={item.tag}
              type="button"
              onClick={() => {
                setQuery("");
                setActiveTag(item.tag);
                void loadStations(item.tag);
              }}
              className={`px-3.5 py-1.5 rounded-full text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                active
                  ? "bg-indigo-500 text-white font-semibold"
                  : "bg-white/[0.06] text-slate-300 hover:bg-white/10"
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </div>

      {loading ? (
        <div className="space-y-2">
          {Array.from({ length: 6 }).map((_, i) => (
            <div
              key={i}
              className="h-14 rounded-xl bg-white/[0.04] animate-pulse"
            />
          ))}
        </div>
      ) : error ? (
        <div className="p-6 rounded-2xl bg-rose-500/10 border border-rose-500/25 text-sm text-rose-200 flex items-center justify-between gap-4">
          <span>{error}</span>
          <button
            type="button"
            onClick={() => void loadStations(activeTag, query)}
            className="px-3 py-1.5 rounded-lg bg-rose-500/25 hover:bg-rose-500/40 text-white text-xs font-semibold cursor-pointer"
          >
            Retry
          </button>
        </div>
      ) : stations.length === 0 ? (
        <div className="p-10 rounded-2xl bg-[#111420] border border-white/[0.07] text-center text-sm text-slate-400">
          No stations found for that filter.
        </div>
      ) : (
        <div className="space-y-0.5 bg-[#111420] border border-white/[0.06] rounded-2xl p-2">
          {stations.map((station, idx) => (
            <TrackRow
              key={station.id}
              track={station}
              index={idx}
              onPlay={() => playTrackList(stations, idx, "Live Radio")}
            />
          ))}
        </div>
      )}
    </div>
  );
}
