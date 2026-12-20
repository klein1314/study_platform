import type { ReactNode } from "react";

import { Icon, type IconName } from "@/components/Icon";
import { cn } from "@/lib/client/format";

export function EmptyState({
  icon,
  title,
  description,
  action,
  className,
}: {
  icon: IconName;
  title: string;
  description: string;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex flex-col items-center rounded-[24px] border border-dashed border-line bg-surface/70 px-6 py-10 text-center",
        className,
      )}
    >
      <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-[22px] bg-brand-soft text-brand">
        <Icon name={icon} className="h-7 w-7" />
      </div>
      <h3 className="font-display text-lg font-semibold text-ink">{title}</h3>
      <p className="mt-2 max-w-[270px] text-xs leading-relaxed text-muted">
        {description}
      </p>
      {action ? <div className="mt-5">{action}</div> : null}
    </div>
  );
}
