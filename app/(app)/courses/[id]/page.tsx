"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useState, type FormEvent } from "react";

import { useConfirm } from "@/components/ConfirmDialog";
import { EmptyState } from "@/components/EmptyState";
import { Icon } from "@/components/Icon";
import { LoadingState } from "@/components/LoadingState";
import { Modal } from "@/components/Modal";
import { PageHeader } from "@/components/PageHeader";
import { useToast } from "@/components/ToastProvider";
import {
  Badge,
  Button,
  ErrorNotice,
  IconButton,
  inputClass,
  labelClass,
  textareaClass,
} from "@/components/ui";
import { apiDelete, apiGet, apiPatch, apiPost, errorMessage } from "@/lib/client/api";
import {
  PROGRESS_LABELS,
  cn,
  formatMinutes,
} from "@/lib/client/format";

import type { CourseDetail, ModuleWithLessons } from "@/types/api";

type ModalState =
  | { type: "courseEdit" }
  | { type: "moduleAdd" }
  | { type: "moduleEdit"; module: ModuleWithLessons }
  | { type: "lessonAdd"; moduleId: string; moduleTitle: string }
  | null;

function statusTone(status: string): "brand" | "accent" | "neutral" {
  if (status === "completed") return "brand";
  if (status === "in_progress") return "accent";
  return "neutral";
}

export default function CourseDetailPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const toast = useToast();
  const confirm = useConfirm();
  const courseId = params.id;

  const [course, setCourse] = useState<CourseDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [modal, setModal] = useState<ModalState>(null);
  const [saving, setSaving] = useState(false);

  const loadCourse = useCallback(
    async (showSpinner = false) => {
      if (showSpinner) {
        setLoading(true);
      }
      setError(null);

      try {
        const response = await apiGet<{ course: CourseDetail }>(
          `/api/courses/${courseId}`,
        );
        setCourse(response.course);
      } catch (loadError) {
        setError(errorMessage(loadError));
      } finally {
        setLoading(false);
      }
    },
    [courseId],
  );

  useEffect(() => {
    void loadCourse(true);
  }, [loadCourse]);

  function closeModal() {
    if (!saving) {
      setModal(null);
    }
  }

  async function handleDeleteCourse() {
    if (!course) return;
    const ok = await confirm({
      title: "删除这门课程？",
      message: `「${course.title}」下的所有章节、课时、进度、笔记和测验都会被一并删除，无法撤销。`,
      confirmText: "删除课程",
    });
    if (!ok) return;

    try {
      await apiDelete(`/api/courses/${courseId}`);
      toast("课程已删除");
      router.replace("/courses");
    } catch (deleteError) {
      toast(errorMessage(deleteError), "error");
    }
  }

  async function handleDeleteModule(module: ModuleWithLessons) {
    const ok = await confirm({
      title: "删除这个章节？",
      message: `「${module.title}」以及其中的 ${module.lessons.length} 个课时都会被删除。`,
      confirmText: "删除章节",
    });
    if (!ok) return;

    try {
      await apiDelete(`/api/modules/${module.id}`);
      setCourse((current) =>
        current
          ? {
              ...current,
              modules: current.modules.filter((item) => item.id !== module.id),
            }
          : current,
      );
      toast("章节已删除");
    } catch (deleteError) {
      toast(errorMessage(deleteError), "error");
    }
  }

  async function handleDeleteLesson(moduleId: string, lessonId: string, title: string) {
    const ok = await confirm({
      title: "删除这个课时？",
      message: `「${title}」的正文、进度、笔记和测验都会被删除，无法撤销。`,
      confirmText: "删除课时",
    });
    if (!ok) return;

    try {
      await apiDelete(`/api/lessons/${lessonId}`);
      setCourse((current) =>
        current
          ? {
              ...current,
              modules: current.modules.map((module) =>
                module.id === moduleId
                  ? {
                      ...module,
                      lessons: module.lessons.filter((lesson) => lesson.id !== lessonId),
                    }
                  : module,
              ),
            }
          : current,
      );
      toast("课时已删除");
    } catch (deleteError) {
      toast(errorMessage(deleteError), "error");
    }
  }

  async function handleModalSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!modal || saving) return;

    const formData = new FormData(event.currentTarget);
    setSaving(true);

    try {
      if (modal.type === "courseEdit") {
        const title = String(formData.get("title") ?? "").trim();
        const description = String(formData.get("description") ?? "").trim();
        if (!title) {
          toast("请填写课程名称", "error");
          return;
        }
        await apiPatch(`/api/courses/${courseId}`, { title, description });
        toast("课程信息已更新");
      } else if (modal.type === "moduleAdd") {
        const title = String(formData.get("title") ?? "").trim();
        const description = String(formData.get("description") ?? "").trim();
        if (!title) {
          toast("请填写章节名称", "error");
          return;
        }
        await apiPost("/api/modules", {
          courseId,
          title,
          description,
        });
        toast("章节已添加");
      } else if (modal.type === "moduleEdit") {
        const title = String(formData.get("title") ?? "").trim();
        const description = String(formData.get("description") ?? "").trim();
        if (!title) {
          toast("请填写章节名称", "error");
          return;
        }
        await apiPatch(`/api/modules/${modal.module.id}`, {
          title,
          description,
        });
        toast("章节信息已更新");
      } else {
        const title = String(formData.get("title") ?? "").trim();
        const estimated = Number(formData.get("estimatedMinutes") ?? 30);
        if (!title) {
          toast("请填写课时名称", "error");
          return;
        }
        if (!Number.isFinite(estimated) || estimated < 5 || estimated > 600) {
          toast("预计学习时长需要在 5 到 600 分钟之间", "error");
          return;
        }
        await apiPost("/api/lessons", {
          moduleId: modal.moduleId,
          title,
          estimatedMinutes: Math.round(estimated),
        });
        toast("课时已添加");
      }

      setModal(null);
      await loadCourse(false);
    } catch (submitError) {
      toast(errorMessage(submitError), "error");
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return <LoadingState label="正在加载课程…" className="min-h-[65dvh]" />;
  }

  if (error || !course) {
    return (
      <div>
        <PageHeader
          backHref="/courses"
          backLabel="全部课程"
          title="课程"
          subtitle="暂时无法加载这门课程。"
        />
        <ErrorNotice
          message={error ?? "课程不存在"}
          onRetry={() => void loadCourse(true)}
        />
      </div>
    );
  }

  const lessonCount = course.modules.reduce(
    (sum, module) => sum + module.lessons.length,
    0,
  );

  let modalTitle = "";
  let modalDescription = "";
  let submitLabel = "";
  if (modal?.type === "courseEdit") {
    modalTitle = "编辑课程";
    modalDescription = "更新课程名称或简介。";
    submitLabel = "保存修改";
  } else if (modal?.type === "moduleAdd") {
    modalTitle = "添加章节";
    modalDescription = "一个章节可以包含多个课时。";
    submitLabel = "添加章节";
  } else if (modal?.type === "moduleEdit") {
    modalTitle = "编辑章节";
    modalDescription = "更新章节名称或简介。";
    submitLabel = "保存修改";
  } else if (modal?.type === "lessonAdd") {
    modalTitle = "添加课时";
    modalDescription = `添加到「${modal.moduleTitle}」。`;
    submitLabel = "添加课时";
  }

  return (
    <div>
      <PageHeader
        backHref="/courses"
        backLabel="全部课程"
        kicker="COURSE"
        title={course.title}
        subtitle={course.description || "还没有课程简介。"}
        action={
          <div className="flex items-center gap-0.5">
            <IconButton
              icon="edit"
              label="编辑课程"
              tone="brand"
              onClick={() => setModal({ type: "courseEdit" })}
            />
            <IconButton
              icon="trash"
              label="删除课程"
              tone="danger"
              onClick={() => void handleDeleteCourse()}
            />
          </div>
        }
      />

      <div className="mb-5 flex items-center gap-2.5 text-[11px] text-muted">
        <Badge tone="brand">{course.modules.length} 章</Badge>
        <Badge tone="neutral">{lessonCount} 课时</Badge>
      </div>

      <div className="mb-3 flex items-end justify-between gap-3">
        <div>
          <p className="text-[10px] font-bold tracking-[0.18em] text-brand/70">
            CHAPTERS
          </p>
          <h2 className="mt-0.5 font-display text-[21px] font-semibold text-ink">
            章节
          </h2>
        </div>
        <Button
          variant="soft"
          size="sm"
          onClick={() => setModal({ type: "moduleAdd" })}
        >
          <Icon name="plus" className="h-4 w-4" />
          添加章节
        </Button>
      </div>

      {course.modules.length === 0 ? (
        <EmptyState
          icon="layers"
          title="还没有章节"
          description="先把课程拆成几个章节，再为每个章节添加课时。"
          action={
            <Button onClick={() => setModal({ type: "moduleAdd" })}>
              <Icon name="plus" className="h-4 w-4" />
              添加第一个章节
            </Button>
          }
        />
      ) : (
        <div className="space-y-3">
          {course.modules.map((module) => (
            <section
              key={module.id}
              className="overflow-hidden rounded-[24px] border border-line bg-surface shadow-card"
            >
              <div className="flex items-start gap-3 p-4">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[13px] bg-brand-soft text-brand">
                  <Icon name="layers" className="h-[18px] w-[18px]" />
                </div>
                <div className="min-w-0 flex-1">
                  <h3 className="break-words font-display text-[18px] font-semibold leading-snug text-ink">
                    {module.title}
                  </h3>
                  {module.description ? (
                    <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-muted">
                      {module.description}
                    </p>
                  ) : null}
                </div>
                <div className="flex shrink-0 items-center gap-0.5">
                  <IconButton
                    icon="edit"
                    label="编辑章节"
                    onClick={() => setModal({ type: "moduleEdit", module })}
                  />
                  <IconButton
                    icon="trash"
                    label="删除章节"
                    tone="danger"
                    onClick={() => void handleDeleteModule(module)}
                  />
                </div>
              </div>

              <div className="px-3 pb-3">
                {module.lessons.length === 0 ? (
                  <p className="mx-1 rounded-2xl bg-paper/60 px-3 py-3 text-center text-[11px] text-muted">
                    这一章还没有课时
                  </p>
                ) : (
                  <div className="space-y-1">
                    {module.lessons.map((lesson) => {
                      const status = lesson.progress?.status ?? "not_started";
                      return (
                        <div
                          key={lesson.id}
                          className="flex items-center gap-1 rounded-2xl px-1 transition hover:bg-paper/70"
                        >
                          <Link
                            href={`/lessons/${lesson.id}`}
                            className="flex min-w-0 flex-1 items-center gap-2.5 rounded-2xl px-2 py-2.5"
                          >
                            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[11px] bg-paper text-ink-soft">
                              <Icon name="fileText" className="h-4 w-4" />
                            </span>
                            <span className="min-w-0 flex-1">
                              <span className="block truncate text-[13px] font-semibold text-ink">
                                {lesson.title}
                              </span>
                              <span className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[10px] text-muted">
                                <span>{formatMinutes(lesson.estimated_minutes)}</span>
                                <span
                                  className={cn(
                                    "inline-flex items-center gap-1",
                                    status === "completed"
                                      ? "text-brand"
                                      : status === "in_progress"
                                        ? "text-accent-deep"
                                        : "text-muted",
                                  )}
                                >
                                  <i
                                    className={cn(
                                      "inline-block h-1.5 w-1.5 rounded-full",
                                      status === "completed"
                                        ? "bg-brand"
                                        : status === "in_progress"
                                          ? "bg-accent"
                                          : "bg-muted/40",
                                    )}
                                  />
                                  {PROGRESS_LABELS[status]}
                                </span>
                              </span>
                            </span>
                          </Link>
                          <Badge tone={statusTone(status)} className="hidden sm:inline-flex">
                            {PROGRESS_LABELS[status]}
                          </Badge>
                          <IconButton
                            icon="trash"
                            label={`删除课时：${lesson.title}`}
                            tone="danger"
                            onClick={() =>
                              void handleDeleteLesson(module.id, lesson.id, lesson.title)
                            }
                          />
                        </div>
                      );
                    })}
                  </div>
                )}

                <button
                  type="button"
                  onClick={() =>
                    setModal({
                      type: "lessonAdd",
                      moduleId: module.id,
                      moduleTitle: module.title,
                    })
                  }
                  className="mt-2 flex h-10 w-full items-center justify-center gap-1.5 rounded-2xl border border-dashed border-line text-[11px] font-semibold text-ink-soft transition hover:bg-paper/70 hover:text-brand"
                >
                  <Icon name="plus" className="h-4 w-4" />
                  添加课时
                </button>
              </div>
            </section>
          ))}
        </div>
      )}

      <Modal
        open={modal !== null}
        onClose={closeModal}
        title={modalTitle}
        description={modalDescription}
      >
        {modal ? (
          <form
            key={
              modal.type === "moduleEdit"
                ? `${modal.type}-${modal.module.id}`
                : modal.type === "lessonAdd"
                  ? `${modal.type}-${modal.moduleId}`
                  : modal.type
            }
            onSubmit={handleModalSubmit}
            className="space-y-4"
          >
            {modal.type === "lessonAdd" ? (
              <>
                <label className="block">
                  <span className={labelClass}>课时名称</span>
                  <input
                    name="title"
                    className={inputClass}
                    placeholder="例如：极限的定义"
                    maxLength={200}
                    required
                    autoFocus
                    autoComplete="off"
                  />
                </label>
                <label className="block">
                  <span className={labelClass}>预计学习时长（分钟）</span>
                  <input
                    name="estimatedMinutes"
                    type="number"
                    className={inputClass}
                    defaultValue={30}
                    min={5}
                    max={600}
                    step={1}
                    required
                    inputMode="numeric"
                  />
                </label>
              </>
            ) : (
              <>
                <label className="block">
                  <span className={labelClass}>
                    {modal.type === "courseEdit" ? "课程名称" : "章节名称"}
                  </span>
                  <input
                    name="title"
                    className={inputClass}
                    defaultValue={
                      modal.type === "courseEdit"
                        ? course.title
                        : modal.type === "moduleEdit"
                          ? modal.module.title
                          : ""
                    }
                    placeholder={
                      modal.type === "courseEdit" ? "课程名称" : "章节名称"
                    }
                    maxLength={modal.type === "courseEdit" ? 120 : 160}
                    required
                    autoFocus
                    autoComplete="off"
                  />
                </label>
                <label className="block">
                  <span className={labelClass}>
                    {modal.type === "courseEdit" ? "课程简介（可选）" : "章节简介（可选）"}
                  </span>
                  <textarea
                    name="description"
                    className={textareaClass}
                    defaultValue={
                      modal.type === "courseEdit"
                        ? course.description
                        : modal.type === "moduleEdit"
                          ? modal.module.description
                          : ""
                    }
                    placeholder="写一点简介，帮助自己回忆这部分内容。"
                    maxLength={2000}
                  />
                </label>
              </>
            )}

            <div className="flex gap-2.5 pt-1">
              <Button variant="ghost" full onClick={closeModal}>
                取消
              </Button>
              <Button type="submit" full loading={saving}>
                {submitLabel}
              </Button>
            </div>
          </form>
        ) : null}
      </Modal>
    </div>
  );
}
