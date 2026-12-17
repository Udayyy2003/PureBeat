"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import type { Playlist, PureBeatUser, RepeatMode, Track } from "@/types/music";
import {
  deleteLocalAudioBlob,
  getLocalAudioBlob,
  probeAudioDuration,
  saveLocalAudioBlob,
} from "@/lib/storage";
import { parseTrackFilename } from "@/lib/format";
import {
  cleanIncomingUrl,
  extractYouTubeId,
  extractYouTubeInfo,
  getYouTubeThumbnail,
  isKnownNonAudioWebpage,
} from "@/lib/youtube";
import type { YTPlayerInstance } from "@/types/youtube";

let ytApiPromise: Promise<void> | null = null;

function ensureYouTubeApi(): Promise<void> {
  if (typeof window === "undefined") return Promise.resolve();
  if (window.YT && window.YT.Player) return Promise.resolve();
  if (ytApiPromise) return ytApiPromise;

  ytApiPromise = new Promise<void>((resolve) => {
    const prev = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      prev?.();
      resolve();
    };
    const existing = document.querySelector(
      'script[src="https://www.youtube.com/iframe_api"]'
    );
    if (!existing) {
      const script = document.createElement("script");
      script.src = "https://www.youtube.com/iframe_api";
      script.async = true;
      document.head.appendChild(script);
    }
  });
  return ytApiPromise;
}

const STORAGE_KEY = "purebeat_library_v1";
const LEGACY_STORAGE_KEY = "purestream_library_v1";

const PLAYLIST_ACCENTS = [
  "from-emerald-500 to-teal-700",
  "from-violet-500 to-indigo-700",
  "from-rose-500 to-pink-700",
  "from-amber-500 to-orange-700",
  "from-cyan-500 to-blue-700",
];

interface PersistedPreferences {
  volume: number;
  volumeBoost: number;
  muted: boolean;
  repeatMode: RepeatMode;
  shuffle: boolean;
  playbackRate: number;
}

interface PersistedState {
  tracksById: Record<string, Track>;
  playlists: Playlist[];
  likedIds: string[];
  recentIds: string[];
  preferences: PersistedPreferences;
}

const DEFAULT_PLAYLISTS: Playlist[] = [
  {
    id: "pl-favorites-mix",
    name: "My Ordered Mix",
    description: "Songs play strictly in the order you arrange them — zero ads, zero random skips.",
    trackIds: [],
    createdAt: 0,
    updatedAt: 0,
    accentColor: PLAYLIST_ACCENTS[0],
  },
];

const DEFAULT_PREFS: PersistedPreferences = {
  volume: 0.85,
  volumeBoost: 1,
  muted: false,
  repeatMode: "all",
  shuffle: false, // STRICTLY OFF BY DEFAULT so user's list order is always respected!
  playbackRate: 1,
};

export interface ToastMessage {
  id: string;
  text: string;
  type?: "info" | "success" | "error";
}

interface MusicContextValue {
  hydrated: boolean;
  tracksById: Record<string, Track>;
  localTracks: Track[];
  urlTracks: Track[];
  likedTracks: Track[];
  recentTracks: Track[];
  playlists: Playlist[];
  likedIds: string[];

  // Queue & Playback
  queue: Track[];
  queueIndex: number;
  currentTrack: Track | null;
  queueContextLabel: string;
  isPlaying: boolean;
  isBuffering: boolean;
  audioError: string | null;
  currentTime: number;
  duration: number;
  volume: number;
  volumeBoost: number;
  canBoostCurrentTrack: boolean;
  muted: boolean;
  shuffle: boolean;
  repeatMode: RepeatMode;
  playbackRate: number;

  // Sleep Timer
  sleepTimerMinutes: number | null;
  sleepRemainingSeconds: number | null;
  setSleepTimer: (minutes: number | null) => void;

  // YouTube Audio-Only / Video Toggle
  activeYouTubeId: string | null;
  showYouTubeVideo: boolean;
  toggleYouTubeVideo: () => void;
  setYouTubeHost: (el: HTMLDivElement | null) => void;

  // Playback Actions
  playTrackList: (tracks: Track[], startIndex?: number, label?: string) => void;
  playSingleTrack: (track: Track, label?: string) => void;
  togglePlay: () => void;
  nextTrack: () => void;
  prevTrack: () => void;
  seekTo: (seconds: number) => void;
  setVolume: (v: number) => void;
  setVolumeBoost: (boost: number) => void;
  toggleMute: () => void;
  toggleShuffle: () => void;
  cycleRepeatMode: () => void;
  setPlaybackRate: (rate: number) => void;
  playNextInQueue: (track: Track) => void;
  addToQueue: (track: Track) => void;
  jumpToQueueIndex: (index: number) => void;
  moveQueueItem: (fromIndex: number, toIndex: number) => void;
  removeFromQueue: (index: number) => void;
  clearQueue: () => void;

  // Library & Folder Actions
  registerTracks: (tracks: Track[]) => void;
  toggleLike: (track: Track) => void;
  removeFromLikedOnly: (trackId: string) => void;
  isLiked: (trackId: string) => boolean;
  saveFolderModalTrack: Track | null;
  openSaveToFolderModal: (track: Track) => void;
  closeSaveToFolderModal: () => void;
  saveTrackToFolder: (track: Track, playlistId: string) => void;
  moveTrackBetweenFolders: (
    fromPlaylistId: string,
    fromIndex: number,
    toPlaylistId: string
  ) => void;
  createPlaylist: (name: string, description?: string) => Playlist;
  renamePlaylist: (playlistId: string, name: string, description?: string) => void;
  deletePlaylist: (playlistId: string) => void;
  addTrackToPlaylist: (playlistId: string, track: Track) => void;
  removeTrackFromPlaylist: (playlistId: string, index: number) => void;
  moveTrackInPlaylist: (playlistId: string, fromIndex: number, toIndex: number) => void;
  importLocalFiles: (files: FileList | File[], targetPlaylistId?: string) => Promise<number>;
  addUrlTrack: (input: {
    title: string;
    artist: string;
    url: string;
    artworkUrl?: string;
    playlistId?: string;
  }) => Track;
  updateUrlTrack: (
    trackId: string,
    input: {
      title: string;
      artist: string;
      url: string;
      artworkUrl?: string;
    }
  ) => void;
  removeFromLibrary: (trackId: string) => Promise<void>;
  exportBackup: () => string;
  importBackup: (rawJson: string) => { ok: boolean; message: string };

  // PureBeat Account / Google Session
  authLoaded: boolean;
  authConfigured: boolean;
  authenticated: boolean;
  authUser: PureBeatUser | null;
  authRedirectUri: string;
  authModalOpen: boolean;
  openAuthModal: () => void;
  closeAuthModal: () => void;
  profileModalOpen: boolean;
  openProfileModal: () => void;
  closeProfileModal: () => void;
  updateAuthUser: (user: PureBeatUser) => void;
  logoutGoogle: () => Promise<void>;
  refreshSession: () => Promise<void>;

  // Captions / Lyrics & Now Playing
  captionsOpen: boolean;
  openCaptions: () => void;
  toggleCaptions: () => void;
  closeCaptions: () => void;
  nowPlayingOpen: boolean;
  openNowPlaying: () => void;
  closeNowPlaying: () => void;

  // Toast feedback
  toasts: ToastMessage[];
  pushToast: (text: string, type?: "info" | "success" | "error") => void;
}

const MusicContext = createContext<MusicContextValue | null>(null);

function loadInitialState(): PersistedState {
  if (typeof window === "undefined") {
    return {
      tracksById: {},
      playlists: DEFAULT_PLAYLISTS,
      likedIds: [],
      recentIds: [],
      preferences: DEFAULT_PREFS,
    };
  }
  try {
    const raw =
      window.localStorage.getItem(STORAGE_KEY) ||
      window.localStorage.getItem(LEGACY_STORAGE_KEY);
    if (!raw) {
      return {
        tracksById: {},
        playlists: DEFAULT_PLAYLISTS,
        likedIds: [],
        recentIds: [],
        preferences: DEFAULT_PREFS,
      };
    }
    const parsed = JSON.parse(raw) as Partial<PersistedState>;
    const validSources = new Set([
      "local",
      "url",
      "youtube",
      "audius",
      "archive",
      "radio",
    ]);
    const cleanedTracksById: Record<string, Track> = {};
    for (const [id, t] of Object.entries(parsed.tracksById ?? {})) {
      if (t && validSources.has(t.source)) {
        if (t.source === "url" && t.streamUrl) {
          const cleanUrl = cleanIncomingUrl(t.streamUrl);
          const ytId = extractYouTubeId(cleanUrl);
          cleanedTracksById[id] = {
            ...t,
            streamUrl: cleanUrl,
            artworkUrl: t.artworkUrl || (ytId ? getYouTubeThumbnail(ytId) : undefined),
          };
        } else {
          cleanedTracksById[id] = t;
        }
      }
    }
    const cleanedPlaylists =
      Array.isArray(parsed.playlists) && parsed.playlists.length > 0
        ? parsed.playlists.map((pl) => ({
            ...pl,
            trackIds: Array.isArray(pl.trackIds)
              ? pl.trackIds.filter((id) => Boolean(cleanedTracksById[id]))
              : [],
          }))
        : DEFAULT_PLAYLISTS;

    return {
      tracksById: cleanedTracksById,
      playlists: cleanedPlaylists,
      likedIds: Array.isArray(parsed.likedIds)
        ? parsed.likedIds.filter((id) => Boolean(cleanedTracksById[id]))
        : [],
      recentIds: Array.isArray(parsed.recentIds)
        ? parsed.recentIds.filter((id) => Boolean(cleanedTracksById[id]))
        : [],
      preferences: {
        ...DEFAULT_PREFS,
        ...(parsed.preferences ?? {}),
      },
    };
  } catch {
    return {
      tracksById: {},
      playlists: DEFAULT_PLAYLISTS,
      likedIds: [],
      recentIds: [],
      preferences: DEFAULT_PREFS,
    };
  }
}

function reorderArray<T>(list: T[], fromIndex: number, toIndex: number): T[] {
  if (
    fromIndex < 0 ||
    toIndex < 0 ||
    fromIndex >= list.length ||
    toIndex >= list.length ||
    fromIndex === toIndex
  ) {
    return list;
  }
  const copy = [...list];
  const [moved] = copy.splice(fromIndex, 1);
  copy.splice(toIndex, 0, moved);
  return copy;
}

export function MusicProvider({ children }: { children: React.ReactNode }) {
  const [hydrated, setHydrated] = useState(false);
  const [tracksById, setTracksById] = useState<Record<string, Track>>({});
  const [playlists, setPlaylists] = useState<Playlist[]>(DEFAULT_PLAYLISTS);
  const [likedIds, setLikedIds] = useState<string[]>([]);
  const [recentIds, setRecentIds] = useState<string[]>([]);

  // Player states
  const [queue, setQueue] = useState<Track[]>([]);
  const [originalQueue, setOriginalQueue] = useState<Track[]>([]);
  const [queueIndex, setQueueIndex] = useState<number>(-1);
  const [queueContextLabel, setQueueContextLabel] = useState("Up Next");
  const [isPlaying, setIsPlaying] = useState(false);
  const [isBuffering, setIsBuffering] = useState(false);
  const [audioError, setAudioError] = useState<string | null>(null);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);

  const [volume, setVolumeState] = useState(DEFAULT_PREFS.volume);
  const [volumeBoost, setVolumeBoostState] = useState(DEFAULT_PREFS.volumeBoost);
  const [muted, setMuted] = useState(DEFAULT_PREFS.muted);
  const [shuffle, setShuffle] = useState(DEFAULT_PREFS.shuffle);
  const [repeatMode, setRepeatMode] = useState<RepeatMode>(DEFAULT_PREFS.repeatMode);
  const [playbackRate, setPlaybackRateState] = useState(DEFAULT_PREFS.playbackRate);
  const [showYouTubeVideo, setShowYouTubeVideo] = useState(false);

  const [sleepTimerMinutes, setSleepTimerMinutes] = useState<number | null>(null);
  const [sleepRemainingSeconds, setSleepRemainingSeconds] = useState<number | null>(
    null
  );

  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const [authLoaded, setAuthLoaded] = useState(false);
  const [authConfigured, setAuthConfigured] = useState(false);
  const [authenticated, setAuthenticated] = useState(false);
  const [authUser, setAuthUser] = useState<PureBeatUser | null>(null);
  const [authRedirectUri, setAuthRedirectUri] = useState("");
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [profileModalOpen, setProfileModalOpen] = useState(false);
  const [saveFolderModalTrack, setSaveFolderModalTrack] = useState<Track | null>(
    null
  );
  const [captionsOpen, setCaptionsOpen] = useState(false);
  const [nowPlayingOpen, setNowPlayingOpen] = useState(false);
  const syncedUserIdRef = useRef<string | null>(null);
  const skipNextCloudSaveRef = useRef(false);

  const corsAudioRef = useRef<HTMLAudioElement | null>(null);
  const plainAudioRef = useRef<HTMLAudioElement | null>(null);
  const activeAudioModeRef = useRef<"cors" | "plain">("plain");
  const audioCtxRef = useRef<AudioContext | null>(null);
  const gainNodeRef = useRef<GainNode | null>(null);
  const activeObjectUrlRef = useRef<string | null>(null);
  const currentLoadIdRef = useRef<number>(0);
  const volumeRef = useRef(volume);
  const volumeBoostRef = useRef(volumeBoost);
  const mutedRef = useRef(muted);
  const playbackRateRef = useRef(playbackRate);

  const getActiveAudio = useCallback((): HTMLAudioElement | null => {
    return activeAudioModeRef.current === "cors"
      ? corsAudioRef.current
      : plainAudioRef.current;
  }, []);

  const ensureBoostGraph = useCallback(() => {
    const corsAudio = corsAudioRef.current;
    if (!corsAudio || typeof window === "undefined") return;
    if (!audioCtxRef.current) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const source = ctx.createMediaElementSource(corsAudio);
      const gain = ctx.createGain();
      const compressor = ctx.createDynamicsCompressor();
      compressor.threshold.value = -6;
      compressor.knee.value = 18;
      compressor.ratio.value = 6;
      compressor.attack.value = 0.003;
      compressor.release.value = 0.15;

      gain.gain.value = volumeBoostRef.current;
      source.connect(gain);
      gain.connect(compressor);
      compressor.connect(ctx.destination);

      audioCtxRef.current = ctx;
      gainNodeRef.current = gain;
    }
    if (audioCtxRef.current.state === "suspended") {
      void audioCtxRef.current.resume().catch(() => {});
    }
  }, []);

  // YouTube IFrame Player refs
  const ytHostElRef = useRef<HTMLDivElement | null>(null);
  const ytPlayerRef = useRef<YTPlayerInstance | null>(null);
  const ytReadyRef = useRef<boolean>(false);
  const ytCreatingRef = useRef<boolean>(false);
  const activeYouTubeIdRef = useRef<string | null>(null);
  const pendingYtIdRef = useRef<string | null>(null);

  const pushToast = useCallback(
    (text: string, type: "info" | "success" | "error" = "info") => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => {
        // Avoid duplicate identical notifications and keep only the latest 1-2 compact pills
        const filtered = prev.filter((t) => t.text !== text);
        return [...filtered.slice(-1), { id, text, type }];
      });
      setTimeout(
        () => {
          setToasts((prev) => prev.filter((t) => t.id !== id));
        },
        type === "error" ? 4000 : 2200
      );
    },
    []
  );

  // Hydrate from localStorage on mount (deferred via rAF to avoid SSR hydration mismatch and cascading sync renders)
  useEffect(() => {
    const rafId = window.requestAnimationFrame(() => {
      const initial = loadInitialState();
      setTracksById(initial.tracksById);
      setPlaylists(initial.playlists);
      setLikedIds(initial.likedIds);
      setRecentIds(initial.recentIds);
      setVolumeState(initial.preferences.volume);
      setVolumeBoostState(initial.preferences.volumeBoost ?? 1);
      setMuted(initial.preferences.muted);
      setRepeatMode(initial.preferences.repeatMode);
      setShuffle(initial.preferences.shuffle);
      setPlaybackRateState(initial.preferences.playbackRate);
      setHydrated(true);
    });
    return () => window.cancelAnimationFrame(rafId);
  }, []);

  const refreshSession = useCallback(async () => {
    try {
      const res = await fetch("/api/auth/session", { cache: "no-store" });
      if (!res.ok) return;
      const data = (await res.json()) as {
        configured?: boolean;
        authenticated?: boolean;
        user?: PureBeatUser | null;
        redirectUri?: string;
      };
      setAuthConfigured(Boolean(data.configured));
      setAuthenticated(Boolean(data.authenticated));
      setAuthUser(data.user ?? null);
      if (data.redirectUri) setAuthRedirectUri(data.redirectUri);
    } catch {
      // Ignore network errors
    } finally {
      setAuthLoaded(true);
    }
  }, []);

  // Load Google auth status + handle OAuth redirect feedback
  useEffect(() => {
    let cancelled = false;
    fetch("/api/auth/session", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then(
        (
          data: {
            configured?: boolean;
            authenticated?: boolean;
            user?: PureBeatUser | null;
            redirectUri?: string;
          } | null
        ) => {
          if (cancelled || !data) return;
          setAuthConfigured(Boolean(data.configured));
          setAuthenticated(Boolean(data.authenticated));
          setAuthUser(data.user ?? null);
          if (data.redirectUri) setAuthRedirectUri(data.redirectUri);
        }
      )
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setAuthLoaded(true);
      });

    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      const authParam = params.get("auth");
      if (authParam) {
        const reason = params.get("reason");
        window.history.replaceState({}, "", window.location.pathname);
        window.requestAnimationFrame(() => {
          if (authParam === "success") {
            pushToast("Signed in with Google", "success");
          } else if (authParam === "not_configured") {
            setAuthModalOpen(true);
          } else if (authParam === "error") {
            pushToast(
              reason === "access_denied"
                ? "Google sign-in cancelled"
                : "Google sign-in failed",
              "error"
            );
          }
        });
      }
    }

    return () => {
      cancelled = true;
    };
  }, [pushToast]);

  const openAuthModal = useCallback(() => setAuthModalOpen(true), []);
  const closeAuthModal = useCallback(() => setAuthModalOpen(false), []);
  const openProfileModal = useCallback(() => setProfileModalOpen(true), []);
  const closeProfileModal = useCallback(() => setProfileModalOpen(false), []);
  const updateAuthUser = useCallback((user: PureBeatUser) => {
    setAuthUser(user);
    setAuthenticated(true);
  }, []);

  const openCaptions = useCallback(() => setCaptionsOpen(true), []);
  const toggleCaptions = useCallback(() => setCaptionsOpen((o) => !o), []);
  const closeCaptions = useCallback(() => setCaptionsOpen(false), []);
  const openNowPlaying = useCallback(() => setNowPlayingOpen(true), []);
  const closeNowPlaying = useCallback(() => setNowPlayingOpen(false), []);

  const logoutGoogle = useCallback(async () => {
    await fetch("/api/auth/session", { method: "POST" }).catch(() => {});
    syncedUserIdRef.current = null;
    setAuthenticated(false);
    setAuthUser(null);
    setProfileModalOpen(false);
    pushToast("Signed out");
  }, [pushToast]);

  // Load user's cloud DB library when logged in
  useEffect(() => {
    if (!hydrated || !authenticated || !authUser?.id) return;
    if (syncedUserIdRef.current === authUser.id) return;

    let cancelled = false;
    const uid = authUser.id;

    fetch("/api/user/library", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then(
        (
          resData: {
            library?: {
              tracksById?: Record<string, Track>;
              playlists?: Playlist[];
              likedIds?: string[];
              recentIds?: string[];
            } | null;
          } | null
        ) => {
          if (cancelled) return;
          syncedUserIdRef.current = uid;
          const lib = resData?.library;
          if (!lib) return;

          const hasCloudData =
            (lib.playlists && lib.playlists.length > 0) ||
            (lib.likedIds && lib.likedIds.length > 0) ||
            (lib.tracksById && Object.keys(lib.tracksById).length > 0);

          if (!hasCloudData) return;

          skipNextCloudSaveRef.current = true;
          setTracksById((prev) => ({
            ...prev,
            ...(lib.tracksById ?? {}),
          }));
          if (Array.isArray(lib.playlists) && lib.playlists.length > 0) {
            setPlaylists(lib.playlists);
          }
          if (Array.isArray(lib.likedIds)) {
            setLikedIds(lib.likedIds);
          }
          if (Array.isArray(lib.recentIds)) {
            setRecentIds(lib.recentIds);
          }
        }
      )
      .catch(() => {
        syncedUserIdRef.current = uid;
      });

    return () => {
      cancelled = true;
    };
  }, [hydrated, authenticated, authUser?.id]);

  // Persist to localStorage & DB whenever library/preferences change
  useEffect(() => {
    if (!hydrated) return;
    try {
      const payload: PersistedState = {
        tracksById,
        playlists,
        likedIds,
        recentIds,
        preferences: {
          volume,
          volumeBoost,
          muted,
          repeatMode,
          shuffle,
          playbackRate,
        },
      };
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore storage quota errors cleanly
    }

    if (!authenticated || !authUser?.id || syncedUserIdRef.current !== authUser.id) {
      return;
    }
    if (skipNextCloudSaveRef.current) {
      skipNextCloudSaveRef.current = false;
      return;
    }

    const syncableTracks: Record<string, Track> = {};
    for (const [id, t] of Object.entries(tracksById)) {
      if (t.source !== "local") {
        syncableTracks[id] = t;
      }
    }

    const timer = window.setTimeout(() => {
      fetch("/api/user/library", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tracksById: syncableTracks,
          playlists,
          likedIds,
          recentIds,
        }),
      }).catch(() => {});
    }, 800);

    return () => window.clearTimeout(timer);
  }, [
    hydrated,
    authenticated,
    authUser?.id,
    tracksById,
    playlists,
    likedIds,
    recentIds,
    volume,
    volumeBoost,
    muted,
    repeatMode,
    shuffle,
    playbackRate,
  ]);

  const currentTrack = useMemo(
    () => (queueIndex >= 0 && queueIndex < queue.length ? queue[queueIndex] : null),
    [queue, queueIndex]
  );

  const activeYouTubeId = useMemo(() => {
    if (!currentTrack) return null;
    if (currentTrack.source === "youtube") {
      return currentTrack.externalId || extractYouTubeInfo(currentTrack.streamUrl).videoId;
    }
    if (currentTrack.source !== "url") return null;
    const info = extractYouTubeInfo(currentTrack.streamUrl);
    if (info.videoId) return info.videoId;
    if (info.playlistId) return `playlist:${info.playlistId}`;
    return null;
  }, [currentTrack]);

  const canBoostCurrentTrack = useMemo(() => {
    if (!currentTrack || activeYouTubeId) return false;
    return (
      currentTrack.source === "local" ||
      currentTrack.source === "audius" ||
      currentTrack.source === "archive"
    );
  }, [activeYouTubeId, currentTrack]);

  const recordRecent = useCallback((track: Track) => {
    setTracksById((prev) => ({
      ...prev,
      [track.id]: prev[track.id] ? { ...prev[track.id], ...track } : track,
    }));
    setRecentIds((prev) => [track.id, ...prev.filter((id) => id !== track.id)].slice(0, 30));
  }, []);

  // Refs for latest callbacks inside native audio & YouTube event listeners
  const queueRef = useRef(queue);
  const queueIndexRef = useRef(queueIndex);
  const repeatModeRef = useRef(repeatMode);
  const currentTrackRef = useRef(currentTrack);

  useEffect(() => {
    queueRef.current = queue;
    queueIndexRef.current = queueIndex;
    repeatModeRef.current = repeatMode;
    currentTrackRef.current = currentTrack;
    activeYouTubeIdRef.current = activeYouTubeId;
    volumeRef.current = volume;
    volumeBoostRef.current = volumeBoost;
    mutedRef.current = muted;
    playbackRateRef.current = playbackRate;
  }, [
    queue,
    queueIndex,
    repeatMode,
    currentTrack,
    activeYouTubeId,
    volume,
    volumeBoost,
    muted,
    playbackRate,
  ]);

  const loadAndPlayTrackRef = useRef<(track: Track) => Promise<void>>(async () => {});
  const nextTrackRef = useRef<() => void>(() => {});

  const mountOrLoadYouTube = useCallback(
    async (targetKey: string) => {
      pendingYtIdRef.current = targetKey;
      await ensureYouTubeApi();
      // If user already switched to a non-YouTube track, abort
      if (pendingYtIdRef.current !== targetKey) return;

      const isPlaylist = targetKey.startsWith("playlist:");
      const listId = isPlaylist ? targetKey.slice("playlist:".length) : null;

      if (ytPlayerRef.current && ytReadyRef.current) {
        if (listId) {
          ytPlayerRef.current.loadPlaylist({ list: listId, listType: "playlist" });
        } else {
          ytPlayerRef.current.loadVideoById(targetKey);
        }
        return;
      }

      if (ytCreatingRef.current) return;

      const host = ytHostElRef.current;
      if (!host || !window.YT?.Player) return;

      ytCreatingRef.current = true;
      // Clear previous placeholder children if re-initializing
      host.innerHTML = "";
      const playerTarget = document.createElement("div");
      host.appendChild(playerTarget);
      ytReadyRef.current = false;

      ytPlayerRef.current = new window.YT.Player(playerTarget, {
        width: "100%",
        height: "100%",
        ...(listId ? {} : { videoId: targetKey }),
        playerVars: {
          autoplay: 1,
          controls: 1,
          modestbranding: 1,
          rel: 0,
          playsinline: 1,
          ...(listId ? { listType: "playlist", list: listId } : {}),
        },
        events: {
          onReady: (event) => {
            ytCreatingRef.current = false;
            ytReadyRef.current = true;
            event.target.setVolume(Math.round(volumeRef.current * 100));
            if (mutedRef.current) {
              event.target.mute();
            } else {
              event.target.unMute();
            }
            event.target.setPlaybackRate(playbackRateRef.current);
            if (pendingYtIdRef.current && pendingYtIdRef.current !== targetKey) {
              const nextKey = pendingYtIdRef.current;
              if (nextKey.startsWith("playlist:")) {
                event.target.loadPlaylist({
                  list: nextKey.slice("playlist:".length),
                  listType: "playlist",
                });
              } else {
                event.target.loadVideoById(nextKey);
              }
            } else {
              event.target.playVideo();
            }
          },
          onStateChange: (event) => {
            const state = event.data;
            if (state === 1) {
              // PLAYING
              setIsPlaying(true);
              setIsBuffering(false);
              setAudioError(null);
              const dur = event.target.getDuration();
              if (Number.isFinite(dur) && dur > 0) {
                setDuration(dur);
              }
              if (currentTrackRef.current) {
                recordRecent(currentTrackRef.current);
              }
            } else if (state === 2) {
              // PAUSED
              setIsPlaying(false);
            } else if (state === 3) {
              // BUFFERING
              setIsBuffering(true);
            } else if (state === 0) {
              // ENDED
              if (repeatModeRef.current === "one") {
                event.target.seekTo(0, true);
                event.target.playVideo();
              } else {
                nextTrackRef.current();
              }
            }
          },
          onError: (event) => {
            ytCreatingRef.current = false;
            setIsPlaying(false);
            setIsBuffering(false);
            const isEmbedBlocked = event.data === 101 || event.data === 150;
            const hasMoreInQueue =
              queueRef.current.length > 1 &&
              queueIndexRef.current + 1 < queueRef.current.length;

            if (isEmbedBlocked && hasMoreInQueue) {
              pushToast(
                "This upload disabled external playback — skipping to next version...",
                "info"
              );
              nextTrackRef.current();
              return;
            }

            const msg = isEmbedBlocked
              ? "This YouTube upload disabled external playback. Try the next version in the list."
              : "Could not play this track. Try another version in the list.";
            setAudioError(msg);
            pushToast(msg, "error");
          },
        },
      });
    },
    [pushToast, recordRecent]
  );

  const setYouTubeHost = useCallback(
    (el: HTMLDivElement | null) => {
      ytHostElRef.current = el;
      if (!el) {
        ytCreatingRef.current = false;
        if (ytPlayerRef.current) {
          try {
            ytPlayerRef.current.destroy();
          } catch {}
          ytPlayerRef.current = null;
          ytReadyRef.current = false;
        }
        return;
      }
      if (pendingYtIdRef.current && !ytPlayerRef.current && !ytCreatingRef.current) {
        void mountOrLoadYouTube(pendingYtIdRef.current);
      }
    },
    [mountOrLoadYouTube]
  );

  const loadAndPlayTrack = useCallback(
    async (track: Track) => {
      const corsAudio = corsAudioRef.current;
      const plainAudio = plainAudioRef.current;
      if (!corsAudio || !plainAudio) return;

      const loadToken = ++currentLoadIdRef.current;
      setAudioError(null);
      setIsBuffering(true);
      setCurrentTime(0);
      setDuration(track.duration || 0);

      // Revoke previous blob object URL if any
      if (activeObjectUrlRef.current) {
        URL.revokeObjectURL(activeObjectUrlRef.current);
        activeObjectUrlRef.current = null;
      }

      const ytTarget =
        track.source === "youtube"
          ? track.externalId || extractYouTubeInfo(track.streamUrl).videoId
          : track.source === "url"
          ? (() => {
              const info = extractYouTubeInfo(track.streamUrl);
              return info.videoId
                ? info.videoId
                : info.playlistId
                ? `playlist:${info.playlistId}`
                : null;
            })()
          : null;

      if (ytTarget) {
        // Stop HTML5 audio cleanly and hand off to official YouTube IFrame Player
        corsAudio.pause();
        plainAudio.pause();
        await mountOrLoadYouTube(ytTarget);
        return;
      }

      if (track.source === "url") {
        const webpageProblem = isKnownNonAudioWebpage(track.streamUrl);
        if (webpageProblem) {
          corsAudio.pause();
          plainAudio.pause();
          setIsBuffering(false);
          setIsPlaying(false);
          setAudioError(webpageProblem);
          pushToast(webpageProblem, "error");
          return;
        }
      }

      // Leaving YouTube playback: stop embedded YT player if active
      pendingYtIdRef.current = null;
      if (ytPlayerRef.current && ytReadyRef.current) {
        try {
          ytPlayerRef.current.stopVideo();
        } catch {}
      }

      let src = track.streamUrl || "";
      if (track.source === "local") {
        try {
          const blob = await getLocalAudioBlob(track.id);
          if (loadToken !== currentLoadIdRef.current) return;
          if (!blob) {
            setIsBuffering(false);
            setIsPlaying(false);
            setAudioError(
              "Local audio file was removed from this browser. Re-import it from My Library."
            );
            return;
          }
          src = URL.createObjectURL(blob);
          activeObjectUrlRef.current = src;
        } catch {
          if (loadToken !== currentLoadIdRef.current) return;
          setIsBuffering(false);
          setIsPlaying(false);
          setAudioError("Could not read local audio file from storage.");
          return;
        }
      } else if (track.source === "audius" && track.externalId) {
        src = `/api/music/stream/${encodeURIComponent(track.externalId)}`;
      }

      if (!src) {
        setIsBuffering(false);
        setIsPlaying(false);
        setAudioError("No playable audio source found for this track.");
        return;
      }

      if (loadToken !== currentLoadIdRef.current) return;

      const useCorsBoost =
        track.source === "local" ||
        track.source === "audius" ||
        track.source === "archive";

      const targetAudio = useCorsBoost ? corsAudio : plainAudio;
      const otherAudio = useCorsBoost ? plainAudio : corsAudio;
      otherAudio.pause();
      activeAudioModeRef.current = useCorsBoost ? "cors" : "plain";

      if (useCorsBoost) {
        ensureBoostGraph();
      }

      targetAudio.src = src;
      targetAudio.volume = volumeRef.current;
      targetAudio.muted = mutedRef.current;
      targetAudio.playbackRate = track.isLive ? 1 : playbackRate;
      targetAudio.load();

      try {
        await targetAudio.play();
        if (loadToken !== currentLoadIdRef.current) return;
        setIsPlaying(true);
        setIsBuffering(false);
        recordRecent(track);
      } catch (err) {
        if (loadToken !== currentLoadIdRef.current) return;
        // AbortError happens when quickly skipping tracks; ignore it
        if (err instanceof DOMException && err.name === "AbortError") return;
        setIsPlaying(false);
        setIsBuffering(false);
        setAudioError("Playback failed or stream unavailable. Try another track.");
      }
    },
    [ensureBoostGraph, mountOrLoadYouTube, playbackRate, pushToast, recordRecent]
  );

  const nextTrack = useCallback(() => {
    const q = queueRef.current;
    const idx = queueIndexRef.current;
    if (q.length === 0) return;

    if (idx + 1 < q.length) {
      const nextIdx = idx + 1;
      setQueueIndex(nextIdx);
      void loadAndPlayTrack(q[nextIdx]);
      return;
    }

    if (repeatModeRef.current === "all") {
      setQueueIndex(0);
      void loadAndPlayTrack(q[0]);
    } else {
      setIsPlaying(false);
    }
  }, [loadAndPlayTrack]);

  useEffect(() => {
    loadAndPlayTrackRef.current = loadAndPlayTrack;
    nextTrackRef.current = nextTrack;
  }, [loadAndPlayTrack, nextTrack]);

  const prevTrack = useCallback(() => {
    const audio = getActiveAudio();
    const q = queueRef.current;
    const idx = queueIndexRef.current;
    if (q.length === 0) return;

    const currentSec = activeYouTubeIdRef.current
      ? ytPlayerRef.current?.getCurrentTime?.() ?? 0
      : audio?.currentTime ?? 0;

    if (currentSec > 3 && !q[idx]?.isLive) {
      if (activeYouTubeIdRef.current && ytPlayerRef.current) {
        ytPlayerRef.current.seekTo(0, true);
      } else if (audio) {
        audio.currentTime = 0;
      }
      setCurrentTime(0);
      return;
    }

    if (idx > 0) {
      const prevIdx = idx - 1;
      setQueueIndex(prevIdx);
      void loadAndPlayTrack(q[prevIdx]);
    } else if (repeatModeRef.current === "all") {
      const lastIdx = q.length - 1;
      setQueueIndex(lastIdx);
      void loadAndPlayTrack(q[lastIdx]);
    } else if (activeYouTubeIdRef.current && ytPlayerRef.current) {
      ytPlayerRef.current.seekTo(0, true);
      setCurrentTime(0);
    } else if (audio) {
      audio.currentTime = 0;
      setCurrentTime(0);
    }
  }, [getActiveAudio, loadAndPlayTrack]);

  // Create dual HTMLAudioElements (CORS-boostable + plain fallback for non-CORS streams)
  useEffect(() => {
    const corsAudio = new Audio();
    corsAudio.crossOrigin = "anonymous";
    corsAudio.preload = "auto";
    corsAudio.volume = volume;
    corsAudio.muted = muted;

    const plainAudio = new Audio();
    plainAudio.preload = "auto";
    plainAudio.volume = volume;
    plainAudio.muted = muted;

    corsAudioRef.current = corsAudio;
    plainAudioRef.current = plainAudio;

    const attachListeners = (el: HTMLAudioElement) => {
      const isActiveEl = () => getActiveAudio() === el;

      const handleTimeUpdate = () => {
        if (!isActiveEl()) return;
        setCurrentTime(el.currentTime || 0);
      };
      const handleLoadedMetadata = () => {
        if (!isActiveEl()) return;
        if (Number.isFinite(el.duration) && el.duration > 0) {
          setDuration(el.duration);
        }
      };
      const handleWaiting = () => {
        if (!isActiveEl()) return;
        setIsBuffering(true);
      };
      const handlePlaying = () => {
        if (!isActiveEl()) return;
        setIsBuffering(false);
        setIsPlaying(true);
        setAudioError(null);
      };
      const handlePause = () => {
        if (!isActiveEl()) return;
        setIsPlaying(false);
      };
      const handleEnded = () => {
        if (!isActiveEl()) return;
        if (repeatModeRef.current === "one") {
          el.currentTime = 0;
          void el.play();
          return;
        }
        nextTrack();
      };
      const handleError = () => {
        if (!isActiveEl() || activeYouTubeIdRef.current) return;
        setIsBuffering(false);
        setIsPlaying(false);
        const active = currentTrackRef.current;
        if (active?.source === "url" && active.streamUrl) {
          const fallbackMsg = `Cannot play "${active.title}". Checking link...`;
          setAudioError(fallbackMsg);
          void fetch(`/api/url/inspect?url=${encodeURIComponent(active.streamUrl)}`)
            .then((r) => r.json())
            .then((data: { reason?: string }) => {
              const detailed =
                data.reason ||
                "Cannot play this saved URL. Click Edit URL to check it.";
              setAudioError(detailed);
              pushToast(detailed, "error");
            })
            .catch(() => {
              const detailed =
                "Cannot play this saved URL. Click Edit URL to paste a YouTube link or direct .mp3 URL.";
              setAudioError(detailed);
              pushToast(detailed, "error");
            });
          return;
        }
        const msg =
          "Audio stream unavailable on this host. Try another version or skip.";
        setAudioError(msg);
        pushToast(msg, "error");
      };

      el.addEventListener("timeupdate", handleTimeUpdate);
      el.addEventListener("loadedmetadata", handleLoadedMetadata);
      el.addEventListener("waiting", handleWaiting);
      el.addEventListener("playing", handlePlaying);
      el.addEventListener("pause", handlePause);
      el.addEventListener("ended", handleEnded);
      el.addEventListener("error", handleError);

      return () => {
        el.pause();
        el.removeEventListener("timeupdate", handleTimeUpdate);
        el.removeEventListener("loadedmetadata", handleLoadedMetadata);
        el.removeEventListener("waiting", handleWaiting);
        el.removeEventListener("playing", handlePlaying);
        el.removeEventListener("pause", handlePause);
        el.removeEventListener("ended", handleEnded);
        el.removeEventListener("error", handleError);
      };
    };

    const cleanupCors = attachListeners(corsAudio);
    const cleanupPlain = attachListeners(plainAudio);

    return () => {
      cleanupCors();
      cleanupPlain();
      if (audioCtxRef.current) {
        void audioCtxRef.current.close().catch(() => {});
      }
      if (activeObjectUrlRef.current) {
        URL.revokeObjectURL(activeObjectUrlRef.current);
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Sync volume, boost gain & mute to audio elements and YouTube player
  useEffect(() => {
    for (const audio of [corsAudioRef.current, plainAudioRef.current]) {
      if (audio) {
        audio.volume = volume;
        audio.muted = muted;
      }
    }
    if (gainNodeRef.current) {
      gainNodeRef.current.gain.value = muted ? 0 : volumeBoost;
    }
    if (ytPlayerRef.current && ytReadyRef.current) {
      ytPlayerRef.current.setVolume(Math.round(volume * 100));
      if (muted) {
        ytPlayerRef.current.mute();
      } else {
        ytPlayerRef.current.unMute();
      }
    }
  }, [volume, volumeBoost, muted]);

  // Sync playback rate
  useEffect(() => {
    for (const audio of [corsAudioRef.current, plainAudioRef.current]) {
      if (audio) {
        audio.playbackRate = currentTrack?.isLive ? 1 : playbackRate;
      }
    }
    if (ytPlayerRef.current && ytReadyRef.current) {
      ytPlayerRef.current.setPlaybackRate(playbackRate);
    }
  }, [playbackRate, currentTrack?.isLive]);

  // Poll YouTube currentTime & duration while active
  useEffect(() => {
    if (!activeYouTubeId || !isPlaying) return;
    const interval = setInterval(() => {
      const player = ytPlayerRef.current;
      if (!player || !ytReadyRef.current) return;
      try {
        const t = player.getCurrentTime();
        const d = player.getDuration();
        if (Number.isFinite(t)) setCurrentTime(t);
        if (Number.isFinite(d) && d > 0) setDuration(d);
      } catch {}
    }, 300);
    return () => clearInterval(interval);
  }, [activeYouTubeId, isPlaying]);

  // Media Session API integration (hardware keys, lock screen)
  useEffect(() => {
    if (typeof navigator === "undefined" || !("mediaSession" in navigator)) {
      return;
    }
    if (!currentTrack) {
      navigator.mediaSession.metadata = null;
      return;
    }

    const artwork: MediaImage[] = currentTrack.artworkUrl
      ? [{ src: currentTrack.artworkUrl, sizes: "512x512", type: "image/jpeg" }]
      : [];

    navigator.mediaSession.metadata = new MediaMetadata({
      title: currentTrack.title,
      artist: currentTrack.artist,
      album: currentTrack.album || "PureBeat",
      artwork,
    });

    navigator.mediaSession.setActionHandler("play", () => {
      if (activeYouTubeIdRef.current && ytPlayerRef.current && ytReadyRef.current) {
        ytPlayerRef.current.playVideo();
      } else {
        void getActiveAudio()?.play();
      }
    });
    navigator.mediaSession.setActionHandler("pause", () => {
      if (activeYouTubeIdRef.current && ytPlayerRef.current && ytReadyRef.current) {
        ytPlayerRef.current.pauseVideo();
      } else {
        getActiveAudio()?.pause();
      }
    });
    navigator.mediaSession.setActionHandler("previoustrack", prevTrack);
    navigator.mediaSession.setActionHandler("nexttrack", nextTrack);
    navigator.mediaSession.setActionHandler("seekto", (details) => {
      if (typeof details.seekTime !== "number" || currentTrack.isLive) return;
      if (activeYouTubeIdRef.current && ytPlayerRef.current && ytReadyRef.current) {
        ytPlayerRef.current.seekTo(details.seekTime, true);
        setCurrentTime(details.seekTime);
      } else {
        const audio = getActiveAudio();
        if (audio) {
          audio.currentTime = details.seekTime;
          setCurrentTime(details.seekTime);
        }
      }
    });
  }, [currentTrack, getActiveAudio, nextTrack, prevTrack]);

  // Sleep timer countdown
  useEffect(() => {
    if (sleepRemainingSeconds === null) return;
    const timer = setTimeout(() => {
      if (sleepRemainingSeconds <= 1) {
        corsAudioRef.current?.pause();
        plainAudioRef.current?.pause();
        if (ytPlayerRef.current && ytReadyRef.current) {
          ytPlayerRef.current.pauseVideo();
        }
        setIsPlaying(false);
        setSleepTimerMinutes(null);
        setSleepRemainingSeconds(null);
        pushToast("Sleep timer finished — playback paused", "info");
      } else {
        setSleepRemainingSeconds((s) => (s !== null ? s - 1 : null));
      }
    }, 1000);
    return () => clearTimeout(timer);
  }, [sleepRemainingSeconds, pushToast]);

  const setSleepTimer = useCallback(
    (minutes: number | null) => {
      if (minutes === null) {
        setSleepTimerMinutes(null);
        setSleepRemainingSeconds(null);
        pushToast("Sleep timer cancelled");
      } else {
        setSleepTimerMinutes(minutes);
        setSleepRemainingSeconds(minutes * 60);
        pushToast(`Sleep timer set for ${minutes} min`, "success");
      }
    },
    [pushToast]
  );

  const registerTracks = useCallback((tracks: Track[]) => {
    if (tracks.length === 0) return;
    setTracksById((prev) => {
      const next = { ...prev };
      for (const t of tracks) {
        next[t.id] = prev[t.id] ? { ...prev[t.id], ...t } : t;
      }
      return next;
    });
  }, []);

  const playTrackList = useCallback(
    (tracks: Track[], startIndex = 0, label = "Playlist") => {
      if (tracks.length === 0) return;
      registerTracks(tracks);
      const safeIndex = Math.min(Math.max(startIndex, 0), tracks.length - 1);
      const chosen = tracks[safeIndex];

      setOriginalQueue(tracks);
      setQueueContextLabel(label);

      if (shuffle && tracks.length > 1) {
        const rest = tracks.filter((_, i) => i !== safeIndex);
        for (let i = rest.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          [rest[i], rest[j]] = [rest[j], rest[i]];
        }
        const shuffledQueue = [chosen, ...rest];
        setQueue(shuffledQueue);
        setQueueIndex(0);
        void loadAndPlayTrack(chosen);
      } else {
        setQueue(tracks);
        setQueueIndex(safeIndex);
        void loadAndPlayTrack(chosen);
      }
    },
    [loadAndPlayTrack, registerTracks, shuffle]
  );

  const playSingleTrack = useCallback(
    (track: Track, label = "Now Playing") => {
      playTrackList([track], 0, label);
    },
    [playTrackList]
  );

  const togglePlay = useCallback(() => {
    const audio = getActiveAudio();
    if (!currentTrack) {
      if (queue.length > 0) {
        setQueueIndex(0);
        void loadAndPlayTrack(queue[0]);
      }
      return;
    }
    if (activeYouTubeIdRef.current && ytPlayerRef.current && ytReadyRef.current) {
      const state = ytPlayerRef.current.getPlayerState();
      if (state === 1) {
        ytPlayerRef.current.pauseVideo();
      } else {
        ytPlayerRef.current.playVideo();
      }
      return;
    }
    if (!audio) return;
    if (audio.paused) {
      if (activeAudioModeRef.current === "cors") {
        ensureBoostGraph();
      }
      void audio.play().catch(() => {
        void loadAndPlayTrack(currentTrack);
      });
    } else {
      audio.pause();
    }
  }, [currentTrack, ensureBoostGraph, getActiveAudio, loadAndPlayTrack, queue]);

  const seekTo = useCallback(
    (seconds: number) => {
      if (currentTrack?.isLive) return;
      const clamped = Math.max(0, Math.min(seconds, duration || seconds));
      if (activeYouTubeIdRef.current && ytPlayerRef.current && ytReadyRef.current) {
        ytPlayerRef.current.seekTo(clamped, true);
        setCurrentTime(clamped);
        return;
      }
      const audio = getActiveAudio();
      if (!audio) return;
      audio.currentTime = clamped;
      setCurrentTime(clamped);
    },
    [currentTrack?.isLive, duration, getActiveAudio]
  );

  const setVolume = useCallback((v: number) => {
    const clamped = Math.max(0, Math.min(1, v));
    setVolumeState(clamped);
    if (clamped > 0) setMuted(false);
  }, []);

  const setVolumeBoost = useCallback(
    (boost: number) => {
      const clamped = Math.max(1, Math.min(2.5, Number(boost.toFixed(2))));
      setVolumeBoostState(clamped);
      if (activeAudioModeRef.current === "cors") {
        ensureBoostGraph();
      }
    },
    [ensureBoostGraph]
  );

  const toggleYouTubeVideo = useCallback(() => {
    setShowYouTubeVideo((v) => !v);
  }, []);

  const toggleMute = useCallback(() => {
    setMuted((m) => !m);
  }, []);

  const toggleShuffle = useCallback(() => {
    setShuffle((prev) => {
      const nextShuffle = !prev;
      const active = queueRef.current[queueIndexRef.current];
      if (queueRef.current.length > 1 && active) {
        if (nextShuffle) {
          const rest = queueRef.current.filter(
            (_, idx) => idx !== queueIndexRef.current
          );
          for (let i = rest.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [rest[i], rest[j]] = [rest[j], rest[i]];
          }
          setQueue([active, ...rest]);
          setQueueIndex(0);
          pushToast("Shuffle ON (temporary)");
        } else if (originalQueue.length > 0) {
          const restoredIndex = originalQueue.findIndex((t) => t.id === active.id);
          setQueue(originalQueue);
          setQueueIndex(restoredIndex >= 0 ? restoredIndex : 0);
          pushToast("Sequential Order restored — playing your list in order", "success");
        }
      } else {
        pushToast(
          nextShuffle
            ? "Shuffle ON"
            : "Sequential Order ON — plays strictly in list order",
          "success"
        );
      }
      return nextShuffle;
    });
  }, [originalQueue, pushToast]);

  const cycleRepeatMode = useCallback(() => {
    setRepeatMode((prev) => {
      const next: RepeatMode =
        prev === "off" ? "all" : prev === "all" ? "one" : "off";
      const label =
        next === "off" ? "Repeat Off" : next === "all" ? "Repeat Playlist" : "Repeat Current Song";
      pushToast(label);
      return next;
    });
  }, [pushToast]);

  const setPlaybackRate = useCallback((rate: number) => {
    setPlaybackRateState(rate);
  }, []);

  const playNextInQueue = useCallback(
    (track: Track) => {
      registerTracks([track]);
      if (queueRef.current.length === 0 || queueIndexRef.current < 0) {
        playSingleTrack(track);
        return;
      }
      setQueue((prev) => {
        const copy = [...prev];
        copy.splice(queueIndexRef.current + 1, 0, track);
        return copy;
      });
      setOriginalQueue((prev) => {
        const copy = [...prev];
        copy.splice(queueIndexRef.current + 1, 0, track);
        return copy;
      });
      pushToast(`"${track.title}" will play next`, "success");
    },
    [playSingleTrack, pushToast, registerTracks]
  );

  const addToQueue = useCallback(
    (track: Track) => {
      registerTracks([track]);
      if (queueRef.current.length === 0 || queueIndexRef.current < 0) {
        playSingleTrack(track);
        return;
      }
      setQueue((prev) => [...prev, track]);
      setOriginalQueue((prev) => [...prev, track]);
      pushToast(`Added "${track.title}" to queue`, "success");
    },
    [playSingleTrack, pushToast, registerTracks]
  );

  const jumpToQueueIndex = useCallback(
    (index: number) => {
      if (index < 0 || index >= queueRef.current.length) return;
      setQueueIndex(index);
      void loadAndPlayTrack(queueRef.current[index]);
    },
    [loadAndPlayTrack]
  );

  const moveQueueItem = useCallback((fromIndex: number, toIndex: number) => {
    setQueue((prev) => {
      const reordered = reorderArray(prev, fromIndex, toIndex);
      setQueueIndex((curIdx) => {
        if (curIdx === fromIndex) return toIndex;
        if (fromIndex < curIdx && toIndex >= curIdx) return curIdx - 1;
        if (fromIndex > curIdx && toIndex <= curIdx) return curIdx + 1;
        return curIdx;
      });
      return reordered;
    });
  }, []);

  const removeFromQueue = useCallback(
    (index: number) => {
      const q = queueRef.current;
      if (index < 0 || index >= q.length) return;
      if (q.length === 1) {
        corsAudioRef.current?.pause();
        plainAudioRef.current?.pause();
        pendingYtIdRef.current = null;
        if (ytPlayerRef.current && ytReadyRef.current) {
          try {
            ytPlayerRef.current.stopVideo();
          } catch {}
        }
        setQueue([]);
        setOriginalQueue([]);
        setQueueIndex(-1);
        setIsPlaying(false);
        return;
      }
      const removingCurrent = index === queueIndexRef.current;
      const nextQueue = q.filter((_, i) => i !== index);
      setQueue(nextQueue);

      if (removingCurrent) {
        const nextIdx = Math.min(index, nextQueue.length - 1);
        setQueueIndex(nextIdx);
        void loadAndPlayTrack(nextQueue[nextIdx]);
      } else if (index < queueIndexRef.current) {
        setQueueIndex((i) => i - 1);
      }
    },
    [loadAndPlayTrack]
  );

  const clearQueue = useCallback(() => {
    corsAudioRef.current?.pause();
    plainAudioRef.current?.pause();
    pendingYtIdRef.current = null;
    if (ytPlayerRef.current && ytReadyRef.current) {
      try {
        ytPlayerRef.current.stopVideo();
      } catch {}
    }
    setQueue([]);
    setOriginalQueue([]);
    setQueueIndex(-1);
    setIsPlaying(false);
    setCurrentTime(0);
    setDuration(0);
  }, []);

  // Global keyboard shortcuts (Space play/pause, M mute, ArrowLeft/Right seek)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase();
      if (
        tag === "input" ||
        tag === "textarea" ||
        tag === "select" ||
        target?.isContentEditable
      ) {
        return;
      }
      if (e.code === "Space") {
        e.preventDefault();
        togglePlay();
      } else if (e.key === "m" || e.key === "M") {
        toggleMute();
      } else if (e.key === "ArrowRight" && !currentTrack?.isLive) {
        const cur = activeYouTubeIdRef.current
          ? ytPlayerRef.current?.getCurrentTime?.() ?? 0
          : getActiveAudio()?.currentTime ?? 0;
        seekTo(cur + 5);
      } else if (e.key === "ArrowLeft" && !currentTrack?.isLive) {
        const cur = activeYouTubeIdRef.current
          ? ytPlayerRef.current?.getCurrentTime?.() ?? 0
          : getActiveAudio()?.currentTime ?? 0;
        seekTo(cur - 5);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [currentTrack?.isLive, getActiveAudio, seekTo, toggleMute, togglePlay]);

  // Library & Playlists
  const isLiked = useCallback(
    (trackId: string) => likedIds.includes(trackId),
    [likedIds]
  );

  const toggleLike = useCallback(
    (track: Track) => {
      registerTracks([track]);
      const exists = likedIds.includes(track.id);
      setLikedIds((prev) =>
        prev.includes(track.id)
          ? prev.filter((id) => id !== track.id)
          : [track.id, ...prev]
      );
      pushToast(
        exists ? "Removed from Liked Songs" : "Added to Liked Songs",
        exists ? "info" : "success"
      );
    },
    [likedIds, pushToast, registerTracks]
  );

  const removeFromLikedOnly = useCallback(
    (trackId: string) => {
      setLikedIds((prev) => prev.filter((id) => id !== trackId));
      pushToast("Removed from Liked Songs");
    },
    [pushToast]
  );

  const openSaveToFolderModal = useCallback(
    (track: Track) => {
      registerTracks([track]);
      setSaveFolderModalTrack(track);
    },
    [registerTracks]
  );
  const closeSaveToFolderModal = useCallback(
    () => setSaveFolderModalTrack(null),
    []
  );

  const saveTrackToFolder = useCallback(
    (track: Track, playlistId: string) => {
      registerTracks([track]);
      const targetName =
        playlists.find((p) => p.id === playlistId)?.name || "Folder";
      setLikedIds((prev) =>
        prev.includes(track.id) ? prev : [track.id, ...prev]
      );
      setPlaylists((prev) =>
        prev.map((pl) => {
          if (pl.id !== playlistId) return pl;
          if (pl.trackIds.includes(track.id)) return pl;
          return {
            ...pl,
            trackIds: [...pl.trackIds, track.id],
            updatedAt: Date.now(),
          };
        })
      );
      pushToast(`Saved to ${targetName}`, "success");
    },
    [playlists, pushToast, registerTracks]
  );

  const moveTrackBetweenFolders = useCallback(
    (fromPlaylistId: string, fromIndex: number, toPlaylistId: string) => {
      if (fromPlaylistId === toPlaylistId) return;
      const knownToName = playlists.find((p) => p.id === toPlaylistId)?.name;

      setPlaylists((prev) => {
        const fromPl = prev.find((p) => p.id === fromPlaylistId);
        const toPl = prev.find((p) => p.id === toPlaylistId);
        if (!fromPl || !toPl) return prev;
        const trackId = fromPl.trackIds[fromIndex];
        if (!trackId) return prev;

        return prev.map((pl) => {
          if (pl.id === fromPlaylistId) {
            return {
              ...pl,
              trackIds: pl.trackIds.filter((_, i) => i !== fromIndex),
              updatedAt: Date.now(),
            };
          }
          if (pl.id === toPlaylistId) {
            if (pl.trackIds.includes(trackId)) return pl;
            return {
              ...pl,
              trackIds: [...pl.trackIds, trackId],
              updatedAt: Date.now(),
            };
          }
          return pl;
        });
      });

      if (knownToName) {
        pushToast(`Moved to ${knownToName}`, "success");
      } else {
        pushToast("Moved to folder", "success");
      }
    },
    [playlists, pushToast]
  );

  const createPlaylist = useCallback(
    (name: string, description = ""): Playlist => {
      const trimmed = name.trim() || "New Folder";
      const accent = PLAYLIST_ACCENTS[playlists.length % PLAYLIST_ACCENTS.length];
      const pl: Playlist = {
        id: `pl-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        name: trimmed,
        description: description.trim(),
        trackIds: [],
        createdAt: Date.now(),
        updatedAt: Date.now(),
        accentColor: accent,
      };
      setPlaylists((prev) => [...prev, pl]);
      pushToast(`Created folder "${trimmed}"`, "success");
      return pl;
    },
    [playlists.length, pushToast]
  );

  const renamePlaylist = useCallback(
    (playlistId: string, name: string, description?: string) => {
      const trimmed = name.trim();
      if (!trimmed) return;
      setPlaylists((prev) =>
        prev.map((pl) =>
          pl.id === playlistId
            ? {
                ...pl,
                name: trimmed,
                description: description !== undefined ? description : pl.description,
                updatedAt: Date.now(),
              }
            : pl
        )
      );
      pushToast(`Renamed to "${trimmed}"`, "success");
    },
    [pushToast]
  );

  const deletePlaylist = useCallback(
    (playlistId: string) => {
      setPlaylists((prev) => prev.filter((pl) => pl.id !== playlistId));
      pushToast("Folder deleted");
    },
    [pushToast]
  );

  const addTrackToPlaylist = useCallback(
    (playlistId: string, track: Track) => {
      registerTracks([track]);
      const plName =
        playlists.find((p) => p.id === playlistId)?.name || "Folder";
      setPlaylists((prev) =>
        prev.map((pl) => {
          if (pl.id !== playlistId) return pl;
          if (pl.trackIds.includes(track.id)) {
            return pl;
          }
          return {
            ...pl,
            trackIds: [...pl.trackIds, track.id],
            updatedAt: Date.now(),
          };
        })
      );
      pushToast(`Added to ${plName}`, "success");
    },
    [playlists, pushToast, registerTracks]
  );

  const removeTrackFromPlaylist = useCallback(
    (playlistId: string, index: number) => {
      setPlaylists((prev) =>
        prev.map((pl) => {
          if (pl.id !== playlistId) return pl;
          return {
            ...pl,
            trackIds: pl.trackIds.filter((_, i) => i !== index),
            updatedAt: Date.now(),
          };
        })
      );
    },
    []
  );

  const moveTrackInPlaylist = useCallback(
    (playlistId: string, fromIndex: number, toIndex: number) => {
      setPlaylists((prev) =>
        prev.map((pl) => {
          if (pl.id !== playlistId) return pl;
          return {
            ...pl,
            trackIds: reorderArray(pl.trackIds, fromIndex, toIndex),
            updatedAt: Date.now(),
          };
        })
      );
    },
    []
  );

  const importLocalFiles = useCallback(
    async (files: FileList | File[], targetPlaylistId?: string): Promise<number> => {
      const fileArray = Array.from(files).filter(
        (f) =>
          f.type.startsWith("audio/") ||
          /\.(mp3|m4a|wav|ogg|flac|aac|opus|webm)$/i.test(f.name)
      );
      if (fileArray.length === 0) {
        pushToast("No supported audio files found (MP3, M4A, WAV, OGG, FLAC).", "error");
        return 0;
      }

      const importedTracks: Track[] = [];
      for (const file of fileArray) {
        const id = `local:${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
        await saveLocalAudioBlob(id, file);
        const dur = await probeAudioDuration(file);
        const parsed = parseTrackFilename(file.name);
        importedTracks.push({
          id,
          title: parsed.title,
          artist: parsed.artist,
          album: "My Local Library",
          duration: dur,
          source: "local",
          addedAt: Date.now(),
          mimeType: file.type || "audio/mpeg",
          fileSize: file.size,
        });
      }

      registerTracks(importedTracks);
      if (targetPlaylistId) {
        setPlaylists((prev) =>
          prev.map((pl) =>
            pl.id === targetPlaylistId
              ? {
                  ...pl,
                  trackIds: [...pl.trackIds, ...importedTracks.map((t) => t.id)],
                  updatedAt: Date.now(),
                }
              : pl
          )
        );
      }

      pushToast(
        `Imported ${importedTracks.length} song${importedTracks.length === 1 ? "" : "s"} to your library`,
        "success"
      );
      return importedTracks.length;
    },
    [pushToast, registerTracks]
  );

  const addUrlTrack = useCallback(
    (input: {
      title: string;
      artist: string;
      url: string;
      artworkUrl?: string;
      playlistId?: string;
    }): Track => {
      const cleanUrl = cleanIncomingUrl(input.url);
      const ytId = extractYouTubeId(cleanUrl);
      const track: Track = {
        id: `url:${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        title: input.title.trim() || (ytId ? "YouTube Track" : "Custom Stream"),
        artist: input.artist.trim() || (ytId ? "YouTube" : "Personal Stream"),
        album: ytId ? "YouTube Link" : "Direct Audio URL",
        duration: 0,
        streamUrl: cleanUrl,
        artworkUrl:
          input.artworkUrl?.trim() ||
          (ytId ? getYouTubeThumbnail(ytId) : undefined),
        source: "url",
        addedAt: Date.now(),
      };
      registerTracks([track]);
      if (input.playlistId) {
        setPlaylists((prev) =>
          prev.map((pl) =>
            pl.id === input.playlistId
              ? {
                  ...pl,
                  trackIds: [...pl.trackIds, track.id],
                  updatedAt: Date.now(),
                }
              : pl
          )
        );
      }
      pushToast(`Added "${track.title}"`, "success");
      return track;
    },
    [pushToast, registerTracks]
  );

  const updateUrlTrack = useCallback(
    (
      trackId: string,
      input: {
        title: string;
        artist: string;
        url: string;
        artworkUrl?: string;
      }
    ) => {
      const cleanUrl = cleanIncomingUrl(input.url);
      const ytId = extractYouTubeId(cleanUrl);
      setTracksById((prev) => {
        const existing = prev[trackId];
        if (!existing) return prev;
        const updated: Track = {
          ...existing,
          title: input.title.trim() || existing.title,
          artist: input.artist.trim() || (ytId ? "YouTube" : "Personal Stream"),
          album: ytId ? "YouTube Link" : "Direct Audio URL",
          streamUrl: cleanUrl,
          artworkUrl:
            input.artworkUrl?.trim() ||
            (ytId ? getYouTubeThumbnail(ytId) : undefined),
        };
        return { ...prev, [trackId]: updated };
      });
      setQueue((prev) =>
        prev.map((t) =>
          t.id === trackId
            ? {
                ...t,
                title: input.title.trim() || t.title,
                artist: input.artist.trim() || (ytId ? "YouTube" : "Personal Stream"),
                album: ytId ? "YouTube Link" : "Direct Audio URL",
                streamUrl: cleanUrl,
                artworkUrl:
                  input.artworkUrl?.trim() ||
                  (ytId ? getYouTubeThumbnail(ytId) : undefined),
              }
            : t
        )
      );
      pushToast("Updated song link", "success");
    },
    [pushToast]
  );

  const removeFromLibrary = useCallback(
    async (trackId: string) => {
      const track = tracksById[trackId];
      if (track?.source === "local") {
        await deleteLocalAudioBlob(trackId).catch(() => {});
      }
      setTracksById((prev) => {
        const copy = { ...prev };
        delete copy[trackId];
        return copy;
      });
      setLikedIds((prev) => prev.filter((id) => id !== trackId));
      setRecentIds((prev) => prev.filter((id) => id !== trackId));
      setPlaylists((prev) =>
        prev.map((pl) => ({
          ...pl,
          trackIds: pl.trackIds.filter((id) => id !== trackId),
        }))
      );
      pushToast("Removed from library");
    },
    [pushToast, tracksById]
  );

  const exportBackup = useCallback(() => {
    const portableTracks: Record<string, Track> = {};
    for (const [id, t] of Object.entries(tracksById)) {
      if (t.source !== "local") {
        portableTracks[id] = t;
      }
    }
    return JSON.stringify(
      {
        app: "PureBeat",
        version: 1,
        exportedAt: new Date().toISOString(),
        tracksById: portableTracks,
        playlists,
        likedIds,
      },
      null,
      2
    );
  }, [likedIds, playlists, tracksById]);

  const importBackup = useCallback(
    (rawJson: string): { ok: boolean; message: string } => {
      try {
        const data = JSON.parse(rawJson) as {
          tracksById?: Record<string, Track>;
          playlists?: Playlist[];
          likedIds?: string[];
        };
        if (!data || typeof data !== "object") {
          return { ok: false, message: "Invalid backup JSON format." };
        }
        if (data.tracksById) {
          setTracksById((prev) => ({ ...prev, ...data.tracksById }));
        }
        if (Array.isArray(data.playlists) && data.playlists.length > 0) {
          setPlaylists(data.playlists);
        }
        if (Array.isArray(data.likedIds)) {
          setLikedIds(data.likedIds);
        }
        pushToast("Backup restored successfully!", "success");
        return { ok: true, message: "Backup restored successfully!" };
      } catch {
        return { ok: false, message: "Could not parse backup file." };
      }
    },
    [pushToast]
  );

  const localTracks = useMemo(
    () =>
      Object.values(tracksById)
        .filter((t) => t.source === "local")
        .sort((a, b) => b.addedAt - a.addedAt),
    [tracksById]
  );

  const urlTracks = useMemo(
    () =>
      Object.values(tracksById)
        .filter((t) => t.source === "url")
        .sort((a, b) => b.addedAt - a.addedAt),
    [tracksById]
  );

  const likedTracks = useMemo(
    () => likedIds.map((id) => tracksById[id]).filter((t): t is Track => Boolean(t)),
    [likedIds, tracksById]
  );

  const recentTracks = useMemo(
    () => recentIds.map((id) => tracksById[id]).filter((t): t is Track => Boolean(t)),
    [recentIds, tracksById]
  );

  const value: MusicContextValue = {
    hydrated,
    tracksById,
    localTracks,
    urlTracks,
    likedTracks,
    recentTracks,
    playlists,
    likedIds,
    queue,
    queueIndex,
    currentTrack,
    queueContextLabel,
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
    setSleepTimer,
    activeYouTubeId,
    showYouTubeVideo,
    toggleYouTubeVideo,
    setYouTubeHost,
    playTrackList,
    playSingleTrack,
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
    playNextInQueue,
    addToQueue,
    jumpToQueueIndex,
    moveQueueItem,
    removeFromQueue,
    clearQueue,
    registerTracks,
    toggleLike,
    removeFromLikedOnly,
    isLiked,
    saveFolderModalTrack,
    openSaveToFolderModal,
    closeSaveToFolderModal,
    saveTrackToFolder,
    moveTrackBetweenFolders,
    createPlaylist,
    renamePlaylist,
    deletePlaylist,
    addTrackToPlaylist,
    removeTrackFromPlaylist,
    moveTrackInPlaylist,
    importLocalFiles,
    addUrlTrack,
    updateUrlTrack,
    removeFromLibrary,
    exportBackup,
    importBackup,
    authLoaded,
    authConfigured,
    authenticated,
    authUser,
    authRedirectUri,
    authModalOpen,
    openAuthModal,
    closeAuthModal,
    profileModalOpen,
    openProfileModal,
    closeProfileModal,
    updateAuthUser,
    logoutGoogle,
    refreshSession,
    captionsOpen,
    openCaptions,
    toggleCaptions,
    closeCaptions,
    nowPlayingOpen,
    openNowPlaying,
    closeNowPlaying,
    toasts,
    pushToast,
  };

  return <MusicContext.Provider value={value}>{children}</MusicContext.Provider>;
}

export function useMusic(): MusicContextValue {
  const ctx = useContext(MusicContext);
  if (!ctx) {
    throw new Error("useMusic must be used inside MusicProvider");
  }
  return ctx;
}
