"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

import { Icon, type IconName } from "@/components/Icon";
import { LoadingState } from "@/components/LoadingState";
import { PageHeader } from "@/components/PageHeader";
import { ErrorNotice, SectionCard, buttonClassName } from "@/components/ui";
import { apiGet, errorMessage } from "@/lib/client/api";
import { formatScore, formatStudyTimeCompact } from "@/lib/client/format";

import type { StatsSummary } from "@/types/api";

interface Metric {
  label: string;
  value: string;
  icon: IconName;
  iconClassName: string;
}

export default function StatsPage() {
  const [stats, setStats] = useState<StatsSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await apiGet<{ stats: StatsSummary }>("/api/stats");
      setStats(response.stats);
    } catch (loadError) {
      setError(errorMessage(loadError));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  if (loading) {
    return <LoadingState label="正在计算学习数据…" className="min-h-[65dvh]" />;
  }

  if (error || !stats) {
    return (
      <div>
        <PageHeader
          backHref="/home"
          backLabel="回到今日"
          title="学习统计"
          subtitle="暂时无法加载学习数据。"
        />
        <ErrorNotice message={error ?? "统计数据不存在"} onRetry={() => void load()} />
      </div>
    );
  }

  const metrics: Metric[] = [
    {
      label: "课时总数",
      value: `${stats.totalLessons} 个`,
      icon: "bookOpen",
      iconClassName: "bg-brand-soft text-brand",
    },
    {
      label: "学习时长",
      value: formatStudyTimeCompact(stats.totalStudySeconds),
      icon: "clock",
      iconClassName: "bg-accent-soft text-accent-deep",
    },
    {
      label: "测验次数",
      value: `${stats.quizAttempts} 次`,
      icon: "listChecks",
      iconClassName: "bg-gold-soft text-[#946817]",
    },
    {
      label: "平均分",
      value: formatScore(stats.averageScore),
      icon: "award",
      iconClassName: "bg-danger-soft text-danger",
    },
  ];

  const completion = Math.min(100, Math.max(0, stats.completionRate));

  return (
    <div>
      <PageHeader
        backHref="/home"
        backLabel="回到今日"
        kicker="STATS"
        title="学习统计"
        subtitle="看见自己的进度，也看见已经坚持下来的时间。"
      />

      <SectionCard variant="plain" className="relative overflow-hidden bg-[#143f35] text-white shadow-lift">
        <div className="pointer-events-none absolute -right-14 -top-16 h-48 w-48 rounded-full bg-accent/70 blur-3xl" />
        <div className="relative">
          <p className="text-[10px] font-bold tracking-[0.18em] text-white/50">
            COMPLETION
          </p>
          <p className="mt-2 font-display text-[54px] font-semibold leading-none">
            {Math.round(stats.completionRate)}
            <span className="ml-1 text-xl font-normal text-white/50">%</span>
          </p>
          <p className="mt-3 text-xs text-white/65">
            已完成 {stats.completedLessons} / 共 {stats.totalLessons} 个课时
          </p>
          <div className="mt-4 h-2 overflow-hidden rounded-full bg-white/10">
            <div
              className="h-full rounded-full bg-accent transition-[width] duration-700"
              style={{ width: `${completion}%` }}
            />
          </div>
        </div>
      </SectionCard>

      <div className="mt-3 grid grid-cols-2 gap-3">
        {metrics.map((metric) => (
          <div
            key={metric.label}
            className="rounded-[24px] border border-line bg-surface p-4 shadow-card"
          >
            <div className="flex items-center gap-2">
              <span
                className={`flex h-8 w-8 items-center justify-center rounded-[12px] ${metric.iconClassName}`}
              >
                <Icon name={metric.icon} className="h-4 w-4" />
              </span>
              <span className="text-[10.5px] font-medium text-muted">
                {metric.label}
              </span>
            </div>
            <p className="mt-3 break-words font-display text-[22px] font-semibold leading-tight text-ink">
              {metric.value}
            </p>
          </div>
        ))}
      </div>

      <div className="mt-5 flex flex-wrap justify-center gap-2.5">
        <Link
          href="/courses"
          className={buttonClassName({ variant: "soft", size: "sm" })}
        >
          <Icon name="bookOpen" className="h-4 w-4" />
          去课程页
        </Link>
        <Link
          href="/quizzes"
          className={buttonClassName({ variant: "ghost", size: "sm" })}
        >
          <Icon name="listChecks" className="h-4 w-4" />
          查看测验
        </Link>
      </div>

      <p className="mt-5 text-center text-[10px] leading-relaxed text-muted">
        平均分只统计有自动判分成绩的已提交测验。
      </p>
    </div>
  );
}
