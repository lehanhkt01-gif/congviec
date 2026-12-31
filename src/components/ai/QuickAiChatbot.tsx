"use client";

import React, { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  Bot,
  Check,
  Loader2,
  Maximize2,
  Minimize2,
  Send,
  Sparkles,
  X,
} from "lucide-react";
import type { UserProfile } from "@/components/types";

export type AiActionType =
  | "create_task"
  | "update_task"
  | "submit_task_result";

export interface AiActionDetail {
  label: string;
  value: string;
}

export interface AiPendingAction {
  type: AiActionType;
  summary: string;
  details: AiActionDetail[];
  payload: Record<string, unknown>;
}

interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  toolUsed?: string;
  pendingAction?: AiPendingAction | null;
  actionState?: "pending" | "confirming" | "confirmed" | "cancelled" | "error";
  actionFeedback?: string;
  isError?: boolean;
}

interface SuggestionChip {
  label: string;
  prompt: string;
  hideForGuest?: boolean;
}

const SUGGESTION_CHIPS: SuggestionChip[] = [
  { label: "Việc quá hạn?", prompt: "Tôi có việc nào đang quá hạn không?" },
  {
    label: "Thêm việc hôm nay",
    prompt: "Giúp tôi thêm một công việc mới cho hôm nay",
    hideForGuest: true,
  },
  { label: "Điểm KPI tháng", prompt: "Xem điểm KPI tháng hiện tại của tôi" },
  {
    label: "Cập nhật kết quả",
    prompt: "Giúp tôi cập nhật kết quả công việc",
    hideForGuest: true,
  },
];

export interface QuickAiChatbotProps {
  user: UserProfile;
}

export function QuickAiChatbot({ user }: QuickAiChatbotProps) {
  const router = useRouter();
  const isGuest = user.role === "GUEST";

  const [isOpen, setIsOpen] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [providerMode, setProviderMode] = useState<string | null>(null);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const visibleChips = SUGGESTION_CHIPS.filter(
    (chip) => !(isGuest && chip.hideForGuest),
  );

  // Zero-Overlap: announce AI panel open; close when another floating panel opens
  useEffect(() => {
    if (!isOpen) return;
    window.dispatchEvent(
      new CustomEvent("easup:floating-open", { detail: { panel: "AI" } })
    );
  }, [isOpen]);

  useEffect(() => {
    function handleFloatingOpen(evt: Event) {
      const panel = (evt as CustomEvent<{ panel?: string }>).detail?.panel;
      if (panel && panel !== "AI") {
        setIsOpen(false);
      }
    }
    window.addEventListener("easup:floating-open", handleFloatingOpen);
    return () =>
      window.removeEventListener("easup:floating-open", handleFloatingOpen);
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isSending, isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const timer = window.setTimeout(() => {
      inputRef.current?.focus();
    }, 80);

    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setIsOpen(false);
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen]);

  async function sendMessage(rawText: string) {
    const text = rawText.trim();
    if (!text || isSending) return;

    setErrorBanner(null);
    const userMsg: ChatMessage = {
      id: `u-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      role: "user",
      content: text,
    };

    const historyPayload = messages
      .filter((m) => !m.isError)
      .slice(-10)
      .map((m) => ({
        role: m.role,
        content: m.content,
      }));

    setMessages((prev) => [...prev, userMsg]);
    setInput("");
    setIsSending(true);

    try {
      const res = await fetch("/api/ai/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: text,
          history: historyPayload,
        }),
      });

      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        const errText =
          typeof data?.error === "string" && data.error.trim()
            ? data.error
            : `Không thể kết nối Trợ lý AI (HTTP ${res.status}).`;
        setErrorBanner(errText);
        setMessages((prev) => [
          ...prev,
          {
            id: `err-${Date.now()}`,
            role: "assistant",
            content: errText,
            isError: true,
          },
        ]);
        return;
      }

      if (typeof data?.providerMode === "string") {
        setProviderMode(data.providerMode);
      }

      const pendingAction: AiPendingAction | null =
        data?.pendingAction &&
        typeof data.pendingAction === "object" &&
        typeof data.pendingAction.type === "string"
          ? (data.pendingAction as AiPendingAction)
          : null;

      const replyText =
        typeof data?.reply === "string" && data.reply.trim()
          ? data.reply
          : "Đã xử lý yêu cầu.";

      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          role: "assistant",
          content: replyText,
          toolUsed: typeof data?.toolUsed === "string" ? data.toolUsed : undefined,
          pendingAction,
          actionState: pendingAction ? "pending" : undefined,
        },
      ]);
    } catch {
      const errText = "Lỗi kết nối mạng khi gọi Trợ lý AI. Vui lòng thử lại.";
      setErrorBanner(errText);
      setMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          role: "assistant",
          content: errText,
          isError: true,
        },
      ]);
    } finally {
      setIsSending(false);
    }
  }

  async function handleConfirmAction(messageId: string, action: AiPendingAction) {
    setMessages((prev) =>
      prev.map((m) =>
        m.id === messageId
          ? { ...m, actionState: "confirming", actionFeedback: undefined }
          : m,
      ),
    );

    try {
      const res = await fetch("/api/ai/confirm", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: {
            type: action.type,
            payload: action.payload,
          },
        }),
      });

      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        const errMsg =
          typeof data?.error === "string" && data.error.trim()
            ? data.error
            : res.status === 403
              ? "Thao tác bị từ chối (403 Forbidden) do vi phạm phân quyền hoặc khóa thời gian."
              : `Không thể thực hiện thao tác (HTTP ${res.status}).`;

        setMessages((prev) =>
          prev.map((m) =>
            m.id === messageId
              ? {
                  ...m,
                  actionState: "error",
                  actionFeedback: errMsg,
                }
              : m,
          ),
        );
        return;
      }

      const successMsg =
        typeof data?.message === "string" && data.message.trim()
          ? data.message
          : "Đã thực hiện thao tác thành công.";

      setMessages((prev) =>
        prev.map((m) =>
          m.id === messageId
            ? {
                ...m,
                actionState: "confirmed",
                actionFeedback: successMsg,
              }
            : m,
        ),
      );

      router.refresh();
      window.dispatchEvent(
        new CustomEvent("congviec:ai-action-confirmed", {
          detail: { type: action.type, data },
        }),
      );
    } catch {
      setMessages((prev) =>
        prev.map((m) =>
          m.id === messageId
            ? {
                ...m,
                actionState: "error",
                actionFeedback: "Lỗi kết nối khi xác nhận thao tác. Vui lòng thử lại.",
              }
            : m,
        ),
      );
    }
  }

  function handleCancelAction(messageId: string) {
    setMessages((prev) =>
      prev.map((m) =>
        m.id === messageId
          ? {
              ...m,
              actionState: "cancelled",
              actionFeedback: "Đã hủy thao tác.",
            }
          : m,
      ),
    );
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    void sendMessage(input);
  }

  return (
    <>
      {/* Mini FAB 48x48px */}
      {!isOpen ? (
        <button
          type="button"
          onClick={() => setIsOpen(true)}
          aria-label="Mở Trợ lý công vụ AI"
          title="Trợ lý công vụ AI"
          className="fixed bottom-20 right-4 z-40 flex h-12 w-12 items-center justify-center rounded-full bg-blue-600 text-white shadow-lg transition-all hover:bg-blue-700 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2 md:bottom-6 md:right-6"
        >
          <Bot className="h-5 w-5 shrink-0" aria-hidden="true" />
        </button>
      ) : null}

      {/* Mobile backdrop */}
      {isOpen ? (
        <div
          className="fixed inset-0 z-40 bg-stone-900/30 backdrop-blur-[1px] md:hidden"
          onClick={() => setIsOpen(false)}
          aria-hidden="true"
        />
      ) : null}

      {/* Chat Panel: Mobile Bottom Sheet (<768px) / Desktop Floating Box (>=768px) */}
      {isOpen ? (
        <section
          role="dialog"
          aria-label="Trợ lý công vụ AI"
          className={`fixed inset-x-0 bottom-0 z-50 flex flex-col overflow-x-hidden border border-stone-200 bg-surface-card shadow-2xl transition-all duration-200 rounded-t-2xl md:inset-x-auto md:bottom-6 md:right-6 md:h-[480px] md:w-[360px] md:rounded-2xl ${
            isExpanded ? "h-[90vh]" : "h-[65vh]"
          }`}
        >
          {/* Header */}
          <div className="flex shrink-0 items-center justify-between gap-2 border-b border-stone-200 bg-surface-warm px-3 py-2.5">
            <div className="flex min-w-0 items-center gap-2">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-blue-600 text-white">
                <Sparkles className="h-4 w-4" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <h2 className="truncate text-sm font-bold text-stone-900">
                  Trợ lý công vụ AI
                </h2>
                <p className="truncate text-[11px] text-stone-500">
                  {isGuest
                    ? "Chế độ Khách (Tra cứu chỉ đọc)"
                    : providerMode
                      ? `Chế độ: ${providerMode}`
                      : "Tra cứu nhanh & thao tác có xác nhận"}
                </p>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-1">
              <button
                type="button"
                onClick={() => setIsExpanded((v) => !v)}
                aria-label={isExpanded ? "Thu gọn khung chat" : "Mở rộng khung chat"}
                className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg text-stone-600 transition-colors hover:bg-surface-muted hover:text-stone-900 active:bg-stone-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 md:hidden"
              >
                {isExpanded ? (
                  <Minimize2 className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Maximize2 className="h-4 w-4" aria-hidden="true" />
                )}
              </button>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                aria-label="Đóng Trợ lý công vụ AI"
                className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg text-stone-600 transition-colors hover:bg-surface-muted hover:text-accent active:bg-stone-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 md:min-h-[36px] md:min-w-[36px]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          {/* Error banner */}
          {errorBanner ? (
            <div
              role="alert"
              className="flex shrink-0 items-center justify-between gap-2 border-b border-red-200 bg-accent-soft px-3 py-2 text-xs text-accent"
            >
              <div className="flex min-w-0 items-center gap-1.5">
                <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span className="truncate">{errorBanner}</span>
              </div>
              <button
                type="button"
                onClick={() => setErrorBanner(null)}
                aria-label="Ẩn thông báo lỗi"
                className="shrink-0 rounded p-0.5 text-accent hover:bg-red-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          ) : null}

          {/* Messages List */}
          <div className="flex-1 space-y-3 overflow-y-auto overflow-x-hidden px-3 py-3">
            {messages.length === 0 ? (
              <div className="flex h-full flex-col items-center justify-center px-3 text-center">
                <div className="mb-2.5 flex h-10 w-10 items-center justify-center rounded-full bg-blue-50 text-blue-600">
                  <Bot className="h-5 w-5" aria-hidden="true" />
                </div>
                <p className="text-sm font-semibold text-stone-900">
                  Xin chào, {user.name}
                </p>
                <p className="mt-1 text-xs leading-relaxed text-stone-600">
                  {isGuest
                    ? "Bạn có thể hỏi nhanh về công việc quá hạn hoặc điểm KPI công khai."
                    : "Chọn gợi ý bên dưới hoặc nhập câu hỏi để tra cứu công việc, KPI và tạo/cập nhật nhanh."}
                </p>
              </div>
            ) : (
              messages.map((msg) => (
                <div
                  key={msg.id}
                  className={`flex flex-col ${
                    msg.role === "user" ? "items-end" : "items-start"
                  }`}
                >
                  <div
                    className={`max-w-[88%] break-words rounded-2xl px-3 py-2 text-sm leading-relaxed ${
                      msg.role === "user"
                        ? "rounded-br-sm bg-blue-600 text-white"
                        : msg.isError
                          ? "rounded-bl-sm border border-red-200 bg-accent-soft text-accent"
                          : "rounded-bl-sm border border-stone-200 bg-surface-warm text-stone-800"
                    }`}
                  >
                    <p className="whitespace-pre-wrap">{msg.content}</p>
                  </div>

                  {/* Pending Action Confirmation Card */}
                  {msg.pendingAction ? (
                    <div className="mt-2 w-full max-w-[95%] rounded-xl border border-stone-200 bg-surface-card p-3 shadow-sm">
                      <p className="text-xs font-bold uppercase tracking-wide text-blue-700">
                        Xác nhận thao tác
                      </p>
                      <p className="mt-1 text-sm font-semibold text-stone-900">
                        {msg.pendingAction.summary}
                      </p>

                      {msg.pendingAction.details.length > 0 ? (
                        <dl className="mt-2 space-y-1 rounded-lg bg-surface-warm p-2 text-xs">
                          {msg.pendingAction.details.map((item, idx) => (
                            <div
                              key={`${item.label}-${idx}`}
                              className="flex items-start justify-between gap-2"
                            >
                              <dt className="shrink-0 font-medium text-stone-500">
                                {item.label}:
                              </dt>
                              <dd className="min-w-0 break-words text-right font-semibold text-stone-800">
                                {item.value}
                              </dd>
                            </div>
                          ))}
                        </dl>
                      ) : null}

                      {msg.actionFeedback ? (
                        <div
                          className={`mt-2 flex items-start gap-1.5 rounded-lg px-2.5 py-2 text-xs font-medium ${
                            msg.actionState === "confirmed"
                              ? "bg-emerald-50 text-emerald-800"
                              : msg.actionState === "error"
                                ? "bg-accent-soft text-accent"
                                : "bg-surface-muted text-stone-700"
                          }`}
                        >
                          {msg.actionState === "confirmed" ? (
                            <Check
                              className="mt-0.5 h-3.5 w-3.5 shrink-0"
                              aria-hidden="true"
                            />
                          ) : msg.actionState === "error" ? (
                            <AlertCircle
                              className="mt-0.5 h-3.5 w-3.5 shrink-0"
                              aria-hidden="true"
                            />
                          ) : null}
                          <span className="break-words">{msg.actionFeedback}</span>
                        </div>
                      ) : null}

                      {msg.actionState === "pending" ||
                      msg.actionState === "confirming" ? (
                        <div className="mt-2.5 grid grid-cols-2 gap-2">
                          <button
                            type="button"
                            disabled={msg.actionState === "confirming"}
                            onClick={() =>
                              void handleConfirmAction(
                                msg.id,
                                msg.pendingAction!,
                              )
                            }
                            className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg bg-accent px-3 py-2 text-xs font-bold text-white transition-colors hover:bg-accent-hover active:bg-accent-active disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-1"
                          >
                            {msg.actionState === "confirming" ? (
                              <>
                                <Loader2
                                  className="h-4 w-4 animate-spin"
                                  aria-hidden="true"
                                />
                                <span>Đang xử lý</span>
                              </>
                            ) : (
                              <>
                                <Check className="h-4 w-4" aria-hidden="true" />
                                <span>Xác nhận</span>
                              </>
                            )}
                          </button>

                          <button
                            type="button"
                            disabled={msg.actionState === "confirming"}
                            onClick={() => handleCancelAction(msg.id)}
                            className="inline-flex min-h-[44px] items-center justify-center rounded-lg border border-stone-300 bg-surface-card px-3 py-2 text-xs font-semibold text-stone-700 transition-colors hover:bg-surface-muted active:bg-stone-200 disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-stone-400 focus-visible:ring-offset-1"
                          >
                            Hủy
                          </button>
                        </div>
                      ) : null}
                    </div>
                  ) : null}
                </div>
              ))
            )}

            {isSending ? (
              <div className="flex items-start">
                <div className="inline-flex items-center gap-2 rounded-2xl rounded-bl-sm border border-stone-200 bg-surface-warm px-3 py-2 text-xs text-stone-600">
                  <Loader2
                    className="h-3.5 w-3.5 animate-spin text-blue-600"
                    aria-hidden="true"
                  />
                  <span>Đang xử lý...</span>
                </div>
              </div>
            ) : null}

            <div ref={messagesEndRef} />
          </div>

          {/* 1-Tap Suggestion Chips */}
          <div className="shrink-0 border-t border-stone-100 bg-surface-warm/70 px-3 py-2">
            <div className="flex items-center gap-1.5 overflow-x-auto whitespace-nowrap pb-0.5">
              {visibleChips.map((chip) => (
                <button
                  key={chip.label}
                  type="button"
                  disabled={isSending}
                  onClick={() => void sendMessage(chip.prompt)}
                  className="shrink-0 rounded-full border border-stone-200 bg-surface-card px-3 py-1.5 text-xs font-medium text-stone-700 transition-colors hover:border-blue-300 hover:bg-blue-50 hover:text-blue-700 active:bg-blue-100 disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
                >
                  {chip.label}
                </button>
              ))}
            </div>
          </div>

          {/* Input Form */}
          <form
            onSubmit={handleSubmit}
            className="flex shrink-0 items-center gap-2 border-t border-stone-200 bg-surface-card px-3 py-2 pb-[calc(0.5rem+env(safe-area-inset-bottom))]"
          >
            <input
              ref={inputRef}
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              disabled={isSending}
              placeholder="Nhập câu hỏi hoặc yêu cầu..."
              aria-label="Nhập tin nhắn cho Trợ lý công vụ AI"
              className="min-h-[44px] min-w-0 flex-1 rounded-xl border border-stone-300 bg-surface-warm px-3 py-2 text-sm text-stone-900 placeholder:text-stone-400 focus:border-blue-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600/20 disabled:cursor-not-allowed disabled:opacity-60"
            />
            <button
              type="submit"
              disabled={isSending || !input.trim()}
              aria-label="Gửi tin nhắn"
              className="inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-xl bg-blue-600 text-white transition-colors hover:bg-blue-700 active:scale-95 disabled:cursor-not-allowed disabled:bg-stone-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-1"
            >
              {isSending ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <Send className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
          </form>
        </section>
      ) : null}
    </>
  );
}
