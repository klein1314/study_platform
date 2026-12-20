import Link from "next/link";

import { Icon } from "@/components/Icon";
import { buttonClassName } from "@/components/ui";

export default function NotFound() {
  return (
    <div className="flex min-h-dvh items-center justify-center bg-paper px-5">
      <div className="w-full max-w-md rounded-[28px] border border-line bg-surface p-6 text-center shadow-card">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-[22px] bg-brand-soft text-brand">
          <Icon name="bookOpen" className="h-7 w-7" />
        </div>
        <p className="mt-5 text-[10px] font-bold tracking-[0.2em] text-brand/80">
          404
        </p>
        <h1 className="mt-1 font-display text-2xl font-semibold text-ink">
          这一页还没有内容
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-muted">
          页面可能已被删除，或者地址输入有误。
        </p>
        <Link href="/home" className={buttonClassName({ full: true, className: "mt-6" })}>
          <Icon name="home" className="h-4 w-4" />
          回到今日
        </Link>
      </div>
    </div>
  );
}
