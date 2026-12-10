export function formatDuration(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds <= 0) return "0:00";
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}:${secs.toString().padStart(2, "0")}`;
}

export function formatFileSize(bytes?: number): string {
  if (!bytes || bytes <= 0) return "";
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function parseTrackFilename(filename: string): {
  title: string;
  artist: string;
} {
  const withoutExt = filename.replace(/\.[^/.]+$/, "").trim();
  // Strip leading track numbers like "01 - " or "01. "
  const cleaned = withoutExt.replace(/^\d{1,3}[\s._-]+/, "").trim() || withoutExt;
  const parts = cleaned.split(/\s+-\s+/);
  if (parts.length >= 2) {
    return {
      artist: parts[0].trim() || "Local File",
      title: parts.slice(1).join(" - ").trim() || cleaned,
    };
  }
  return {
    title: cleaned,
    artist: "My Local Library",
  };
}

const COVER_GRADIENTS = [
  "from-emerald-500 via-teal-600 to-cyan-900",
  "from-violet-500 via-purple-600 to-indigo-900",
  "from-rose-500 via-pink-600 to-fuchsia-900",
  "from-amber-500 via-orange-600 to-red-900",
  "from-sky-500 via-blue-600 to-indigo-900",
  "from-lime-500 via-emerald-600 to-green-900",
];

export function getGradientForId(id: string): string {
  let hash = 0;
  for (let i = 0; i < id.length; i++) {
    hash = (hash * 31 + id.charCodeAt(i)) | 0;
  }
  return COVER_GRADIENTS[Math.abs(hash) % COVER_GRADIENTS.length];
}
