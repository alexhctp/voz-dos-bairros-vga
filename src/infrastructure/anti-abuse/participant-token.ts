import crypto from "node:crypto";
import { getServerEnv } from "@/lib/env";

export const PARTICIPANT_COOKIE_NAME = "participant";
export const PARTICIPANT_TOKEN_TTL_SECONDS = 30 * 24 * 60 * 60; // 30 days
export const PARTICIPANT_TOKEN_TTL_MS = PARTICIPANT_TOKEN_TTL_SECONDS * 1000;

export interface ResolvedParticipantToken {
  rawToken: string;
  tokenDigest: string;
  keyVersion: string;
  isNewOrRotated: boolean;
  expiresAt: Date;
}

function parseCookies(cookieHeader: string | null): Map<string, string> {
  const map = new Map<string, string>();
  if (!cookieHeader) {
    return map;
  }
  for (const part of cookieHeader.split(";")) {
    const idx = part.indexOf("=");
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (key) {
      map.set(key, decodeURIComponent(val));
    }
  }
  return map;
}

export function generateRawParticipantToken(): string {
  return crypto.randomBytes(32).toString("base64url");
}

export function digestParticipantToken(
  rawToken: string,
  secretOverride?: string,
  keyVersionOverride?: string
): { tokenDigest: string; keyVersion: string } {
  const env = secretOverride && keyVersionOverride ? null : getServerEnv();
  const secret = secretOverride ?? env!.PARTICIPANT_TOKEN_SECRET;
  const keyVersion = keyVersionOverride ?? env!.PARTICIPANT_TOKEN_KEY_VERSION;

  const tokenDigest = crypto
    .createHmac("sha256", secret)
    .update(`${keyVersion}:${rawToken}`)
    .digest("hex");

  return { tokenDigest, keyVersion };
}

export function readParticipantTokenFromRequest(request: Request): string | null {
  const cookies = parseCookies(request.headers.get("cookie"));
  const candidate = cookies.get(PARTICIPANT_COOKIE_NAME);
  if (!candidate || candidate.length < 24 || candidate.length > 128) {
    return null;
  }
  if (!/^[A-Za-z0-9_-]+$/.test(candidate)) {
    return null;
  }
  return candidate;
}

export function resolveParticipantToken(
  request: Request,
  options?: { rotate?: boolean; now?: Date; secret?: string; keyVersion?: string }
): ResolvedParticipantToken {
  const now = options?.now ?? new Date();
  const existing = readParticipantTokenFromRequest(request);
  const shouldGenerate = !existing || options?.rotate === true;
  const rawToken = shouldGenerate ? generateRawParticipantToken() : existing;
  const { tokenDigest, keyVersion } = digestParticipantToken(
    rawToken,
    options?.secret,
    options?.keyVersion
  );

  return {
    rawToken,
    tokenDigest,
    keyVersion,
    isNewOrRotated: shouldGenerate,
    expiresAt: new Date(now.getTime() + PARTICIPANT_TOKEN_TTL_MS),
  };
}

export function buildParticipantSetCookieHeader(
  rawToken: string,
  isProduction: boolean = process.env.NODE_ENV === "production"
): string {
  const parts = [
    `${PARTICIPANT_COOKIE_NAME}=${encodeURIComponent(rawToken)}`,
    "Path=/",
    "HttpOnly",
    "SameSite=Lax",
    `Max-Age=${PARTICIPANT_TOKEN_TTL_SECONDS}`,
  ];
  if (isProduction) {
    parts.push("Secure");
  }
  return parts.join("; ");
}
