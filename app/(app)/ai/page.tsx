"use client";

import { useCallback, useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react";

import { ErrorNotice } from "@/components/ui";
import { Icon } from "@/components/Icon";
import { LoadingState } from "@/components/LoadingState";
import { MarkdownView } from "@/components/MarkdownView";
import { PageHeader } from "@/components/PageHeader";
import { useToast } from "@/components/ToastProvider";
import { apiGet, apiPost, errorMessage } from "@/lib/client/api";

import type { AiConversation, AiMessage } from "@/types/db";

interface ChatGetResponse {
  conversation: AiConversation | null;
  messages: AiMessage[];
}

interface ChatPostResponse {
  conversationId: string;
  reply: string;
  conversation: AiConversation;
}

const suggestionPrompts = [
  "帮我解释一个我总记不住的概念",
  "我今天该先学什么？",
  "用一个例子讲清楚费曼学习法",
];

export default function AiPage() {
  const toast = useToast();

  const [messages, setMessages] = useState<AiMessage[]>([]);
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);

  const bottomRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await apiGet<ChatGetResponse>("/api/ai/chat");
      setConversationId(response.conversation?.id ?? null);
      setMessages(response.messages ?? []);
    } catch (loadError) {
      setError(errorMessage(loadError));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ block: "end", behavior: "smooth" });
  }, [messages, sending]);

  async function sendMessage(text?: string) {
    const content = (text ?? input).trim();
    if (!content || sending) return;

    const previousMessages = messages;
    const optimisticUserId = `local-user-${Date.now()}`;
    const optimisticUser: AiMessage = {
      id: optimisticUserId,
      conversation_id: conversationId ?? "",
      role: "user",
      content,
      created_at: new Date().toISOString(),
    };

    setMessages((current) => [...current, optimisticUser]);
    setInput("");
    setSending(true);

    try {
      const response = await apiPost<ChatPostResponse>("/api/ai/chat", {
        message: content,
        ...(conversationId ? { conversationId } : {}),
      });

      setConversationId(response.conversationId);
      const assistantMessage: AiMessage = {
        id: `local-assistant-${Date.now()}`,
        conversation_id: response.conversationId,
        role: "assistant",
        content: response.reply,
        created_at: new Date().toISOString(),
      };
      setMessages((current) => [...current, assistantMessage]);
      window.setTimeout(() => inputRef.current?.focus(), 50);
    } catch (sendError) {
      setMessages(previousMessages);
      setInput(content);
      toast(errorMessage(sendError), "error");
    } finally {
      setSending(false);
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void sendMessage();
  }

  function handleInputKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.nativeEvent.isComposing) {
      return;
    }
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      void sendMessage();
    }
  }

  function startNewChat() {
    if (sending) return;
    setConversationId(null);
    setMessages([]);
    setInput("");
    setError(null);
    inputRef.current?.focus();
  }

  if (loading) {
    return (
      <div>
        <PageHeader kicker="AI" title="AI 学习助手" subtitle="正在连接你的学习对话…" />
        <LoadingState label="正在加载对话…" className="min-h-[50dvh]" />
      </div>
    );
  }

  return (
    <div className="pb-24">
      <PageHeader
        kicker="AI"
        title="AI 学习助手"
        subtitle="解释概念、梳理思路、陪你拆解一道题。"
        action={
          <button
            type="button"
            disabled={sending}
            onClick={startNewChat}
            className="inline-flex h-9 items-center gap-1.5 rounded-full border border-line bg-white/70 px-3 text-[11px] font-semibold text-ink-soft transition hover:bg-paper-deep/70 disabled:opacity-50"
          >
            <Icon name="plus" className="h-4 w-4" />
            新对话
          </button>
        }
      />

      {error ? (
        <ErrorNotice message={error} onRetry={() => void load()} />
      ) : (
        <>
          {messages.length === 0 ? (
            <div className="pt-2">
              <div className="rounded-[24px] border border-line bg-surface p-4 shadow-card">
                <div className="flex items-start gap-3">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-soft text-brand">
                    <Icon name="sparkles" className="h-[18px] w-[18px]" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-ink">
                      你好，我是你的学习助手。
                    </p>
                    <p className="mt-1.5 text-xs leading-relaxed text-muted">
                      可以把难懂的概念、做错的题，或者不知道如何安排的学习任务丢给我。
                    </p>
                  </div>
                </div>
              </div>

              <div className="mt-5">
                <p className="mb-2 px-1 text-[10px] font-bold tracking-[0.16em] text-brand/70">
                  可以这样问我
                </p>
                <div className="space-y-2">
                  {suggestionPrompts.map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      onClick={() => void sendMessage(prompt)}
                      className="flex w-full items-center justify-between gap-3 rounded-2xl border border-line bg-surface px-3.5 py-3 text-left text-[12px] font-medium text-ink-soft shadow-card transition hover:border-brand/20 hover:bg-brand-soft/30 active:scale-[0.99]"
                    >
                      {prompt}
                      <Icon name="arrowRight" className="h-3.5 w-3.5 shrink-0 text-muted" />
                    </button>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              {messages.map((message) =>
                message.role === "user" ? (
                  <div key={message.id} className="flex justify-end">
                    <div className="max-w-[86%] whitespace-pre-wrap rounded-[22px] rounded-br-md bg-brand px-4 py-2.5 text-[13px] font-medium leading-relaxed text-white shadow-[0_8px_18px_rgba(31,107,90,0.18)]">
                      {message.content}
                    </div>
                  </div>
                ) : (
                  <div key={message.id} className="flex items-start gap-2.5">
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand-soft text-brand">
                      <Icon name="sparkles" className="h-4 w-4" />
                    </div>
                    <div className="min-w-0 max-w-[86%] rounded-[22px] rounded-tl-md border border-line bg-surface px-4 py-3 shadow-card">
                      <MarkdownView content={message.content} className="text-[13.5px] leading-relaxed" />
                    </div>
                  </div>
                ),
              )}
            </div>
          )}

          {sending ? (
            <div className="mt-4 flex items-start gap-2.5">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand-soft text-brand">
                <Icon name="sparkles" className="h-4 w-4" />
              </div>
              <div className="flex items-center gap-1 rounded-[22px] rounded-tl-md border border-line bg-surface px-4 py-3.5 text-brand shadow-card">
                <span className="typing-dot" />
                <span className="typing-dot" />
                <span className="typing-dot" />
              </div>
            </div>
          ) : null}

          <div ref={bottomRef} className="h-1" />
        </>
      )}

      {!error ? (
        <form
          onSubmit={handleSubmit}
          className="fixed bottom-[calc(86px+env(safe-area-inset-bottom))] left-1/2 z-30 w-full max-w-md -translate-x-1/2 px-3"
        >
          <div className="flex items-end gap-2 rounded-[24px] border border-line bg-surface/95 p-2 shadow-lift backdrop-blur-xl">
            <label htmlFor="ai-input" className="sr-only">
              向 AI 提问
            </label>
            <textarea
              id="ai-input"
              ref={inputRef}
              rows={1}
              value={input}
              onChange={(event) => setInput(event.target.value)}
              onKeyDown={handleInputKeyDown}
              placeholder="问问学习上的问题…"
              maxLength={4000}
              disabled={sending}
              className="max-h-32 min-h-[44px] flex-1 resize-none rounded-2xl bg-paper/60 px-3.5 py-2.5 text-[13px] leading-relaxed text-ink outline-none placeholder:text-muted/70 focus:bg-white focus:ring-2 focus:ring-brand/10"
            />
            <button
              type="submit"
              disabled={sending || !input.trim()}
              aria-label="发送消息"
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-brand text-white shadow-[0_8px_18px_rgba(31,107,90,0.24)] transition active:scale-95 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <Icon name="send" className="h-[18px] w-[18px]" />
            </button>
          </div>
          <p className="mt-1.5 pb-1 text-center text-[9px] leading-relaxed text-muted">
            AI 可能会出错，请核对重要内容。
          </p>
        </form>
      ) : null}
    </div>
  );
}
