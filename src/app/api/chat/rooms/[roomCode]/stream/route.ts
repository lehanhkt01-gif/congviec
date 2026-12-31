import { NextRequest, NextResponse } from "next/server";
import {
  assertCanAccessChatRoom,
  isValidChatRoomCode,
} from "@/lib/chat/group-chat-guard";
import { subscribeChatRoom } from "@/lib/chat/event-bus";
import { handleApiError } from "@/app/api/_lib/response";
import { requireGuardUser } from "@/app/api/grassroots/_lib";
import { assertNotGuestForChat } from "@/app/api/chat/rooms/_lib";

export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ roomCode: string }> };

const HEARTBEAT_INTERVAL_MS = 20_000;

export async function GET(req: NextRequest, context: RouteContext) {
  try {
    const user = await requireGuardUser();
    assertNotGuestForChat(user);

    const { roomCode } = await context.params;
    if (!isValidChatRoomCode(roomCode)) {
      return NextResponse.json(
        { error: "Không tìm thấy phòng trao đổi." },
        { status: 404 }
      );
    }

    assertCanAccessChatRoom(user, roomCode);

    const encoder = new TextEncoder();
    let cleanupRef: (() => void) | null = null;

    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        let isClosed = false;
        let heartbeatTimer: ReturnType<typeof setInterval> | null = null;
        let unsubscribe: (() => void) | null = null;

        const cleanup = () => {
          if (isClosed) {
            return;
          }
          isClosed = true;
          if (heartbeatTimer !== null) {
            clearInterval(heartbeatTimer);
            heartbeatTimer = null;
          }
          if (unsubscribe) {
            unsubscribe();
            unsubscribe = null;
          }
          req.signal.removeEventListener("abort", onAbort);
        };

        const onAbort = () => {
          cleanup();
          try {
            controller.close();
          } catch {
            // Stream controller already closed
          }
        };

        cleanupRef = cleanup;

        const safeEnqueue = (chunk: string) => {
          if (isClosed) {
            return;
          }
          try {
            controller.enqueue(encoder.encode(chunk));
          } catch {
            cleanup();
          }
        };

        safeEnqueue(
          `data: ${JSON.stringify({ type: "connected", roomCode })}\n\n`
        );

        unsubscribe = subscribeChatRoom(roomCode, (payload) => {
          safeEnqueue(`data: ${JSON.stringify(payload)}\n\n`);
        });

        heartbeatTimer = setInterval(() => {
          safeEnqueue(": ping\n\n");
        }, HEARTBEAT_INTERVAL_MS);

        if (req.signal.aborted) {
          onAbort();
          return;
        }

        req.signal.addEventListener("abort", onAbort, { once: true });
      },
      cancel() {
        if (cleanupRef) {
          cleanupRef();
        }
      },
    });

    return new Response(stream, {
      status: 200,
      headers: {
        "Content-Type": "text/event-stream; charset=utf-8",
        "Cache-Control": "no-cache, no-transform",
        Connection: "keep-alive",
        "X-Accel-Buffering": "no",
      },
    });
  } catch (error) {
    return handleApiError(error);
  }
}
