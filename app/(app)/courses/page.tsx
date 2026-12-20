"use client";

import Link from "next/link";
import { useCallback, useEffect, useState, type FormEvent } from "react";

import { EmptyState } from "@/components/EmptyState";
import { Icon } from "@/components/Icon";
import { LoadingState } from "@/components/LoadingState";
import { Modal } from "@/components/Modal";
import { PageHeader } from "@/components/PageHeader";
import { useToast } from "@/components/ToastProvider";
import {
  Button,
  ErrorNotice,
  inputClass,
  labelClass,
  textareaClass,
} from "@/components/ui";
import { apiGet, apiPost, errorMessage } from "@/lib/client/api";
import { cn } from "@/lib/client/format";

import type { CourseListItem } from "@/types/api";
import type { Course } from "@/types/db";

export default function CoursesPage() {
  const toast = useToast();
  const [courses, setCourses] = useState<CourseListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await apiGet<{ courses: CourseListItem[] }>("/api/courses");
      setCourses(response.courses ?? []);
    } catch (loadError) {
      setError(errorMessage(loadError));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function handleCreate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const formData = new FormData(form);
    const title = String(formData.get("title") ?? "").trim();
    const description = String(formData.get("description") ?? "").trim();

    if (!title) {
      toast("请填写课程名称", "error");
      return;
    }

    setSaving(true);
    try {
      const response = await apiPost<{ course: Course }>("/api/courses", {
        title,
        description,
      });
      const created: CourseListItem = {
        ...response.course,
        moduleCount: 0,
        lessonCount: 0,
        completedCount: 0,
        progressPercent: 0,
      };
      setCourses((current) => [...current, created]);
      setModalOpen(false);
      toast("课程已创建");
    } catch (createError) {
      toast(errorMessage(createError), "error");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div>
      <PageHeader
        kicker="COURSES"
        title="课程"
        subtitle="把想学的内容拆成章节和课时，一步一步往前走。"
        action={
          <button
            type="button"
            onClick={() => setModalOpen(true)}
            aria-label="新建课程"
            className="flex h-11 w-11 items-center justify-center rounded-full bg-brand text-white shadow-[0_10px_24px_rgba(31,107,90,0.24)] transition active:scale-95"
          >
            <Icon name="plus" className="h-5 w-5" />
          </button>
        }
      />

      {loading ? (
        <LoadingState label="正在加载课程…" />
      ) : error ? (
        <ErrorNotice message={error} onRetry={() => void load()} />
      ) : courses.length === 0 ? (
        <EmptyState
          icon="bookOpen"
          title="还没有课程"
          description="先创建一门课程，再为它添加章节和课时。"
          action={
            <Button onClick={() => setModalOpen(true)}>
              <Icon name="plus" className="h-4 w-4" />
              新建课程
            </Button>
          }
        />
      ) : (
        <div className="space-y-3">
          {courses.map((course) => (
            <Link
              key={course.id}
              href={`/courses/${course.id}`}
              className="group block rounded-[24px] border border-line bg-surface p-4 shadow-card transition duration-200 active:scale-[0.99]"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h2 className="break-words font-display text-[19px] font-semibold leading-snug text-ink">
                    {course.title}
                  </h2>
                  <p
                    className={cn(
                      "mt-1.5 line-clamp-2 text-xs leading-relaxed",
                      course.description ? "text-muted" : "text-muted/60",
                    )}
                  >
                    {course.description || "还没有课程简介"}
                  </p>
                </div>
                <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-paper text-muted transition group-hover:bg-brand-soft group-hover:text-brand">
                  <Icon name="chevronRight" className="h-4 w-4" />
                </span>
              </div>

              <div className="mt-4 flex items-center justify-between gap-3 text-[11px] text-muted">
                <span>
                  {course.moduleCount} 章 · {course.lessonCount} 课时
                </span>
                <span className="font-semibold text-brand">
                  {course.progressPercent}%
                </span>
              </div>
              <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-paper-deep">
                <div
                  className="h-full rounded-full bg-brand transition-[width] duration-500"
                  style={{ width: `${Math.min(100, Math.max(0, course.progressPercent))}%` }}
                />
              </div>
            </Link>
          ))}
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => {
          if (!saving) {
            setModalOpen(false);
          }
        }}
        title="新建课程"
        description="给这门课起个名字，之后可以继续添加章节和课时。"
      >
        <form onSubmit={handleCreate} className="space-y-4">
          <label className="block">
            <span className={labelClass}>课程名称</span>
            <input
              name="title"
              className={inputClass}
              placeholder="例如：高等数学 · 极限与导数"
              maxLength={120}
              required
              autoFocus
              autoComplete="off"
            />
          </label>
          <label className="block">
            <span className={labelClass}>课程简介（可选）</span>
            <textarea
              name="description"
              className={textareaClass}
              placeholder="想从这门课里学到什么？"
              maxLength={2000}
            />
          </label>
          <div className="flex gap-2.5 pt-1">
            <Button
              variant="ghost"
              full
              onClick={() => {
                if (!saving) {
                  setModalOpen(false);
                }
              }}
            >
              取消
            </Button>
            <Button type="submit" full loading={saving}>
              创建课程
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
