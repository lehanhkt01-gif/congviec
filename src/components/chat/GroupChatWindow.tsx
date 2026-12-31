"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Image from "next/image";
import {
  AlertCircle,
  ArrowDown,
  AtSign,
  Building2,
  CornerUpLeft,
  History,
  Loader2,
  MessageSquare,
  RefreshCw,
  Send,
  Trash2,
  Users,
  X,
} from "lucide-react";
import type { UserProfile } from "@/components/types";
import {
  formatVietnamDate,
  formatVietnamDateTime,
  formatVietnamTime,
  getTodayVietnamISO,
  VIETNAM_TZ,
} from "@/components/utils/time";
import { formatInTimeZone } from "date-fns-tz";

export type ChatRoomCodeUI = "COMMUNE_AGENCY_GROUP" | "GRASSROOTS_ALL_GROUP";

export interface ChatMessageSender {
  id: string;
  name: string;
  position: string;
  role: string;
  orgCode?: string | null;
  villageCode?: string | null;
  villageName?: string | null;
  avatarUrl?: string | null;
}

export interface ChatMessageReplyPreview {
  id: string;
  senderName: string;
  content: string;
}

export interface ChatMessageItem {
  id: string;
  roomCode: ChatRoomCodeUI;
  senderId: string;
  content: string;
  mentionedUserIds: string[];
  replyToId: string | null;
  replyTo: ChatMessageReplyPreview | null;
  createdAt: string;
  deletedAt: string | null;
  sender: ChatMessageSender;
}

export interface ChatRoomSummary {
  roomCode: ChatRoomCodeUI;
  title: string;
  subtitle: string;
  unreadCount: number;
  memberCount: number;
  lastMessage: ChatMessageItem | null;
}

export interface ChatMentionCandidate {
  id: string;
  name: string;
  position: string;
  role: string;
  orgCode: string;
  villageCode: string | null;
  villageName: string | null;
  avatarUrl: string | null;
}

interface SseChatPayload {
  type?: "connected" | "new_message" | "delete_message";
  roomCode?: string;
  message?: ChatMessageItem;
  messageId?: string;
}

export interface GroupChatWindowProps {
  roomCode: ChatRoomCodeUI;
  roomMeta: ChatRoomSummary;
  availableRooms: ChatRoomSummary[];
  currentUser: UserProfile;
  focusMessageId: string | null;
  onFocusMessageHandled: () => void;
  onSelectRoom: (nextRoom: ChatRoomCodeUI) => void;
  onClose: () => void;
  onRoomRead: (roomCode: ChatRoomCodeUI) => void;
  onLastMessageUpdate: (roomCode: ChatRoomCodeUI, message: ChatMessageItem) => void;
}

const MESSAGES_PAGE_SIZE = 40;
const FALLBACK_POLL_MS = 3_000;

function formatChatMessageTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  const msgDay = formatInTimeZone(d, VIETNAM_TZ, "yyyy-MM-dd");
  if (msgDay === getTodayVietnamISO()) {
    return formatVietnamTime(d);
  }
  return formatVietnamDateTime(d);
}

function getMessageDayKey(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return formatInTimeZone(d, VIETNAM_TZ, "yyyy-MM-dd");
}

function formatDayDividerLabel(iso: string): string {
  const key = getMessageDayKey(iso);
  if (!key) return "";
  if (key === getTodayVietnamISO()) {
    return `Hôm nay · ${formatVietnamDate(iso)}`;
  }
  return formatVietnamDate(iso);
}

function getInitialChar(name: string): string {
  const parts = name.trim().split(/\s+/);
  const last = parts[parts.length - 1] ?? "";
  return last[0]?.toUpperCase() ?? "C";
}

function renderMessageWithMentions(
  content: string,
  knownNames: string[],
  isOwnBubble: boolean
): React.ReactNode {
  const tagClass = isOwnBubble
    ? "rounded bg-white/20 px-1 py-0.5 font-bold text-white underline decoration-white/60"
    : "rounded bg-accent-soft px-1 py-0.5 font-bold text-accent";

  if (knownNames.length > 0) {
    const sortedNames = [...knownNames].sort((a, b) => b.length - a.length);
    const escaped = sortedNames.map((n) =>
      n.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
    );
    const pattern = new RegExp(`(@(?:${escaped.join("|")}))`, "g");
    const parts = content.split(pattern);
    if (parts.length > 1) {
      return parts.map((part, idx) => {
        if (part.startsWith("@") && sortedNames.some((n) => part === `@${n}`)) {
          return (
            <span key={idx} className={tagClass}>
              {part}
            </span>
          );
        }
        return <React.Fragment key={idx}>{part}</React.Fragment>;
      });
    }
  }

  const fallbackPattern = /(@[\p{L}0-9_.-]+(?:\s+[\p{L}0-9_.-]+){0,3})/gu;
  const parts = content.split(fallbackPattern);
  return parts.map((part, idx) => {
    if (part.startsWith("@") && part.length > 1) {
      return (
        <span key={idx} className={tagClass}>
          {part}
        </span>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

export function GroupChatWindow({
  roomCode,
  roomMeta,
  availableRooms,
  currentUser,
  focusMessageId,
  onFocusMessageHandled,
  onSelectRoom,
  onClose,
  onRoomRead,
  onLastMessageUpdate,
}: GroupChatWindowProps) {
  const [mounted, setMounted] = useState(false);

  const [messages, setMessages] = useState<ChatMessageItem[]>([]);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [loadingInitial, setLoadingInitial] = useState(true);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [replyingTo, setReplyingTo] = useState<ChatMessageReplyPreview | null>(null);

  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const [realtimeStatus, setRealtimeStatus] = useState<"connecting" | "sse" | "polling">(
    "connecting"
  );
  const [pendingNewCount, setPendingNewCount] = useState(0);
  const [highlightedMsgId, setHighlightedMsgId] = useState<string | null>(null);

  // @mention state & member directory for highlighting
  const [roomMembers, setRoomMembers] = useState<ChatMentionCandidate[]>([]);
  const [mentionQuery, setMentionQuery] = useState<string | null>(null);
  const [mentionStartIndex, setMentionStartIndex] = useState(-1);
  const [mentionCandidates, setMentionCandidates] = useState<ChatMentionCandidate[]>([]);
  const [loadingMentions, setLoadingMentions] = useState(false);
  const [activeMentionIdx, setActiveMentionIdx] = useState(0);
  const [selectedMentions, setSelectedMentions] = useState<
    Array<{ id: string; name: string }>
  >([]);

  const listContainerRef = useRef<HTMLDivElement | null>(null);
  const bottomAnchorRef = useRef<HTMLDivElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const isNearBottomRef = useRef(true);
  const lastMarkedReadIdRef = useRef<string | null>(null);
  const messagesRef = useRef<ChatMessageItem[]>([]);
  const focusIdRef = useRef<string | null>(focusMessageId);

  useEffect(() => {
    focusIdRef.current = focusMessageId;
  }, [focusMessageId]);

  useEffect(() => {
    messagesRef.current = messages;
  }, [messages]);

  useEffect(() => {
    setMounted(true);
  }, []);

  const knownMemberNames = useMemo(() => {
    const nameSet = new Set<string>();
    for (const member of roomMembers) {
      if (member.name) nameSet.add(member.name);
    }
    for (const msg of messages) {
      if (msg.sender?.name) nameSet.add(msg.sender.name);
    }
    return Array.from(nameSet);
  }, [roomMembers, messages]);

  const markRoomRead = useCallback(
    async (lastReadMessageId?: string | null) => {
      const token = `${roomCode}:${lastReadMessageId ?? "open"}`;
      if (lastMarkedReadIdRef.current === token) return;
      lastMarkedReadIdRef.current = token;
      onRoomRead(roomCode);

      try {
        await fetch(`/api/chat/rooms/${roomCode}/read`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(
            lastReadMessageId ? { lastReadMessageId } : {}
          ),
        });
      } catch {
        // Silent; next read sync will retry
      }
    },
    [roomCode, onRoomRead]
  );

  const scrollToBottom = useCallback((behavior: ScrollBehavior = "smooth") => {
    const el = listContainerRef.current;
    if (!el) return;
    if (behavior === "auto") {
      el.scrollTop = el.scrollHeight;
    } else {
      bottomAnchorRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
    }
    isNearBottomRef.current = true;
    setPendingNewCount(0);
  }, []);

  const handleListScroll = useCallback(() => {
    const el = listContainerRef.current;
    if (!el) return;
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    const nearBottom = distanceFromBottom < 72;
    isNearBottomRef.current = nearBottom;

    if (nearBottom) {
      setPendingNewCount((prev) => {
        if (prev > 0) {
          const last = messagesRef.current[messagesRef.current.length - 1];
          void markRoomRead(last?.id);
        }
        return 0;
      });
    }
  }, [markRoomRead]);

  // Preload room member names once per room for accurate @Tên highlighting
  useEffect(() => {
    let cancelled = false;
    async function loadRoomMembers() {
      try {
        const res = await fetch(`/api/chat/rooms/${roomCode}/mentionable`, {
          cache: "no-store",
        });
        if (!res.ok) return;
        const data = await res.json();
        if (!cancelled && Array.isArray(data?.users)) {
          setRoomMembers(data.users as ChatMentionCandidate[]);
        }
      } catch {
        // Optional preload for mention highlighting
      }
    }
    void loadRoomMembers();
    return () => {
      cancelled = true;
    };
  }, [roomCode]);

  // Initial fetch of messages when roomCode changes
  const fetchInitialMessages = useCallback(async () => {
    setLoadingInitial(true);
    setLoadError(null);
    setActionError(null);
    setPendingNewCount(0);
    setConfirmDeleteId(null);
    setReplyingTo(null);
    setMentionQuery(null);
    lastMarkedReadIdRef.current = null;

    try {
      const res = await fetch(
        `/api/chat/rooms/${roomCode}/messages?limit=${MESSAGES_PAGE_SIZE}`,
        { cache: "no-store" }
      );
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(
          typeof errData?.error === "string" && errData.error.trim()
            ? errData.error
            : `Không thể tải tin nhắn (HTTP ${res.status}).`
        );
      }
      const data = await res.json();
      const fetched: ChatMessageItem[] = Array.isArray(data?.messages)
        ? (data.messages as ChatMessageItem[])
        : [];
      const cursor: string | null =
        typeof data?.nextCursor === "string" ? data.nextCursor : null;

      setMessages(fetched);
      setNextCursor(cursor);

      const latest = fetched[fetched.length - 1] ?? null;
      if (latest && !latest.deletedAt) {
        onLastMessageUpdate(roomCode, latest);
      }
      void markRoomRead(latest?.id ?? null);

      window.requestAnimationFrame(() => {
        if (!focusIdRef.current) {
          scrollToBottom("auto");
        }
      });
    } catch (err) {
      setLoadError(
        err instanceof Error ? err.message : "Lỗi kết nối khi tải tin nhắn nhóm."
      );
    } finally {
      setLoadingInitial(false);
    }
  }, [roomCode, markRoomRead, onLastMessageUpdate, scrollToBottom]);

  useEffect(() => {
    void fetchInitialMessages();
  }, [fetchInitialMessages]);

  // Load older messages with scroll preservation
  const handleLoadOlder = useCallback(async () => {
    if (!nextCursor || loadingOlder) return;
    const container = listContainerRef.current;
    const prevScrollHeight = container?.scrollHeight ?? 0;
    const prevScrollTop = container?.scrollTop ?? 0;

    setLoadingOlder(true);
    setActionError(null);
    try {
      const params = new URLSearchParams({
        cursor: nextCursor,
        limit: String(MESSAGES_PAGE_SIZE),
      });
      const res = await fetch(
        `/api/chat/rooms/${roomCode}/messages?${params.toString()}`,
        { cache: "no-store" }
      );
      if (!res.ok) {
        throw new Error("Không thể tải tin nhắn cũ hơn.");
      }
      const data = await res.json();
      const olderBatch: ChatMessageItem[] = Array.isArray(data?.messages)
        ? (data.messages as ChatMessageItem[])
        : [];
      const nextCur: string | null =
        typeof data?.nextCursor === "string" ? data.nextCursor : null;

      setMessages((prev) => {
        const existingIds = new Set(prev.map((m) => m.id));
        const uniqueOlder = olderBatch.filter((m) => !existingIds.has(m.id));
        return [...uniqueOlder, ...prev];
      });
      setNextCursor(nextCur);

      window.requestAnimationFrame(() => {
        if (listContainerRef.current) {
          const newScrollHeight = listContainerRef.current.scrollHeight;
          listContainerRef.current.scrollTop =
            prevScrollTop + (newScrollHeight - prevScrollHeight);
        }
      });
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : "Lỗi tải tin nhắn cũ hơn."
      );
    } finally {
      setLoadingOlder(false);
    }
  }, [nextCursor, loadingOlder, roomCode]);

  // Handle focusMessageId (from NotificationBell CHAT_MENTION or ?openChat=...&msgId=...)
  useEffect(() => {
    if (!focusMessageId || loadingInitial) return;

    let cancelled = false;
    async function locateAndScrollTarget() {
      let currentList = messagesRef.current;
      let cursorToTry = nextCursor;
      let attempts = 0;

      while (
        !currentList.some((m) => m.id === focusMessageId) &&
        cursorToTry &&
        attempts < 3 &&
        !cancelled
      ) {
        attempts += 1;
        try {
          const params = new URLSearchParams({
            cursor: cursorToTry,
            limit: String(MESSAGES_PAGE_SIZE),
          });
          const res = await fetch(
            `/api/chat/rooms/${roomCode}/messages?${params.toString()}`,
            { cache: "no-store" }
          );
          if (!res.ok) break;
          const data = await res.json();
          const olderBatch: ChatMessageItem[] = Array.isArray(data?.messages)
            ? (data.messages as ChatMessageItem[])
            : [];
          cursorToTry =
            typeof data?.nextCursor === "string" ? data.nextCursor : null;

          const existingIds = new Set(currentList.map((m) => m.id));
          const uniqueOlder = olderBatch.filter((m) => !existingIds.has(m.id));
          currentList = [...uniqueOlder, ...currentList];

          if (!cancelled) {
            setMessages(currentList);
            setNextCursor(cursorToTry);
          }
        } catch {
          break;
        }
      }

      if (cancelled) return;

      window.setTimeout(() => {
        if (cancelled) return;
        const targetEl = document.getElementById(`chat-msg-${focusMessageId}`);
        if (targetEl) {
          targetEl.scrollIntoView({ behavior: "smooth", block: "center" });
          setHighlightedMsgId(focusMessageId);
        } else {
          scrollToBottom("auto");
        }
        onFocusMessageHandled();
      }, 90);
    }

    void locateAndScrollTarget();

    return () => {
      cancelled = true;
    };
  }, [
    focusMessageId,
    loadingInitial,
    nextCursor,
    roomCode,
    onFocusMessageHandled,
    scrollToBottom,
  ]);

  // Clear highlight border after 4.5s
  useEffect(() => {
    if (!highlightedMsgId) return;
    const timer = window.setTimeout(() => {
      setHighlightedMsgId((prev) => (prev === highlightedMsgId ? null : prev));
    }, 4500);
    return () => window.clearTimeout(timer);
  }, [highlightedMsgId]);

  // Helper to apply incoming new message (from SSE or POST or fallback polling)
  const applyIncomingMessage = useCallback(
    (incoming: ChatMessageItem) => {
      let wasAdded = false;
      setMessages((prev) => {
        if (prev.some((m) => m.id === incoming.id)) {
          return prev;
        }
        wasAdded = true;
        return [...prev, incoming];
      });

      if (!incoming.deletedAt) {
        onLastMessageUpdate(roomCode, incoming);
      }

      window.requestAnimationFrame(() => {
        if (!wasAdded) return;
        const isOwn = incoming.senderId === currentUser.id;
        if (isOwn || isNearBottomRef.current) {
          scrollToBottom("smooth");
          if (!isOwn) {
            void markRoomRead(incoming.id);
          }
        } else {
          setPendingNewCount((c) => c + 1);
        }
      });
    },
    [currentUser.id, markRoomRead, onLastMessageUpdate, roomCode, scrollToBottom]
  );

  // Helper to apply deleted message state
  const applyDeletedMessage = useCallback((messageId: string) => {
    const deletedIso = new Date().toISOString();
    setMessages((prev) =>
      prev.map((m) => {
        if (m.id === messageId) {
          return {
            ...m,
            content: "",
            deletedAt: m.deletedAt ?? deletedIso,
          };
        }
        if (m.replyTo?.id === messageId) {
          return {
            ...m,
            replyTo: {
              ...m.replyTo,
              content: "",
            },
          };
        }
        return m;
      })
    );
    setReplyingTo((prev) => (prev?.id === messageId ? null : prev));
  }, []);

  // Realtime SSE stream + automatic 3s fallback polling on error
  useEffect(() => {
    let cancelled = false;
    let pollTimer: number | null = null;
    let eventSource: EventSource | null = null;

    function startFallbackPolling() {
      if (cancelled || pollTimer !== null) return;
      setRealtimeStatus("polling");

      pollTimer = window.setInterval(async () => {
        if (cancelled) return;
        try {
          const res = await fetch(
            `/api/chat/rooms/${roomCode}/messages?limit=${MESSAGES_PAGE_SIZE}`,
            { cache: "no-store" }
          );
          if (!res.ok || cancelled) return;
          const data = await res.json();
          const latestBatch: ChatMessageItem[] = Array.isArray(data?.messages)
            ? (data.messages as ChatMessageItem[])
            : [];
          if (latestBatch.length === 0) return;

          const latestById = new Map(latestBatch.map((m) => [m.id, m]));
          const currentIds = new Set(messagesRef.current.map((m) => m.id));

          // Sync recalls on already loaded messages
          for (const item of latestBatch) {
            if (item.deletedAt && currentIds.has(item.id)) {
              const existing = messagesRef.current.find((m) => m.id === item.id);
              if (existing && !existing.deletedAt) {
                applyDeletedMessage(item.id);
              }
            }
          }

          // Append brand new messages in chronological order
          const newItems = latestBatch.filter(
            (m) => !currentIds.has(m.id) && latestById.has(m.id)
          );
          for (const newMsg of newItems) {
            applyIncomingMessage(newMsg);
          }
        } catch {
          // Keep polling silently
        }
      }, FALLBACK_POLL_MS);
    }

    if (typeof window !== "undefined" && "EventSource" in window) {
      try {
        setRealtimeStatus("connecting");
        eventSource = new EventSource(`/api/chat/rooms/${roomCode}/stream`);

        eventSource.onmessage = (evt) => {
          if (cancelled) return;
          try {
            const payload = JSON.parse(evt.data) as SseChatPayload;
            if (payload.type === "connected") {
              setRealtimeStatus("sse");
              if (pollTimer !== null) {
                window.clearInterval(pollTimer);
                pollTimer = null;
              }
              return;
            }
            if (payload.type === "new_message" && payload.message) {
              applyIncomingMessage(payload.message);
              return;
            }
            if (payload.type === "delete_message" && payload.messageId) {
              applyDeletedMessage(payload.messageId);
            }
          } catch {
            // Ignore malformed frame
          }
        };

        eventSource.onerror = () => {
          if (cancelled) return;
          if (eventSource) {
            eventSource.close();
            eventSource = null;
          }
          startFallbackPolling();
        };
      } catch {
        startFallbackPolling();
      }
    } else {
      startFallbackPolling();
    }

    return () => {
      cancelled = true;
      if (eventSource) {
        eventSource.close();
      }
      if (pollTimer !== null) {
        window.clearInterval(pollTimer);
      }
    };
  }, [roomCode, applyIncomingMessage, applyDeletedMessage]);

  // Escape key closes chat window (when @mention dropdown is not open)
  useEffect(() => {
    function handleWindowKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        if (mentionQuery !== null) {
          setMentionQuery(null);
          return;
        }
        onClose();
      }
    }
    window.addEventListener("keydown", handleWindowKeyDown);
    return () => window.removeEventListener("keydown", handleWindowKeyDown);
  }, [mentionQuery, onClose]);

  // Fetch @mention candidates when typing @
  useEffect(() => {
    if (mentionQuery === null) {
      setMentionCandidates([]);
      return;
    }

    let cancelled = false;
    const timer = window.setTimeout(async () => {
      setLoadingMentions(true);
      try {
        const params = new URLSearchParams({ q: mentionQuery });
        const res = await fetch(
          `/api/chat/rooms/${roomCode}/mentionable?${params.toString()}`,
          { cache: "no-store" }
        );
        if (!res.ok) return;
        const data = await res.json();
        if (!cancelled) {
          const list: ChatMentionCandidate[] = Array.isArray(data?.users)
            ? (data.users as ChatMentionCandidate[]).filter(
                (u) => u.id !== currentUser.id
              )
            : [];
          setMentionCandidates(list);
          setActiveMentionIdx(0);
        }
      } catch {
        if (!cancelled) setMentionCandidates([]);
      } finally {
        if (!cancelled) setLoadingMentions(false);
      }
    }, 120);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [mentionQuery, roomCode, currentUser.id]);

  function handleDraftChange(e: React.ChangeEvent<HTMLTextAreaElement>) {
    const val = e.target.value;
    const cursor = e.target.selectionStart ?? val.length;
    setDraft(val);
    setActionError(null);

    const beforeCursor = val.slice(0, cursor);
    const match = beforeCursor.match(/(^|\s)@([^\s@\n]*)$/);
    if (match) {
      const atIdx = beforeCursor.lastIndexOf("@");
      setMentionStartIndex(atIdx);
      setMentionQuery(match[2] ?? "");
    } else {
      setMentionStartIndex(-1);
      setMentionQuery(null);
    }
  }

  function triggerAtMentionButton() {
    const el = textareaRef.current;
    if (!el) return;
    const cursor = el.selectionStart ?? draft.length;
    const before = draft.slice(0, cursor);
    const after = draft.slice(cursor);
    const needsSpace = before.length > 0 && !/\s$/.test(before);
    const prefix = needsSpace ? `${before} @` : `${before}@`;
    const nextVal = `${prefix}${after}`;
    const atIdx = prefix.length - 1;

    setDraft(nextVal);
    setMentionStartIndex(atIdx);
    setMentionQuery("");

    window.requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(prefix.length, prefix.length);
    });
  }

  function selectMentionCandidate(candidate: ChatMentionCandidate) {
    if (mentionStartIndex < 0) return;
    const cursor = textareaRef.current?.selectionStart ?? draft.length;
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
      if (textareaRef.current) {
        const nextPos = before.length + inserted.length;
        textareaRef.current.focus();
        textareaRef.current.setSelectionRange(nextPos, nextPos);
      }
    });
  }

  async function handleSendMessage(e?: React.FormEvent) {
    if (e) e.preventDefault();
    const trimmed = draft.trim();
    if (!trimmed || sending) return;

    setSending(true);
    setActionError(null);
    setMentionQuery(null);

    // Resolve mentionedUserIds present in message text
    const mentionedSet = new Set<string>();
    for (const item of selectedMentions) {
      if (trimmed.includes(`@${item.name}`)) {
        mentionedSet.add(item.id);
      }
    }
    for (const member of roomMembers) {
      if (member.id !== currentUser.id && trimmed.includes(`@${member.name}`)) {
        mentionedSet.add(member.id);
      }
    }

    try {
      const res = await fetch(`/api/chat/rooms/${roomCode}/messages`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          content: trimmed,
          mentionedUserIds: Array.from(mentionedSet),
          replyToId: replyingTo?.id ?? undefined,
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(
          typeof data?.error === "string" && data.error.trim()
            ? data.error
            : `Không thể gửi tin nhắn (HTTP ${res.status}).`
        );
      }

      if (data?.message) {
        applyIncomingMessage(data.message as ChatMessageItem);
      }
      setDraft("");
      setSelectedMentions([]);
      setReplyingTo(null);
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : "Lỗi kết nối khi gửi tin nhắn."
      );
    } finally {
      setSending(false);
    }
  }

  function handleTextareaKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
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
        if (chosen) selectMentionCandidate(chosen);
        return;
      }
      if (e.key === "Escape") {
        e.preventDefault();
        setMentionQuery(null);
        return;
      }
    }

    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      void handleSendMessage();
    }
  }

  async function handleRecallMessage(messageId: string) {
    if (deletingId) return;
    setDeletingId(messageId);
    setActionError(null);
    try {
      const res = await fetch(
        `/api/chat/rooms/${roomCode}/messages/${messageId}`,
        { method: "DELETE" }
      );
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(
          typeof data?.error === "string" && data.error.trim()
            ? data.error
            : `Không thể thu hồi tin nhắn (HTTP ${res.status}).`
        );
      }
      applyDeletedMessage(messageId);
      setConfirmDeleteId(null);
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : "Lỗi khi thu hồi tin nhắn."
      );
    } finally {
      setDeletingId(null);
    }
  }

  function scrollToReferencedMessage(targetId: string) {
    const el = document.getElementById(`chat-msg-${targetId}`);
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "center" });
      setHighlightedMsgId(targetId);
    }
  }

  if (!mounted || typeof document === "undefined") {
    return null;
  }

  const isCommuneRoom = roomCode === "COMMUNE_AGENCY_GROUP";
  const HeaderIcon = isCommuneRoom ? Building2 : Users;

  return createPortal(
    <>
      {/* Mobile Backdrop */}
      <div
        className="fixed inset-0 z-[59] bg-stone-950/45 md:hidden"
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Responsive Chat Window: Mobile Bottom Sheet (<768px) / Desktop Floating Box (>=768px) */}
      <section
        role="dialog"
        aria-modal="false"
        aria-label={roomMeta.title}
        className="fixed inset-x-0 bottom-0 z-[60] flex h-[82dvh] max-h-[82dvh] w-full flex-col overflow-x-hidden rounded-t-2xl border-t border-stone-200 bg-surface-warm shadow-2xl md:inset-x-auto md:bottom-6 md:right-20 md:z-50 md:h-[520px] md:max-h-[calc(100dvh-3rem)] md:w-[380px] md:rounded-2xl md:border"
      >
        {/* Mobile grab handle */}
        <div
          className="flex shrink-0 justify-center bg-surface-card pt-2 md:hidden"
          aria-hidden="true"
        >
          <span className="h-1 w-10 rounded-full bg-stone-300" />
        </div>

        {/* Header */}
        <header className="flex shrink-0 items-center justify-between gap-2 border-b border-stone-200 bg-surface-card px-3 py-2.5">
          <div className="flex min-w-0 items-center gap-2.5">
            <div
              className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                isCommuneRoom
                  ? "bg-accent text-white"
                  : "border border-accent/25 bg-accent-soft text-accent"
              }`}
            >
              <HeaderIcon className="h-4 w-4" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h2 className="truncate text-sm font-extrabold text-stone-900">
                {roomMeta.title}
              </h2>
              <div className="flex items-center gap-1.5 text-[11px] text-stone-600">
                <span
                  className={`inline-block h-1.5 w-1.5 shrink-0 rounded-full ${
                    realtimeStatus === "sse"
                      ? "bg-emerald-600"
                      : "bg-amber-500"
                  }`}
                  aria-hidden="true"
                />
                <span className="truncate">
                  {roomMeta.memberCount > 0
                    ? `${roomMeta.memberCount} thành viên · ${roomMeta.subtitle}`
                    : roomMeta.subtitle}
                </span>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng cửa sổ nhóm chat"
            className="inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-lg text-stone-600 transition-colors hover:bg-surface-muted hover:text-accent active:bg-stone-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent md:min-h-[36px] md:min-w-[36px]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </header>

        {/* Mobile Quick Room Switcher (when user belongs to both groups) */}
        {availableRooms.length > 1 ? (
          <div className="grid shrink-0 grid-cols-2 gap-1.5 border-b border-stone-200 bg-surface-card px-3 pb-2 pt-1.5 md:hidden">
            {availableRooms.map((r) => {
              const active = r.roomCode === roomCode;
              const TabIcon =
                r.roomCode === "COMMUNE_AGENCY_GROUP" ? Building2 : Users;
              const shortLabel =
                r.roomCode === "COMMUNE_AGENCY_GROUP"
                  ? "Cơ quan xã"
                  : "20 Thôn, Buôn";
              return (
                <button
                  key={r.roomCode}
                  type="button"
                  onClick={() => onSelectRoom(r.roomCode)}
                  className={`inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
                    active
                      ? "border-accent bg-accent text-white"
                      : "border-stone-200 bg-surface-warm text-stone-700 hover:bg-surface-muted"
                  }`}
                >
                  <TabIcon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span className="truncate">{shortLabel}</span>
                  {!active && r.unreadCount > 0 ? (
                    <span className="inline-flex min-h-[18px] min-w-[18px] items-center justify-center rounded-full bg-accent px-1 text-[10px] font-extrabold text-white">
                      {r.unreadCount > 99 ? "99+" : r.unreadCount}
                    </span>
                  ) : null}
                </button>
              );
            })}
          </div>
        ) : null}

        {/* Action Error Banner */}
        {actionError ? (
          <div
            role="alert"
            className="flex shrink-0 items-center justify-between gap-2 border-b border-accent/20 bg-accent-soft px-3 py-2 text-xs font-medium text-accent"
          >
            <div className="flex min-w-0 items-center gap-1.5">
              <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span className="truncate">{actionError}</span>
            </div>
            <button
              type="button"
              onClick={() => setActionError(null)}
              aria-label="Đóng cảnh báo"
              className="shrink-0 rounded p-0.5 hover:bg-red-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        ) : null}

        {/* Scrollable Message Stream */}
        <div
          ref={listContainerRef}
          onScroll={handleListScroll}
          className="relative flex-1 space-y-2.5 overflow-y-auto overflow-x-hidden overscroll-contain px-3 py-3"
        >
          {loadingInitial ? (
            <div className="space-y-3 py-2" aria-busy="true">
              <div className="flex items-start gap-2">
                <div className="h-7 w-7 shrink-0 animate-pulse rounded-full bg-stone-200" />
                <div className="h-14 w-3/4 animate-pulse rounded-2xl bg-stone-200/80" />
              </div>
              <div className="flex justify-end">
                <div className="h-12 w-2/3 animate-pulse rounded-2xl bg-stone-200/80" />
              </div>
              <div className="flex items-start gap-2">
                <div className="h-7 w-7 shrink-0 animate-pulse rounded-full bg-stone-200" />
                <div className="h-16 w-4/5 animate-pulse rounded-2xl bg-stone-200/80" />
              </div>
            </div>
          ) : loadError ? (
            <div className="flex h-full flex-col items-center justify-center gap-2.5 px-4 py-8 text-center">
              <AlertCircle className="h-7 w-7 text-accent" aria-hidden="true" />
              <p className="text-xs font-semibold text-accent">{loadError}</p>
              <button
                type="button"
                onClick={() => void fetchInitialMessages()}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-stone-300 bg-surface-card px-3.5 py-1.5 text-xs font-bold text-stone-800 transition-colors hover:bg-surface-muted active:bg-stone-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
              >
                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Thử lại</span>
              </button>
            </div>
          ) : messages.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center px-4 py-8 text-center">
              <div className="mb-2.5 flex h-11 w-11 items-center justify-center rounded-full bg-accent-soft text-accent">
                <MessageSquare className="h-5 w-5" aria-hidden="true" />
              </div>
              <p className="text-sm font-bold text-stone-900">
                Chưa có tin nhắn trong nhóm
              </p>
              <p className="mt-1 text-xs leading-relaxed text-stone-600">
                Gửi lời chào hoặc gõ <span className="font-bold text-accent">@Tên</span>{" "}
                để nhắc đồng chí trong {roomMeta.title}.
              </p>
            </div>
          ) : (
            <>
              {/* Load Older Messages Button */}
              {nextCursor ? (
                <div className="flex justify-center pb-1">
                  <button
                    type="button"
                    onClick={() => void handleLoadOlder()}
                    disabled={loadingOlder}
                    className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full border border-stone-300 bg-surface-card px-3.5 py-1 text-xs font-semibold text-stone-700 shadow-sm transition-colors hover:border-accent/40 hover:bg-accent-soft hover:text-accent active:bg-stone-200 disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                  >
                    {loadingOlder ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                    ) : (
                      <History className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                    <span>Tải tin cũ hơn</span>
                  </button>
                </div>
              ) : null}

              {messages.map((msg, index) => {
                const prevMsg = index > 0 ? messages[index - 1] : null;
                const showDayDivider =
                  !prevMsg ||
                  getMessageDayKey(prevMsg.createdAt) !==
                    getMessageDayKey(msg.createdAt);
                const isOwn = msg.senderId === currentUser.id;
                const isDeleted = Boolean(msg.deletedAt);
                const canRecall =
                  !isDeleted &&
                  (isOwn || currentUser.role === "EXECUTIVE");
                const isHighlighted = highlightedMsgId === msg.id;
                const senderSubLabel =
                  msg.sender?.villageName || msg.sender?.position || "";

                return (
                  <React.Fragment key={msg.id}>
                    {showDayDivider ? (
                      <div className="flex justify-center py-1">
                        <span className="rounded-full border border-stone-200 bg-surface-muted px-2.5 py-0.5 text-[10px] font-bold text-stone-600">
                          {formatDayDividerLabel(msg.createdAt)}
                        </span>
                      </div>
                    ) : null}

                    <div
                      id={`chat-msg-${msg.id}`}
                      className={`group flex items-end gap-2 rounded-2xl p-1 transition-all duration-300 ${
                        isOwn ? "justify-end" : "justify-start"
                      } ${
                        isHighlighted
                          ? "bg-accent-soft/80 ring-2 ring-accent"
                          : ""
                      }`}
                    >
                      {/* Sender Avatar for others */}
                      {!isOwn ? (
                        msg.sender?.avatarUrl ? (
                          <Image
                            src={msg.sender.avatarUrl}
                            alt={msg.sender.name}
                            width={28}
                            height={28}
                            unoptimized
                            className="mb-1 h-7 w-7 shrink-0 rounded-full border border-stone-200 object-cover"
                          />
                        ) : (
                          <span className="mb-1 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-stone-300 bg-surface-card text-[11px] font-extrabold text-accent">
                            {getInitialChar(msg.sender?.name ?? "C")}
                          </span>
                        )
                      ) : null}

                      <div
                        className={`flex max-w-[85%] min-w-0 flex-col ${
                          isOwn ? "items-end" : "items-start"
                        }`}
                      >
                        {/* Sender Name & Role/Village */}
                        {!isOwn ? (
                          <div className="mb-0.5 flex max-w-full items-baseline gap-1.5 px-1">
                            <span className="truncate text-[11px] font-extrabold text-stone-900">
                              {msg.sender?.name ?? "Thành viên"}
                            </span>
                            {senderSubLabel ? (
                              <span className="truncate text-[10px] font-medium text-stone-500">
                                · {senderSubLabel}
                              </span>
                            ) : null}
                          </div>
                        ) : null}

                        {/* Message Bubble */}
                        <div
                          className={`max-w-full break-words rounded-2xl px-3 py-2 text-sm leading-relaxed shadow-sm ${
                            isDeleted
                              ? "border border-dashed border-stone-300 bg-surface-muted/80 text-stone-500"
                              : isOwn
                                ? "rounded-br-sm bg-accent text-white"
                                : "rounded-bl-sm border border-stone-200 bg-surface-card text-stone-900"
                          }`}
                        >
                          {/* Quoted Reply Preview */}
                          {!isDeleted && msg.replyTo ? (
                            <button
                              type="button"
                              onClick={() =>
                                scrollToReferencedMessage(msg.replyTo!.id)
                              }
                              className={`mb-1.5 block w-full rounded-lg border-l-2 px-2 py-1 text-left text-[11px] transition-colors ${
                                isOwn
                                  ? "border-white/80 bg-black/15 text-white/95 hover:bg-black/25"
                                  : "border-accent bg-surface-warm text-stone-700 hover:bg-surface-muted"
                              }`}
                            >
                              <p className="truncate font-bold">
                                {msg.replyTo.senderName}
                              </p>
                              <p className="line-clamp-1 opacity-90">
                                {msg.replyTo.content ||
                                  "Tin nhắn đã được thu hồi"}
                              </p>
                            </button>
                          ) : null}

                          {isDeleted ? (
                            <p className="text-xs italic text-stone-500">
                              Tin nhắn đã được thu hồi
                            </p>
                          ) : (
                            <p className="whitespace-pre-wrap break-words">
                              {renderMessageWithMentions(
                                msg.content,
                                knownMemberNames,
                                isOwn
                              )}
                            </p>
                          )}
                        </div>

                        {/* Meta row: Timestamp + Reply + Recall */}
                        <div className="mt-0.5 flex flex-wrap items-center gap-2 px-1 text-[10px] text-stone-500">
                          <span>{formatChatMessageTime(msg.createdAt)}</span>

                          {!isDeleted ? (
                            <button
                              type="button"
                              onClick={() => {
                                setReplyingTo({
                                  id: msg.id,
                                  senderName: msg.sender?.name ?? "Thành viên",
                                  content: msg.content.slice(0, 140),
                                });
                                textareaRef.current?.focus();
                              }}
                              className="inline-flex items-center gap-0.5 font-semibold text-stone-500 transition-colors hover:text-stone-900 focus-visible:outline-none focus-visible:underline"
                            >
                              <CornerUpLeft
                                className="h-3 w-3"
                                aria-hidden="true"
                              />
                              <span>Trả lời</span>
                            </button>
                          ) : null}

                          {canRecall ? (
                            confirmDeleteId === msg.id ? (
                              <span className="inline-flex items-center gap-1.5">
                                <button
                                  type="button"
                                  disabled={deletingId === msg.id}
                                  onClick={() =>
                                    void handleRecallMessage(msg.id)
                                  }
                                  className="font-extrabold text-accent hover:underline disabled:opacity-50"
                                >
                                  {deletingId === msg.id
                                    ? "Đang thu hồi..."
                                    : "Xác nhận thu hồi"}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteId(null)}
                                  className="font-semibold text-stone-600 hover:underline"
                                >
                                  Hủy
                                </button>
                              </span>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(msg.id)}
                                className="inline-flex items-center gap-0.5 font-semibold text-stone-500 transition-colors hover:text-accent focus-visible:outline-none focus-visible:underline"
                              >
                                <Trash2
                                  className="h-3 w-3"
                                  aria-hidden="true"
                                />
                                <span>Thu hồi</span>
                              </button>
                            )
                          ) : null}
                        </div>
                      </div>
                    </div>
                  </React.Fragment>
                );
              })}
            </>
          )}
          <div ref={bottomAnchorRef} />
        </div>

        {/* Floating "Tin mới ↓" Button when user scrolled up and new message arrived */}
        {pendingNewCount > 0 ? (
          <div className="pointer-events-none relative z-10 -mt-11 mb-1 flex justify-center">
            <button
              type="button"
              onClick={() => {
                scrollToBottom("smooth");
                const latest = messages[messages.length - 1];
                if (latest) void markRoomRead(latest.id);
              }}
              className="pointer-events-auto inline-flex min-h-[36px] items-center gap-1.5 rounded-full bg-accent px-3.5 py-1.5 text-xs font-extrabold text-white shadow-lg ring-2 ring-white transition-transform hover:bg-accent-hover active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
            >
              <span>
                {pendingNewCount > 1
                  ? `Tin mới (${pendingNewCount}) ↓`
                  : "Tin mới ↓"}
              </span>
              <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        ) : null}

        {/* @mention Autocomplete Popup */}
        {mentionQuery !== null ? (
          <div
            role="listbox"
            aria-label="Chọn thành viên để nhắc tên"
            className="max-h-48 shrink-0 overflow-y-auto border-t border-stone-200 bg-surface-card px-2 py-1.5 shadow-inner"
          >
            {loadingMentions && mentionCandidates.length === 0 ? (
              <div className="flex items-center gap-2 px-2.5 py-2 text-xs text-stone-500">
                <Loader2 className="h-3.5 w-3.5 animate-spin text-accent" />
                <span>Đang tìm thành viên...</span>
              </div>
            ) : mentionCandidates.length === 0 ? (
              <p className="px-2.5 py-2 text-xs text-stone-500">
                Không tìm thấy thành viên phù hợp.
              </p>
            ) : (
              <ul className="space-y-0.5">
                {mentionCandidates.map((candidate, idx) => {
                  const active = idx === activeMentionIdx;
                  return (
                    <li key={candidate.id}>
                      <button
                        type="button"
                        role="option"
                        aria-selected={active}
                        onMouseDown={(e) => {
                          e.preventDefault();
                          selectMentionCandidate(candidate);
                        }}
                        className={`flex min-h-[44px] w-full items-center gap-2.5 rounded-xl px-2.5 py-1.5 text-left transition-colors ${
                          active
                            ? "bg-accent-soft text-stone-950"
                            : "hover:bg-surface-muted text-stone-800"
                        }`}
                      >
                        {candidate.avatarUrl ? (
                          <Image
                            src={candidate.avatarUrl}
                            alt={candidate.name}
                            width={28}
                            height={28}
                            unoptimized
                            className="h-7 w-7 shrink-0 rounded-full border border-stone-200 object-cover"
                          />
                        ) : (
                          <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-accent text-[11px] font-extrabold text-white">
                            {getInitialChar(candidate.name)}
                          </span>
                        )}
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-xs font-extrabold text-stone-900">
                            {candidate.name}
                          </p>
                          <p className="truncate text-[11px] text-stone-600">
                            {candidate.position}
                            {candidate.villageName
                              ? ` · ${candidate.villageName}`
                              : ""}
                          </p>
                        </div>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        ) : null}

        {/* Active Reply Banner */}
        {replyingTo ? (
          <div className="flex shrink-0 items-center justify-between gap-2 border-t border-stone-200 bg-surface-muted px-3 py-1.5 text-xs">
            <div className="min-w-0 border-l-2 border-accent pl-2">
              <p className="truncate font-bold text-stone-900">
                Đang trả lời {replyingTo.senderName}
              </p>
              <p className="truncate text-[11px] text-stone-600">
                {replyingTo.content}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setReplyingTo(null)}
              aria-label="Hủy trả lời"
              className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-stone-500 hover:bg-stone-200 hover:text-stone-900"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        ) : null}

        {/* Message Composer */}
        <form
          onSubmit={(e) => void handleSendMessage(e)}
          className="flex shrink-0 items-end gap-1.5 border-t border-stone-200 bg-surface-card px-2.5 py-2 pb-[calc(0.5rem+env(safe-area-inset-bottom))] md:pb-2.5"
        >
          <button
            type="button"
            onClick={triggerAtMentionButton}
            disabled={sending}
            title="Nhắc tên thành viên (@)"
            aria-label="Nhắc tên thành viên trong nhóm"
            className="inline-flex min-h-[44px] min-w-[40px] shrink-0 items-center justify-center rounded-xl border border-stone-200 bg-surface-warm text-stone-700 transition-colors hover:border-accent/30 hover:bg-accent-soft hover:text-accent active:bg-stone-200 disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            <AtSign className="h-4 w-4" aria-hidden="true" />
          </button>

          <textarea
            ref={textareaRef}
            rows={1}
            maxLength={4000}
            value={draft}
            onChange={handleDraftChange}
            onKeyDown={handleTextareaKeyDown}
            disabled={sending}
            placeholder="Nhập tin nhắn (@ để nhắc tên)..."
            aria-label={`Nhập tin nhắn gửi ${roomMeta.title}`}
            className="max-h-28 min-h-[44px] min-w-0 flex-1 resize-none rounded-xl border border-stone-300 bg-surface-warm px-3 py-2.5 text-sm leading-snug text-stone-900 placeholder:text-stone-400 focus:border-accent focus:bg-white focus:outline-none focus:ring-2 focus:ring-accent/20 disabled:cursor-not-allowed disabled:opacity-60"
          />

          <button
            type="submit"
            disabled={sending || !draft.trim()}
            aria-label="Gửi tin nhắn"
            className="inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-xl bg-accent text-white transition-colors hover:bg-accent-hover active:scale-95 active:bg-accent-active disabled:cursor-not-allowed disabled:bg-stone-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-1"
          >
            {sending ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <Send className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
        </form>
      </section>
    </>,
    document.body
  );
}
