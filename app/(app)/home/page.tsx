"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

import { EmptyState } from "@/components/EmptyState";
import { Icon, type IconName } from "@/components/Icon";
import { LoadingState } from "@/components/LoadingState";
import { ErrorNotice, buttonClassName } from "@/components/ui";
import { useToast } from "@/components/ToastProvider";
import {
  apiGet,
  apiPatch,
  errorMessage,
} from "@/lib/client/api";
import {
  cn,
  formatScore,
  formatStudyTimeCompact,
  todayLocalDate,
} from "@/lib/client/format";

import type { StatsSummary } from "@/types/api";
import type { Task } from "@/types/db";

interface QuickEntry {
  href: string;
  title: string;
  description: string;
  icon: IconName;
  iconClassName: string;
}

const quickEntries: QuickEntry[] = [
  {
    href: "/courses",
    title: "课程",
    description: "管理课程与章节",
    icon: "bookOpen",
    iconClassName: "bg-brand-soft text-brand",
  },
  {
    href: "/quizzes",
    title: "测验",
    description: "AI 出题与自测",
    icon: "listChecks",
    iconClassName: "bg-accent-soft text-accent-deep",
  },
  {
    href: "/wrong",
    title: "错题本",
    description: "按出错次数复习",
    icon: "target",
    iconClassName: "bg-danger-soft text-danger",
  },
  {
    href: "/stats",
    title: "统计",
    description: "查看学习数据",
    icon: "chart",
    iconClassName: "bg-gold-soft text-[#946817]",
  },
];

function greetingFor(date: Date): string {
  const hour = date.getHours();
  if (hour < 5) return "夜深了";
  if (hour < 11) return "早上好";
  if (hour < 14) return "中午好";
  if (hour < 18) return "下午好";
  return "晚上好";
}

function dateLabelFor(date: Date): string {
  const weekdays = ["日", "一", "二", "三", "四", "五", "六"];
  return `${date.getMonth() + 1}月${date.getDate()}日 · 周${weekdays[date.getDay()]}`;
}

export default function HomePage() {
  const toast = useToast();
  const [tasks, setTasks] = useState<Task[]>([]);
  const [stats, setStats] = useState<StatsSummary | null>(null);
  const [now, setNow] = useState<Date | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [togglingTaskId, setTogglingTaskId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      const today = todayLocalDate();
      const [taskResponse, statsResponse] = await Promise.all([
        apiGet<{ tasks: Task[] }>(`/api/tasks?date=${today}`),
        apiGet<{ stats: StatsSummary }>("/api/stats"),
      ]);

      setTasks(taskResponse.tasks ?? []);
      setStats(statsResponse.stats);
      setNow(new Date());
    } catch (loadError) {
      setError(errorMessage(loadError));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function toggleTask(task: Task) {
    if (togglingTaskId) {
      return;
    }

    setTogglingTaskId(task.id);
    try {
      const response = await apiPatch<{ task: Task }>("/api/tasks", {
        id: task.id,
        completed: !task.completed,
      });
      setTasks((current) =>
        current.map((item) => (item.id === task.id ? response.task : item)),
      );
    } catch (toggleError) {
      toast(errorMessage(toggleError), "error");
    } finally {
      setTogglingTaskId(null);
    }
  }

  if (loading || !now || !stats) {
    if (error) {
      return (
        <div className="flex min-h-[65dvh] flex-col justify-center">
          <ErrorNotice message={error} onRetry={() => void load()} />
        </div>
      );
    }

    return <LoadingState label="正在整理今天的安排…" className="min-h-[65dvh]" />;
  }

  const sortedTasks = [...tasks].sort(
    (a, b) =>
      Number(a.completed) - Number(b.completed) || a.position - b.position,
  );
  const completedToday = tasks.filter((task) => task.completed).length;
  const totalToday = tasks.length;
  const progress =
    totalToday > 0 ? Math.round((completedToday / totalToday) * 100) : 0;

  return (
    <div className="pb-2">
      <section className="relative mt-3 overflow-hidden rounded-[30px] bg-[#143f35] p-5 text-white shadow-lift">
        <div className="pointer-events-none absolute -right-16 -top-20 h-56 w-56 rounded-full bg-accent/75 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 -left-16 h-48 w-48 rounded-full bg-[#2f8a73]/35 blur-3xl" />
        <div className="pointer-events-none absolute right-7 top-16 h-28 w-28 rounded-full border border-white/10" />
        <div className="pointer-events-none absolute right-14 top-24 h-14 w-14 rounded-full border border-white/10" />

        <div className="relative">
          <p className="text-[10px] font-bold tracking-[0.22em] text-white/50">
            TODAY · {dateLabelFor(now)}
          </p>
          <h1 className="mt-2.5 font-display text-[29px] font-semibold leading-[1.35] tracking-wide">
            {greetingFor(now)}，
            <br />
            今天也向前一步。
          </h1>

          <div className="mt-6 flex items-end justify-between gap-4">
            <div>
              <p className="text-[10px] font-semibold tracking-wider text-white/50">
                今日任务
              </p>
              <p className="mt-1 font-display text-[28px] font-semibold leading-none">
                {completedToday}
                <span className="ml-1 text-base font-normal text-white/45">
                  / {totalToday}
                </span>
              </p>
            </div>
            <Link
              href="/plan"
              className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/10 px-3.5 py-2 text-[11px] font-semibold text-white/90 transition hover:bg-white/15"
            >
              查看计划
              <Icon name="arrowRight" className="h-3.5 w-3.5" />
            </Link>
          </div>

          <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-white/10">
            <div
              className="h-full rounded-full bg-accent transition-[width] duration-500"
              style={{ width: `${progress}%` }}
            />
          </div>
        </div>
      </section>

      <section className="mt-6">
        <div className="mb-3 flex items-end justify-between gap-3">
          <div>
            <p className="text-[10px] font-bold tracking-[0.18em] text-brand/70">
              TODAY&apos;S TASKS
            </p>
            <h2 className="mt-0.5 font-display text-[21px] font-semibold text-ink">
              今日任务
            </h2>
          </div>
          <Link
            href="/plan"
            className="inline-flex items-center gap-1 pb-1 text-[11px] font-semibold text-brand"
          >
            完整计划
            <Icon name="chevronRight" className="h-3.5 w-3.5" />
          </Link>
        </div>

        {sortedTasks.length === 0 ? (
          <EmptyState
            icon="calendar"
            title="今天还没有安排"
            description="去计划页用 AI 生成一份学习计划，把今天要做的任务拆出来。"
            action={
              <Link
                href="/plan"
                className={buttonClassName({ size: "sm" })}
              >
                <Icon name="sparkles" className="h-4 w-4" />
                生成计划
              </Link>
            }
          />
        ) : (
          <div className="divide-y divide-line overflow-hidden rounded-[24px] border border-line bg-surface shadow-card">
            {sortedTasks.map((task) => {
              const busy = togglingTaskId === task.id;
              return (
                <div
                  key={task.id}
                  className={cn(
                    "flex items-start gap-1 px-3 py-3.5",
                    task.completed && "bg-paper/35",
                  )}
                >
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void toggleTask(task)}
                    aria-label={
                      task.completed
                        ? `把「${task.title}」标记为未完成`
                        : `完成「${task.title}」`
                    }
                    aria-pressed={task.completed}
                    className={cn(
                      "flex h-10 w-10 shrink-0 items-center justify-center rounded-full transition active:scale-90 disabled:opacity-60",
                      busy && "animate-pulse",
                    )}
                  >
                    <span
                      className={cn(
                        "flex h-6 w-6 items-center justify-center rounded-full border transition",
                        task.completed
                          ? "border-brand bg-brand text-white"
                          : "border-[#c8d1ca] bg-white text-transparent",
                      )}
                    >
                      <Icon
                        name="check"
                        className="h-3.5 w-3.5"
                        strokeWidth={2.5}
                      />
                    </span>
                  </button>

                  <div className="min-w-0 flex-1 pt-0.5">
                    <p
                      className={cn(
                        "text-sm font-semibold leading-relaxed text-ink",
                        task.completed &&
                          "text-muted line-through decoration-muted/50",
                      )}
                    >
                      {task.title}
                    </p>
                    <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[10.5px] text-muted">
                      {task.lesson_title ? (
                        <span className="max-w-full truncate rounded-full bg-brand-soft px-2 py-0.5 text-[10px] font-medium text-brand">
                          {task.lesson_title}
                        </span>
                      ) : null}
                      <span>{task.estimated_minutes} 分钟</span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      <section className="mt-6">
        <div className="mb-3">
          <p className="text-[10px] font-bold tracking-[0.18em] text-brand/70">
            QUICK START
          </p>
          <h2 className="mt-0.5 font-display text-[21px] font-semibold text-ink">
            快捷入口
          </h2>
        </div>
        <div className="grid grid-cols-2 gap-3">
          {quickEntries.map((entry) => (
            <Link
              key={entry.href}
              href={entry.href}
              className="group rounded-[22px] border border-line bg-surface p-4 shadow-card transition duration-200 active:scale-[0.98]"
            >
              <div
                className={cn(
                  "flex h-10 w-10 items-center justify-center rounded-[15px]",
                  entry.iconClassName,
                )}
              >
                <Icon name={entry.icon} className="h-5 w-5" />
              </div>
              <div className="mt-3 flex items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-ink">{entry.title}</h3>
                <Icon
                  name="chevronRight"
                  className="h-4 w-4 text-muted transition group-hover:translate-x-0.5 group-hover:text-brand"
                />
              </div>
              <p className="mt-1 text-[11px] leading-relaxed text-muted">
                {entry.description}
              </p>
            </Link>
          ))}
        </div>
      </section>

      <section className="mt-6">
        <div className="mb-3 flex items-end justify-between gap-3">
          <div>
            <p className="text-[10px] font-bold tracking-[0.18em] text-brand/70">
              OVERVIEW
            </p>
            <h2 className="mt-0.5 font-display text-[21px] font-semibold text-ink">
              学习概览
            </h2>
          </div>
          <Link
            href="/stats"
            className="inline-flex items-center gap-1 pb-1 text-[11px] font-semibold text-brand"
          >
            查看全部
            <Icon name="chevronRight" className="h-3.5 w-3.5" />
          </Link>
        </div>

        <div className="grid grid-cols-3 divide-x divide-line rounded-[24px] border border-line bg-surface px-2 py-4 shadow-card">
          <div className="px-2">
            <p className="text-[10px] font-medium text-muted">课程完成率</p>
            <p className="mt-1.5 font-display text-[21px] font-semibold leading-none text-ink">
              {Math.round(stats.completionRate)}
              <span className="ml-0.5 text-xs font-normal text-muted">%</span>
            </p>
          </div>
          <div className="px-2">
            <p className="text-[10px] font-medium text-muted">累计学习</p>
            <p className="mt-1.5 font-display text-[19px] font-semibold leading-none text-ink">
              {formatStudyTimeCompact(stats.totalStudySeconds)}
            </p>
          </div>
          <div className="px-2">
            <p className="text-[10px] font-medium text-muted">测验均分</p>
            <p className="mt-1.5 font-display text-[21px] font-semibold leading-none text-ink">
              {stats.averageScore === null ? "—" : formatScore(stats.averageScore)}
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
