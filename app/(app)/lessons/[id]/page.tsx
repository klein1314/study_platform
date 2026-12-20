"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type FormEvent,
} from "react";

import { useConfirm } from "@/components/ConfirmDialog";
import { Icon } from "@/components/Icon";
import { LoadingState } from "@/components/LoadingState";
import { MarkdownView } from "@/components/MarkdownView";
import { Modal } from "@/components/Modal";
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
  selectClass,
  textareaClass,
} from "@/components/ui";
import { useLessonTimer } from "@/hooks/useLessonTimer";
import {
  ApiClientError,
  apiDelete,
  apiGet,
  apiPatch,
  apiPost,
  errorMessage,
} from "@/lib/client/api";
import {
  cn,
  formatClock,
  formatDateTime,
  formatScore,
} from "@/lib/client/format";

import type { LessonDetail, QuizListItem } from "@/types/api";
import type {
  Lesson,
  Material,
  MaterialKind,
  Note,
  Progress,
  ProgressStatus,
  Quiz,
} from "@/types/db";

interface AiQuizResponse {
  quiz: Quiz;
  questions: unknown[];
  rejected: number;
}

function displayStatusOf(
  progress: Progress | null,
  totalSeconds: number,
): ProgressStatus {
  if (progress?.status === "completed") return "completed";
  if (progress?.status === "in_progress" || totalSeconds > 0) return "in_progress";
  return "not_started";
}

function statusCopy(status: ProgressStatus): string {
  if (status === "completed") return "已完成";
  if (status === "in_progress") return "学习中";
  return "未开始";
}

export default function LessonPage() {
  const params = useParams<{ id: string }>();
  const lessonId = params.id;

  const [detail, setDetail] = useState<LessonDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await apiGet<LessonDetail>(`/api/lessons/${lessonId}`);
      setDetail(response);
    } catch (loadError) {
      setError(errorMessage(loadError));
    } finally {
      setLoading(false);
    }
  }, [lessonId]);

  useEffect(() => {
    void load();
  }, [load]);

  if (loading) {
    return <LoadingState label="正在加载课时…" className="min-h-[65dvh]" />;
  }

  if (error || !detail) {
    return (
      <div>
        <PageHeader
          backHref="/courses"
          backLabel="全部课程"
          title="课时"
          subtitle="暂时无法加载这个课时。"
        />
        <ErrorNotice message={error ?? "课时不存在"} onRetry={() => void load()} />
      </div>
    );
  }

  return <LessonWorkspace key={lessonId} initialData={detail} />;
}

function LessonWorkspace({ initialData }: { initialData: LessonDetail }) {
  const toast = useToast();
  const confirm = useConfirm();

  const { module, course } = initialData;

  const [lesson, setLesson] = useState<Lesson>(initialData.lesson);
  const [progress, setProgress] = useState<Progress | null>(initialData.progress);
  const [notes, setNotes] = useState<Note[]>(initialData.notes);
  const [materials, setMaterials] = useState<Material[]>(initialData.materials);
  const [quizzes, setQuizzes] = useState<QuizListItem[]>(initialData.quizzes);

  const { totalSeconds } = useLessonTimer(
    lesson.id,
    initialData.progress?.study_seconds ?? 0,
  );
  const displayStatus = displayStatusOf(progress, totalSeconds);

  const [editing, setEditing] = useState(false);
  const [titleDraft, setTitleDraft] = useState(lesson.title);
  const [minutesDraft, setMinutesDraft] = useState(String(lesson.estimated_minutes));
  const [contentDraft, setContentDraft] = useState(lesson.content_markdown);
  const [savingContent, setSavingContent] = useState(false);
  const [markingComplete, setMarkingComplete] = useState(false);

  const [summarizing, setSummarizing] = useState(false);
  const [summary, setSummary] = useState<string | null>(null);
  const [generatingQuiz, setGeneratingQuiz] = useState(false);
  const [generatedQuizId, setGeneratedQuizId] = useState<string | null>(null);

  const [noteDraft, setNoteDraft] = useState("");
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [savingNote, setSavingNote] = useState(false);
  const noteEditorRef = useRef<HTMLTextAreaElement>(null);

  const [materialModalOpen, setMaterialModalOpen] = useState(false);
  const [materialKind, setMaterialKind] = useState<MaterialKind>("link");
  const [savingMaterial, setSavingMaterial] = useState(false);

  const hasContent = lesson.content_markdown.trim().length > 0;

  function reportAiError(aiError: unknown) {
    if (aiError instanceof ApiClientError && aiError.raw) {
      console.error("AI 原始返回：", aiError.raw);
    }
    toast(errorMessage(aiError), "error");
  }

  function startEditing() {
    setTitleDraft(lesson.title);
    setMinutesDraft(String(lesson.estimated_minutes));
    setContentDraft(lesson.content_markdown);
    setEditing(true);
  }

  function cancelEditing() {
    setEditing(false);
    setTitleDraft(lesson.title);
    setMinutesDraft(String(lesson.estimated_minutes));
    setContentDraft(lesson.content_markdown);
  }

  async function saveLessonContent(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (savingContent) return;

    const title = titleDraft.trim();
    const estimatedMinutes = Number(minutesDraft);

    if (!title) {
      toast("课时名称不能为空", "error");
      return;
    }
    if (
      !Number.isInteger(estimatedMinutes) ||
      estimatedMinutes < 5 ||
      estimatedMinutes > 600
    ) {
      toast("预计学习时长需要在 5 到 600 分钟之间", "error");
      return;
    }

    setSavingContent(true);
    try {
      const response = await apiPatch<{ lesson: Lesson }>(
        `/api/lessons/${lesson.id}`,
        {
          title,
          contentMarkdown: contentDraft,
          estimatedMinutes,
        },
      );
      setLesson(response.lesson);
      setEditing(false);
      toast("课时内容已保存");
    } catch (saveError) {
      toast(errorMessage(saveError), "error");
    } finally {
      setSavingContent(false);
    }
  }

  async function markComplete() {
    if (markingComplete || displayStatus === "completed") return;
    setMarkingComplete(true);
    try {
      const response = await apiPatch<{ progress: Progress }>("/api/progress", {
        lessonId: lesson.id,
        status: "completed",
      });
      setProgress(response.progress);
      toast("课时已标记为完成");
    } catch (completeError) {
      toast(errorMessage(completeError), "error");
    } finally {
      setMarkingComplete(false);
    }
  }

  async function generateSummary() {
    if (summarizing || !hasContent) return;
    setSummarizing(true);
    try {
      const response = await apiPost<{ summary: string }>("/api/ai/summarize", {
        lessonId: lesson.id,
      });
      setSummary(response.summary);
    } catch (aiError) {
      reportAiError(aiError);
    } finally {
      setSummarizing(false);
    }
  }

  async function generateQuiz() {
    if (generatingQuiz || !hasContent) return;
    setGeneratingQuiz(true);
    try {
      const response = await apiPost<AiQuizResponse>("/api/ai/generate-quiz", {
        lessonId: lesson.id,
        count: 5,
        difficulty: "medium",
      });

      const created: QuizListItem = {
        ...response.quiz,
        lessonTitle: lesson.title,
        courseTitle: course.title,
        attemptCount: 0,
        lastScore: null,
        lastAttemptAt: null,
      };
      setQuizzes((current) => [created, ...current]);
      setGeneratedQuizId(created.id);
      toast(
        response.rejected > 0
          ? `测验草稿已生成，已跳过 ${response.rejected} 道格式不正确的题`
          : "测验草稿已生成",
      );
    } catch (aiError) {
      reportAiError(aiError);
    } finally {
      setGeneratingQuiz(false);
    }
  }

  function startEditingNote(note: Note) {
    setEditingNoteId(note.id);
    setNoteDraft(note.content);
    noteEditorRef.current?.focus();
  }

  function cancelEditingNote() {
    setEditingNoteId(null);
    setNoteDraft("");
  }

  async function saveNote() {
    if (savingNote) return;
    const content = noteDraft.trim();
    if (!content) {
      toast("笔记内容不能为空", "error");
      return;
    }

    setSavingNote(true);
    try {
      if (editingNoteId) {
        const response = await apiPatch<{ note: Note }>("/api/notes", {
          id: editingNoteId,
          content,
        });
        setNotes((current) =>
          current.map((note) =>
            note.id === editingNoteId ? response.note : note,
          ),
        );
        toast("笔记已更新");
      } else {
        const response = await apiPost<{ note: Note }>("/api/notes", {
          lessonId: lesson.id,
          content,
        });
        setNotes((current) => [response.note, ...current]);
        toast("笔记已保存");
      }
      setNoteDraft("");
      setEditingNoteId(null);
    } catch (noteError) {
      toast(errorMessage(noteError), "error");
    } finally {
      setSavingNote(false);
    }
  }

  async function deleteNote(note: Note) {
    const ok = await confirm({
      title: "删除这条笔记？",
      message: "删除后无法恢复。",
      confirmText: "删除笔记",
    });
    if (!ok) return;

    try {
      await apiDelete(`/api/notes?id=${note.id}`);
      setNotes((current) => current.filter((item) => item.id !== note.id));
      if (editingNoteId === note.id) {
        setEditingNoteId(null);
        setNoteDraft("");
      }
      toast("笔记已删除");
    } catch (deleteError) {
      toast(errorMessage(deleteError), "error");
    }
  }

  function openMaterialModal() {
    setMaterialKind("link");
    setMaterialModalOpen(true);
  }

  async function createMaterial(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (savingMaterial) return;

    const formData = new FormData(event.currentTarget);
    const title = String(formData.get("title") ?? "").trim();
    const url = String(formData.get("url") ?? "").trim();
    const content = String(formData.get("content") ?? "").trim();

    if (!title) {
      toast("请填写资料标题", "error");
      return;
    }
    if (materialKind === "link" && !url) {
      toast("链接资料需要填写链接地址", "error");
      return;
    }

    setSavingMaterial(true);
    try {
      const response = await apiPost<{ material: Material }>("/api/materials", {
        lessonId: lesson.id,
        title,
        kind: materialKind,
        url: materialKind === "link" ? url : "",
        content: materialKind === "note" ? content : "",
      });
      setMaterials((current) => [...current, response.material]);
      setMaterialModalOpen(false);
      toast("资料已添加");
    } catch (materialError) {
      toast(errorMessage(materialError), "error");
    } finally {
      setSavingMaterial(false);
    }
  }

  async function deleteMaterial(material: Material) {
    const ok = await confirm({
      title: "删除这份资料？",
      message: `「${material.title}」将从本课时移除。`,
      confirmText: "删除资料",
    });
    if (!ok) return;

    try {
      await apiDelete(`/api/materials/${material.id}`);
      setMaterials((current) =>
        current.filter((item) => item.id !== material.id),
      );
      toast("资料已删除");
    } catch (deleteError) {
      toast(errorMessage(deleteError), "error");
    }
  }

  return (
    <div>
      <PageHeader
        backHref={`/courses/${module.course_id}`}
        backLabel={course.title}
        kicker={`${course.title} / ${module.title}`}
        title={lesson.title}
        subtitle="内容、练习和笔记都在这里，停留时自动记录学习时长。"
      />

      <SectionCard variant="plain" className="relative overflow-hidden bg-[#143f35] text-white shadow-lift">
        <div className="pointer-events-none absolute -right-12 -top-16 h-44 w-44 rounded-full bg-accent/65 blur-3xl" />
        <div className="relative">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-[10px] font-bold tracking-[0.18em] text-white/45">
                LEARNING STATUS
              </p>
              <div className="mt-2">
                <span
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[10px] font-bold",
                    displayStatus === "completed"
                      ? "bg-[#d6eadf] text-brand-deep"
                      : displayStatus === "in_progress"
                        ? "bg-accent text-white"
                        : "bg-white/10 text-white/75",
                  )}
                >
                  <i className="inline-block h-1.5 w-1.5 rounded-full bg-current" />
                  {statusCopy(displayStatus)}
                </span>
              </div>
            </div>
            <span className="flex h-10 w-10 items-center justify-center rounded-[14px] border border-white/10 bg-white/10 text-white/90">
              <Icon
                name={displayStatus === "completed" ? "checkCircle" : "timer"}
                className="h-5 w-5"
              />
            </span>
          </div>

          <div className="mt-5 flex items-end justify-between gap-4">
            <div>
              <p className="text-[10px] tracking-wider text-white/45">累计学习</p>
              <p className="mt-1 font-display text-[32px] font-semibold leading-none text-white">
                {formatClock(totalSeconds)}
              </p>
            </div>

            {displayStatus === "completed" ? (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3.5 py-2 text-[11px] font-semibold text-white/85">
                <Icon name="check" className="h-4 w-4" />
                已完成
              </span>
            ) : (
              <button
                type="button"
                onClick={() => void markComplete()}
                disabled={markingComplete}
                className="inline-flex items-center gap-1.5 rounded-full bg-white px-4 py-2.5 text-[11px] font-bold text-brand-deep shadow-[0_8px_18px_rgba(0,0,0,0.15)] transition active:scale-95 disabled:opacity-60"
              >
                {markingComplete ? (
                  <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-brand/30 border-t-brand" />
                ) : (
                  <Icon name="check" className="h-4 w-4" />
                )}
                标记完成
              </button>
            )}
          </div>

          <p className="mt-4 text-[10px] leading-relaxed text-white/45">
            页面停留时自动计时，每 60 秒保存一次；切换到后台或离开时会结算。
            标记完成后状态保持已完成，学习时长仍会继续累计。
          </p>
        </div>
      </SectionCard>

      <SectionCard className="mt-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-[10px] font-bold tracking-[0.18em] text-brand/70">
              CONTENT
            </p>
            <h2 className="mt-0.5 font-display text-[21px] font-semibold text-ink">
              课时内容
            </h2>
          </div>
          {!editing ? (
            <Button variant="soft" size="sm" onClick={startEditing}>
              <Icon name="edit" className="h-4 w-4" />
              编辑内容
            </Button>
          ) : null}
        </div>

        {editing ? (
          <form onSubmit={saveLessonContent} className="mt-4 space-y-4">
            <label className="block">
              <span className={labelClass}>课时名称</span>
              <input
                className={inputClass}
                value={titleDraft}
                onChange={(event) => setTitleDraft(event.target.value)}
                maxLength={200}
                required
              />
            </label>
            <label className="block">
              <span className={labelClass}>预计学习时长（分钟）</span>
              <input
                type="number"
                className={inputClass}
                value={minutesDraft}
                onChange={(event) => setMinutesDraft(event.target.value)}
                min={5}
                max={600}
                step={1}
                required
                inputMode="numeric"
              />
            </label>
            <label className="block">
              <span className={labelClass}>Markdown 内容</span>
              <textarea
                className={cn(textareaClass, "min-h-[320px] font-mono text-[13px]")}
                value={contentDraft}
                onChange={(event) => setContentDraft(event.target.value)}
                placeholder="使用 Markdown 记录知识点、例题和总结…"
                maxLength={200000}
              />
            </label>
            <p className="-mt-1 text-[10px] leading-relaxed text-muted">
              支持标题、列表、表格、代码块、引用和任务列表等 GFM 语法。
            </p>
            <div className="flex gap-2.5">
              <Button variant="ghost" full onClick={cancelEditing}>
                取消
              </Button>
              <Button type="submit" full loading={savingContent}>
                保存内容
              </Button>
            </div>
          </form>
        ) : hasContent ? (
          <div className="mt-4">
            <MarkdownView content={lesson.content_markdown} />
          </div>
        ) : (
          <div className="mt-4 rounded-2xl border border-dashed border-line bg-paper/40 px-4 py-8 text-center">
            <p className="text-xs font-semibold text-ink-soft">还没有课时内容</p>
            <p className="mt-1.5 text-[11px] leading-relaxed text-muted">
              点击右上角「编辑内容」，用 Markdown 写下这一节的知识点。
            </p>
            <Button variant="soft" size="sm" className="mt-4" onClick={startEditing}>
              <Icon name="edit" className="h-4 w-4" />
              开始编辑
            </Button>
          </div>
        )}
      </SectionCard>

      <SectionCard className="mt-4">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[14px] bg-accent-soft text-accent-deep">
            <Icon name="sparkles" className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <h2 className="font-display text-[19px] font-semibold text-ink">
              AI 学习工具
            </h2>
            <p className="mt-1 text-[11px] leading-relaxed text-muted">
              让 AI 帮你提炼这一节的要点，或生成一份自测题。
            </p>
          </div>
        </div>

        {!hasContent ? (
          <p className="mt-4 rounded-2xl bg-paper/60 px-3.5 py-3 text-[11px] leading-relaxed text-muted">
            先填写并保存课时内容，再使用 AI 总结或出题。
          </p>
        ) : null}

        <div className="mt-4 grid grid-cols-2 gap-2.5">
          <Button
            variant="soft"
            full
            loading={summarizing}
            disabled={!hasContent || generatingQuiz}
            onClick={() => void generateSummary()}
          >
            <Icon name="sparkles" className="h-4 w-4" />
            生成总结
          </Button>
          <Button
            variant="accent"
            full
            loading={generatingQuiz}
            disabled={!hasContent || summarizing}
            onClick={() => void generateQuiz()}
          >
            <Icon name="listChecks" className="h-4 w-4" />
            AI 出题
          </Button>
        </div>

        {generatedQuizId ? (
          <div className="mt-3 flex items-center justify-between gap-3 rounded-2xl border border-brand/15 bg-brand-soft/50 px-3.5 py-3">
            <span className="text-[11px] font-semibold text-brand">
              测验草稿已生成
            </span>
            <Link
              href={`/quiz/${generatedQuizId}`}
              className="inline-flex items-center gap-1 text-[11px] font-bold text-brand"
            >
              去确认题目
              <Icon name="arrowRight" className="h-3.5 w-3.5" />
            </Link>
          </div>
        ) : null}

        {summary ? (
          <div className="mt-4 rounded-2xl border border-line bg-paper/50 p-4">
            <div className="mb-2 flex items-center justify-between gap-3">
              <p className="text-[10px] font-bold tracking-[0.16em] text-brand/70">
                AI 总结
              </p>
              <button
                type="button"
                onClick={() => setSummary(null)}
                className="text-[10px] font-semibold text-muted hover:text-ink-soft"
              >
                收起
              </button>
            </div>
            <MarkdownView content={summary} className="text-[13.5px]" />
          </div>
        ) : null}
      </SectionCard>

      <SectionCard className="mt-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-[10px] font-bold tracking-[0.18em] text-brand/70">
              NOTES
            </p>
            <h2 className="mt-0.5 font-display text-[21px] font-semibold text-ink">
              我的笔记
            </h2>
          </div>
          <span className="text-[10px] text-muted">{notes.length} 条</span>
        </div>

        <div className="mt-4 rounded-2xl border border-line bg-paper/40 p-3">
          <label htmlFor="note-editor" className="mb-1.5 block text-xs font-semibold text-ink-soft">
            {editingNoteId ? "编辑笔记" : "写一条笔记"}
          </label>
          <textarea
            id="note-editor"
            ref={noteEditorRef}
            value={noteDraft}
            onChange={(event) => setNoteDraft(event.target.value)}
            placeholder="记录你的理解、疑问或易错点…"
            maxLength={20000}
            className={cn(textareaClass, "min-h-[96px] bg-white/70 text-[13px]")}
          />
          <div className="mt-2 flex items-center justify-between gap-2">
            <span className="text-[10px] text-muted">
              {editingNoteId ? "修改后保存即可更新" : "按课时保存"}
            </span>
            <div className="flex gap-2">
              {editingNoteId ? (
                <Button variant="ghost" size="sm" onClick={cancelEditingNote}>
                  取消编辑
                </Button>
              ) : null}
              <Button size="sm" loading={savingNote} onClick={() => void saveNote()}>
                {editingNoteId ? "更新笔记" : "保存笔记"}
              </Button>
            </div>
          </div>
        </div>

        {notes.length === 0 ? (
          <p className="mt-4 text-center text-[11px] leading-relaxed text-muted">
            还没有笔记。把没想通的地方写下来，下次回来会有线索。
          </p>
        ) : (
          <div className="mt-4 space-y-2.5">
            {notes.map((note) => (
              <article
                key={note.id}
                className="rounded-2xl border border-line bg-surface px-3.5 py-3"
              >
                <p className="whitespace-pre-wrap text-[13px] leading-relaxed text-ink-soft">
                  {note.content}
                </p>
                <div className="mt-2.5 flex items-center justify-between gap-2">
                  <span className="text-[10px] text-muted">
                    {formatDateTime(note.updated_at)}
                  </span>
                  <div className="flex items-center gap-0.5">
                    <IconButton
                      icon="edit"
                      label="编辑笔记"
                      onClick={() => startEditingNote(note)}
                    />
                    <IconButton
                      icon="trash"
                      label="删除笔记"
                      tone="danger"
                      onClick={() => void deleteNote(note)}
                    />
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </SectionCard>

      <SectionCard className="mt-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-[10px] font-bold tracking-[0.18em] text-brand/70">
              MATERIALS
            </p>
            <h2 className="mt-0.5 font-display text-[21px] font-semibold text-ink">
              资料
            </h2>
          </div>
          <Button variant="soft" size="sm" onClick={openMaterialModal}>
            <Icon name="plus" className="h-4 w-4" />
            添加资料
          </Button>
        </div>

        {materials.length === 0 ? (
          <p className="mt-4 text-center text-[11px] leading-relaxed text-muted">
            可以添加相关链接或文字备注，方便课后回看。
          </p>
        ) : (
          <div className="mt-4 space-y-2.5">
            {materials.map((material) => (
              <article
                key={material.id}
                className="flex items-start gap-3 rounded-2xl border border-line bg-paper/40 p-3"
              >
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[12px] bg-white text-ink-soft">
                  <Icon
                    name={material.kind === "link" ? "link" : "note"}
                    className="h-4 w-4"
                  />
                </span>
                <div className="min-w-0 flex-1">
                  {material.kind === "link" && material.url ? (
                    <a
                      href={material.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 break-words text-[13px] font-semibold text-brand underline decoration-brand/30 underline-offset-2"
                    >
                      {material.title}
                      <Icon name="externalLink" className="h-3.5 w-3.5 shrink-0" />
                    </a>
                  ) : (
                    <p className="break-words text-[13px] font-semibold text-ink">
                      {material.title}
                    </p>
                  )}
                  {material.content ? (
                    <p className="mt-1 whitespace-pre-wrap text-[11.5px] leading-relaxed text-ink-soft">
                      {material.content}
                    </p>
                  ) : null}
                </div>
                <IconButton
                  icon="trash"
                  label={`删除资料：${material.title}`}
                  tone="danger"
                  onClick={() => void deleteMaterial(material)}
                />
              </article>
            ))}
          </div>
        )}
      </SectionCard>

      <SectionCard className="mt-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-[10px] font-bold tracking-[0.18em] text-brand/70">
              QUIZZES
            </p>
            <h2 className="mt-0.5 font-display text-[21px] font-semibold text-ink">
              本课测验
            </h2>
          </div>
          <span className="text-[10px] text-muted">{quizzes.length} 份</span>
        </div>

        {quizzes.length === 0 ? (
          <p className="mt-4 text-center text-[11px] leading-relaxed text-muted">
            还没有本课测验。点击上方「AI 出题」生成一份草稿。
          </p>
        ) : (
          <div className="mt-4 space-y-2.5">
            {quizzes.map((quiz) => (
              <Link
                key={quiz.id}
                href={`/quiz/${quiz.id}`}
                className="flex items-center gap-3 rounded-2xl border border-line bg-paper/40 px-3 py-3 transition hover:border-brand/20 hover:bg-brand-soft/30"
              >
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[12px] bg-white text-ink-soft">
                  <Icon name="listChecks" className="h-4 w-4" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[13px] font-semibold text-ink">
                    {quiz.title}
                  </span>
                  <span className="mt-0.5 block text-[10px] text-muted">
                    {quiz.status === "draft"
                      ? "草稿 · 待确认"
                      : quiz.attemptCount > 0
                        ? `已测 ${quiz.attemptCount} 次${
                            quiz.lastScore !== null
                              ? ` · 最近 ${formatScore(quiz.lastScore)}`
                              : ""
                          }`
                        : "可答题"}
                  </span>
                </span>
                <Badge tone={quiz.status === "draft" ? "gold" : "brand"}>
                  {quiz.status === "draft" ? "草稿" : "测验"}
                </Badge>
                <Icon name="chevronRight" className="h-4 w-4 shrink-0 text-muted" />
              </Link>
            ))}
          </div>
        )}
      </SectionCard>

      <Modal
        open={materialModalOpen}
        onClose={() => {
          if (!savingMaterial) setMaterialModalOpen(false);
        }}
        title="添加资料"
        description="可以选择添加一个外部链接，或写一条文字备注。"
      >
        <form onSubmit={createMaterial} className="space-y-4">
          <label className="block">
            <span className={labelClass}>资料标题</span>
            <input
              name="title"
              className={inputClass}
              placeholder="例如：导数公式表"
              maxLength={200}
              required
              autoFocus
              autoComplete="off"
            />
          </label>
          <label className="block">
            <span className={labelClass}>资料类型</span>
            <select
              name="kind"
              className={selectClass}
              value={materialKind}
              onChange={(event) =>
                setMaterialKind(event.target.value as MaterialKind)
              }
            >
              <option value="link">链接</option>
              <option value="note">文字备注</option>
            </select>
          </label>

          {materialKind === "link" ? (
            <label className="block">
              <span className={labelClass}>链接地址</span>
              <input
                name="url"
                type="url"
                className={inputClass}
                placeholder="https://example.com/resource"
                required
                autoComplete="off"
              />
            </label>
          ) : (
            <label className="block">
              <span className={labelClass}>备注内容</span>
              <textarea
                name="content"
                className={textareaClass}
                placeholder="写下资料要点或使用说明"
                maxLength={20000}
              />
            </label>
          )}

          <div className="flex gap-2.5 pt-1">
            <Button
              variant="ghost"
              full
              onClick={() => {
                if (!savingMaterial) setMaterialModalOpen(false);
              }}
            >
              取消
            </Button>
            <Button type="submit" full loading={savingMaterial}>
              添加资料
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
