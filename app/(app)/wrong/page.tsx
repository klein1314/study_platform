"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

import { EmptyState } from "@/components/EmptyState";
import { Icon } from "@/components/Icon";
import { LoadingState } from "@/components/LoadingState";
import { PageHeader } from "@/components/PageHeader";
import { Badge, ErrorNotice, buttonClassName } from "@/components/ui";
import { apiGet, errorMessage } from "@/lib/client/api";
import {
  QUESTION_TYPE_LABELS,
  formatAnswerText,
  formatDateTime,
  formatResponseText,
} from "@/lib/client/format";

import type { WrongAnswerAggregate } from "@/types/api";

export default function WrongPage() {
  const [items, setItems] = useState<WrongAnswerAggregate[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await apiGet<{ wrongAnswers: WrongAnswerAggregate[] }>(
        "/api/wrong-answers",
      );
      setItems(response.wrongAnswers ?? []);
    } catch (loadError) {
      setError(errorMessage(loadError));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const totalWrong = items.reduce((sum, item) => sum + item.wrongCount, 0);

  return (
    <div>
      <PageHeader
        backHref="/home"
        backLabel="回到今日"
        kicker="WRONG ANSWERS"
        title="错题本"
        subtitle="按出错次数聚合，把反复出错的地方变成下一次做对的线索。"
      />

      {loading ? (
        <LoadingState label="正在整理错题…" />
      ) : error ? (
        <ErrorNotice message={error} onRetry={() => void load()} />
      ) : items.length === 0 ? (
        <EmptyState
          icon="target"
          title="错题本还是空的"
          description="做完测验后，答错的题目会自动按出错次数收进这里。"
          action={
            <Link
              href="/quizzes"
              className={buttonClassName({ size: "sm" })}
            >
              <Icon name="listChecks" className="h-4 w-4" />
              去做一套测验
            </Link>
          }
        />
      ) : (
        <>
          <div className="mb-4 flex flex-wrap items-center gap-2">
            <Badge tone="danger">共 {items.length} 道错题</Badge>
            <Badge tone="neutral">累计做错 {totalWrong} 次</Badge>
          </div>

          <div className="space-y-3">
            {items.map((item) => {
              const source = [item.courseTitle, item.lessonTitle, item.quizTitle]
                .filter(Boolean)
                .join(" · ");

              return (
                <article
                  key={item.questionId}
                  className="rounded-[24px] border border-line bg-surface p-4 shadow-card"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge tone="danger">错 {item.wrongCount} 次</Badge>
                      <Badge tone="neutral">{QUESTION_TYPE_LABELS[item.type]}</Badge>
                    </div>
                    <span className="shrink-0 font-display text-[22px] font-semibold leading-none text-danger/80">
                      ×{item.wrongCount}
                    </span>
                  </div>

                  <p className="mt-3 whitespace-pre-wrap text-[14px] font-semibold leading-7 text-ink">
                    {item.prompt}
                  </p>

                  {source ? (
                    <p className="mt-1.5 text-[10.5px] leading-relaxed text-muted">
                      {source}
                    </p>
                  ) : null}

                  <details className="mt-3 rounded-2xl border border-line bg-paper/40">
                    <summary className="flex cursor-pointer list-none items-center justify-between gap-2 px-3.5 py-3 text-[11.5px] font-semibold text-brand [&::-webkit-details-marker]:hidden">
                      查看答案与解析
                      <Icon name="chevronDown" className="h-4 w-4" />
                    </summary>
                    <div className="space-y-2.5 border-t border-line px-3.5 py-3 text-[13px] leading-relaxed">
                      <p>
                        <span className="mr-2 text-[10px] font-bold tracking-wider text-muted">
                          最近一次你的答案
                        </span>
                        <span className="font-semibold text-danger">
                          {formatResponseText(item.type, item.options, item.lastResponse)}
                        </span>
                      </p>
                      <p>
                        <span className="mr-2 text-[10px] font-bold tracking-wider text-muted">
                          {item.type === "short" ? "参考要点" : "正确答案"}
                        </span>
                        <span className="font-semibold text-brand">
                          {formatAnswerText(item.type, item.options, item.answer)}
                        </span>
                      </p>
                      {item.explanation ? (
                        <div className="rounded-xl border border-dashed border-line px-3 py-2.5">
                          <p className="mb-1 text-[10px] font-bold tracking-wider text-muted">
                            解析
                          </p>
                          <p className="whitespace-pre-wrap text-ink-soft">
                            {item.explanation}
                          </p>
                        </div>
                      ) : null}
                    </div>
                  </details>

                  <div className="mt-3 flex items-center justify-between gap-3">
                    <span className="text-[10px] text-muted">
                      最近出错 · {formatDateTime(item.lastWrongAt)}
                    </span>
                    <Link
                      href={`/quiz/${item.quizId}`}
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-brand"
                    >
                      再做一次
                      <Icon name="arrowRight" className="h-3.5 w-3.5" />
                    </Link>
                  </div>
                </article>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}
