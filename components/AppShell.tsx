"use client";

import { useEffect, useState, type ReactNode } from "react";

import { BottomNav } from "@/components/BottomNav";

export function AppShell({ children }: { children: ReactNode }) {
  const [online, setOnline] = useState(true);

  useEffect(() => {
    const update = () => setOnline(window.navigator.onLine);
    update();
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    return () => {
      window.removeEventListener("online", update);
      window.removeEventListener("offline", update);
    };
  }, []);

  useEffect(() => {
    if (!("serviceWorker" in navigator)) {
      return;
    }

    // 开发模式下也注册 SW，方便测试 Web Push；
    // SW 检测到 ?dev=1 时不启用页面/静态资源缓存，避免干扰热更新。
    const swUrl =
      process.env.NODE_ENV === "production" ? "/sw.js" : "/sw.js?dev=1";

    navigator.serviceWorker.register(swUrl, { scope: "/" }).catch((error) => {
      console.error("Service Worker 注册失败", error);
    });
  }, []);

  return (
    <div className="min-h-dvh bg-[#dce6df]">
      <div className="relative mx-auto flex min-h-dvh w-full max-w-md flex-col bg-paper shadow-[0_0_80px_rgba(19,48,39,0.1)]">
        {!online ? (
          <div className="sticky top-0 z-50 border-b border-[#e9d7b9] bg-[#fbf3e6] px-4 py-2 text-center text-[11px] font-medium text-[#986725]">
            当前处于离线状态，部分内容可能无法加载
          </div>
        ) : null}
        <main className="flex-1 px-4 pb-[calc(108px+env(safe-area-inset-bottom))] pt-[max(10px,env(safe-area-inset-top))]">
          {children}
        </main>
        <BottomNav />
      </div>
    </div>
  );
}
