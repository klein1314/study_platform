"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { apiPatch } from "@/lib/client/api";

const FLUSH_BATCH_SECONDS = 60;

function sendProgressBeacon(lessonId: string, seconds: number): boolean {
  if (seconds <= 0) {
    return true;
  }

  const body = JSON.stringify({ lessonId, addSeconds: seconds });

  try {
    if (typeof navigator !== "undefined" && typeof navigator.sendBeacon === "function") {
      const blob = new Blob([body], { type: "application/json" });
      if (navigator.sendBeacon("/api/progress", blob)) {
        return true;
      }
    }

    // sendBeacon 不可用时退回到 keepalive fetch。
    void fetch("/api/progress", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "same-origin",
      body,
      keepalive: true,
    }).catch(() => undefined);
    return true;
  } catch {
    return false;
  }
}

/**
 * 课时页自动计时：
 * - 只在页面可见时逐秒累计；
 * - 每满 60 秒批量 PATCH 一次；
 * - 切到后台、页面隐藏、离开页面时用 sendBeacon 结算剩余秒数；
 * - 接口端 completed 为终态，不会因计时被改回 in_progress。
 */
export function useLessonTimer(lessonId: string, initialSeconds: number) {
  const [displaySeconds, setDisplaySeconds] = useState(
    Math.max(0, Math.floor(initialSeconds)),
  );
  const pendingRef = useRef(0);
  const previousLessonIdRef = useRef(lessonId);
  const intervalRef = useRef<number | null>(null);

  // 切换到另一节课时重置展示秒数（一般由页面重新挂载触发）。
  useEffect(() => {
    if (previousLessonIdRef.current !== lessonId) {
      previousLessonIdRef.current = lessonId;
      pendingRef.current = 0;
      setDisplaySeconds(Math.max(0, Math.floor(initialSeconds)));
    }
  }, [lessonId, initialSeconds]);

  const flushWithBeacon = useCallback(() => {
    if (pendingRef.current <= 0) {
      return;
    }
    const seconds = pendingRef.current;
    pendingRef.current = 0;
    if (!sendProgressBeacon(lessonId, seconds)) {
      pendingRef.current += seconds;
    }
  }, [lessonId]);

  useEffect(() => {
    const stopTicker = () => {
      if (intervalRef.current !== null) {
        window.clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
    };

    const startTicker = () => {
      if (intervalRef.current !== null || document.visibilityState !== "visible") {
        return;
      }

      intervalRef.current = window.setInterval(() => {
        if (document.visibilityState !== "visible") {
          return;
        }

        pendingRef.current += 1;
        setDisplaySeconds((current) => current + 1);

        if (pendingRef.current >= FLUSH_BATCH_SECONDS) {
          const batch =
            Math.floor(pendingRef.current / FLUSH_BATCH_SECONDS) *
            FLUSH_BATCH_SECONDS;
          pendingRef.current -= batch;

          void apiPatch<{ progress: unknown }>("/api/progress", {
            lessonId,
            addSeconds: batch,
          }).catch(() => {
            // 失败时放回缓冲区，下次计时或离开时重试。
            pendingRef.current += batch;
          });
        }
      }, 1000);
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        startTicker();
      } else {
        stopTicker();
        flushWithBeacon();
      }
    };

    const handlePageHide = () => {
      stopTicker();
      flushWithBeacon();
    };

    startTicker();
    document.addEventListener("visibilitychange", handleVisibilityChange);
    window.addEventListener("pagehide", handlePageHide);

    return () => {
      stopTicker();
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      window.removeEventListener("pagehide", handlePageHide);
      flushWithBeacon();
    };
  }, [flushWithBeacon, lessonId]);

  return { totalSeconds: displaySeconds };
}
