import type { AiConversation, AiMessage, AiRole } from "@/types/db";

import {
  deepseekChatCompletion,
  type DeepSeekMessage,
  type DeepSeekRole,
} from "@/lib/ai/deepseek";
import { CHAT_SYSTEM_PROMPT } from "@/lib/ai/prompts";
import { logAiUsage } from "@/lib/ai/usage";
import { ApiError, handleApiError, jsonOk, readJson } from "@/lib/http";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import {
  optionalUuid,
  requireString,
  requireUuid,
} from "@/lib/validate";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const HISTORY_LIMIT = 20;

async function loadMessages(conversationId: string): Promise<AiMessage[]> {
  const { data, error } = await getSupabaseAdmin()
    .from("ai_messages")
    .select("*")
    .eq("conversation_id", conversationId)
    .order("created_at", { ascending: false })
    .limit(HISTORY_LIMIT);

  if (error) throw error;
  return ((data ?? []) as AiMessage[]).reverse();
}

export async function GET(request: Request) {
  try {
    const rawConversationId = new URL(request.url).searchParams.get(
      "conversationId",
    );
    const supabase = getSupabaseAdmin();

    let conversation: AiConversation | null = null;

    if (rawConversationId) {
      const conversationId = requireUuid(rawConversationId, "会话 ID");
      const result = await supabase
        .from("ai_conversations")
        .select("*")
        .eq("id", conversationId)
        .maybeSingle();

      if (result.error) throw result.error;
      if (!result.data) throw new ApiError(404, "AI 会话不存在");
      conversation = result.data as AiConversation;
    } else {
      const result = await supabase
        .from("ai_conversations")
        .select("*")
        .order("updated_at", { ascending: false })
        .limit(1)
        .maybeSingle();

      if (result.error) throw result.error;
      conversation = (result.data ?? null) as AiConversation | null;
    }

    if (!conversation) {
      return jsonOk({ conversation: null, messages: [] });
    }

    const messages = await loadMessages(conversation.id);
    return jsonOk({ conversation, messages });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    const body = await readJson(request);
    const message = requireString(body.message, "消息内容", { max: 4000 });
    const conversationId = optionalUuid(body.conversationId, "会话 ID");
    const supabase = getSupabaseAdmin();

    let conversation: AiConversation | null = null;
    let history: AiMessage[] = [];

    if (conversationId) {
      const conversationResult = await supabase
        .from("ai_conversations")
        .select("*")
        .eq("id", conversationId)
        .maybeSingle();

      if (conversationResult.error) throw conversationResult.error;
      if (!conversationResult.data) throw new ApiError(404, "AI 会话不存在");

      conversation = conversationResult.data as AiConversation;
      history = await loadMessages(conversation.id);
    }

    const modelMessages: DeepSeekMessage[] = [
      { role: "system", content: CHAT_SYSTEM_PROMPT },
      ...history
        .filter(
          (item): item is AiMessage & { role: DeepSeekRole } =>
            item.role === "system" || item.role === "user" || item.role === "assistant",
        )
        .map((item) => ({
          role: item.role,
          content: item.content,
        })),
      { role: "user", content: message },
    ];

    const result = await deepseekChatCompletion({
      messages: modelMessages,
      temperature: 0.5,
      maxTokens: 2000,
    });

    await logAiUsage({
      route: "ai/chat",
      model: result.model,
      usage: result.usage,
    });

    let createdConversation = false;

    if (!conversation) {
      const title =
        message.replace(/\s+/g, " ").trim().slice(0, 40) || "新对话";
      const conversationResult = await supabase
        .from("ai_conversations")
        .insert({ title })
        .select("*")
        .single();

      if (conversationResult.error) throw conversationResult.error;
      conversation = conversationResult.data as AiConversation;
      createdConversation = true;
    }

    const userRole: AiRole = "user";
    const assistantRole: AiRole = "assistant";

    const messagesResult = await supabase.from("ai_messages").insert([
      {
        conversation_id: conversation.id,
        role: userRole,
        content: message,
      },
      {
        conversation_id: conversation.id,
        role: assistantRole,
        content: result.content,
      },
    ]);

    if (messagesResult.error) {
      if (createdConversation) {
        await supabase.from("ai_conversations").delete().eq("id", conversation.id);
      }
      throw messagesResult.error;
    }

    const updateResult = await supabase
      .from("ai_conversations")
      .update({ updated_at: new Date().toISOString() })
      .eq("id", conversation.id);

    if (updateResult.error) {
      console.error("[ai/chat] failed to update conversation timestamp", updateResult.error);
    }

    return jsonOk({
      conversationId: conversation.id,
      reply: result.content,
      conversation,
    });
  } catch (error) {
    return handleApiError(error);
  }
}
