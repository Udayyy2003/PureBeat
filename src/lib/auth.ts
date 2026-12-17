import crypto from "node:crypto";
import type { NextRequest } from "next/server";
import { cookies } from "next/headers";
import { getUserById, sanitizePublicUser, type DbUser } from "@/lib/db";

export const SESSION_COOKIE_NAME = "purebeat_auth";
export const OAUTH_STATE_COOKIE = "purebeat_oauth_state";
export const LOCAL_SESSION_TOKEN = "local-session";

export interface AuthUser {
  id: string;
  username: string;
  name: string;
  email: string;
  picture?: string;
  hasPassword?: boolean;
  googleConnected?: boolean;
  customPhoto?: boolean;
}

export interface AuthSession {
  userId: string;
  accessToken: string;
  refreshToken?: string;
  expiresAt: number; // unix ms
  user: {
    id: string;
    username: string;
    name: string;
    email: string;
  };
}

export function getGoogleOAuthEnv() {
  const clientId = process.env.GOOGLE_CLIENT_ID?.trim() || "";
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET?.trim() || "";
  return {
    clientId,
    clientSecret,
    configured: Boolean(clientId && clientSecret),
  };
}

export function getRequestOrigin(request: NextRequest): string {
  const forwardedHost = request.headers.get("x-forwarded-host");
  const forwardedProto = request.headers.get("x-forwarded-proto");
  if (forwardedHost) {
    const proto = forwardedProto || "https";
    return `${proto}://${forwardedHost}`;
  }
  return request.nextUrl.origin;
}

function getEncryptionKey(): Buffer {
  const raw =
    process.env.AUTH_SECRET?.trim() ||
    process.env.GOOGLE_CLIENT_SECRET?.trim() ||
    `purebeat-dev-${process.cwd()}`;
  return crypto.createHash("sha256").update(raw).digest();
}

export function encryptSession(session: AuthSession): string {
  const key = getEncryptionKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
  const json = JSON.stringify(session);
  const encrypted = Buffer.concat([cipher.update(json, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${iv.toString("base64url")}.${tag.toString("base64url")}.${encrypted.toString("base64url")}`;
}

export function decryptSession(token?: string | null): AuthSession | null {
  if (!token) return null;
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  try {
    const key = getEncryptionKey();
    const iv = Buffer.from(parts[0], "base64url");
    const tag = Buffer.from(parts[1], "base64url");
    const data = Buffer.from(parts[2], "base64url");
    const decipher = crypto.createDecipheriv("aes-256-gcm", key, iv);
    decipher.setAuthTag(tag);
    const decrypted = Buffer.concat([decipher.update(data), decipher.final()]).toString(
      "utf8"
    );
    const parsed = JSON.parse(decrypted) as AuthSession;
    if (!parsed?.accessToken || !parsed?.user?.email) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function buildLocalAuthSession(user: DbUser): AuthSession {
  return {
    userId: user.id,
    accessToken: LOCAL_SESSION_TOKEN,
    expiresAt: Date.now() + 1000 * 60 * 60 * 24 * 30, // 30 days
    user: {
      id: user.id,
      username: user.username,
      name: user.name,
      email: user.email,
    },
  };
}

export async function getValidSession(): Promise<{
  session: AuthSession | null;
  publicUser: AuthUser | null;
  googleAccessToken?: string;
  refreshedCookieValue?: string;
}> {
  const cookieStore = await cookies();
  const raw = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  const session = decryptSession(raw);
  if (!session) {
    return { session: null, publicUser: null };
  }

  const resolvePublicUser = async (s: AuthSession): Promise<AuthUser> => {
    if (s.userId) {
      const dbUser = await getUserById(s.userId);
      if (dbUser) return sanitizePublicUser(dbUser);
    }
    return {
      id: s.userId || s.user.email,
      username: s.user.username || s.user.email.split("@")[0] || "user",
      name: s.user.name,
      email: s.user.email,
      hasPassword: false,
      googleConnected: s.accessToken !== LOCAL_SESSION_TOKEN,
    };
  };

  // PureBeat email/username session (no external token refresh needed)
  if (session.accessToken === LOCAL_SESSION_TOKEN) {
    if (session.expiresAt <= Date.now()) {
      return { session: null, publicUser: null };
    }
    const dbUser = session.userId ? await getUserById(session.userId) : null;
    if (!dbUser) {
      return { session: null, publicUser: null };
    }
    return {
      session,
      publicUser: sanitizePublicUser(dbUser),
    };
  }

  // Google OAuth session
  if (session.expiresAt > Date.now() + 60_000) {
    return {
      session,
      publicUser: await resolvePublicUser(session),
      googleAccessToken: session.accessToken,
    };
  }

  const { clientId, clientSecret, configured } = getGoogleOAuthEnv();
  if (!session.refreshToken || !configured) {
    return { session: null, publicUser: null };
  }

  try {
    const res = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_id: clientId,
        client_secret: clientSecret,
        refresh_token: session.refreshToken,
        grant_type: "refresh_token",
      }),
      cache: "no-store",
    });
    if (!res.ok) return { session: null, publicUser: null };

    const tokenData = (await res.json()) as {
      access_token?: string;
      expires_in?: number;
    };
    if (!tokenData.access_token) return { session: null, publicUser: null };

    const updated: AuthSession = {
      ...session,
      accessToken: tokenData.access_token,
      expiresAt: Date.now() + (tokenData.expires_in ?? 3600) * 1000,
    };
    return {
      session: updated,
      publicUser: await resolvePublicUser(updated),
      googleAccessToken: updated.accessToken,
      refreshedCookieValue: encryptSession(updated),
    };
  } catch {
    return { session: null, publicUser: null };
  }
}
