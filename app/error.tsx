"use client";

import { useEffect } from "react";

import { Icon } from "@/components/Icon";
import { Button } from "@/components/ui";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="flex min-h-dvh items-center justify-center bg-paper px-5">
      <div className="w-full max-w-md rounded-[28px] border border-line bg-surface p-6 text-center shadow-card">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-[22px] bg-danger-soft text-danger">
          <Icon name="alert" className="h-7 w-7" />
        </div>
        <h1 className="mt-5 font-display text-2xl font-semibold text-ink">
          页面出了一点问题
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-muted">
          请先重试一次；如果仍然失败，可能是网络或数据服务暂时不可用。
        </p>
        <Button full className="mt-6" onClick={reset}>
          <Icon name="refresh" className="h-4 w-4" />
          重新加载
        </Button>
      </div>
    </div>
  );
}
