"use client";

import React, { useState } from "react";
import { Archive, Disc3, Link2, Music, Radio } from "lucide-react";
import type { TrackSource } from "@/types/music";
import { getGradientForId } from "@/lib/format";

interface CoverArtProps {
  id: string;
  artworkUrl?: string;
  title?: string;
  source?: TrackSource;
  size?: "sm" | "md" | "lg" | "xl";
  isActive?: boolean;
  isPlaying?: boolean;
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<CoverArtProps["size"]>, string> = {
  sm: "w-10 h-10 rounded-md",
  md: "w-12 h-12 rounded-lg",
  lg: "w-16 h-16 rounded-xl",
  xl: "w-36 h-36 sm:w-44 sm:h-44 rounded-2xl shadow-2xl",
};

export function CoverArt({
  id,
  artworkUrl,
  title,
  source = "local",
  size = "md",
  isActive = false,
  isPlaying = false,
  className = "",
}: CoverArtProps) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const gradient = getGradientForId(id);
  const iconSize = size === "xl" ? "w-14 h-14" : size === "lg" ? "w-7 h-7" : "w-5 h-5";

  // Rewrite any proxied Invidious /vi/<id>/... URL to YouTube's fast CDN
  const normalizedUrl = artworkUrl
    ? artworkUrl.replace(
        /^https?:\/\/[^/]+\/vi\/([a-zA-Z0-9_-]{8,16})\/([^?#]+)/,
        "https://i.ytimg.com/vi/$1/mqdefault.jpg"
      )
    : undefined;
  const imgFailed = Boolean(normalizedUrl && failedUrl === normalizedUrl);

  const FallbackIcon =
    source === "radio"
      ? Radio
      : source === "url"
      ? Link2
      : source === "audius"
      ? Disc3
      : source === "archive"
      ? Archive
      : Music;

  return (
    <div
      className={`relative shrink-0 overflow-hidden bg-gradient-to-br ${gradient} flex items-center justify-center select-none ${SIZE_CLASSES[size]} ${className}`}
    >
      {normalizedUrl && !imgFailed ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={normalizedUrl}
          alt={title || "Track cover"}
          referrerPolicy="no-referrer"
          onError={() => setFailedUrl(normalizedUrl)}
          className="w-full h-full object-cover"
          loading="lazy"
        />
      ) : (
        <FallbackIcon className={`${iconSize} text-white/85`} />
      )}

      {isActive && (
        <div className="absolute inset-0 bg-black/45 flex items-center justify-center">
          <div className="flex items-end gap-0.5 h-4">
            <span
              className={`w-1 bg-indigo-400 rounded-full ${
                isPlaying ? "animate-[bounce_0.8s_ease-in-out_infinite] h-3.5" : "h-1.5"
              }`}
            />
            <span
              className={`w-1 bg-indigo-400 rounded-full ${
                isPlaying
                  ? "animate-[bounce_0.65s_ease-in-out_0.15s_infinite] h-4"
                  : "h-2.5"
              }`}
            />
            <span
              className={`w-1 bg-indigo-400 rounded-full ${
                isPlaying
                  ? "animate-[bounce_0.9s_ease-in-out_0.3s_infinite] h-2.5"
                  : "h-1.5"
              }`}
            />
          </div>
        </div>
      )}
    </div>
  );
}
