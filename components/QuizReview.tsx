import type { QuizReviewItem } from "@/types/api";

import { Badge } from "@/components/ui";
import {
  QUESTION_TYPE_LABELS,
  cn,
  formatAnswerText,
  formatResponseText,
} from "@/lib/client/format";

function readRecord(value: unknown): Record<string, unknown> | null {
  return typeof value === "object" && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function correctIndexes(item: QuizReviewItem): Set<number> {
  if (item.type === "single" && "index" in item.answer) {
    return new Set([item.answer.index]);
  }
  if (item.type === "multiple" && "indexes" in item.answer) {
    return new Set(item.answer.indexes);
  }
  return new Set();
}

function selectedIndexes(item: QuizReviewItem): Set<number> {
  if (item.type === "single") {
    if (typeof item.response === "number") {
      return new Set([item.response]);
    }
    const record = readRecord(item.response);
    if (record && typeof record.index === "number") {
      return new Set([record.index]);
    }
    return new Set();
  }

  if (item.type === "multiple") {
    if (Array.isArray(item.response)) {
      return new Set(
        item.response.filter((value): value is number => typeof value === "number"),
      );
    }
    const record = readRecord(item.response);
    if (record && Array.isArray(record.indexes)) {
      return new Set(
        record.indexes.filter(
          (value): value is number => typeof value === "number",
        ),
      );
    }
  }

  return new Set();
}

export function QuizReview({ results }: { results: QuizReviewItem[] }) {
  return (
    <div className="space-y-3.5">
      {results.map((item, index) => {
        const correct = correctIndexes(item);
        const selected = selectedIndexes(item);
        const isChoice = item.type === "single" || item.type === "multiple";
        const statusTone =
          item.isCorrect === true
            ? "brand"
            : item.isCorrect === false
              ? "danger"
              : "gold";
        const statusText =
          item.isCorrect === true
            ? "回答正确"
            : item.isCorrect === false
              ? "回答有误"
              : "简答 · 待自评";

        return (
          <article
            key={item.questionId}
            className="rounded-[22px] border border-line bg-surface p-4 shadow-card"
          >
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-brand-soft text-[11px] font-bold text-brand">
                {index + 1}
              </span>
              <Badge tone="neutral">{QUESTION_TYPE_LABELS[item.type]}</Badge>
              <Badge tone={statusTone}>{statusText}</Badge>
            </div>

            <p className="mt-3 whitespace-pre-wrap text-[15px] font-semibold leading-7 text-ink">
              {item.prompt}
            </p>

            {isChoice ? (
              <ul className="mt-4 space-y-2">
                {item.options.map((option, optionIndex) => {
                  const isCorrectOption = correct.has(optionIndex);
                  const isSelected = selected.has(optionIndex);
                  const isWrongSelected = isSelected && !isCorrectOption;

                  return (
                    <li
                      key={`${item.questionId}-${optionIndex}`}
                      className={cn(
                        "flex items-start gap-2.5 rounded-2xl border px-3 py-2.5 text-[13px] leading-relaxed",
                        isWrongSelected
                          ? "border-danger/20 bg-danger-soft text-danger"
                          : isCorrectOption
                            ? "border-brand/20 bg-brand-soft/70 text-ink"
                            : "border-line bg-paper/50 text-ink-soft",
                      )}
                    >
                      <span className="mt-[1px] inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-white/80 text-[10px] font-bold text-ink-soft">
                        {String.fromCharCode(65 + optionIndex)}
                      </span>
                      <span className="min-w-0 flex-1">{option}</span>
                      {isCorrectOption ? (
                        <span className="shrink-0 text-[10px] font-bold text-brand">
                          正确
                        </span>
                      ) : isSelected ? (
                        <span className="shrink-0 text-[10px] font-bold text-danger">
                          你的选择
                        </span>
                      ) : null}
                    </li>
                  );
                })}
              </ul>
            ) : null}

            <div className="mt-4 space-y-2 rounded-2xl bg-paper/60 p-3.5 text-[13px] leading-relaxed">
              <p>
                <span className="mr-2 text-[10px] font-bold tracking-wider text-muted">
                  你的答案
                </span>
                <span
                  className={cn(
                    "font-semibold",
                    item.isCorrect === false ? "text-danger" : "text-ink-soft",
                  )}
                >
                  {formatResponseText(item.type, item.options, item.response)}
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
            </div>

            {item.explanation ? (
              <div className="mt-3 rounded-2xl border border-dashed border-line px-3.5 py-3 text-[13px] leading-relaxed text-ink-soft">
                <p className="mb-1 text-[10px] font-bold tracking-wider text-muted">
                  解析
                </p>
                <p className="whitespace-pre-wrap">{item.explanation}</p>
              </div>
            ) : null}
          </article>
        );
      })}
    </div>
  );
}
