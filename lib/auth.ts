import { env } from "@/lib/env";

export const SESSION_COOKIE_NAME = "study_session";
export const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 30;

const textEncoder = new TextEncoder();

function base64UrlEncode(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

/** 常量时间比较，用于 Cookie 与口令、Cron Secret 的校验。 */
export function timingSafeEqualText(left: string, right: string): boolean {
  const a = textEncoder.encode(left);
  const b = textEncoder.encode(right);
  const length = Math.max(a.length, b.length);
  let diff = a.length ^ b.length;

  for (let i = 0; i < length; i += 1) {
    diff |= (a[i] ?? 0) ^ (b[i] ?? 0);
  }

  return diff === 0;
}

/**
 * Cookie 值 = HMAC-SHA256(key = AUTH_SECRET, message = APP_PASSCODE)，编码为 base64url。
 * 修改 APP_PASSCODE 或 AUTH_SECRET 都会使旧 Cookie 立即失效。
 */
export async function createSessionToken(): Promise<string> {
  const passcode = env.appPasscode;
  const secret = env.authSecret;

  const key = await crypto.subtle.importKey(
    "raw",
    textEncoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );

  const signature = await crypto.subtle.sign("HMAC", key, textEncoder.encode(passcode));
  return base64UrlEncode(new Uint8Array(signature));
}

export async function verifySessionToken(token: string | null | undefined): Promise<boolean> {
  if (!token) {
    return false;
  }
  const expected = await createSessionToken();
  return timingSafeEqualText(token, expected);
}

export function sessionCookieOptions(): {
  httpOnly: true;
  sameSite: "lax";
  secure: boolean;
  path: string;
  maxAge: number;
} {
  return {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_MAX_AGE_SECONDS,
  };
}

/**
 * 只允许同源站内路径；拒绝 //evil.com、反斜杠、/login 与 /api/*。
 */
export function safeNextPath(value: unknown): string {
  if (typeof value !== "string") {
    return "/home";
  }

  const next = value.trim();
  if (
    !next.startsWith("/") ||
    next.startsWith("//") ||
    next.includes("\\") ||
    next.startsWith("/login") ||
    next.startsWith("/api/")
  ) {
    return "/home";
  }

  if (next === "/") {
    return "/home";
  }

  return next;
}
