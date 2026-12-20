"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useState, type FormEvent } from "react";

import { useConfirm } from "@/components/ConfirmDialog";
import { Icon } from "@/components/Icon";
import { LoadingState } from "@/components/LoadingState";
import { PageHeader } from "@/components/PageHeader";
import { QuizReview } from "@/components/QuizReview";
import { useToast } from "@/components/ToastProvider";
import {
  Badge,
  Button,
  ErrorNotice,
  SectionCard,
  buttonClassName,
  inputClass,
  textareaClass,
} from "@/components/ui";
import {
  apiGet,
  apiPatch,
  apiPost,
  errorMessage,
} from "@/lib/client/api";
import {
  ATTEMPT_STATUS_LABELS,
  QUESTION_TYPE_LABELS,
  cn,
  formatAnswerText,
  formatDateTime,
  formatScore,
} from "@/lib/client/format";

import type { AttemptReview, QuizReviewItem, SanitizedQuestion } from "@/types/api";
import type {
  Attempt,
  Question,
  QuestionType,
  Quiz,
} from "@/types/db";

interface LoadedQuestion extends SanitizedQuestion {
  answer?: Question["answer"];
  explanation?: string;
}

interface QuizGetResponse {
  quiz: Quiz;
  lessonTitle: string | null;
  courseTitle: string | null;
  questions: LoadedQuestion[];
  latestAttempt: Attempt | null;
}

interface AttemptStartResponse {
  attempt: Attempt;
  questions: SanitizedQuestion[];
}

interface AttemptsGetResponse {
  attempt: Attempt | null;
  results: QuizReviewItem[];
}

type AnswerValue = number | number[] | string | undefined;
type Step = "overview" | "answering" | "result";

function isAnswerComplete(question: LoadedQuestion, value: AnswerValue): boolean {
  if (question.type === "single") {
    return typeof value === "number";
  }
  if (question.type === "multiple") {
    return Array.isArray(value) && value.length > 0;
  }
  return typeof value === "string" && value.trim() !== "";
}

function correctIndexesForPreview(question: LoadedQuestion): Set<number> {
  if (!question.answer) return new Set();
  if (question.type === "single" && "index" in question.answer) {
    return new Set([question.answer.index]);
  }
  if (question.type === "multiple" && "indexes" in question.answer) {
    return new Set(question.answer.indexes);
  }
  return new Set();
}

function QuestionTypeBadge({ type }: { type: QuestionType }) {
  return <Badge tone="neutral">{QUESTION_TYPE_LABELS[type]}</Badge>;
}

function DraftQuestionPreview({
  question,
  index,
}: {
  question: LoadedQuestion;
  index: number;
}) {
  const correct = correctIndexesForPreview(question);
  const isChoice = question.type === "single" || question.type === "multiple";

  return (
    <article className="rounded-[22px] border border-line bg-surface p-4 shadow-card">
      <div className="flex items-center gap-2">
        <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-paper text-[11px] font-bold text-ink-soft">
          {index + 1}
        </span>
        <QuestionTypeBadge type={question.type} />
      </div>
      <p className="mt-3 whitespace-pre-wrap text-[15px] font-semibold leading-7 text-ink">
        {question.prompt}
      </p>

      {isChoice ? (
        <ul className="mt-4 space-y-2">
          {question.options.map((option, optionIndex) => {
            const isCorrect = correct.has(optionIndex);
            return (
              <li
                key={`${question.id}-${optionIndex}`}
                className={cn(
                  "flex items-start gap-2.5 rounded-2xl border px-3 py-2.5 text-[13px] leading-relaxed",
                  isCorrect
                    ? "border-brand/20 bg-brand-soft/70 text-ink"
                    : "border-line bg-paper/40 text-ink-soft",
                )}
              >
                <span className="mt-[1px] inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-white/80 text-[10px] font-bold text-ink-soft">
                  {String.fromCharCode(65 + optionIndex)}
                </span>
                <span className="min-w-0 flex-1">{option}</span>
                {isCorrect ? (
                  <span className="shrink-0 text-[10px] font-bold text-brand">正确</span>
                ) : null}
              </li>
            );
          })}
        </ul>
      ) : null}

      <div className="mt-3 rounded-2xl bg-paper/60 px-3.5 py-3 text-[13px] leading-relaxed text-ink-soft">
        <span className="mr-2 text-[10px] font-bold tracking-wider text-muted">
          {question.type === "short" ? "参考要点" : "正确答案"}
        </span>
        <span className="font-semibold text-brand">
          {formatAnswerText(question.type, question.options, question.answer)}
        </span>
      </div>

      {question.explanation ? (
        <div className="mt-3 rounded-2xl border border-dashed border-line px-3.5 py-3 text-[13px] leading-relaxed text-ink-soft">
          <p className="mb-1 text-[10px] font-bold tracking-wider text-muted">解析</p>
          <p className="whitespace-pre-wrap">{question.explanation}</p>
        </div>
      ) : null}
    </article>
  );
}

export default function QuizPage() {
  const params = useParams<{ id: string }>();
  const quizId = params.id;
  const toast = useToast();
  const confirm = useConfirm();

  const [data, setData] = useState<QuizGetResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [step, setStep] = useState<Step>("overview");

  const [questions, setQuestions] = useState<LoadedQuestion[]>([]);
  const [answers, setAnswers] = useState<Record<string, AnswerValue>>({});
  const [attemptId, setAttemptId] = useState<string | null>(null);
  const [review, setReview] = useState<AttemptReview | null>(null);

  const [starting, setStarting] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [reviewLoading, setReviewLoading] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await apiGet<QuizGetResponse>(`/api/quizzes/${quizId}`);
      setData(response);
      setStep("overview");
      setQuestions([]);
      setAnswers({});
      setAttemptId(null);
      setReview(null);
    } catch (loadError) {
      setError(errorMessage(loadError));
    } finally {
      setLoading(false);
    }
  }, [quizId]);

  useEffect(() => {
    void load();
  }, [load]);

  async function startAttempt() {
    if (!data || starting) return;

    setStarting(true);
    try {
      let quiz = data.quiz;
      if (quiz.status === "draft") {
        const patched = await apiPatch<{ quiz: Quiz }>(`/api/quizzes/${quizId}`, {
          status: "ready",
        });
        quiz = patched.quiz;
        setData((current) => (current ? { ...current, quiz } : current));
      }

      const response = await apiPost<AttemptStartResponse>(
        `/api/quizzes/${quizId}/attempts`,
      );
      setAttemptId(response.attempt.id);
      setQuestions(response.questions);
      setAnswers({});
      setReview(null);
      setStep("answering");
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (startError) {
      toast(errorMessage(startError), "error");
    } finally {
      setStarting(false);
    }
  }

  async function viewLatestReview() {
    if (reviewLoading) return;
    setReviewLoading(true);
    try {
      const response = await apiGet<AttemptsGetResponse>(
        `/api/quizzes/${quizId}/attempts`,
      );
      if (!response.attempt) {
        toast("还没有可以查看的作答记录", "info");
        return;
      }
      setReview({ attempt: response.attempt, results: response.results });
      setData((current) =>
        current ? { ...current, latestAttempt: response.attempt } : current,
      );
      setStep("result");
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (reviewError) {
      toast(errorMessage(reviewError), "error");
    } finally {
      setReviewLoading(false);
    }
  }

  function setSingleAnswer(questionId: string, optionIndex: number) {
    setAnswers((current) => ({ ...current, [questionId]: optionIndex }));
  }

  function toggleMultipleAnswer(questionId: string, optionIndex: number) {
    setAnswers((current) => {
      const existing = Array.isArray(current[questionId])
        ? [...(current[questionId] as number[])]
        : [];
      const next = existing.includes(optionIndex)
        ? existing.filter((value) => value !== optionIndex)
        : [...existing, optionIndex].sort((a, b) => a - b);
      return { ...current, [questionId]: next };
    });
  }

  function setTextAnswer(questionId: string, value: string) {
    setAnswers((current) => ({ ...current, [questionId]: value }));
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!attemptId || submitting) return;

    const unanswered = questions.filter(
      (question) => !isAnswerComplete(question, answers[question.id]),
    ).length;

    if (unanswered > 0) {
      const ok = await confirm({
        title: "还有题目未作答",
        message: `还有 ${unanswered} 道题没有作答，未作答的题目会按错误计入。确定现在提交吗？`,
        confirmText: "仍然提交",
        tone: "primary",
      });
      if (!ok) return;
    }

    setSubmitting(true);
    try {
      const payload = questions.map((question) => {
        const value = answers[question.id];
        let response: unknown = null;

        if (question.type === "single") {
          response = typeof value === "number" ? value : null;
        } else if (question.type === "multiple") {
          response = Array.isArray(value) ? value : [];
        } else {
          response = typeof value === "string" ? value : null;
        }

        return { questionId: question.id, response };
      });

      const result = await apiPost<AttemptReview>(
        `/api/attempts/${attemptId}/submit`,
        { answers: payload },
      );

      setReview(result);
      setData((current) =>
        current ? { ...current, latestAttempt: result.attempt } : current,
      );
      setStep("result");
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (submitError) {
      toast(errorMessage(submitError), "error");
    } finally {
      setSubmitting(false);
    }
  }

  async function retake() {
    setReview(null);
    setStep("overview");
    await startAttempt();
  }

  if (loading) {
    return <LoadingState label="正在加载测验…" className="min-h-[65dvh]" />;
  }

  if (error || !data) {
    return (
      <div>
        <PageHeader
          backHref="/quizzes"
          backLabel="全部测验"
          title="测验"
          subtitle="暂时无法加载这份测验。"
        />
        <ErrorNotice message={error ?? "测验不存在"} onRetry={() => void load()} />
      </div>
    );
  }

  const quiz = data.quiz;
  const isDraft = quiz.status === "draft";
  const metaText =
    [data.courseTitle, data.lessonTitle].filter(Boolean).join(" · ") ||
    "未关联课时";
  const answeredCount = questions.filter((question) =>
    isAnswerComplete(question, answers[question.id]),
  ).length;

  return (
    <div>
      <PageHeader
        backHref="/quizzes"
        backLabel="全部测验"
        kicker="QUIZ"
        title={quiz.title}
        subtitle={metaText}
        action={
          <Badge tone={isDraft ? "gold" : "brand"}>
            {isDraft ? "草稿 · 待确认" : "可答题"}
          </Badge>
        }
      />

      {step === "overview" && isDraft ? (
        <div className="space-y-3.5">
          <SectionCard>
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[14px] bg-gold-soft text-[#946817]">
                <Icon name="sparkles" className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <h2 className="font-display text-[18px] font-semibold text-ink">
                  AI 草稿，等你确认
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-muted">
                  这是 AI 根据课时内容生成的题目。确认题目和答案无误后，再开始答题；
                  确认后题目将不再显示答案。
                </p>
              </div>
            </div>
            <div className="mt-4 flex gap-2.5">
              <Button full loading={starting} onClick={() => void startAttempt()}>
                <Icon name="checkCircle" className="h-4 w-4" />
                确认题目，开始答题
              </Button>
            </div>
          </SectionCard>

          {data.questions.length === 0 ? (
            <ErrorNotice message="这份草稿里没有题目，请删除后重新生成。" />
          ) : (
            <div className="space-y-3.5">
              {data.questions.map((question, index) => (
                <DraftQuestionPreview
                  key={question.id}
                  question={question}
                  index={index}
                />
              ))}
            </div>
          )}
        </div>
      ) : null}

      {step === "overview" && !isDraft ? (
        <div className="space-y-4">
          <SectionCard>
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[10px] font-bold tracking-[0.16em] text-brand/70">
                  READY TO TEST
                </p>
                <h2 className="mt-1 font-display text-[20px] font-semibold text-ink">
                  开始一次自测
                </h2>
                <p className="mt-1.5 text-xs leading-relaxed text-muted">
                  共 {data.questions.length} 道题，提交后会立即自动判分并显示解析。
                </p>
              </div>
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[16px] bg-brand-soft text-brand">
                <Icon name="listChecks" className="h-[22px] w-[22px]" />
              </div>
            </div>
            <div className="mt-4">
              <Button full loading={starting} onClick={() => void startAttempt()}>
                <Icon name="play" className="h-4 w-4" />
                {data.latestAttempt ? "再测一次" : "开始答题"}
              </Button>
            </div>
          </SectionCard>

          {data.latestAttempt ? (
            <SectionCard>
              <div className="flex items-end justify-between gap-3">
                <div>
                  <p className="text-[10px] font-bold tracking-[0.16em] text-muted">
                    上次成绩
                  </p>
                  <p className="mt-1 font-display text-[30px] font-semibold leading-none text-ink">
                    {formatScore(data.latestAttempt.score)}
                  </p>
                  <p className="mt-2 text-[11px] text-muted">
                    {ATTEMPT_STATUS_LABELS[data.latestAttempt.status]}
                    {data.latestAttempt.submitted_at
                      ? ` · ${formatDateTime(data.latestAttempt.submitted_at)}`
                      : ""}
                  </p>
                </div>
                <Button
                  variant="soft"
                  size="sm"
                  loading={reviewLoading}
                  onClick={() => void viewLatestReview()}
                >
                  查看解析
                </Button>
              </div>
            </SectionCard>
          ) : (
            <p className="px-1 text-center text-[11px] leading-relaxed text-muted">
              还没有作答记录。准备好后，点击上方按钮开始。
            </p>
          )}
        </div>
      ) : null}

      {step === "answering" ? (
        <form onSubmit={handleSubmit} className="space-y-4">
          <SectionCard className="flex items-center gap-3">
            <div className="flex-1">
              <p className="text-xs font-semibold text-ink">
                已完成 {answeredCount} / {questions.length} 题
              </p>
              <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-paper-deep">
                <div
                  className="h-full rounded-full bg-brand transition-[width] duration-300"
                  style={{
                    width: `${questions.length > 0 ? (answeredCount / questions.length) * 100 : 0}%`,
                  }}
                />
              </div>
            </div>
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-soft text-brand">
              <Icon name="timer" className="h-[18px] w-[18px]" />
            </span>
          </SectionCard>

          {questions.map((question, index) => {
            const value = answers[question.id];
            return (
              <article
                key={question.id}
                className="rounded-[22px] border border-line bg-surface p-4 shadow-card"
              >
                <div className="flex items-center gap-2">
                  <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-brand-soft text-[11px] font-bold text-brand">
                    {index + 1}
                  </span>
                  <QuestionTypeBadge type={question.type} />
                </div>
                <p className="mt-3 whitespace-pre-wrap text-[15px] font-semibold leading-7 text-ink">
                  {question.prompt}
                </p>

                {question.type === "single" ? (
                  <div className="mt-4 space-y-2">
                    {question.options.map((option, optionIndex) => {
                      const selected = value === optionIndex;
                      return (
                        <label
                          key={`${question.id}-${optionIndex}`}
                          className={cn(
                            "flex cursor-pointer items-start gap-3 rounded-2xl border px-3 py-2.5 transition",
                            selected
                              ? "border-brand/30 bg-brand-soft/60"
                              : "border-line bg-paper/40 hover:bg-paper/70",
                          )}
                        >
                          <input
                            type="radio"
                            name={`question-${question.id}`}
                            checked={selected}
                            onChange={() => setSingleAnswer(question.id, optionIndex)}
                            className="peer sr-only"
                          />
                          <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-[#c8d1ca] bg-white text-transparent transition peer-checked:border-brand peer-checked:bg-brand peer-checked:text-white peer-focus-visible:ring-4 peer-focus-visible:ring-brand/20">
                            <Icon name="check" className="h-3 w-3" strokeWidth={2.5} />
                          </span>
                          <span className="min-w-0 flex-1 text-[13px] leading-relaxed text-ink-soft">
                            {option}
                          </span>
                        </label>
                      );
                    })}
                  </div>
                ) : null}

                {question.type === "multiple" ? (
                  <div className="mt-4 space-y-2">
                    {question.options.map((option, optionIndex) => {
                      const selected =
                        Array.isArray(value) && value.includes(optionIndex);
                      return (
                        <label
                          key={`${question.id}-${optionIndex}`}
                          className={cn(
                            "flex cursor-pointer items-start gap-3 rounded-2xl border px-3 py-2.5 transition",
                            selected
                              ? "border-brand/30 bg-brand-soft/60"
                              : "border-line bg-paper/40 hover:bg-paper/70",
                          )}
                        >
                          <input
                            type="checkbox"
                            checked={selected}
                            onChange={() =>
                              toggleMultipleAnswer(question.id, optionIndex)
                            }
                            className="peer sr-only"
                          />
                          <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border border-[#c8d1ca] bg-white text-transparent transition peer-checked:border-brand peer-checked:bg-brand peer-checked:text-white peer-focus-visible:ring-4 peer-focus-visible:ring-brand/20">
                            <Icon name="check" className="h-3 w-3" strokeWidth={2.5} />
                          </span>
                          <span className="min-w-0 flex-1 text-[13px] leading-relaxed text-ink-soft">
                            {option}
                          </span>
                        </label>
                      );
                    })}
                  </div>
                ) : null}

                {question.type === "blank" ? (
                  <div className="mt-4">
                    <label className="sr-only" htmlFor={`answer-${question.id}`}>
                      填写答案
                    </label>
                    <input
                      id={`answer-${question.id}`}
                      className={inputClass}
                      value={typeof value === "string" ? value : ""}
                      onChange={(event) =>
                        setTextAnswer(question.id, event.target.value)
                      }
                      placeholder="填写答案"
                      autoComplete="off"
                    />
                  </div>
                ) : null}

                {question.type === "short" ? (
                  <div className="mt-4">
                    <label className="sr-only" htmlFor={`answer-${question.id}`}>
                      简答内容
                    </label>
                    <textarea
                      id={`answer-${question.id}`}
                      className={textareaClass}
                      value={typeof value === "string" ? value : ""}
                      onChange={(event) =>
                        setTextAnswer(question.id, event.target.value)
                      }
                      placeholder="写出你的思路或答案，简答题不会自动判分"
                    />
                  </div>
                ) : null}
              </article>
            );
          })}

          <div className="pt-1">
            <Button type="submit" full loading={submitting}>
              <Icon name="send" className="h-4 w-4" />
              提交答案并查看解析
            </Button>
            <p className="mt-3 text-center text-[10px] leading-relaxed text-muted">
              简答题不自动判分；其余题目提交后会自动判分。
            </p>
          </div>
        </form>
      ) : null}

      {step === "result" && review ? (
        <div className="space-y-4">
          <SectionCard className="text-center">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-[20px] bg-brand-soft text-brand">
              <Icon name="award" className="h-7 w-7" />
            </div>
            <p className="mt-3 text-[10px] font-bold tracking-[0.18em] text-muted">
              本次得分
            </p>
            <p className="mt-1 font-display text-[42px] font-semibold leading-none text-ink">
              {formatScore(review.attempt.score)}
            </p>
            <p className="mt-3 text-[11px] leading-relaxed text-muted">
              {review.attempt.status === "submitted"
                ? "这套题包含简答题，自动分数只统计可自动判分的题目。"
                : "已自动判分。"}
            </p>
          </SectionCard>

          <QuizReview results={review.results} />

          <div className="flex gap-2.5 pb-2">
            <Link
              href="/quizzes"
              className={buttonClassName({ variant: "ghost", full: true })}
            >
              返回测验列表
            </Link>
            <Button full loading={starting} onClick={() => void retake()}>
              <Icon name="refresh" className="h-4 w-4" />
              再测一次
            </Button>
          </div>
        </div>
      ) : null}

      {step === "result" && !review ? (
        <ErrorNotice message="没有找到作答结果，请返回测验列表重试。" />
      ) : null}
    </div>
  );
}
