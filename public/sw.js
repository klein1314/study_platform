/* global self, caches, clients, fetch, Response, URL */

const VERSION = "v1";
const SHELL_CACHE = `study-shell-${VERSION}`;
const PAGE_CACHE = `study-pages-${VERSION}`;
const ASSET_CACHE = `study-assets-${VERSION}`;
const CURRENT_CACHES = new Set([SHELL_CACHE, PAGE_CACHE, ASSET_CACHE]);
const MAX_RECENT_PAGES = 12;

const SHELL_ASSETS = [
  "/manifest.webmanifest",
  "/icon-192.png",
  "/icon-512.png",
  "/favicon.ico",
];

const OFFLINE_HTML = `<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>自学台 · 离线</title>
  <style>
    * { box-sizing: border-box; }
    body {
      margin: 0;
      min-height: 100vh;
      display: grid;
      place-items: center;
      padding: 24px;
      color: #1d2b26;
      background: #f4f1e9;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC",
        "Microsoft YaHei", sans-serif;
    }
    .card {
      width: min(100%, 360px);
      padding: 28px 24px;
      text-align: center;
      background: #fffefb;
      border: 1px solid rgba(34, 55, 45, 0.09);
      border-radius: 26px;
      box-shadow: 0 18px 50px rgba(31, 63, 54, 0.1);
    }
    .mark {
      width: 56px;
      height: 56px;
      margin: 0 auto 16px;
      display: grid;
      place-items: center;
      color: #fff9ef;
      background: #1f6b5a;
      border-radius: 18px;
      font-size: 24px;
      font-weight: 700;
    }
    h1 { margin: 0 0 8px; font-size: 22px; }
    p { margin: 0; color: #75817b; font-size: 13px; line-height: 1.8; }
    button {
      margin-top: 20px;
      width: 100%;
      height: 44px;
      border: 0;
      border-radius: 14px;
      color: #fff;
      background: #1f6b5a;
      font-size: 14px;
      font-weight: 600;
    }
  </style>
</head>
<body>
  <div class="card">
    <div class="mark">学</div>
    <h1>现在离线了</h1>
    <p>已访问过的页面会尽量从缓存打开；学习数据仍需要联网才能读取或保存。请检查网络后重试。</p>
    <button type="button" onclick="location.reload()">重新加载</button>
  </div>
</body>
</html>`;

// 开发模式通过 /sw.js?dev=1 注册：保留 Web Push，但不启用页面/静态资源缓存，
// 避免 Service Worker 干扰 Next.js 的热更新。
const DEV_MODE = new URL(self.location.href).searchParams.get("dev") === "1";

self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      if (!DEV_MODE) {
        const cache = await caches.open(SHELL_CACHE);
        await Promise.all(
          SHELL_ASSETS.map(async (asset) => {
            try {
              await cache.add(asset);
            } catch (error) {
              console.warn("[sw] 预缓存失败", asset, error);
            }
          }),
        );
      }
      await self.skipWaiting();
    })(),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(
        keys
          .filter((key) => key.startsWith("study-") && !CURRENT_CACHES.has(key))
          .map((key) => caches.delete(key)),
      );
      await self.clients.claim();
    })(),
  );
});

async function trimPageCache(cache) {
  const keys = await cache.keys();
  const overflow = keys.length - MAX_RECENT_PAGES;
  if (overflow > 0) {
    await Promise.all(keys.slice(0, overflow).map((key) => cache.delete(key)));
  }
}

async function handleNavigation(request) {
  try {
    const response = await fetch(request);

    // 不缓存被重定向到 /login 的响应，避免把登录页错误地缓存成受保护页面。
    if (response && response.ok && !response.redirected) {
      const cache = await caches.open(PAGE_CACHE);
      await cache.put(request, response.clone());
      await trimPageCache(cache);
    }

    return response;
  } catch {
    const cache = await caches.open(PAGE_CACHE);
    const exact = await cache.match(request);
    if (exact) {
      return exact;
    }

    const home = await cache.match("/home");
    if (home) {
      return home;
    }

    return new Response(OFFLINE_HTML, {
      status: 200,
      headers: { "Content-Type": "text/html; charset=utf-8" },
    });
  }
}

async function handleAsset(request) {
  const cache = await caches.open(ASSET_CACHE);
  const cached = await cache.match(request);
  if (cached) {
    return cached;
  }

  try {
    const response = await fetch(request);
    if (response && response.ok && !response.redirected) {
      await cache.put(request, response.clone());
    }
    return response;
  } catch {
    const shellFallback = await caches.match(request);
    if (shellFallback) {
      return shellFallback;
    }
    return new Response("", { status: 504, statusText: "Offline" });
  }
}

function isCacheableAsset(url) {
  return (
    url.pathname.startsWith("/_next/static/") ||
    url.pathname === "/manifest.webmanifest" ||
    /\.(?:js|css|woff2?|ttf|otf|png|jpe?g|webp|gif|svg|ico)$/i.test(url.pathname)
  );
}

self.addEventListener("fetch", (event) => {
  const request = event.request;

  if (request.method !== "GET") {
    return;
  }

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) {
    return;
  }

  // API 永远走网络，不缓存。
  if (url.pathname.startsWith("/api/")) {
    return;
  }

  if (DEV_MODE) {
    return;
  }

  if (request.mode === "navigate") {
    event.respondWith(handleNavigation(request));
    return;
  }

  if (isCacheableAsset(url)) {
    event.respondWith(handleAsset(request));
  }
});

self.addEventListener("push", (event) => {
  let payload = {};

  if (event.data) {
    try {
      payload = event.data.json();
    } catch {
      payload = { body: event.data.text() };
    }
  }

  const title =
    typeof payload.title === "string" && payload.title.trim()
      ? payload.title
      : "自学台";
  const body =
    typeof payload.body === "string" && payload.body.trim()
      ? payload.body
      : "你有一条新的学习提醒";
  const tag =
    typeof payload.tag === "string" && payload.tag.trim()
      ? payload.tag
      : "study-reminder";

  event.waitUntil(
    self.registration.showNotification(title, {
      body,
      icon: "/icon-192.png",
      badge: "/icon-192.png",
      tag,
      data: {
        url: typeof payload.url === "string" ? payload.url : "/home",
      },
    }),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();

  let targetUrl = "/home";
  try {
    const raw =
      typeof event.notification.data?.url === "string"
        ? event.notification.data.url
        : "/home";
    const parsed = new URL(raw, self.location.origin);
    if (parsed.origin === self.location.origin) {
      targetUrl = parsed.href;
    }
  } catch {
    targetUrl = "/home";
  }

  event.waitUntil(
    (async () => {
      const windowClients = await clients.matchAll({
        type: "window",
        includeUncontrolled: true,
      });

      for (const client of windowClients) {
        try {
          if (new URL(client.url).origin !== self.location.origin) {
            continue;
          }
        } catch {
          continue;
        }

        if ("navigate" in client) {
          try {
            await client.navigate(targetUrl);
          } catch {
            // 聚焦已有窗口即可
          }
        }
        return client.focus();
      }

      return clients.openWindow(targetUrl);
    })(),
  );
});
