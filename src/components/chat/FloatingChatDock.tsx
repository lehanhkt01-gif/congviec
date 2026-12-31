"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Building2, Users } from "lucide-react";
import type { UserProfile } from "@/components/types";
import {
  GroupChatWindow,
  type ChatMessageItem,
  type ChatRoomCodeUI,
  type ChatRoomSummary,
} from "@/components/chat/GroupChatWindow";

export interface FloatingChatDockProps {
  user: UserProfile;
}

interface FloatingOpenEventDetail {
  panel?: "AI" | ChatRoomCodeUI;
}

interface OpenChatEventDetail {
  roomCode?: string;
  msgId?: string | null;
}

const ROOMS_POLL_MS = 12_000;

const DEFAULT_ROOM_META: Record<
  ChatRoomCodeUI,
  { title: string; subtitle: string; shortTooltip: string }
> = {
  COMMUNE_AGENCY_GROUP: {
    title: "Nhóm Cơ quan Mặt trận xã",
    subtitle: "10 cán bộ cơ quan xã",
    shortTooltip: "Nhóm Cơ quan xã",
  },
  GRASSROOTS_ALL_GROUP: {
    title: "Nhóm Cán bộ 20 Thôn, Buôn",
    subtitle: "Cán bộ xã & 20 thôn, buôn",
    shortTooltip: "Nhóm 20 Thôn, Buôn",
  },
};

function getAllowedRoomCodesForUser(user: UserProfile): ChatRoomCodeUI[] {
  const roleStr = user.role as string;
  if (!roleStr || roleStr === "GUEST") {
    return [];
  }

  const accountLayer = (user as { accountLayer?: string | null }).accountLayer;
  const isCommuneStaff =
    (roleStr === "EXECUTIVE" || roleStr === "DEPUTY" || roleStr === "STAFF") &&
    accountLayer !== "GRASSROOTS_VILLAGE";

  if (isCommuneStaff) {
    return ["COMMUNE_AGENCY_GROUP", "GRASSROOTS_ALL_GROUP"];
  }

  if (roleStr === "VILLAGE_REP") {
    return ["GRASSROOTS_ALL_GROUP"];
  }

  return [];
}

function isValidRoomCode(val: unknown): val is ChatRoomCodeUI {
  return val === "COMMUNE_AGENCY_GROUP" || val === "GRASSROOTS_ALL_GROUP";
}

export function FloatingChatDock({ user }: FloatingChatDockProps) {
  const allowedCodes = useMemo(() => getAllowedRoomCodesForUser(user), [user]);

  const [roomsMap, setRoomsMap] = useState<
    Partial<Record<ChatRoomCodeUI, ChatRoomSummary>>
  >({});
  const [activeRoom, setActiveRoom] = useState<ChatRoomCodeUI | null>(null);
  const [focusMessageId, setFocusMessageId] = useState<string | null>(null);

  const fetchRooms = useCallback(async () => {
    if (allowedCodes.length === 0) return;
    try {
      const res = await fetch("/api/chat/rooms", { cache: "no-store" });
      if (!res.ok) return;
      const data = await res.json();
      if (!Array.isArray(data?.rooms)) return;

      const nextMap: Partial<Record<ChatRoomCodeUI, ChatRoomSummary>> = {};
      for (const item of data.rooms as ChatRoomSummary[]) {
        if (
          isValidRoomCode(item?.roomCode) &&
          allowedCodes.includes(item.roomCode)
        ) {
          nextMap[item.roomCode] = {
            roomCode: item.roomCode,
            title:
              item.title || DEFAULT_ROOM_META[item.roomCode].title,
            subtitle:
              item.subtitle || DEFAULT_ROOM_META[item.roomCode].subtitle,
            unreadCount:
              typeof item.unreadCount === "number" ? item.unreadCount : 0,
            memberCount:
              typeof item.memberCount === "number" ? item.memberCount : 0,
            lastMessage: item.lastMessage ?? null,
          };
        }
      }
      setRoomsMap(nextMap);
    } catch {
      // Keep cached room badge counts on transient network failure
    }
  }, [allowedCodes]);

  // Initial fetch + refresh every 12s while collapsed + refresh on window focus
  useEffect(() => {
    if (allowedCodes.length === 0) return;

    void fetchRooms();

    const handleWindowFocus = () => {
      void fetchRooms();
    };
    window.addEventListener("focus", handleWindowFocus);

    let intervalId: number | null = null;
    if (activeRoom === null) {
      intervalId = window.setInterval(() => {
        void fetchRooms();
      }, ROOMS_POLL_MS);
    }

    return () => {
      window.removeEventListener("focus", handleWindowFocus);
      if (intervalId !== null) {
        window.clearInterval(intervalId);
      }
    };
  }, [allowedCodes, activeRoom, fetchRooms]);

  const openChatRoom = useCallback(
    (roomCode: ChatRoomCodeUI, msgId?: string | null) => {
      if (!allowedCodes.includes(roomCode)) return;
      setActiveRoom(roomCode);
      setFocusMessageId(msgId && msgId.trim() ? msgId.trim() : null);

      if (typeof window !== "undefined") {
        window.dispatchEvent(
          new CustomEvent<FloatingOpenEventDetail>("easup:floating-open", {
            detail: { panel: roomCode },
          })
        );
      }
    },
    [allowedCodes]
  );

  // Zero-Overlap listener: close group chat window whenever AI Chatbot opens
  useEffect(() => {
    function handleFloatingOpen(evt: Event) {
      const custom = evt as CustomEvent<FloatingOpenEventDetail>;
      if (custom.detail?.panel === "AI") {
        setActiveRoom(null);
      }
    }

    window.addEventListener("easup:floating-open", handleFloatingOpen);
    return () => {
      window.removeEventListener("easup:floating-open", handleFloatingOpen);
    };
  }, []);

  // Listen to NotificationBell "easup:open-chat" events & initial URL ?openChat=...&msgId=...
  useEffect(() => {
    if (allowedCodes.length === 0) return;

    function handleOpenChatEvent(evt: Event) {
      const custom = evt as CustomEvent<OpenChatEventDetail>;
      const targetRoom = custom.detail?.roomCode;
      if (isValidRoomCode(targetRoom) && allowedCodes.includes(targetRoom)) {
        openChatRoom(targetRoom, custom.detail?.msgId ?? null);
      }
    }

    window.addEventListener("easup:open-chat", handleOpenChatEvent);

    // Check URL query parameters on initial page load
    try {
      const params = new URLSearchParams(window.location.search);
      const urlRoom = params.get("openChat");
      const urlMsgId = params.get("msgId");
      if (isValidRoomCode(urlRoom) && allowedCodes.includes(urlRoom)) {
        openChatRoom(urlRoom, urlMsgId);
        params.delete("openChat");
        params.delete("msgId");
        const nextQuery = params.toString();
        const cleanUrl = `${window.location.pathname}${
          nextQuery ? `?${nextQuery}` : ""
        }${window.location.hash}`;
        window.history.replaceState(null, "", cleanUrl);
      }
    } catch {
      // Ignore malformed URL query
    }

    return () => {
      window.removeEventListener("easup:open-chat", handleOpenChatEvent);
    };
  }, [allowedCodes, openChatRoom]);

  const handleRoomRead = useCallback((roomCode: ChatRoomCodeUI) => {
    setRoomsMap((prev) => {
      const current = prev[roomCode];
      if (!current) {
        return {
          ...prev,
          [roomCode]: {
            roomCode,
            title: DEFAULT_ROOM_META[roomCode].title,
            subtitle: DEFAULT_ROOM_META[roomCode].subtitle,
            unreadCount: 0,
            memberCount: 0,
            lastMessage: null,
          },
        };
      }
      if (current.unreadCount === 0) return prev;
      return {
        ...prev,
        [roomCode]: { ...current, unreadCount: 0 },
      };
    });
  }, []);

  const handleLastMessageUpdate = useCallback(
    (roomCode: ChatRoomCodeUI, message: ChatMessageItem) => {
      setRoomsMap((prev) => {
        const current = prev[roomCode];
        const base: ChatRoomSummary = current ?? {
          roomCode,
          title: DEFAULT_ROOM_META[roomCode].title,
          subtitle: DEFAULT_ROOM_META[roomCode].subtitle,
          unreadCount: 0,
          memberCount: 0,
          lastMessage: null,
        };
        return {
          ...prev,
          [roomCode]: {
            ...base,
            lastMessage: message,
          },
        };
      });
    },
    []
  );

  const visibleRooms: ChatRoomSummary[] = useMemo(
    () =>
      allowedCodes.map((code) => {
        const existing = roomsMap[code];
        return (
          existing ?? {
            roomCode: code,
            title: DEFAULT_ROOM_META[code].title,
            subtitle: DEFAULT_ROOM_META[code].subtitle,
            unreadCount: 0,
            memberCount: 0,
            lastMessage: null,
          }
        );
      }),
    [allowedCodes, roomsMap]
  );

  // GUEST or inactive/unpermitted users: hide FloatingChatDock 100%
  if (!user || (user.role as string) === "GUEST" || visibleRooms.length === 0) {
    return null;
  }

  const activeRoomSummary = activeRoom
    ? visibleRooms.find((r) => r.roomCode === activeRoom) ?? null
    : null;

  return (
    <>
      {/* Vertical Floating Group Chat Buttons (above QuickAiChatbot button) */}
      <div
        aria-label="Nhóm trao đổi nội bộ"
        className="fixed bottom-[8.5rem] right-3 z-40 flex flex-col items-center gap-2.5 md:bottom-20 md:right-6"
      >
        {visibleRooms.map((room) => {
          const isCommune = room.roomCode === "COMMUNE_AGENCY_GROUP";
          const Icon = isCommune ? Building2 : Users;
          const isActive = activeRoom === room.roomCode;
          const badgeText =
            room.unreadCount > 99 ? "99+" : String(room.unreadCount);
          const tooltipLabel = DEFAULT_ROOM_META[room.roomCode].shortTooltip;

          return (
            <div key={room.roomCode} className="group relative flex items-center">
              {/* Desktop Tooltip */}
              <span
                aria-hidden="true"
                className="pointer-events-none invisible absolute right-full mr-2.5 whitespace-nowrap rounded-lg border border-stone-200 bg-stone-900 px-2.5 py-1 text-xs font-bold text-white opacity-0 shadow-md transition-opacity group-hover:visible group-hover:opacity-100 md:block"
              >
                {tooltipLabel}
                {room.unreadCount > 0 ? ` (${badgeText} mới)` : ""}
              </span>

              <button
                type="button"
                onClick={() => {
                  if (isActive) {
                    setActiveRoom(null);
                    void fetchRooms();
                  } else {
                    openChatRoom(room.roomCode);
                  }
                }}
                title={`${room.title}${
                  room.unreadCount > 0
                    ? ` (${room.unreadCount} tin chưa đọc)`
                    : ""
                }`}
                aria-label={
                  room.unreadCount > 0
                    ? `${room.title} (${room.unreadCount} tin chưa đọc)`
                    : room.title
                }
                aria-expanded={isActive}
                className={`relative flex h-[46px] w-[46px] items-center justify-center rounded-2xl shadow-lg transition-all active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 ${
                  isActive
                    ? "bg-accent text-white ring-2 ring-accent ring-offset-2"
                    : isCommune
                      ? "border border-accent/30 bg-surface-card text-accent hover:bg-accent-soft"
                      : "border border-stone-300 bg-surface-card text-stone-800 hover:border-accent/40 hover:bg-accent-soft hover:text-accent"
                }`}
              >
                <Icon className="h-5 w-5 shrink-0" aria-hidden="true" />

                {room.unreadCount > 0 ? (
                  <span className="absolute -right-1.5 -top-1.5 inline-flex min-h-[19px] min-w-[19px] items-center justify-center rounded-full bg-accent px-1 text-[10px] font-extrabold leading-none text-white shadow-sm ring-2 ring-white">
                    {badgeText}
                  </span>
                ) : null}
              </button>
            </div>
          );
        })}
      </div>

      {/* Active Group Chat Window */}
      {activeRoom && activeRoomSummary ? (
        <GroupChatWindow
          roomCode={activeRoom}
          roomMeta={activeRoomSummary}
          availableRooms={visibleRooms}
          currentUser={user}
          focusMessageId={focusMessageId}
          onFocusMessageHandled={() => setFocusMessageId(null)}
          onSelectRoom={(nextCode) => openChatRoom(nextCode)}
          onClose={() => {
            setActiveRoom(null);
            void fetchRooms();
          }}
          onRoomRead={handleRoomRead}
          onLastMessageUpdate={handleLastMessageUpdate}
        />
      ) : null}
    </>
  );
}
