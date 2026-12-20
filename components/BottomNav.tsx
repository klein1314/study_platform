"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { Icon, type IconName } from "@/components/Icon";
import { cn } from "@/lib/client/format";

interface NavItem {
  href: string;
  label: string;
  icon: IconName;
  isActive: (pathname: string) => boolean;
}

const items: NavItem[] = [
  {
    href: "/home",
    label: "今日",
    icon: "home",
    isActive: (pathname) =>
      pathname === "/home" ||
      pathname.startsWith("/wrong") ||
      pathname.startsWith("/stats"),
  },
  {
    href: "/courses",
    label: "课程",
    icon: "bookOpen",
    isActive: (pathname) =>
      pathname.startsWith("/courses") ||
      pathname.startsWith("/lessons") ||
      pathname.startsWith("/quizzes") ||
      pathname.startsWith("/quiz"),
  },
  {
    href: "/plan",
    label: "计划",
    icon: "calendar",
    isActive: (pathname) => pathname.startsWith("/plan"),
  },
  {
    href: "/ai",
    label: "AI",
    icon: "sparkles",
    isActive: (pathname) => pathname.startsWith("/ai"),
  },
  {
    href: "/settings",
    label: "设置",
    icon: "settings",
    isActive: (pathname) => pathname.startsWith("/settings"),
  },
];

export function BottomNav() {
  const pathname = usePathname();

  return (
    <nav
      className="fixed bottom-0 left-1/2 z-40 w-full max-w-md -translate-x-1/2 px-3 pb-[max(10px,env(safe-area-inset-bottom))]"
      aria-label="主要导航"
    >
      <div className="grid grid-cols-5 gap-1 rounded-[24px] border border-white/70 bg-surface/90 p-1.5 shadow-[0_16px_40px_rgba(28,46,39,0.18)] backdrop-blur-xl">
        {items.map((item) => {
          const active = item.isActive(pathname);

          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "flex min-w-0 flex-col items-center justify-center gap-1 rounded-[18px] py-2 text-[10px] font-semibold transition duration-200 active:scale-95",
                active
                  ? "bg-brand-soft text-brand"
                  : "text-muted hover:bg-paper-deep/60 hover:text-ink-soft",
              )}
            >
              <Icon name={item.icon} className="h-[21px] w-[21px]" />
              <span className="leading-none">{item.label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
