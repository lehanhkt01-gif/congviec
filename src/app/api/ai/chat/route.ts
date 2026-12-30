import { NextRequest, NextResponse } from "next/server";
import { formatInTimeZone } from "date-fns-tz";
import { prisma } from "@/lib/auth";
import { isGuest, requireSession } from "@/lib/rbac";
import { VN_TIMEZONE } from "@/lib/time-guard";
import {
  AiChatHistoryItem,
  AiClientError,
  callAiModel,
  checkAiRateLimit,
  isAiChatEnabled,
} from "@/lib/ai/client";
import {
  executeAiToolCall,
  getAiToolDeclarations,
  PendingAiAction,
  WRITE_AI_TOOLS,
} from "@/lib/ai/tools";
import { handleApiError } from "@/app/api/_lib/response";

export async function POST(req: NextRequest) {
  try {
    const user = await requireSession();

    if (!isAiChatEnabled()) {
      return NextResponse.json(
        { error: "Trợ lý AI công vụ hiện đang tạm tắt." },
        { status: 503 }
      );
    }

    try {
      checkAiRateLimit(user.id);
    } catch (err) {
      if (err instanceof AiClientError) {
        return NextResponse.json(
          { error: err.message },
          { status: err.statusCode }
        );
      }
      throw err;
    }

    const body = (await req.json()) as {
      message?: unknown;
      history?: unknown;
    };

    const message =
      typeof body.message === "string" ? body.message.trim() : "";
    if (!message) {
      return NextResponse.json(
        { error: "Vui lòng nhập nội dung câu hỏi hoặc yêu cầu." },
        { status: 400 }
      );
    }

    if (message.length > 2000) {
      return NextResponse.json(
        { error: "Nội dung tin nhắn quá dài (tối đa 2000 ký tự)." },
        { status: 400 }
      );
    }

    const history: AiChatHistoryItem[] = Array.isArray(body.history)
      ? body.history
          .filter(
            (item): item is AiChatHistoryItem =>
              Boolean(item) &&
              typeof item === "object" &&
              (item.role === "user" || item.role === "assistant") &&
              typeof item.content === "string"
          )
          .slice(-8)
      : [];

    const now = new Date();
    const vnNowStr = formatInTimeZone(now, VN_TIMEZONE, "dd/MM/yyyy HH:mm");
    const systemPrompt = [
      "Bạn là Trợ lý AI công vụ của Cơ quan Ủy ban MTTQ Việt Nam xã Ea Súp (mã A15.131.04).",
      `Thời gian hiện tại (UTC+7): ${vnNowStr}.`,
      `Người dùng hiện tại: ${user.name} (${user.position}, vai trò: ${user.role}).`,
      "Quy tắc bắt buộc:",
      "- Trả lời ngắn gọn, lịch sự, chính xác bằng tiếng Việt.",
      "- Dùng các tool được cung cấp để tra cứu hoặc chuẩn bị thao tác công việc.",
      "- Không bao giờ bịa đặt số liệu hoặc bỏ qua quy tắc thời gian (UTC+7) và phân quyền.",
      "- Nếu người dùng có vai trò GUEST, chỉ được tra cứu (query_tasks), tuyệt đối không tạo/sửa/nộp kết quả.",
    ].join("\n");

    const tools = getAiToolDeclarations(user.role);
    const modelRes = await callAiModel({
      message,
      history,
      systemPrompt,
      tools,
    });

    let finalReply = modelRes.reply;
    let pendingAction: PendingAiAction | null = null;
    const toolUsed = modelRes.toolCall?.name ?? null;

    if (modelRes.toolCall) {
      if (WRITE_AI_TOOLS.has(modelRes.toolCall.name) && isGuest(user)) {
        await prisma.aiChatLog.create({
          data: {
            userId: user.id,
            role: "user",
            content: message,
            toolCalls: { toolUsed, blockedReason: "GUEST_READ_ONLY" },
            status: "BLOCKED",
          },
        });
        return NextResponse.json(
          {
            error:
              "Tài khoản Khách (GUEST) chỉ có quyền xem, không thể thực hiện thao tác ghi.",
          },
          { status: 403 }
        );
      }

      try {
        const execResult = await executeAiToolCall(
          user,
          modelRes.toolCall.name,
          modelRes.toolCall.args
        );
        finalReply = execResult.reply;
        pendingAction = execResult.pendingAction;
      } catch (err) {
        await prisma.aiChatLog.create({
          data: {
            userId: user.id,
            role: "user",
            content: message,
            toolCalls: {
              toolUsed,
              error: err instanceof Error ? err.message : "TOOL_ERROR",
            },
            status: "ERROR",
          },
        });
        return handleApiError(err);
      }
    }

    await prisma.aiChatLog.create({
      data: {
        userId: user.id,
        role: "user",
        content: message,
        toolCalls: {
          toolUsed,
          providerMode: modelRes.providerMode,
          hasPendingAction: Boolean(pendingAction),
        },
        status: "OK",
      },
    });

    return NextResponse.json({
      reply: finalReply,
      toolUsed,
      pendingAction,
      providerMode: modelRes.providerMode,
    });
  } catch (error) {
    return handleApiError(error);
  }
}
