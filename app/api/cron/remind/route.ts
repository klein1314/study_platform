import { timingSafeEqualText } from "@/lib/auth";
import { env } from "@/lib/env";
import { ApiError, handleApiError, jsonOk } from "@/lib/http";
import { sendPushToAll } from "@/lib/push/webpush";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { todayUtc } from "@/lib/validate";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 30;

interface PendingTask {
  id: string;
  title: string;
  scheduled_date: string;
}

function isAuthorized(request: Request): boolean {
  const authorization = request.headers.get("authorization") ?? "";

  try {
    return timingSafeEqualText(authorization, `Bearer ${env.cronSecret}`);
  } catch {
    return false;
  }
}

export async function GET(request: Request) {
  try {
    if (!isAuthorized(request)) {
      throw new ApiError(401, "Cron 鉴权失败");
    }

    const today = todayUtc();
    const { data, error } = await getSupabaseAdmin()
      .from("tasks")
      .select("id, title, scheduled_date")
      .eq("completed", false)
      .lte("scheduled_date", today)
      .order("scheduled_date", { ascending: true })
      .order("position", { ascending: true });

    if (error) throw error;

    const pending = (data ?? []) as PendingTask[];
    if (pending.length === 0) {
      return jsonOk({
        ok: true,
        pending: 0,
        total: 0,
        sent: 0,
        failed: 0,
        removed: 0,
        skipped: "no-pending-tasks",
      });
    }

    const preview = pending
      .slice(0, 3)
      .map((task) => task.title)
      .join("；");
    const body =
      pending.length > 3
        ? `${preview} 等 ${pending.length} 项任务，打开自学台查看全部。`
        : `${preview}。打开自学台完成它们吧。`;

    const result = await sendPushToAll({
      title: `学习提醒 · 还有 ${pending.length} 项任务待完成`,
      body,
      url: "/home",
      tag: "study-daily-reminder",
    });

    return jsonOk({
      ok: true,
      pending: pending.length,
      ...result,
      ...(result.total === 0 ? { skipped: "no-subscriptions" } : {}),
    });
  } catch (error) {
    return handleApiError(error);
  }
}
