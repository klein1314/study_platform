import type { Course, Lesson, Module, StudyPlan, Task } from "@/types/db";

import { deepseekChatCompletion } from "@/lib/ai/deepseek";
import { normalizePlanItems, parseJsonArray } from "@/lib/ai/json";
import { buildPlanMessages } from "@/lib/ai/prompts";
import { logAiUsage } from "@/lib/ai/usage";
import { ApiError, handleApiError, jsonOk, readJson } from "@/lib/http";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import {
  addDays,
  optionalInteger,
  requireDateString,
  requireString,
  todayUtc,
} from "@/lib/validate";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

function normalizeTitle(value: string): string {
  return value.normalize("NFKC").replace(/\s+/g, " ").trim().toLowerCase();
}

export async function POST(request: Request) {
  try {
    const body = await readJson(request);
    const goal = requireString(body.goal, "学习目标", { max: 1000 });
    const days =
      optionalInteger(body.days, "计划天数", { min: 1, max: 30 }) ?? 7;
    const dailyMinutes =
      optionalInteger(body.dailyMinutes, "每日学习时长", {
        min: 15,
        max: 720,
      }) ?? 60;
    const startDate =
      body.startDate === undefined
        ? todayUtc()
        : requireDateString(body.startDate, "开始日期");
    const endDate = addDays(startDate, days - 1);

    const supabase = getSupabaseAdmin();

    const [lessonsResult, modulesResult, coursesResult] = await Promise.all([
      supabase.from("lessons").select("id, module_id, title").order("position", {
        ascending: true,
      }),
      supabase.from("modules").select("id, course_id, title"),
      supabase.from("courses").select("id, title"),
    ]);

    if (lessonsResult.error) throw lessonsResult.error;
    if (modulesResult.error) throw modulesResult.error;
    if (coursesResult.error) throw coursesResult.error;

    type LessonRef = Pick<Lesson, "id" | "module_id" | "title">;
    type ModuleRef = Pick<Module, "id" | "course_id" | "title">;
    type CourseRef = Pick<Course, "id" | "title">;

    const lessons = (lessonsResult.data ?? []) as LessonRef[];
    const modules = (modulesResult.data ?? []) as ModuleRef[];
    const courses = (coursesResult.data ?? []) as CourseRef[];

    const moduleById = new Map(modules.map((item) => [item.id, item]));
    const courseById = new Map(courses.map((course) => [course.id, course]));
    const lessonIdByTitle = new Map<string, string>();
    const lessonsForPrompt = lessons.map((lesson) => {
      const moduleInfo = moduleById.get(lesson.module_id);
      const course = moduleInfo ? courseById.get(moduleInfo.course_id) : undefined;
      const key = normalizeTitle(lesson.title);
      if (!lessonIdByTitle.has(key)) {
        lessonIdByTitle.set(key, lesson.id);
      }
      return {
        title: lesson.title,
        moduleTitle: moduleInfo?.title ?? "未分章",
        courseTitle: course?.title ?? "未分类",
      };
    });

    const result = await deepseekChatCompletion({
      messages: buildPlanMessages({
        goal,
        startDate,
        endDate,
        days,
        dailyMinutes,
        lessons: lessonsForPrompt,
      }),
      temperature: 0.35,
      maxTokens: 3000,
    });

    await logAiUsage({
      route: "ai/generate-plan",
      model: result.model,
      usage: result.usage,
    });

    const parsed = parseJsonArray(result.content);
    if (!parsed.ok) {
      throw new ApiError(502, parsed.error, parsed.raw);
    }

    const { tasks: planItems } = normalizePlanItems(parsed.data, {
      startDate,
      endDate,
    });

    if (planItems.length === 0) {
      throw new ApiError(
        502,
        "AI 返回的学习计划格式不正确，请重试",
        result.content,
      );
    }

    const planTitleSuffix = " · 学习计划";
    const titleBase =
      goal.length > 160 - planTitleSuffix.length
        ? goal.slice(0, 160 - planTitleSuffix.length)
        : goal;
    const planTitle = `${titleBase}${planTitleSuffix}`;

    const planResult = await supabase
      .from("study_plans")
      .insert({
        title: planTitle,
        goal,
        start_date: startDate,
        end_date: endDate,
      })
      .select("*")
      .single();

    if (planResult.error) throw planResult.error;
    const plan = planResult.data as StudyPlan;

    const positionByDate = new Map<string, number>();
    const taskRows = planItems.map((item) => {
      const position = positionByDate.get(item.date) ?? 0;
      positionByDate.set(item.date, position + 1);
      const lessonId = item.lessonTitle
        ? lessonIdByTitle.get(normalizeTitle(item.lessonTitle)) ?? null
        : null;

      return {
        plan_id: plan.id,
        lesson_id: lessonId,
        title: item.title,
        lesson_title: item.lessonTitle,
        scheduled_date: item.date,
        estimated_minutes: item.estimatedMinutes,
        completed: false,
        position,
      };
    });

    const tasksResult = await supabase
      .from("tasks")
      .insert(taskRows)
      .select("*");

    if (tasksResult.error) {
      // 任务写入失败时删除刚创建的计划，避免留下空计划。
      await supabase.from("study_plans").delete().eq("id", plan.id);
      throw tasksResult.error;
    }

    return jsonOk(
      { plan, tasks: (tasksResult.data ?? []) as Task[] },
      { status: 201 },
    );
  } catch (error) {
    return handleApiError(error);
  }
}
