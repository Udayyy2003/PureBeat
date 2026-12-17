import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { generateUsernameAvatar } from "@/lib/avatar";

export interface DbUser {
  id: string;
  username: string;
  email: string;
  name: string;
  picture: string;
  customPhoto?: boolean;
  passwordHash?: string;
  recoveryPinHash?: string;
  googleLinked?: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface DbLibrary {
  tracksById: Record<string, unknown>;
  playlists: unknown[];
  likedIds: string[];
  recentIds: string[];
  updatedAt: number;
}

interface LocalDbSchema {
  users: Record<string, DbUser>;
  byEmail: Record<string, string>;
  byUsername: Record<string, string>;
  libraries: Record<string, DbLibrary>;
}

const EMPTY_DB: LocalDbSchema = {
  users: {},
  byEmail: {},
  byUsername: {},
  libraries: {},
};

function getUpstashConfig(): { url: string; token: string } | null {
  const url =
    process.env.KV_REST_API_URL?.trim() ||
    process.env.UPSTASH_REDIS_REST_URL?.trim() ||
    "";
  const token =
    process.env.KV_REST_API_TOKEN?.trim() ||
    process.env.UPSTASH_REDIS_REST_TOKEN?.trim() ||
    "";
  if (url && token) return { url: url.replace(/\/+$/, ""), token };
  return null;
}

function getLocalDbFilePath(): string {
  // Use project root locally; fallback to /tmp on read-only serverless containers
  if (process.env.VERCEL) {
    return "/tmp/.purebeat-db.json";
  }
  return path.join(process.cwd(), ".purebeat-db.json");
}

function readLocalDb(): LocalDbSchema {
  try {
    const file = getLocalDbFilePath();
    if (!fs.existsSync(file)) {
      return structuredClone(EMPTY_DB);
    }
    const raw = fs.readFileSync(file, "utf8");
    const parsed = JSON.parse(raw) as Partial<LocalDbSchema>;
    return {
      users: parsed.users ?? {},
      byEmail: parsed.byEmail ?? {},
      byUsername: parsed.byUsername ?? {},
      libraries: parsed.libraries ?? {},
    };
  } catch {
    return structuredClone(EMPTY_DB);
  }
}

function writeLocalDb(data: LocalDbSchema): void {
  const file = getLocalDbFilePath();
  const tmpFile = `${file}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(data, null, 2), "utf8");
  fs.renameSync(tmpFile, file);
}

async function kvGet<T>(key: string): Promise<T | null> {
  const cfg = getUpstashConfig();
  if (!cfg) return null;
  const res = await fetch(`${cfg.url}/get/${encodeURIComponent(key)}`, {
    headers: { Authorization: `Bearer ${cfg.token}` },
    cache: "no-store",
  });
  if (!res.ok) return null;
  const json = (await res.json()) as { result?: string | null };
  if (!json.result) return null;
  try {
    return JSON.parse(json.result) as T;
  } catch {
    return json.result as unknown as T;
  }
}

async function kvSet(key: string, value: unknown): Promise<void> {
  const cfg = getUpstashConfig();
  if (!cfg) return;
  const encoded = typeof value === "string" ? value : JSON.stringify(value);
  await fetch(`${cfg.url}/set/${encodeURIComponent(key)}`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${cfg.token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(encoded),
  });
}

// --- Password & PIN Scrypt Helpers ---

export function hashSecret(secret: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(secret, salt, 64).toString("hex");
  return `${salt}:${derived}`;
}

export function verifySecret(secret: string, storedHash?: string): boolean {
  if (!storedHash) return false;
  const [salt, keyHex] = storedHash.split(":");
  if (!salt || !keyHex) return false;
  try {
    const keyBuf = Buffer.from(keyHex, "hex");
    const derived = crypto.scryptSync(secret, salt, 64);
    if (keyBuf.length !== derived.length) return false;
    return crypto.timingSafeEqual(keyBuf, derived);
  } catch {
    return false;
  }
}

export function normalizeUsername(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9._-]/g, "");
}

export function sanitizePublicUser(user: DbUser) {
  return {
    id: user.id,
    username: user.username,
    name: user.name,
    email: user.email,
    picture: user.picture || generateUsernameAvatar(user.username, user.name),
    hasPassword: Boolean(user.passwordHash),
    googleConnected: Boolean(user.googleLinked),
    customPhoto: Boolean(user.customPhoto),
  };
}

// --- User CRUD ---

export async function getUserById(userId: string): Promise<DbUser | null> {
  if (!userId) return null;
  if (getUpstashConfig()) {
    return kvGet<DbUser>(`pb:user:${userId}`);
  }
  const db = readLocalDb();
  return db.users[userId] ?? null;
}

export async function findUserByIdentifier(
  identifier: string
): Promise<DbUser | null> {
  const clean = identifier.trim().toLowerCase();
  if (!clean) return null;

  if (getUpstashConfig()) {
    const byEmailId = await kvGet<string>(`pb:email:${clean}`);
    if (byEmailId) {
      const user = await getUserById(byEmailId);
      if (user) return user;
    }
    const cleanUser = normalizeUsername(clean);
    if (cleanUser) {
      const byUsernameId = await kvGet<string>(`pb:username:${cleanUser}`);
      if (byUsernameId) {
        return getUserById(byUsernameId);
      }
    }
    return null;
  }

  const db = readLocalDb();
  const idFromEmail = db.byEmail[clean];
  if (idFromEmail && db.users[idFromEmail]) {
    return db.users[idFromEmail];
  }
  const cleanUser = normalizeUsername(clean);
  const idFromUsername = cleanUser ? db.byUsername[cleanUser] : undefined;
  if (idFromUsername && db.users[idFromUsername]) {
    return db.users[idFromUsername];
  }
  return null;
}

export async function createLocalUser(input: {
  name: string;
  username: string;
  email: string;
  password: string;
  recoveryPin: string;
}): Promise<{ user?: DbUser; error?: string }> {
  const cleanEmail = input.email.trim().toLowerCase();
  const cleanUsername = normalizeUsername(input.username);
  const cleanName = input.name.trim() || cleanUsername;

  if (!cleanUsername || cleanUsername.length < 3) {
    return { error: "Username must be at least 3 letters or numbers." };
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    return { error: "Please enter a valid email address." };
  }
  if (input.password.length < 6) {
    return { error: "Password must be at least 6 characters." };
  }
  if (input.recoveryPin.trim().length < 4) {
    return { error: "Recovery PIN must be at least 4 characters or digits." };
  }

  const existingByEmail = await findUserByIdentifier(cleanEmail);
  if (existingByEmail) {
    return { error: "An account with this email already exists." };
  }
  const existingByUsername = await findUserByIdentifier(cleanUsername);
  if (existingByUsername) {
    return { error: "This username is already taken." };
  }

  const now = Date.now();
  const user: DbUser = {
    id: `usr_${crypto.randomUUID()}`,
    username: cleanUsername,
    email: cleanEmail,
    name: cleanName,
    picture: generateUsernameAvatar(cleanUsername, cleanName),
    customPhoto: false,
    passwordHash: hashSecret(input.password),
    recoveryPinHash: hashSecret(input.recoveryPin.trim()),
    googleLinked: false,
    createdAt: now,
    updatedAt: now,
  };

  if (getUpstashConfig()) {
    await Promise.all([
      kvSet(`pb:user:${user.id}`, user),
      kvSet(`pb:email:${cleanEmail}`, user.id),
      kvSet(`pb:username:${cleanUsername}`, user.id),
    ]);
    return { user };
  }

  const db = readLocalDb();
  db.users[user.id] = user;
  db.byEmail[cleanEmail] = user.id;
  db.byUsername[cleanUsername] = user.id;
  writeLocalDb(db);
  return { user };
}

export async function upsertGoogleUser(input: {
  email: string;
  name: string;
  googlePicture?: string;
}): Promise<DbUser> {
  const cleanEmail = input.email.trim().toLowerCase();
  const existing = await findUserByIdentifier(cleanEmail);
  const now = Date.now();

  if (existing) {
    const updated: DbUser = {
      ...existing,
      googleLinked: true,
      // Keep user's custom photo / edited display name if they set one
      name: existing.name || input.name.trim() || existing.username,
      picture: existing.customPhoto
        ? existing.picture
        : input.googlePicture || existing.picture,
      updatedAt: now,
    };

    if (getUpstashConfig()) {
      await kvSet(`pb:user:${updated.id}`, updated);
      return updated;
    }
    const db = readLocalDb();
    db.users[updated.id] = updated;
    writeLocalDb(db);
    return updated;
  }

  const emailPrefix = normalizeUsername(cleanEmail.split("@")[0] || "user") || "user";
  let candidateUsername = emailPrefix.length >= 3 ? emailPrefix : `${emailPrefix}pb`;
  if (await findUserByIdentifier(candidateUsername)) {
    candidateUsername = `${candidateUsername}${Math.floor(100 + Math.random() * 899)}`;
  }

  const displayName = input.name.trim() || candidateUsername;
  const user: DbUser = {
    id: `usr_${crypto.randomUUID()}`,
    username: candidateUsername,
    email: cleanEmail,
    name: displayName,
    picture:
      input.googlePicture ||
      generateUsernameAvatar(candidateUsername, displayName),
    customPhoto: Boolean(input.googlePicture),
    googleLinked: true,
    createdAt: now,
    updatedAt: now,
  };

  if (getUpstashConfig()) {
    await Promise.all([
      kvSet(`pb:user:${user.id}`, user),
      kvSet(`pb:email:${cleanEmail}`, user.id),
      kvSet(`pb:username:${candidateUsername}`, user.id),
    ]);
    return user;
  }

  const db = readLocalDb();
  db.users[user.id] = user;
  db.byEmail[cleanEmail] = user.id;
  db.byUsername[candidateUsername] = user.id;
  writeLocalDb(db);
  return user;
}

export async function updateUserRecord(
  userId: string,
  updater: (current: DbUser) => DbUser
): Promise<DbUser | null> {
  const existing = await getUserById(userId);
  if (!existing) return null;
  const updated = {
    ...updater(existing),
    updatedAt: Date.now(),
  };

  if (getUpstashConfig()) {
    await kvSet(`pb:user:${userId}`, updated);
    return updated;
  }

  const db = readLocalDb();
  db.users[userId] = updated;
  writeLocalDb(db);
  return updated;
}

// --- Per-User Music Library CRUD ---

export async function getUserLibrary(userId: string): Promise<DbLibrary | null> {
  if (!userId) return null;
  if (getUpstashConfig()) {
    return kvGet<DbLibrary>(`pb:lib:${userId}`);
  }
  const db = readLocalDb();
  return db.libraries[userId] ?? null;
}

export async function saveUserLibrary(
  userId: string,
  lib: Omit<DbLibrary, "updatedAt">
): Promise<DbLibrary> {
  const payload: DbLibrary = {
    ...lib,
    updatedAt: Date.now(),
  };

  if (getUpstashConfig()) {
    await kvSet(`pb:lib:${userId}`, payload);
    return payload;
  }

  const db = readLocalDb();
  db.libraries[userId] = payload;
  writeLocalDb(db);
  return payload;
}
