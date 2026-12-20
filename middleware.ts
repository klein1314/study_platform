import { NextResponse, type NextRequest } from "next/server";
import {
  SESSION_COOKIE_NAME,
  safeNextPath,
  timingSafeEqualText,
  verifySessionToken,
} from "@/lib/auth";
import { env } from "@/lib/env";

const PUBLIC_PATHS = new Set([
  "/login",
  "/api/auth/login",
  "/manifest.webmanifest",
  "/sw.js",
  "/icon-192.png",
  "/icon-512.png",
  "/favicon.ico",
]);

const CRON_PATH = "/api/cron/remind";

function unauthorized() {
  return NextResponse.json({ error: "未登录" }, { status: 401 });
}

function cronUnauthorized() {
  return NextResponse.json({ error: "Cron 鉴权失败" }, { status: 401 });
}

function hasValidCronSecret(request: NextRequest): boolean {
  const authorization = request.headers.get("authorization") ?? "";
  let secret: string;

  try {
    secret = env.cronSecret;
  } catch {
    return false;
  }

  return timingSafeEqualText(authorization, `Bearer ${secret}`);
}

async function isAuthenticated(request: NextRequest): Promise<boolean> {
  try {
    return await verifySessionToken(request.cookies.get(SESSION_COOKIE_NAME)?.value);
  } catch {
    // 环境变量缺失或鉴权计算异常时按未登录处理，失败关闭。
    return false;
  }
}

export async function middleware(request: NextRequest) {
  const { pathname, search } = request.nextUrl;

  // Cron 没有浏览器 Cookie，只接受匹配 CRON_SECRET 的 Authorization 头。
  if (pathname === CRON_PATH) {
    return hasValidCronSecret(request) ? NextResponse.next() : cronUnauthorized();
  }

  if (PUBLIC_PATHS.has(pathname)) {
    // 已登录用户访问 /login 时直接回到站内，避免登录页循环。
    if (pathname === "/login" && (await isAuthenticated(request))) {
      return NextResponse.redirect(
        new URL(safeNextPath(request.nextUrl.searchParams.get("next")), request.url),
      );
    }
    return NextResponse.next();
  }

  if (await isAuthenticated(request)) {
    return NextResponse.next();
  }

  if (pathname.startsWith("/api/")) {
    return unauthorized();
  }

  const loginUrl = new URL("/login", request.url);
  const next = pathname === "/" ? "/home" : `${pathname}${search}`;
  loginUrl.searchParams.set("next", next);
  return NextResponse.redirect(loginUrl);
}

export const config = {
  // Next 内部构建产物、静态资源不走业务鉴权。
  matcher: ["/((?!_next/).*)"],
};
