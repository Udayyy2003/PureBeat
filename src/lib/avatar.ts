const AVATAR_GRADIENTS: [string, string][] = [
  ["#6366f1", "#a855f7"],
  ["#ec4899", "#f43f5e"],
  ["#14b8a6", "#0ea5e9"],
  ["#f59e0b", "#ef4444"],
  ["#8b5cf6", "#3b82f6"],
  ["#10b981", "#059669"],
];

export function getInitialsFromUsername(username: string, displayName?: string): string {
  const source = (displayName || username || "U").trim();
  const words = source.split(/\s+/).filter(Boolean);
  if (words.length >= 2) {
    return (words[0][0] + words[1][0]).toUpperCase();
  }
  const clean = source.replace(/[^a-zA-Z0-9]/g, "") || "U";
  return clean.slice(0, 2).toUpperCase();
}

export function generateUsernameAvatar(
  username: string,
  displayName?: string
): string {
  const seed = (username || displayName || "purebeat").toLowerCase();
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  }
  const [c1, c2] = AVATAR_GRADIENTS[hash % AVATAR_GRADIENTS.length];
  const initials = getInitialsFromUsername(username, displayName);

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="${c1}"/><stop offset="100%" stop-color="${c2}"/></linearGradient></defs><rect width="128" height="128" rx="64" fill="url(#g)"/><text x="50%" y="54%" dominant-baseline="middle" text-anchor="middle" fill="#ffffff" font-family="system-ui,-apple-system,Segoe UI,Roboto,sans-serif" font-size="52" font-weight="700">${initials}</text></svg>`;

  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}
