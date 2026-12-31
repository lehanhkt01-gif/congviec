import { EventEmitter } from "events";
import { ChatRoomCode } from "@prisma/client";

export type ChatEventType = "new_message" | "delete_message";

export interface ChatEventPayload {
  type: ChatEventType;
  roomCode?: ChatRoomCode;
  message?: Record<string, unknown>;
  messageId?: string;
}

export type ChatRoomEventListener = (payload: ChatEventPayload) => void;

const MAX_CHAT_EVENT_LISTENERS = 200;

const globalForChatEventBus = globalThis as unknown as {
  __easupChatEventEmitter?: EventEmitter;
};

export function getChatEventEmitter(): EventEmitter {
  if (!globalForChatEventBus.__easupChatEventEmitter) {
    const emitter = new EventEmitter();
    emitter.setMaxListeners(MAX_CHAT_EVENT_LISTENERS);
    globalForChatEventBus.__easupChatEventEmitter = emitter;
  } else if (
    globalForChatEventBus.__easupChatEventEmitter.getMaxListeners() <
    MAX_CHAT_EVENT_LISTENERS
  ) {
    globalForChatEventBus.__easupChatEventEmitter.setMaxListeners(
      MAX_CHAT_EVENT_LISTENERS
    );
  }

  return globalForChatEventBus.__easupChatEventEmitter;
}

function getRoomEventName(roomCode: ChatRoomCode): string {
  return `group-chat:${roomCode}`;
}

export function emitChatEvent(
  roomCode: ChatRoomCode,
  payload: ChatEventPayload
): void {
  const emitter = getChatEventEmitter();
  emitter.emit(getRoomEventName(roomCode), {
    roomCode,
    ...payload,
  });
}

export function subscribeChatRoom(
  roomCode: ChatRoomCode,
  listener: ChatRoomEventListener
): () => void {
  const emitter = getChatEventEmitter();
  const eventName = getRoomEventName(roomCode);
  emitter.on(eventName, listener);
  return () => {
    emitter.off(eventName, listener);
  };
}
