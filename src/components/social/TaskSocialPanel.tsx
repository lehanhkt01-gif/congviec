"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  Heart,
  Loader2,
  MessageSquare,
  RefreshCw,
  Send,
} from "lucide-react";
import { formatVietnamDateTime } from "@/components/utils/time";

export interface CommentAuthor {
  id: string;
  name: string;
  position?: string | null;
  role?: string | null;
  villageName?: string | null;
}

export interface TaskCommentItem {
  id: string;
  taskId: string;
  authorId: string;
  content: string;
  mentionedUserIds?: string[];
  mentionedUsers?: Array<{ id: string; name: string }>;
  createdAt: string;
  author?: CommentAuthor;
}

export interface MentionableCandidate {
  id: string;
  name: string;
  position?: string | null;
  role?: string | null;
  orgCode?: string | null;
  villageName?: string | null;
}

export interface TaskSocialPanelProps {
  taskId: string;
  initialReactionCount?: number;
  initialLikedByMe?: boolean;
  initialCommentCount?: number;
  isGuest?: boolean;
  defaultOpen?: boolean;
  rightActions?: React.ReactNode;
}

function renderCommentWithMentions(
  content: string,
  mentionedUsers?: Array<{ id: string; name: string }>
): React.ReactNode {
  const names = (mentionedUsers ?? [])
    .map((u) => u.name)
    .filter(Boolean)
    .sort((a, b) => b.length - a.length);

  if (names.length > 0) {
    const escaped = names.map((n) =>
      n.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
    );
    const pattern = new RegExp(`(@(?:${escaped.join("|")}))`, "g");
    const parts = content.split(pattern);
    return parts.map((part, index) => {
      if (part.startsWith("@") && names.some((n) => part === `@${n}`)) {
        return (
          <span
            key={index}
            className="rounded bg-accent-soft px-1 py-0.5 font-bold text-accent"
          >
            {part}
          </span>
        );
      }
      return <React.Fragment key={index}>{part}</React.Fragment>;
    });
  }

  // Fallback highlight for @mention tokens when mentionedUsers list isn't populated
  const fallbackPattern = /(@[\p{L}0-9_.\-]+(?:\s+[\p{L}0-9_.\-]+){0,2})/gu;
  const parts = content.split(fallbackPattern);
  return parts.map((part, index) => {
    if (part.startsWith("@") && part.length > 1) {
      return (
        <span
          key={index}
          className="rounded bg-accent-soft px-1 py-0.5 font-bold text-accent"
        >
          {part}
        </span>
      );
    }
    return <React.Fragment key={index}>{part}</React.Fragment>;
  });
}

export function TaskSocialPanel({
  taskId,
  initialReactionCount = 0,
  initialLikedByMe = false,
  initialCommentCount = 0,
  isGuest = false,
  defaultOpen = false,
  rightActions,
}: TaskSocialPanelProps) {
  const [liked, setLiked] = useState(initialLikedByMe);
  const [reactionCount, setReactionCount] = useState(initialReactionCount);
  const [togglingLike, setTogglingLike] = useState(false);
  const [reactionUsers, setReactionUsers] = useState<
    Array<{ id: string; name: string; position?: string | null }>
  >([]);
  const [loadingReactions, setLoadingReactions] = useState(false);
  const [loadedReactions, setLoadedReactions] = useState(false);
  const [showReactionTooltip, setShowReactionTooltip] = useState(false);

  const [openComments, setOpenComments] = useState(defaultOpen);
  const [comments, setComments] = useState<TaskCommentItem[]>([]);
  const [commentCount, setCommentCount] = useState(initialCommentCount);
  const [loadingComments, setLoadingComments] = useState(false);
  const [commentsError, setCommentsError] = useState<string | null>(null);
  const [hasLoadedComments, setHasLoadedComments] = useState(false);

  const [draft, setDraft] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  // @mention autocomplete state
  const inputRef = useRef<HTMLTextAreaElement | null>(null);
  const [mentionQuery, setMentionQuery] = useState<string | null>(null);
  const [mentionStartIndex, setMentionStartIndex] = useState<number>(-1);
  const [mentionCandidates, setMentionCandidates] = useState<
    MentionableCandidate[]
  >([]);
  const [loadingMentions, setLoadingMentions] = useState(false);
  const [activeMentionIdx, setActiveMentionIdx] = useState(0);
  const [selectedMentions, setSelectedMentions] = useState<
    Array<{ id: string; name: string }>
  >([]);

  useEffect(() => {
    setLiked(initialLikedByMe);
  }, [initialLikedByMe]);

  useEffect(() => {
    setReactionCount(initialReactionCount);
    setLoadedReactions(false);
  }, [initialReactionCount]);

  useEffect(() => {
    if (defaultOpen) {
      setOpenComments(true);
    }
  }, [defaultOpen]);

  const loadReactionUsers = useCallback(async () => {
    if (reactionCount <= 0 || loadingReactions || loadedReactions) return;
    setLoadingReactions(true);
    try {
      const res = await fetch(`/api/tasks/${taskId}/reactions`, {
        cache: "no-store",
      });
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data?.users)) {
          setReactionUsers(data.users);
          setLoadedReactions(true);
        }
      }
    } catch {
      // Ignore hover fetch error
    } finally {
      setLoadingReactions(false);
    }
  }, [taskId, reactionCount, loadingReactions, loadedReactions]);

  useEffect(() => {
    setCommentCount(initialCommentCount);
  }, [initialCommentCount]);

  const fetchComments = useCallback(async () => {
    setLoadingComments(true);
    setCommentsError(null);
    try {
      const res = await fetch(`/api/tasks/${taskId}/comments`, {
        cache: "no-store",
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err?.error ?? "Không thể tải bình luận.");
      }
      const data = await res.json();
      const list: TaskCommentItem[] = Array.isArray(data?.comments)
        ? data.comments
        : [];
      setComments(list);
      setCommentCount(list.length);
      setHasLoadedComments(true);
    } catch (err) {
      setCommentsError(
        err instanceof Error ? err.message : "Lỗi kết nối khi tải bình luận."
      );
    } finally {
      setLoadingComments(false);
    }
  }, [taskId]);

  useEffect(() => {
    if (openComments && !hasLoadedComments) {
      fetchComments();
    }
  }, [openComments, hasLoadedComments, fetchComments]);

  // Fetch mentionable users when @ trigger is active
  useEffect(() => {
    if (mentionQuery === null || isGuest) {
      setMentionCandidates([]);
      return;
    }

    let cancelled = false;
    const timer = window.setTimeout(async () => {
      setLoadingMentions(true);
      try {
        const params = new URLSearchParams({
          taskId,
          q: mentionQuery,
        });
        const res = await fetch(`/api/users/mentionable?${params.toString()}`, {
          cache: "no-store",
        });
        if (!res.ok) return;
        const data = await res.json();
        if (!cancelled) {
          const users: MentionableCandidate[] = Array.isArray(data?.users)
            ? data.users
            : [];
          setMentionCandidates(users);
          setActiveMentionIdx(0);
        }
      } catch {
        if (!cancelled) setMentionCandidates([]);
      } finally {
        if (!cancelled) setLoadingMentions(false);
      }
    }, 150);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [mentionQuery, taskId, isGuest]);

  async function handleToggleLike() {
    if (isGuest || togglingLike) return;
    const prevLiked = liked;
    const prevCount = reactionCount;
    const nextLiked = !prevLiked;

    setLiked(nextLiked);
    setReactionCount(Math.max(0, prevCount + (nextLiked ? 1 : -1)));
    setTogglingLike(true);

    try {
      const res = await fetch(`/api/tasks/${taskId}/reactions`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ emoji: "HEART" }),
      });
      if (!res.ok) {
        setLiked(prevLiked);
        setReactionCount(prevCount);
        return;
      }
      const data = await res.json();
      if (typeof data?.liked === "boolean") setLiked(data.liked);
      if (typeof data?.count === "number") setReactionCount(data.count);
      if (Array.isArray(data?.users)) {
        setReactionUsers(data.users);
        setLoadedReactions(true);
      }
    } catch {
      setLiked(prevLiked);
      setReactionCount(prevCount);
    } finally {
      setTogglingLike(false);
    }
  }

  function handleDraftChange(e: React.ChangeEvent<HTMLTextAreaElement>) {
    const val = e.target.value;
    const cursor = e.target.selectionStart ?? val.length;
    setDraft(val);
    setSubmitError(null);

    const textBeforeCursor = val.slice(0, cursor);
    const match = textBeforeCursor.match(/(^|\s)@([^\s@\n]*)$/);
    if (match) {
      const atIdx = textBeforeCursor.lastIndexOf("@");
      setMentionStartIndex(atIdx);
      setMentionQuery(match[2] ?? "");
    } else {
      setMentionStartIndex(-1);
      setMentionQuery(null);
    }
  }

  function selectCandidate(candidate: MentionableCandidate) {
    if (mentionStartIndex < 0) return;
    const cursor = inputRef.current?.selectionStart ?? draft.length;
    const before = draft.slice(0, mentionStartIndex);
    const after = draft.slice(cursor);
    const inserted = `@${candidate.name} `;
    const nextText = `${before}${inserted}${after}`;

    setDraft(nextText);
    setSelectedMentions((prev) =>
      prev.some((m) => m.id === candidate.id)
        ? prev
        : [...prev, { id: candidate.id, name: candidate.name }]
    );
    setMentionQuery(null);
    setMentionStartIndex(-1);
    setMentionCandidates([]);

    window.requestAnimationFrame(() => {
      if (inputRef.current) {
        const nextPos = before.length + inserted.length;
        inputRef.current.focus();
        inputRef.current.setSelectionRange(nextPos, nextPos);
      }
    });
  }

  function handleInputKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (mentionQuery !== null && mentionCandidates.length > 0) {
      if (e.key === "ArrowDown") {
        e.preventDefault();
        setActiveMentionIdx((prev) => (prev + 1) % mentionCandidates.length);
        return;
      }
      if (e.key === "ArrowUp") {
        e.preventDefault();
        setActiveMentionIdx(
          (prev) =>
            (prev - 1 + mentionCandidates.length) % mentionCandidates.length
        );
        return;
      }
      if (e.key === "Enter" || e.key === "Tab") {
        e.preventDefault();
        const chosen = mentionCandidates[activeMentionIdx];
        if (chosen) selectCandidate(chosen);
        return;
      }
      if (e.key === "Escape") {
        e.preventDefault();
        setMentionQuery(null);
        return;
      }
    }

    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSubmitComment();
    }
  }

  async function handleSubmitComment(e?: React.FormEvent) {
    if (e) e.preventDefault();
    if (isGuest || submitting) return;

    const trimmed = draft.trim();
    if (!trimmed) return;

    setSubmitting(true);
    setSubmitError(null);
    try {
      const mentionedUserIds = selectedMentions
        .filter((m) => trimmed.includes(`@${m.name}`))
        .map((m) => m.id);

      const res = await fetch(`/api/tasks/${taskId}/comments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          content: trimmed,
          mentionedUserIds,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data?.error ?? "Không thể gửi bình luận.");
      }

      if (data?.comment) {
        setComments((prev) => [...prev, data.comment]);
        setCommentCount((prev) => prev + 1);
      } else {
        await fetchComments();
      }
      setDraft("");
      setSelectedMentions([]);
      setMentionQuery(null);
    } catch (err) {
      setSubmitError(
        err instanceof Error ? err.message : "Lỗi khi gửi bình luận."
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="mt-3 border-t border-stone-100 pt-2.5">
      {/* Compact Social Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <div
            className="relative"
            onMouseEnter={() => {
              if (reactionCount > 0) {
                setShowReactionTooltip(true);
                loadReactionUsers();
              }
            }}
            onMouseLeave={() => setShowReactionTooltip(false)}
          >
            {isGuest ? (
              <span
                className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-stone-200 bg-surface-warm px-2.5 text-xs font-semibold text-stone-600"
                title="Lượt thả tim"
              >
                <Heart
                  className="h-3.5 w-3.5 text-stone-400"
                  aria-hidden="true"
                />
                <span>{reactionCount}</span>
              </span>
            ) : (
              <button
                type="button"
                onClick={handleToggleLike}
                disabled={togglingLike}
                aria-pressed={liked}
                aria-label={liked ? "Bỏ thả tim" : "Thả tim"}
                title={liked ? "Bỏ thả tim" : "Thả tim"}
                className={`inline-flex min-h-[38px] min-w-[38px] items-center justify-center gap-1 rounded-lg border px-2.5 text-xs font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent sm:min-h-[36px] ${
                  liked
                    ? "border-accent/30 bg-accent-soft text-accent"
                    : "border-stone-200 bg-surface-card text-stone-700 hover:bg-surface-muted active:bg-stone-200"
                }`}
              >
                <Heart
                  className={`h-4 w-4 shrink-0 ${
                    liked ? "fill-accent text-accent" : "text-stone-500"
                  }`}
                  aria-hidden="true"
                />
                <span>{reactionCount}</span>
              </button>
            )}

            {showReactionTooltip && reactionCount > 0 ? (
              <div
                role="tooltip"
                className="absolute bottom-full left-0 z-40 mb-1.5 w-52 rounded-lg border border-stone-700 bg-stone-900 px-2.5 py-2 text-[11px] text-white shadow-lg"
              >
                <p className="mb-1 font-bold text-stone-300">
                  Người đã thả tim ({reactionCount}):
                </p>
                {loadingReactions && reactionUsers.length === 0 ? (
                  <p className="text-stone-400">Đang tải...</p>
                ) : reactionUsers.length > 0 ? (
                  <ul className="max-h-36 space-y-0.5 overflow-y-auto">
                    {reactionUsers.map((u) => (
                      <li key={u.id} className="truncate font-medium">
                        {u.name}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-stone-400">
                    Có {reactionCount} lượt thả tim
                  </p>
                )}
              </div>
            ) : null}
          </div>

          <button
            type="button"
            onClick={() => setOpenComments((prev) => !prev)}
            aria-expanded={openComments}
            aria-label={`Bình luận (${commentCount})`}
            title={`Bình luận (${commentCount})`}
            className={`inline-flex min-h-[38px] min-w-[38px] items-center justify-center gap-1 rounded-lg border px-2.5 text-xs font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent sm:min-h-[36px] ${
              openComments
                ? "border-stone-300 bg-stone-900 text-white"
                : "border-stone-200 bg-surface-card text-stone-700 hover:bg-surface-muted active:bg-stone-200"
            }`}
          >
            <MessageSquare className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{commentCount}</span>
          </button>
        </div>

        {rightActions ? (
          <div className="flex flex-wrap items-center gap-1.5">
            {rightActions}
          </div>
        ) : null}
      </div>

      {/* Expandable Comments Section */}
      {openComments ? (
        <div className="mt-3 space-y-3 rounded-xl border border-stone-200 bg-surface-warm p-3">
          {loadingComments ? (
            <div className="space-y-2" aria-busy="true">
              <div className="h-10 animate-pulse rounded-lg bg-stone-200/70" />
              <div className="h-10 w-4/5 animate-pulse rounded-lg bg-stone-200/70" />
            </div>
          ) : commentsError ? (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-accent/20 bg-accent-soft p-2.5 text-xs">
              <span className="font-semibold text-accent">{commentsError}</span>
              <button
                type="button"
                onClick={fetchComments}
                className="inline-flex min-h-[36px] items-center gap-1 rounded-md border border-stone-300 bg-white px-2.5 font-semibold text-stone-800 hover:bg-surface-muted"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Thử lại
              </button>
            </div>
          ) : comments.length === 0 ? (
            <p className="py-2 text-center text-xs text-stone-500">
              Chưa có bình luận nào.
              {!isGuest ? " Nhập @ để nhắc tên đồng nghiệp." : ""}
            </p>
          ) : (
            <ul className="space-y-2">
              {comments.map((c) => (
                <li
                  key={c.id}
                  className="rounded-lg border border-stone-200 bg-surface-card p-2.5"
                >
                  <div className="flex flex-wrap items-baseline justify-between gap-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-xs font-extrabold text-stone-900">
                        {c.author?.name ?? "Cán bộ"}
                      </span>
                      {c.author?.villageName ? (
                        <span className="rounded bg-stone-100 px-1.5 py-0.5 text-[10px] font-semibold text-stone-600">
                          {c.author.villageName}
                        </span>
                      ) : c.author?.position ? (
                        <span className="text-[10px] text-stone-500">
                          {c.author.position}
                        </span>
                      ) : null}
                    </div>
                    <span className="text-[10px] text-stone-400">
                      {formatVietnamDateTime(c.createdAt)}
                    </span>
                  </div>
                  <p className="mt-1 whitespace-pre-wrap break-words text-xs leading-relaxed text-stone-800">
                    {renderCommentWithMentions(c.content, c.mentionedUsers)}
                  </p>
                </li>
              ))}
            </ul>
          )}

          {/* Comment Composer — hidden for GUEST */}
          {!isGuest ? (
            <form onSubmit={handleSubmitComment} className="relative space-y-2">
              {/* @mention Autocomplete Popup */}
              {mentionQuery !== null ? (
                <div
                  role="listbox"
                  aria-label="Gợi ý nhắc tên"
                  className="z-30 max-h-52 w-full overflow-y-auto rounded-xl border border-stone-300 bg-surface-card p-1 shadow-lg"
                >
                  {loadingMentions ? (
                    <div className="flex items-center gap-2 px-3 py-2 text-xs text-stone-500">
                      <Loader2 className="h-3.5 w-3.5 animate-spin text-accent" />
                      <span>Đang tìm người phù hợp...</span>
                    </div>
                  ) : mentionCandidates.length === 0 ? (
                    <p className="px-3 py-2 text-xs text-stone-500">
                      Không tìm thấy người phù hợp trong phạm vi công việc.
                    </p>
                  ) : (
                    mentionCandidates.map((cand, idx) => (
                      <button
                        key={cand.id}
                        type="button"
                        role="option"
                        aria-selected={idx === activeMentionIdx}
                        onMouseDown={(ev) => {
                          ev.preventDefault();
                          selectCandidate(cand);
                        }}
                        className={`flex min-h-[44px] w-full items-center justify-between gap-2 rounded-lg px-3 py-1.5 text-left text-xs transition-colors ${
                          idx === activeMentionIdx
                            ? "bg-accent-soft text-accent"
                            : "text-stone-800 hover:bg-surface-muted"
                        }`}
                      >
                        <div className="min-w-0">
                          <p className="truncate font-bold">{cand.name}</p>
                          <p className="truncate text-[11px] text-stone-500">
                            {cand.villageName
                              ? `${cand.villageName} · ${cand.position ?? ""}`
                              : cand.position ?? ""}
                          </p>
                        </div>
                      </button>
                    ))
                  )}
                </div>
              ) : null}

              <div className="flex items-end gap-2">
                <textarea
                  ref={inputRef}
                  value={draft}
                  onChange={handleDraftChange}
                  onKeyDown={handleInputKeyDown}
                  rows={2}
                  placeholder="Viết bình luận... (gõ @ để nhắc tên)"
                  aria-label="Nội dung bình luận"
                  className="min-h-[44px] flex-1 resize-none rounded-lg border border-stone-300 bg-surface-card px-3 py-2 text-xs text-stone-900 placeholder:text-stone-400 focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
                />
                <button
                  type="submit"
                  disabled={!draft.trim() || submitting}
                  aria-label="Gửi bình luận"
                  className="inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center gap-1.5 rounded-lg bg-accent px-3 text-xs font-bold text-white transition-colors hover:bg-accent-hover active:bg-accent-active disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                >
                  {submitting ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Send className="h-4 w-4" />
                  )}
                  <span className="hidden sm:inline">Gửi</span>
                </button>
              </div>

              {submitError ? (
                <p role="alert" className="text-[11px] font-semibold text-accent">
                  {submitError}
                </p>
              ) : null}
            </form>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
