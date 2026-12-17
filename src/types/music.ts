export type TrackSource =
  | "local"
  | "url"
  | "youtube"
  | "audius"
  | "archive"
  | "radio";

export interface Track {
  id: string;
  title: string;
  artist: string;
  album?: string;
  duration: number; // seconds (0 for live radio or unknown)
  artworkUrl?: string;
  streamUrl?: string;
  source: TrackSource;
  externalId?: string; // YouTube videoId, Audius track id, Archive identifier, or Radio stationuuid
  genre?: string;
  isLive?: boolean;
  addedAt: number;
  mimeType?: string;
  fileSize?: number;
}

export interface Playlist {
  id: string;
  name: string;
  description?: string;
  trackIds: string[];
  createdAt: number;
  updatedAt: number;
  accentColor?: string;
}

export type RepeatMode = "off" | "all" | "one";

export type AppView =
  | "home"
  | "discover"
  | "radio"
  | "library"
  | "liked"
  | "playlist";

export interface PureBeatUser {
  id: string;
  username: string;
  name: string;
  email: string;
  picture?: string;
  hasPassword?: boolean;
  googleConnected?: boolean;
  customPhoto?: boolean;
}
