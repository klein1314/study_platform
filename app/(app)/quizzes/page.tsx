"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

import { EmptyState } from "@/components/EmptyState";
import { Icon } from "@/components/Icon";
import { LoadingState } from "@/components/LoadingState";
import { PageHeader } from "@/components/PageHeader";
import { Badge, ErrorNotice, buttonClassName } from "@/components/ui";
import { apiGet, errorMessage } from "@/lib/client/api";
import { formatDateTime, formatScore } from "@/lib/client/format";

import type { QuizListItem } from "@/types/api";

export default function QuizzesPage() {
  const [quizzes, setQuizzes] = useState<QuizListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await apiGet<{ quizzes: QuizListItem[] }>("/api/quizzes");
      setQuizzes(response.quizzes ?? []);
    } catch (loadError) {
      setError(errorMessage(loadError));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <div>
      <PageHeader
        backHref="/home"
        backLabel="回到今日"
        kicker="QUIZZES"
        title="测验"
        subtitle="让 AI 根据课时内容出题，用测验找到还没掌握的地方。"
      />

      {loading ? (
        <LoadingState label="正在加载测验…" />
      ) : error ? (
        <ErrorNotice message={error} onRetry={() => void load()} />
      ) : quizzes.length === 0 ? (
        <EmptyState
          icon="listChecks"
          title="还没有测验"
          description="进入一个课时页，点击「AI 出题」生成一份测验草稿。"
          action={
            <Link
              href="/courses"
              className={buttonClassName({ size: "sm" })}
            >
              <Icon name="bookOpen" className="h-4 w-4" />
              去课程页
            </Link>
          }
        />
      ) : (
        <div className="space-y-3">
          {quizzes.map((quiz) => {
            const isDraft = quiz.status === "draft";
            return (
              <Link
                key={quiz.id}
                href={`/quiz/${quiz.id}`}
                className="group block rounded-[24px] border border-line bg-surface p-4 shadow-card transition duration-200 active:scale-[0.99]"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge tone={isDraft ? "gold" : "brand"}>
                        {isDraft ? "草稿 · 待确认" : "可答题"}
                      </Badge>
                      {quiz.attemptCount > 0 ? (
                        <span className="text-[10px] text-muted">
                          已测 {quiz.attemptCount} 次
                        </span>
                      ) : null}
                    </div>
                    <h2 className="mt-2 break-words font-display text-[18px] font-semibold leading-snug text-ink">
                      {quiz.title}
                    </h2>
                    <p className="mt-1.5 text-[11px] leading-relaxed text-muted">
                      {[quiz.courseTitle, quiz.lessonTitle]
                        .filter(Boolean)
                        .join(" · ") || "未关联课时"}
                    </p>
                  </div>
                  <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-paper text-muted transition group-hover:bg-brand-soft group-hover:text-brand">
                    <Icon name="chevronRight" className="h-4 w-4" />
                  </span>
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3 text-[11px] text-muted">
                  <span>
                    {isDraft
                      ? "确认题目后即可开始答题"
                      : quiz.lastScore !== null
                        ? `最近得分 ${formatScore(quiz.lastScore)}`
                        : "还没有作答记录"}
                  </span>
                  {quiz.lastAttemptAt ? (
                    <span>{formatDateTime(quiz.lastAttemptAt)}</span>
                  ) : null}
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
