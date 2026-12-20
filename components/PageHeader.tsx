import Link from "next/link";
import type { ReactNode } from "react";

import { Icon } from "@/components/Icon";

export function PageHeader({
  title,
  subtitle,
  kicker,
  backHref,
  backLabel = "返回",
  action,
}: {
  title: string;
  subtitle?: string;
  kicker?: string;
  backHref?: string;
  backLabel?: string;
  action?: ReactNode;
}) {
  return (
    <header className="pb-5 pt-2">
      {backHref ? (
        <Link
          href={backHref}
          className="mb-4 inline-flex items-center gap-1 rounded-full py-1 pr-2 text-xs font-semibold text-muted transition hover:text-brand"
        >
          <Icon name="chevronLeft" className="h-4 w-4" />
          {backLabel}
        </Link>
      ) : null}

      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          {kicker ? (
            <p className="mb-1.5 text-[10px] font-bold tracking-[0.2em] text-brand/80">
              {kicker}
            </p>
          ) : null}
          <h1 className="break-words font-display text-[28px] font-semibold leading-[1.25] text-ink sm:text-[30px]">
            {title}
          </h1>
          {subtitle ? (
            <p className="mt-2 max-w-[300px] text-[13px] leading-relaxed text-muted">
              {subtitle}
            </p>
          ) : null}
        </div>
        {action ? <div className="shrink-0 pt-1">{action}</div> : null}
      </div>
    </header>
  );
}
