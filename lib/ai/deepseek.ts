import { ApiError } from "@/lib/http";
import { env } from "@/lib/env";

export type DeepSeekRole = "system" | "user" | "assistant";

export interface DeepSeekMessage {
  role: DeepSeekRole;
  content: string;
}

export interface DeepSeekUsage {
  prompt_tokens: number;
  completion_tokens: number;
  total_tokens: number;
}

export interface DeepSeekResult {
  content: string;
  usage: DeepSeekUsage;
  model: string;
}

export interface DeepSeekChatOptions {
  messages: DeepSeekMessage[];
  temperature?: number;
  maxTokens?: number;
}

function normalizeUsage(raw: unknown): DeepSeekUsage {
  const usage =
    typeof raw === "object" && raw !== null
      ? (raw as Record<string, unknown>)
      : {};

  const read = (key: string): number =>
    typeof usage[key] === "number" && Number.isFinite(usage[key])
      ? Math.max(0, Math.round(usage[key] as number))
      : 0;

  return {
    prompt_tokens: read("prompt_tokens"),
    completion_tokens: read("completion_tokens"),
    total_tokens: read("total_tokens"),
  };
}

/**
 * DeepSeek 服务端调用封装。
 * 只读取服务端环境变量；浏览器端不会拿到 key、base url 或 model。
 */
export async function deepseekChatCompletion(
  options: DeepSeekChatOptions,
): Promise<DeepSeekResult> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 55_000);

  try {
    const response = await fetch(`${env.deepseekBaseUrl}/chat/completions`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${env.deepseekApiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: env.deepseekModel,
        messages: options.messages.map((message) => ({
          role: message.role,
          content: message.content,
        })),
        temperature: options.temperature ?? 0.35,
        max_tokens: options.maxTokens ?? 2400,
        stream: false,
      }),
      signal: controller.signal,
      cache: "no-store",
    });

    const rawText = await response.text();
    let payload: unknown;

    try {
      payload = JSON.parse(rawText);
    } catch {
      throw new ApiError(502, "AI 服务返回了无法解析的响应", rawText.slice(0, 8000));
    }

    if (!response.ok) {
      console.error(`[deepseek] HTTP ${response.status}: ${rawText.slice(0, 1000)}`);
      throw new ApiError(
        502,
        `AI 服务调用失败（HTTP ${response.status}），请稍后重试`,
        rawText.slice(0, 8000),
      );
    }

    const data =
      typeof payload === "object" && payload !== null
        ? (payload as Record<string, unknown>)
        : null;
    const choices = Array.isArray(data?.choices) ? data.choices : [];
    const first = choices[0] as
      | { message?: { content?: unknown } }
      | undefined;
    const content = first?.message?.content;

    if (typeof content !== "string" || content.trim() === "") {
      throw new ApiError(502, "AI 未返回有效内容，请稍后重试", rawText.slice(0, 8000));
    }

    return {
      content,
      usage: normalizeUsage(data?.usage),
      model:
        typeof data?.model === "string" && data.model.trim() !== ""
          ? data.model
          : env.deepseekModel,
    };
  } catch (error) {
    if (error instanceof ApiError) {
      throw error;
    }

    if (error instanceof Error && error.name === "AbortError") {
      throw new ApiError(504, "AI 响应超时，请稍后重试");
    }

    console.error("[deepseek]", error);
    throw new ApiError(502, "AI 服务暂时不可用，请稍后重试");
  } finally {
    clearTimeout(timeout);
  }
}
