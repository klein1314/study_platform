import { env } from "@/lib/env";
import { ApiError, handleApiError, jsonOk, readJson } from "@/lib/http";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import {
  isRecord,
  requireString,
  requireUrl,
} from "@/lib/validate";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    return jsonOk({ publicKey: env.vapidPublicKey });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    const body = await readJson(request);
    const endpoint = requireUrl(body.endpoint, "订阅地址", ["https:"]);

    const keys = isRecord(body.keys) ? body.keys : body;
    const p256dh = requireString(keys.p256dh, "p256dh", {
      min: 1,
      max: 512,
    });
    const auth = requireString(keys.auth, "auth", { min: 1, max: 512 });
    const userAgent = (request.headers.get("user-agent") ?? "").slice(0, 500);

    const { data, error } = await getSupabaseAdmin()
      .from("push_subscriptions")
      .upsert(
        {
          endpoint,
          p256dh,
          auth,
          user_agent: userAgent,
        },
        { onConflict: "endpoint" },
      )
      .select("id, endpoint, created_at, updated_at")
      .single();

    if (error) throw error;

    return jsonOk({ subscription: data }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(request: Request) {
  try {
    const body = await readJson(request);
    const endpoint = requireUrl(body.endpoint, "订阅地址", ["https:"]);

    const { error } = await getSupabaseAdmin()
      .from("push_subscriptions")
      .delete()
      .eq("endpoint", endpoint);

    if (error) throw error;

    return jsonOk({ ok: true });
  } catch (error) {
    return handleApiError(error);
  }
}
