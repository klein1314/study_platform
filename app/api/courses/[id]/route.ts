import type { Course, Lesson, Module, Progress } from "@/types/db";
import type {
  CourseDetail,
  LessonWithProgress,
  ModuleWithLessons,
} from "@/types/api";

import { ApiError, handleApiError, jsonOk, readJson } from "@/lib/http";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import {
  hasField,
  optionalString,
  requireString,
  requireUuid,
} from "@/lib/validate";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface CourseContext {
  params: { id: string };
}

export async function GET(_request: Request, context: CourseContext) {
  try {
    const id = requireUuid(context.params.id, "课程 ID");
    const supabase = getSupabaseAdmin();

    const courseResult = await supabase
      .from("courses")
      .select("*")
      .eq("id", id)
      .maybeSingle();

    if (courseResult.error) throw courseResult.error;
    if (!courseResult.data) throw new ApiError(404, "课程不存在");

    const course = courseResult.data as Course;

    const [modulesResult, progressResult] = await Promise.all([
      supabase
        .from("modules")
        .select("*")
        .eq("course_id", id)
        .order("position", { ascending: true })
        .order("created_at", { ascending: true }),
      supabase.from("progress").select("*"),
    ]);

    if (modulesResult.error) throw modulesResult.error;
    if (progressResult.error) throw progressResult.error;

    const modules = (modulesResult.data ?? []) as Module[];
    const moduleIds = modules.map((item) => item.id);

    let lessons: Lesson[] = [];
    if (moduleIds.length > 0) {
      const lessonsResult = await supabase
        .from("lessons")
        .select("*")
        .in("module_id", moduleIds)
        .order("position", { ascending: true })
        .order("created_at", { ascending: true });

      if (lessonsResult.error) throw lessonsResult.error;
      lessons = (lessonsResult.data ?? []) as Lesson[];
    }

    const progress = (progressResult.data ?? []) as Progress[];

    const progressByLesson = new Map(progress.map((item) => [item.lesson_id, item]));
    const lessonsByModule = new Map<string, LessonWithProgress[]>();

    for (const lesson of lessons) {
      const item: LessonWithProgress = {
        id: lesson.id,
        module_id: lesson.module_id,
        title: lesson.title,
        content_markdown: lesson.content_markdown,
        estimated_minutes: lesson.estimated_minutes,
        position: lesson.position,
        created_at: lesson.created_at,
        updated_at: lesson.updated_at,
        progress: progressByLesson.get(lesson.id) ?? null,
      };
      const list = lessonsByModule.get(lesson.module_id) ?? [];
      list.push(item);
      lessonsByModule.set(lesson.module_id, list);
    }

    const modulesWithLessons: ModuleWithLessons[] = modules.map((item) => ({
      ...item,
      lessons: lessonsByModule.get(item.id) ?? [],
    }));

    const detail: CourseDetail = { ...course, modules: modulesWithLessons };
    return jsonOk({ course: detail });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(request: Request, context: CourseContext) {
  try {
    const id = requireUuid(context.params.id, "课程 ID");
    const body = await readJson(request);
    const updates: { title?: string; description?: string } = {};

    if (hasField(body, "title")) {
      updates.title = requireString(body.title, "课程名称", { max: 120 });
    }
    if (hasField(body, "description")) {
      updates.description =
        requireString(body.description, "课程简介", {
          min: 0,
          max: 2000,
          trim: false,
        });
    }

    if (Object.keys(updates).length === 0) {
      throw new ApiError(400, "至少需要提供一个要修改的字段");
    }

    const { data, error } = await getSupabaseAdmin()
      .from("courses")
      .update(updates)
      .eq("id", id)
      .select("*")
      .maybeSingle();

    if (error) throw error;
    if (!data) throw new ApiError(404, "课程不存在");

    return jsonOk({ course: data });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(_request: Request, context: CourseContext) {
  try {
    const id = requireUuid(context.params.id, "课程 ID");

    const { data, error } = await getSupabaseAdmin()
      .from("courses")
      .delete()
      .eq("id", id)
      .select("id");

    if (error) throw error;
    if (!data || data.length === 0) throw new ApiError(404, "课程不存在");

    return jsonOk({ ok: true });
  } catch (error) {
    return handleApiError(error);
  }
}
