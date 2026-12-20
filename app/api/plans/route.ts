import type { StudyPlan, Task } from "@/types/db";
import type { PlanWithTasks } from "@/types/api";

import { handleApiError, jsonOk } from "@/lib/http";
import { getSupabaseAdmin } from "@/lib/supabase/admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const supabase = getSupabaseAdmin();

    const [plansResult, tasksResult] = await Promise.all([
      supabase
        .from("study_plans")
        .select("*")
        .order("created_at", { ascending: false }),
      supabase
        .from("tasks")
        .select("*")
        .order("scheduled_date", { ascending: true })
        .order("position", { ascending: true }),
    ]);

    if (plansResult.error) throw plansResult.error;
    if (tasksResult.error) throw tasksResult.error;

    const plans = (plansResult.data ?? []) as StudyPlan[];
    const tasks = (tasksResult.data ?? []) as Task[];
    const tasksByPlan = new Map<string, Task[]>();

    for (const task of tasks) {
      const list = tasksByPlan.get(task.plan_id) ?? [];
      list.push(task);
      tasksByPlan.set(task.plan_id, list);
    }

    const result: PlanWithTasks[] = plans.map((plan) => ({
      ...plan,
      tasks: tasksByPlan.get(plan.id) ?? [],
    }));

    return jsonOk({ plans: result });
  } catch (error) {
    return handleApiError(error);
  }
}
