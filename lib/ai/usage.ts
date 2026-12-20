import { getSupabaseAdmin } from "@/lib/supabase/admin";
import type { DeepSeekUsage } from "@/lib/ai/deepseek";

export interface AiUsageInput {
  route: string;
  model: string;
  usage: DeepSeekUsage;
}

/**
 * 记录 AI token 用量。失败只写日志，不影响 AI 主流程。
 */
export async function logAiUsage(input: AiUsageInput): Promise<void> {
  try {
    const { error } = await getSupabaseAdmin().from("ai_usage").insert({
      route: input.route,
      model: input.model,
      prompt_tokens: input.usage.prompt_tokens,
      completion_tokens: input.usage.completion_tokens,
      total_tokens: input.usage.total_tokens,
    });

    if (error) {
      console.error("[ai_usage]", error.code, error.message);
    }
  } catch (error) {
    console.error("[ai_usage]", error);
  }
}
