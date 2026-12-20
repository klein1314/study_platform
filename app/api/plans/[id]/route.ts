import type { StudyPlan, Task } from "@/types/db";

import { ApiError, handleApiError, jsonOk } from "@/lib/http";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { requireUuid } from "@/lib/validate";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface PlanContext {
  params: { id: string };
}

export async function GET(_request: Request, context: PlanContext) {
  try {
    const id = requireUuid(context.params.id, "计划 ID");
    const supabase = getSupabaseAdmin();

    const [planResult, tasksResult] = await Promise.all([
      supabase.from("study_plans").select("*").eq("id", id).maybeSingle(),
      supabase
        .from("tasks")
        .select("*")
        .eq("plan_id", id)
        .order("scheduled_date", { ascending: true })
        .order("position", { ascending: true }),
    ]);

    if (planResult.error) throw planResult.error;
    if (tasksResult.error) throw tasksResult.error;
    if (!planResult.data) throw new ApiError(404, "学习计划不存在");

    const plan = planResult.data as StudyPlan;
    const tasks = (tasksResult.data ?? []) as Task[];

    return jsonOk({ plan: { ...plan, tasks } });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(_request: Request, context: PlanContext) {
  try {
    const id = requireUuid(context.params.id, "计划 ID");

    const { data, error } = await getSupabaseAdmin()
      .from("study_plans")
      .delete()
      .eq("id", id)
      .select("id");

    if (error) throw error;
    if (!data || data.length === 0) throw new ApiError(404, "学习计划不存在");

    return jsonOk({ ok: true });
  } catch (error) {
    return handleApiError(error);
  }
}
