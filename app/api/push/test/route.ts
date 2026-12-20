import { ApiError, handleApiError, jsonOk } from "@/lib/http";
import { sendPushToAll } from "@/lib/push/webpush";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 30;

export async function POST() {
  try {
    const result = await sendPushToAll({
      title: "自学台 · 测试通知",
      body: "通知已开启，学习提醒会按时送达。",
      url: "/home",
      tag: "study-test",
    });

    if (result.total === 0) {
      throw new ApiError(400, "当前没有可用的推送订阅，请先开启学习提醒");
    }

    if (result.sent === 0 && result.failed > 0) {
      throw new ApiError(502, "测试通知发送失败，请检查 VAPID 配置或稍后重试");
    }

    return jsonOk({ ok: true, ...result });
  } catch (error) {
    return handleApiError(error);
  }
}
