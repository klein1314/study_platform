import { NextResponse } from "next/server";
import {
  SESSION_COOKIE_NAME,
  createSessionToken,
  safeNextPath,
  sessionCookieOptions,
  timingSafeEqualText,
} from "@/lib/auth";
import { env } from "@/lib/env";
import { ApiError, handleApiError, readJson } from "@/lib/http";
import { requireString } from "@/lib/validate";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const body = await readJson(request);
    const passcode = requireString(body.passcode, "口令", { min: 1, max: 256 });

    if (!timingSafeEqualText(passcode, env.appPasscode)) {
      throw new ApiError(401, "口令不正确");
    }

    const token = await createSessionToken();
    const redirect = safeNextPath(body.next);
    const response = NextResponse.json({ ok: true, redirect });

    response.cookies.set(SESSION_COOKIE_NAME, token, sessionCookieOptions());
    return response;
  } catch (error) {
    return handleApiError(error);
  }
}
