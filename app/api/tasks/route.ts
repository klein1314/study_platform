import type { Task } from "@/types/db";

import { ApiError, handleApiError, jsonOk, readJson } from "@/lib/http";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import {
  requireBoolean,
  requireDateString,
  requireUuid,
} from "@/lib/validate";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const searchParams = new URL(request.url).searchParams;
    const rawDate = searchParams.get("date");
    const rawPlanId = searchParams.get("planId");

    const date = rawDate ? requireDateString(rawDate, "日期") : null;
    const planId = rawPlanId ? requireUuid(rawPlanId, "计划 ID") : null;

    let query = getSupabaseAdmin()
      .from("tasks")
      .select("*")
      .order("scheduled_date", { ascending: true })
      .order("position", { ascending: true });

    if (date) {
      query = query.eq("scheduled_date", date);
    }
    if (planId) {
      query = query.eq("plan_id", planId);
    }

    const { data, error } = await query;
    if (error) throw error;

    return jsonOk({ tasks: (data ?? []) as Task[] });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(request: Request) {
  try {
    const body = await readJson(request);
    const id = requireUuid(body.id, "任务 ID");
    const completed = requireBoolean(body.completed, "完成状态");

    const { data, error } = await getSupabaseAdmin()
      .from("tasks")
      .update({
        completed,
        completed_at: completed ? new Date().toISOString() : null,
      })
      .eq("id", id)
      .select("*")
      .maybeSingle();

    if (error) throw error;
    if (!data) throw new ApiError(404, "任务不存在");

    return jsonOk({ task: data });
  } catch (error) {
    return handleApiError(error);
  }
}
