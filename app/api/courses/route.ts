import type { CourseListItem } from "@/types/api";
import type { Course } from "@/types/db";

import { handleApiError, jsonOk, readJson } from "@/lib/http";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { optionalString, requireString } from "@/lib/validate";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface ModuleRef {
  id: string;
  course_id: string;
}

interface LessonRef {
  id: string;
  module_id: string;
}

interface ProgressRef {
  lesson_id: string;
  status: string;
}

export async function GET() {
  try {
    const supabase = getSupabaseAdmin();

    const [coursesResult, modulesResult, lessonsResult, progressResult] =
      await Promise.all([
        supabase.from("courses").select("*").order("created_at", { ascending: true }),
        supabase.from("modules").select("id, course_id"),
        supabase.from("lessons").select("id, module_id"),
        supabase.from("progress").select("lesson_id, status"),
      ]);

    if (coursesResult.error) throw coursesResult.error;
    if (modulesResult.error) throw modulesResult.error;
    if (lessonsResult.error) throw lessonsResult.error;
    if (progressResult.error) throw progressResult.error;

    const courses = (coursesResult.data ?? []) as Course[];
    const modules = (modulesResult.data ?? []) as ModuleRef[];
    const lessons = (lessonsResult.data ?? []) as LessonRef[];
    const progress = (progressResult.data ?? []) as ProgressRef[];

    const modulesByCourse = new Map<string, ModuleRef[]>();
    for (const moduleItem of modules) {
      const list = modulesByCourse.get(moduleItem.course_id) ?? [];
      list.push(moduleItem);
      modulesByCourse.set(moduleItem.course_id, list);
    }

    const lessonsByModule = new Map<string, LessonRef[]>();
    for (const lesson of lessons) {
      const list = lessonsByModule.get(lesson.module_id) ?? [];
      list.push(lesson);
      lessonsByModule.set(lesson.module_id, list);
    }

    const completedLessonIds = new Set(
      progress.filter((item) => item.status === "completed").map((item) => item.lesson_id),
    );

    const result: CourseListItem[] = courses.map((course) => {
      const courseModules = modulesByCourse.get(course.id) ?? [];
      const courseLessons = courseModules.flatMap(
        (moduleItem) => lessonsByModule.get(moduleItem.id) ?? [],
      );
      const lessonCount = courseLessons.length;
      const completedCount = courseLessons.filter((lesson) =>
        completedLessonIds.has(lesson.id),
      ).length;

      return {
        ...course,
        moduleCount: courseModules.length,
        lessonCount,
        completedCount,
        progressPercent:
          lessonCount > 0 ? Math.round((completedCount / lessonCount) * 100) : 0,
      };
    });

    return jsonOk({ courses: result });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    const body = await readJson(request);
    const title = requireString(body.title, "课程名称", { max: 120 });
    const description =
      optionalString(body.description, "课程简介", { max: 2000, trim: false }) ?? "";

    const { data, error } = await getSupabaseAdmin()
      .from("courses")
      .insert({ title, description })
      .select("*")
      .single();

    if (error) throw error;

    return jsonOk({ course: data }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
