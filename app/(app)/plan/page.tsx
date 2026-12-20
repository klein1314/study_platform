"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";

import { useConfirm } from "@/components/ConfirmDialog";
import { EmptyState } from "@/components/EmptyState";
import { Icon } from "@/components/Icon";
import { LoadingState } from "@/components/LoadingState";
import { PageHeader } from "@/components/PageHeader";
import { useToast } from "@/components/ToastProvider";
import {
  Badge,
  Button,
  ErrorNotice,
  IconButton,
  SectionCard,
  inputClass,
  labelClass,
  textareaClass,
} from "@/components/ui";
import { apiDelete, apiGet, apiPatch, apiPost, errorMessage } from "@/lib/client/api";
import {
  cn,
  formatShortDate,
  todayLocalDate,
} from "@/lib/client/format";

import type { PlanWithTasks } from "@/types/api";
import type { StudyPlan, Task } from "@/types/db";

function groupLabel(date: string): string {
  const today = todayLocalDate();
  if (date === today) {
    return "今天";
  }

  const parsed = new Date(`${date}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) {
    return date;
  }
  const weekdays = ["日", "一", "二", "三", "四", "五", "六"];
  const suffix = date < today ? " · 已过期" : "";
  return `${formatShortDate(date)} · 周${weekdays[parsed.getDay()]}${suffix}`;
}

function daysForPlan(plan: PlanWithTasks): string {
  if (plan.start_date === plan.end_date) {
    return formatShortDate(plan.start_date);
  }
  return `${formatShortDate(plan.start_date)} - ${formatShortDate(plan.end_date)}`;
}

export default function PlanPage() {
  const toast = useToast();
  const confirm = useConfirm();

  const [plans, setPlans] = useState<PlanWithTasks[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [expandedIds, setExpandedIds] = useState<string[]>([]);
  const [togglingTaskId, setTogglingTaskId] = useState<string | null>(null);

  const [goal, setGoal] = useState("");
  const [days, setDays] = useState("7");
  const [dailyMinutes, setDailyMinutes] = useState("60");
  const [startDate, setStartDate] = useState("");
  const [generating, setGenerating] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await apiGet<{ plans: PlanWithTasks[] }>("/api/plans");
      const loaded = response.plans ?? [];
      setPlans(loaded);
      setExpandedIds((current) =>
        current.length > 0 ? current : loaded[0] ? [loaded[0].id] : [],
      );
    } catch (loadError) {
      setError(errorMessage(loadError));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (!startDate) {
      setStartDate(todayLocalDate());
    }
  }, [startDate]);

  async function handleGenerate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (generating) return;

    const cleanGoal = goal.trim();
    const numericDays = Number(days);
    const numericMinutes = Number(dailyMinutes);

    if (!cleanGoal) {
      toast("请先写下你的学习目标", "error");
      return;
    }
    if (!Number.isInteger(numericDays) || numericDays < 1 || numericDays > 30) {
      toast("计划天数需要在 1 到 30 天之间", "error");
      return;
    }
    if (
      !Number.isInteger(numericMinutes) ||
      numericMinutes < 15 ||
      numericMinutes > 720
    ) {
      toast("每日学习时长需要在 15 到 720 分钟之间", "error");
      return;
    }
    if (!startDate) {
      toast("请选择开始日期", "error");
      return;
    }

    setGenerating(true);
    try {
      const response = await apiPost<{ plan: StudyPlan; tasks: Task[] }>(
        "/api/ai/generate-plan",
        {
          goal: cleanGoal,
          days: numericDays,
          dailyMinutes: numericMinutes,
          startDate,
        },
      );

      const created: PlanWithTasks = { ...response.plan, tasks: response.tasks };
      setPlans((current) => [created, ...current]);
      setExpandedIds((current) =>
        current.includes(created.id) ? current : [created.id, ...current],
      );
      setGoal("");
      toast("学习计划已生成");
    } catch (generateError) {
      toast(errorMessage(generateError), "error");
    } finally {
      setGenerating(false);
    }
  }

  function toggleExpanded(planId: string) {
    setExpandedIds((current) =>
      current.includes(planId)
        ? current.filter((id) => id !== planId)
        : [...current, planId],
    );
  }

  async function toggleTask(planId: string, task: Task) {
    if (togglingTaskId) return;
    setTogglingTaskId(task.id);
    try {
      const response = await apiPatch<{ task: Task }>("/api/tasks", {
        id: task.id,
        completed: !task.completed,
      });
      setPlans((current) =>
        current.map((plan) =>
          plan.id === planId
            ? {
                ...plan,
                tasks: plan.tasks.map((item) =>
                  item.id === task.id ? response.task : item,
                ),
              }
            : plan,
        ),
      );
    } catch (toggleError) {
      toast(errorMessage(toggleError), "error");
    } finally {
      setTogglingTaskId(null);
    }
  }

  async function deletePlan(plan: PlanWithTasks) {
    const ok = await confirm({
      title: "删除这份计划？",
      message: `「${plan.title}」以及其中的 ${plan.tasks.length} 个每日任务都会被删除，无法撤销。`,
      confirmText: "删除计划",
    });
    if (!ok) return;

    try {
      await apiDelete(`/api/plans/${plan.id}`);
      setPlans((current) => current.filter((item) => item.id !== plan.id));
      toast("计划已删除");
    } catch (deleteError) {
      toast(errorMessage(deleteError), "error");
    }
  }

  return (
    <div>
      <PageHeader
        kicker="PLAN"
        title="学习计划"
        subtitle="写下目标，让 AI 帮你拆成每天可以完成的小任务。"
      />

      <SectionCard
        variant="plain"
        className="border border-line bg-[linear-gradient(145deg,#fffdf8,#f8f2e7)] shadow-card"
      >
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[14px] bg-accent-soft text-accent-deep">
            <Icon name="sparkles" className="h-5 w-5" />
          </div>
          <div>
            <h2 className="font-display text-[18px] font-semibold text-ink">
              让 AI 规划下一步
            </h2>
            <p className="mt-1 text-[11px] leading-relaxed text-muted">
              目标越具体，计划越容易执行。例如：两周内掌握极限的计算方法。
            </p>
          </div>
        </div>

        <form onSubmit={handleGenerate} className="mt-4 space-y-3.5">
          <label className="block">
            <span className={labelClass}>学习目标</span>
            <textarea
              name="goal"
              className={textareaClass}
              value={goal}
              onChange={(event) => setGoal(event.target.value)}
              placeholder="我想在……天内学会……"
              maxLength={1000}
              required
            />
          </label>

          <div className="grid grid-cols-2 gap-3">
            <label className="block">
              <span className={labelClass}>计划天数</span>
              <input
                type="number"
                className={inputClass}
                value={days}
                onChange={(event) => setDays(event.target.value)}
                min={1}
                max={30}
                step={1}
                required
                inputMode="numeric"
              />
            </label>
            <label className="block">
              <span className={labelClass}>每日学习（分钟）</span>
              <input
                type="number"
                className={inputClass}
                value={dailyMinutes}
                onChange={(event) => setDailyMinutes(event.target.value)}
                min={15}
                max={720}
                step={5}
                required
                inputMode="numeric"
              />
            </label>
          </div>

          <label className="block">
            <span className={labelClass}>开始日期</span>
            <input
              type="date"
              className={inputClass}
              value={startDate}
              onChange={(event) => setStartDate(event.target.value)}
              required
            />
          </label>

          <Button type="submit" full loading={generating} disabled={!startDate}>
            {generating ? (
              "AI 正在拆分每日任务…"
            ) : (
              <>
                <Icon name="sparkles" className="h-4 w-4" />
                生成学习计划
              </>
            )}
          </Button>
          <p className="text-center text-[10px] leading-relaxed text-muted">
            AI 会优先安排你已有的课时；生成后可逐项勾选完成。
          </p>
        </form>
      </SectionCard>

      <div className="mb-3 mt-6 flex items-end justify-between gap-3">
        <div>
          <p className="text-[10px] font-bold tracking-[0.18em] text-brand/70">
            MY PLANS
          </p>
          <h2 className="mt-0.5 font-display text-[21px] font-semibold text-ink">
            我的计划
          </h2>
        </div>
        {plans.length > 0 ? (
          <span className="pb-1 text-[11px] text-muted">{plans.length} 份</span>
        ) : null}
      </div>

      {loading ? (
        <LoadingState label="正在加载学习计划…" />
      ) : error ? (
        <ErrorNotice message={error} onRetry={() => void load()} />
      ) : plans.length === 0 ? (
        <EmptyState
          icon="calendar"
          title="还没有学习计划"
          description="在上方写下你的目标，AI 会把它们拆成每天可以完成的小任务。"
        />
      ) : (
        <div className="space-y-3">
          {plans.map((plan) => {
            const expanded = expandedIds.includes(plan.id);
            const completed = plan.tasks.filter((task) => task.completed).length;
            const total = plan.tasks.length;
            const progress = total > 0 ? Math.round((completed / total) * 100) : 0;

            const grouped = new Map<string, Task[]>();
            for (const task of plan.tasks) {
              const list = grouped.get(task.scheduled_date) ?? [];
              list.push(task);
              grouped.set(task.scheduled_date, list);
            }
            const groups = Array.from(grouped.entries()).sort(([a], [b]) =>
              a.localeCompare(b),
            );

            return (
              <article
                key={plan.id}
                className="overflow-hidden rounded-[24px] border border-line bg-surface shadow-card"
              >
                <div className="flex items-start gap-2 p-4">
                  <button
                    type="button"
                    onClick={() => toggleExpanded(plan.id)}
                    className="min-w-0 flex-1 text-left"
                    aria-expanded={expanded}
                  >
                    <div className="flex items-center gap-2">
                      <Badge tone="brand">AI 计划</Badge>
                      <span className="text-[10px] text-muted">
                        {daysForPlan(plan)}
                      </span>
                    </div>
                    <h3 className="mt-1.5 break-words font-display text-[18px] font-semibold leading-snug text-ink">
                      {plan.title}
                    </h3>
                    {plan.goal ? (
                      <p className="mt-1.5 line-clamp-2 text-[11px] leading-relaxed text-muted">
                        {plan.goal}
                      </p>
                    ) : null}
                  </button>
                  <div className="flex shrink-0 items-center gap-0.5">
                    <IconButton
                      icon="trash"
                      label={`删除计划：${plan.title}`}
                      tone="danger"
                      onClick={() => void deletePlan(plan)}
                    />
                    <button
                      type="button"
                      onClick={() => toggleExpanded(plan.id)}
                      aria-label={expanded ? "收起计划" : "展开计划"}
                      className="inline-flex h-9 w-9 items-center justify-center rounded-full text-muted transition hover:bg-paper-deep/80"
                    >
                      <Icon
                        name="chevronDown"
                        className={cn(
                          "h-[18px] w-[18px] transition-transform",
                          expanded && "rotate-180",
                        )}
                      />
                    </button>
                  </div>
                </div>

                <div className="px-4 pb-4">
                  <div className="flex items-center justify-between text-[10.5px] text-muted">
                    <span>
                      已完成 {completed} / {total} 项
                    </span>
                    <span className="font-semibold text-brand">{progress}%</span>
                  </div>
                  <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-paper-deep">
                    <div
                      className="h-full rounded-full bg-brand transition-[width] duration-500"
                      style={{ width: `${progress}%` }}
                    />
                  </div>
                </div>

                {expanded ? (
                  <div className="border-t border-line bg-paper/20">
                    {groups.length === 0 ? (
                      <p className="px-4 py-6 text-center text-xs text-muted">
                        这份计划还没有任务。
                      </p>
                    ) : (
                      groups.map(([date, tasks]) => (
                        <div
                          key={date}
                          className="border-b border-line/70 px-4 py-3 last:border-b-0"
                        >
                          <p className="mb-1.5 text-[10px] font-bold tracking-wider text-muted">
                            {groupLabel(date)}
                          </p>
                          <div className="space-y-0.5">
                            {tasks.map((task) => {
                              const busy = togglingTaskId === task.id;
                              return (
                                <div
                                  key={task.id}
                                  className="flex items-start gap-0.5 rounded-2xl px-0 py-1"
                                >
                                  <button
                                    type="button"
                                    disabled={busy}
                                    onClick={() => void toggleTask(plan.id, task)}
                                    aria-label={
                                      task.completed
                                        ? `把「${task.title}」标记为未完成`
                                        : `完成「${task.title}」`
                                    }
                                    aria-pressed={task.completed}
                                    className={cn(
                                      "flex h-9 w-9 shrink-0 items-center justify-center rounded-full transition active:scale-90 disabled:opacity-50",
                                      busy && "animate-pulse",
                                    )}
                                  >
                                    <span
                                      className={cn(
                                        "flex h-5 w-5 items-center justify-center rounded-full border transition",
                                        task.completed
                                          ? "border-brand bg-brand text-white"
                                          : "border-[#c8d1ca] bg-white text-transparent",
                                      )}
                                    >
                                      <Icon
                                        name="check"
                                        className="h-3 w-3"
                                        strokeWidth={2.5}
                                      />
                                    </span>
                                  </button>
                                  <div className="min-w-0 flex-1 pt-1.5">
                                    <p
                                      className={cn(
                                        "text-[13px] font-semibold leading-relaxed text-ink",
                                        task.completed &&
                                          "text-muted line-through decoration-muted/50",
                                      )}
                                    >
                                      {task.title}
                                    </p>
                                    <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-[10px] text-muted">
                                      <span>{task.estimated_minutes} 分钟</span>
                                      {task.lesson_title ? (
                                        <span className="max-w-full truncate">
                                          {task.lesson_title}
                                        </span>
                                      ) : null}
                                    </p>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                ) : null}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
