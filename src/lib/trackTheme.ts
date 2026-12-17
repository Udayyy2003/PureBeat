export interface SpotifyTrackTheme {
  id: string;
  cardBg: string;
  pageGradient: string;
  lyricsBg: string;
  borderTint: string;
}

const SPOTIFY_PALETTES: SpotifyTrackTheme[] = [
  {
    id: "mocha",
    cardBg: "#7b5a42",
    pageGradient: "linear-gradient(180deg, #6e4f39 0%, #3a291d 52%, #0e1017 100%)",
    lyricsBg: "linear-gradient(180deg, #8b664b 0%, #6d4f3a 55%, #513929 100%)",
    borderTint: "rgba(255, 224, 198, 0.16)",
  },
  {
    id: "rosewood",
    cardBg: "#8f4f61",
    pageGradient: "linear-gradient(180deg, #7c4152 0%, #3f202a 52%, #0e1017 100%)",
    lyricsBg: "linear-gradient(180deg, #9d576b 0%, #7d4253 55%, #5c2e3c 100%)",
    borderTint: "rgba(255, 210, 224, 0.16)",
  },
  {
    id: "sage",
    cardBg: "#39726e",
    pageGradient: "linear-gradient(180deg, #32635f 0%, #193433 52%, #0e1017 100%)",
    lyricsBg: "linear-gradient(180deg, #42817c 0%, #316460 55%, #234946 100%)",
    borderTint: "rgba(195, 250, 245, 0.16)",
  },
  {
    id: "ocean",
    cardBg: "#49709e",
    pageGradient: "linear-gradient(180deg, #3f628c 0%, #1e3148 52%, #0e1017 100%)",
    lyricsBg: "linear-gradient(180deg, #5480b3 0%, #40648f 55%, #2d4766 100%)",
    borderTint: "rgba(205, 228, 255, 0.16)",
  },
  {
    id: "plum",
    cardBg: "#5b518d",
    pageGradient: "linear-gradient(180deg, #4f467d 0%, #272242 52%, #0e1017 100%)",
    lyricsBg: "linear-gradient(180deg, #695ea1 0%, #50477d 55%, #3a325c 100%)",
    borderTint: "rgba(220, 212, 255, 0.16)",
  },
  {
    id: "bronze",
    cardBg: "#8a5a36",
    pageGradient: "linear-gradient(180deg, #764c2d 0%, #3d2616 52%, #0e1017 100%)",
    lyricsBg: "linear-gradient(180deg, #9c673f 0%, #7c502f 55%, #593820 100%)",
    borderTint: "rgba(255, 225, 195, 0.16)",
  },
  {
    id: "slate",
    cardBg: "#5e646b",
    pageGradient: "linear-gradient(180deg, #50565c 0%, #272b30 52%, #0e1017 100%)",
    lyricsBg: "linear-gradient(180deg, #6c737b 0%, #555b62 55%, #3e4349 100%)",
    borderTint: "rgba(255, 255, 255, 0.15)",
  },
];

export function getSpotifyTrackTheme(seed: string): SpotifyTrackTheme {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  }
  return SPOTIFY_PALETTES[hash % SPOTIFY_PALETTES.length];
}
