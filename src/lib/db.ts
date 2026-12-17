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

// --- Cloud Backends Config ---

interface FirebaseConfig {
  projectId: string;
  clientEmail: string;
  privateKey: string;
}

let cachedFirebaseToken: { token: string; expiresAt: number } | null = null;

function getFirebaseConfig(): FirebaseConfig | null {
  const projectId = process.env.FIREBASE_PROJECT_ID?.trim() || "";
  const clientEmail = process.env.FIREBASE_CLIENT_EMAIL?.trim() || "";
  const rawKey = process.env.FIREBASE_PRIVATE_KEY?.trim() || "";
  if (!projectId || !clientEmail || !rawKey) return null;

  const privateKey = rawKey
    .replace(/^["']|["']$/g, "")
    .replace(/\\n/g, "\n");
  return { projectId, clientEmail, privateKey };
}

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

export function getDbBackendName(): "firebase" | "upstash" | "local" {
  if (getFirebaseConfig()) return "firebase";
  if (getUpstashConfig()) return "upstash";
  return "local";
}

// --- Firebase Service Account OAuth + Firestore REST ---

async function getFirebaseAccessToken(cfg: FirebaseConfig): Promise<string> {
  if (cachedFirebaseToken && cachedFirebaseToken.expiresAt > Date.now() + 60_000) {
    return cachedFirebaseToken.token;
  }

  const nowSec = Math.floor(Date.now() / 1000);
  const header = Buffer.from(
    JSON.stringify({ alg: "RS256", typ: "JWT" })
  ).toString("base64url");
  const claim = Buffer.from(
    JSON.stringify({
      iss: cfg.clientEmail,
      scope: "https://www.googleapis.com/auth/datastore",
      aud: "https://oauth2.googleapis.com/token",
      exp: nowSec + 3600,
      iat: nowSec,
    })
  ).toString("base64url");

  const signer = crypto.createSign("RSA-SHA256");
  signer.update(`${header}.${claim}`);
  const signature = signer.sign(cfg.privateKey, "base64url");
  const assertion = `${header}.${claim}.${signature}`;

  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion,
    }),
    cache: "no-store",
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    throw new Error(`Firebase auth failed (${res.status}): ${errText.slice(0, 120)}`);
  }

  const json = (await res.json()) as {
    access_token?: string;
    expires_in?: number;
  };
  if (!json.access_token) {
    throw new Error("Missing Firebase access token");
  }

  cachedFirebaseToken = {
    token: json.access_token,
    expiresAt: Date.now() + (json.expires_in ?? 3600) * 1000,
  };
  return cachedFirebaseToken.token;
}

function safeFirestoreDocId(raw: string): string {
  // Keep readable IDs when clean, otherwise encode cleanly
  if (/^[a-zA-Z0-9_-]{3,80}$/.test(raw)) return raw;
  return `k_${Buffer.from(raw, "utf8").toString("base64url")}`;
}

async function firestoreGet<T>(
  cfg: FirebaseConfig,
  collection: string,
  docId: string
): Promise<T | null> {
  const token = await getFirebaseAccessToken(cfg);
  const safeId = safeFirestoreDocId(docId);
  const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
    cfg.projectId
  )}/databases/(default)/documents/${collection}/${encodeURIComponent(safeId)}`;

  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${token}` },
    cache: "no-store",
  });
  if (res.status === 404) return null;
  if (!res.ok) return null;

  const doc = (await res.json()) as {
    fields?: { payload?: { stringValue?: string } };
  };
  const payload = doc.fields?.payload?.stringValue;
  if (!payload) return null;
  try {
    return JSON.parse(payload) as T;
  } catch {
    return null;
  }
}

async function firestoreSet(
  cfg: FirebaseConfig,
  collection: string,
  docId: string,
  value: unknown,
  previewFields?: Record<string, string | number | boolean>
): Promise<void> {
  const token = await getFirebaseAccessToken(cfg);
  const safeId = safeFirestoreDocId(docId);
  const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
    cfg.projectId
  )}/databases/(default)/documents/${collection}/${encodeURIComponent(safeId)}`;

  const fields: Record<string, unknown> = {
    payload: { stringValue: JSON.stringify(value) },
    updatedAt: { integerValue: String(Date.now()) },
  };

  if (previewFields) {
    for (const [k, v] of Object.entries(previewFields)) {
      if (typeof v === "string") fields[k] = { stringValue: v };
      else if (typeof v === "number") fields[k] = { integerValue: String(Math.round(v)) };
      else if (typeof v === "boolean") fields[k] = { booleanValue: v };
    }
  }

  const res = await fetch(url, {
    method: "PATCH",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ fields }),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    throw new Error(`Firestore write failed (${res.status}): ${errText.slice(0, 140)}`);
  }
}

// --- Upstash / Vercel KV REST ---

async function kvGet<T>(cfg: { url: string; token: string }, key: string): Promise<T | null> {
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

async function kvSet(
  cfg: { url: string; token: string },
  key: string,
  value: unknown
): Promise<void> {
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

// --- Local JSON File Storage ---

function getLocalDbFilePath(): string {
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

// --- Unified Storage Operations ---

async function saveUserAndIndexes(user: DbUser): Promise<void> {
  const fb = getFirebaseConfig();
  if (fb) {
    await Promise.all([
      firestoreSet(fb, "pb_users", user.id, user, {
        username: user.username,
        email: user.email,
        name: user.name,
        googleLinked: Boolean(user.googleLinked),
      }),
      firestoreSet(fb, "pb_lookups", `email:${user.email}`, user.id, {
        userId: user.id,
      }),
      firestoreSet(fb, "pb_lookups", `username:${user.username}`, user.id, {
        userId: user.id,
      }),
    ]);
    return;
  }

  const kv = getUpstashConfig();
  if (kv) {
    await Promise.all([
      kvSet(kv, `pb:user:${user.id}`, user),
      kvSet(kv, `pb:email:${user.email}`, user.id),
      kvSet(kv, `pb:username:${user.username}`, user.id),
    ]);
    return;
  }

  const db = readLocalDb();
  db.users[user.id] = user;
  db.byEmail[user.email] = user.id;
  db.byUsername[user.username] = user.id;
  writeLocalDb(db);
}

// --- User CRUD ---

export async function getUserById(userId: string): Promise<DbUser | null> {
  if (!userId) return null;
  const fb = getFirebaseConfig();
  if (fb) {
    return firestoreGet<DbUser>(fb, "pb_users", userId);
  }
  const kv = getUpstashConfig();
  if (kv) {
    return kvGet<DbUser>(kv, `pb:user:${userId}`);
  }
  const db = readLocalDb();
  return db.users[userId] ?? null;
}

export async function findUserByIdentifier(
  identifier: string
): Promise<DbUser | null> {
  const clean = identifier.trim().toLowerCase();
  if (!clean) return null;

  const fb = getFirebaseConfig();
  if (fb) {
    const byEmailId = await firestoreGet<string>(fb, "pb_lookups", `email:${clean}`);
    if (byEmailId) {
      const user = await getUserById(byEmailId);
      if (user) return user;
    }
    const cleanUser = normalizeUsername(clean);
    if (cleanUser) {
      const byUsernameId = await firestoreGet<string>(
        fb,
        "pb_lookups",
        `username:${cleanUser}`
      );
      if (byUsernameId) return getUserById(byUsernameId);
    }
    return null;
  }

  const kv = getUpstashConfig();
  if (kv) {
    const byEmailId = await kvGet<string>(kv, `pb:email:${clean}`);
    if (byEmailId) {
      const user = await getUserById(byEmailId);
      if (user) return user;
    }
    const cleanUser = normalizeUsername(clean);
    if (cleanUser) {
      const byUsernameId = await kvGet<string>(kv, `pb:username:${cleanUser}`);
      if (byUsernameId) return getUserById(byUsernameId);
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

  await saveUserAndIndexes(user);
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
      name: existing.name || input.name.trim() || existing.username,
      picture: existing.customPhoto
        ? existing.picture
        : input.googlePicture || existing.picture,
      updatedAt: now,
    };

    await saveUserAndIndexes(updated);
    return updated;
  }

  const emailPrefix =
    normalizeUsername(cleanEmail.split("@")[0] || "user") || "user";
  let candidateUsername =
    emailPrefix.length >= 3 ? emailPrefix : `${emailPrefix}pb`;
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

  await saveUserAndIndexes(user);
  return user;
}

export async function updateUserRecord(
  userId: string,
  updater: (current: DbUser) => DbUser
): Promise<DbUser | null> {
  const existing = await getUserById(userId);
  if (!existing) return null;
  const updated: DbUser = {
    ...updater(existing),
    updatedAt: Date.now(),
  };

  await saveUserAndIndexes(updated);
  return updated;
}

// --- Per-User Music Library CRUD ---

export async function getUserLibrary(userId: string): Promise<DbLibrary | null> {
  if (!userId) return null;
  const fb = getFirebaseConfig();
  if (fb) {
    return firestoreGet<DbLibrary>(fb, "pb_libraries", userId);
  }
  const kv = getUpstashConfig();
  if (kv) {
    return kvGet<DbLibrary>(kv, `pb:lib:${userId}`);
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

  const fb = getFirebaseConfig();
  if (fb) {
    await firestoreSet(fb, "pb_libraries", userId, payload, {
      playlistCount: Array.isArray(payload.playlists) ? payload.playlists.length : 0,
      likedCount: Array.isArray(payload.likedIds) ? payload.likedIds.length : 0,
    });
    return payload;
  }

  const kv = getUpstashConfig();
  if (kv) {
    await kvSet(kv, `pb:lib:${userId}`, payload);
    return payload;
  }

  const db = readLocalDb();
  db.libraries[userId] = payload;
  writeLocalDb(db);
  return payload;
}
