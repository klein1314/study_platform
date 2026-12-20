import webpush from "web-push";
import { env } from "@/lib/env";
import { ApiError } from "@/lib/http";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import type { PushSubscriptionRow } from "@/types/db";

export interface PushPayload {
  title: string;
  body: string;
  url?: string;
  tag?: string;
  icon?: string;
}

export interface PushSendResult {
  total: number;
  sent: number;
  failed: number;
  removed: number;
}

let vapidConfigured = false;

function ensureVapidConfigured(): void {
  if (vapidConfigured) {
    return;
  }

  try {
    webpush.setVapidDetails(
      env.vapidSubject,
      env.vapidPublicKey,
      env.vapidPrivateKey,
    );
    vapidConfigured = true;
  } catch (error) {
    console.error("[webpush] VAPID configuration failed", error);
    throw new ApiError(500, "推送服务未正确配置，请检查 VAPID 环境变量");
  }
}

function getStatusCode(error: unknown): number | null {
  if (
    typeof error === "object" &&
    error !== null &&
    "statusCode" in error &&
    typeof (error as { statusCode?: unknown }).statusCode === "number"
  ) {
    return (error as { statusCode: number }).statusCode;
  }
  return null;
}

/**
 * 向所有已保存的订阅发送通知。
 * 404 / 410 表示订阅已失效，立即从数据库删除。
 */
export async function sendPushToAll(
  payload: PushPayload,
): Promise<PushSendResult> {
  ensureVapidConfigured();

  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .from("push_subscriptions")
    .select("id, endpoint, p256dh, auth");

  if (error) {
    throw error;
  }

  const subscriptions = (data ?? []) as Pick<
    PushSubscriptionRow,
    "id" | "endpoint" | "p256dh" | "auth"
  >[];

  if (subscriptions.length === 0) {
    return { total: 0, sent: 0, failed: 0, removed: 0 };
  }

  let sent = 0;
  let failed = 0;
  const invalidIds: string[] = [];

  await Promise.all(
    subscriptions.map(async (subscription) => {
      try {
        await webpush.sendNotification(
          {
            endpoint: subscription.endpoint,
            keys: {
              p256dh: subscription.p256dh,
              auth: subscription.auth,
            },
          },
          JSON.stringify(payload),
          {
            TTL: 3600,
            urgency: "normal",
          },
        );
        sent += 1;
      } catch (sendError) {
        const statusCode = getStatusCode(sendError);
        if (statusCode === 404 || statusCode === 410) {
          invalidIds.push(subscription.id);
        } else {
          failed += 1;
          console.error(
            `[webpush] send failed${statusCode ? ` (${statusCode})` : ""}`,
            sendError instanceof Error ? sendError.message : sendError,
          );
        }
      }
    }),
  );

  if (invalidIds.length > 0) {
    const { error: deleteError } = await supabase
      .from("push_subscriptions")
      .delete()
      .in("id", invalidIds);

    if (deleteError) {
      console.error("[webpush] failed to delete invalid subscriptions", deleteError.message);
    }
  }

  return {
    total: subscriptions.length,
    sent,
    failed,
    removed: invalidIds.length,
  };
}
