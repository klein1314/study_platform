import type { Progress, ProgressStatus } from "@/types/db";

import { ApiError, handleApiError, jsonOk, readJson } from "@/lib/http";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import {
  optionalInteger,
  requireEnum,
  requireUuid,
} from "@/lib/validate";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const WRITABLE_STATUSES: readonly ProgressStatus[] = ["in_progress", "completed"];

export async function GET(request: Request) {
  try {
    const lessonId = requireUuid(
      new URL(request.url).searchParams.get("lessonId"),
      "课时 ID",
    );
    const supabase = getSupabaseAdmin();

    const lessonResult = await supabase
      .from("lessons")
      .select("id")
      .eq("id", lessonId)
      .maybeSingle();

    if (lessonResult.error) throw lessonResult.error;
    if (!lessonResult.data) throw new ApiError(404, "课时不存在");

    const progressResult = await supabase
      .from("progress")
      .select("*")
      .eq("lesson_id", lessonId)
      .maybeSingle();

    if (progressResult.error) throw progressResult.error;

    const progress: Progress | null = (progressResult.data ?? null) as Progress | null;
    return jsonOk({
      progress: progress ?? {
        id: "",
        lesson_id: lessonId,
        status: "not_started",
        study_seconds: 0,
        completed_at: null,
        last_studied_at: null,
        created_at: "",
        updated_at: "",
      },
    });
  } catch (error) {
    return handleApiError(error);
  }
}

/**
 * 计时器只传 addSeconds；标记完成传 status=completed。
 * 底层使用 record_lesson_progress RPC，completed 为终态，不会被计时器改回 in_progress。
 * POST 与 PATCH 等价；POST 供 navigator.sendBeacon 在隐藏/离开页面时结算使用。
 */
async function updateProgress(request: Request) {
  try {
    const body = await readJson(request);
    const lessonId = requireUuid(body.lessonId, "课时 ID");
    const rawSeconds = optionalInteger(body.addSeconds, "学习秒数", {
      min: 0,
      max: 86400,
    });

    let status: ProgressStatus | null = null;
    if (body.status !== undefined && body.status !== null) {
      status = requireEnum(body.status, "学习状态", WRITABLE_STATUSES);
    }

    const addSeconds = rawSeconds ?? 0;
    if (addSeconds === 0 && status === null) {
      throw new ApiError(400, "至少需要提供 addSeconds 或 status");
    }

    const supabase = getSupabaseAdmin();
    const lessonResult = await supabase
      .from("lessons")
      .select("id")
      .eq("id", lessonId)
      .maybeSingle();

    if (lessonResult.error) throw lessonResult.error;
    if (!lessonResult.data) throw new ApiError(404, "课时不存在");

    const { data, error } = await supabase.rpc("record_lesson_progress", {
      p_lesson_id: lessonId,
      p_add_seconds: addSeconds,
      p_status: status,
    });

    if (error) throw error;

    const progress = (Array.isArray(data) ? data[0] : data) as Progress | null;
    if (!progress) {
      throw new ApiError(500, "学习进度更新失败");
    }

    return jsonOk({ progress });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(request: Request) {
  return updateProgress(request);
}

/** 供 navigator.sendBeacon 使用。 */
export async function POST(request: Request) {
  return updateProgress(request);
}
