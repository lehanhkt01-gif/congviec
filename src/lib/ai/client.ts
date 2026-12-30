export type AiProvider = "gemini" | "openai" | "deepseek" | "custom";
export type AiProviderMode = AiProvider | "fallback";

export interface AiToolDeclaration {
  name: string;
  description: string;
  parameters: {
    type: "object";
    properties: Record<
      string,
      {
        type: string;
        description: string;
        enum?: string[];
      }
    >;
    required?: string[];
  };
}

export interface AiChatHistoryItem {
  role: "user" | "assistant";
  content: string;
}

export interface AiToolCall {
  name: string;
  args: Record<string, unknown>;
}

export interface AiModelResponse {
  reply: string;
  toolCall: AiToolCall | null;
  providerMode: AiProviderMode;
  fallbackReason?: string;
}

export class AiClientError extends Error {
  readonly statusCode: 400 | 429 | 503;

  constructor(statusCode: 400 | 429 | 503, message: string) {
    super(message);
    this.name = "AiClientError";
    this.statusCode = statusCode;
  }
}

const RATE_LIMIT_WINDOW_MS = 60_000;
const AI_TIMEOUT_MS = 15_000;
const userRateLimitBuckets = new Map<string, number[]>();

export function isAiChatEnabled(): boolean {
  return process.env.AI_CHAT_ENABLED !== "false";
}

export function getAiConfig(): {
  provider: AiProvider;
  apiKey: string;
  model: string;
  baseUrl: string;
  rateLimitPerMin: number;
} {
  const rawProvider = (process.env.AI_PROVIDER ?? "gemini").toLowerCase().trim();
  const provider: AiProvider =
    rawProvider === "openai" ||
    rawProvider === "deepseek" ||
    rawProvider === "custom"
      ? rawProvider
      : "gemini";

  const apiKey = (process.env.AI_API_KEY ?? "").trim();

  const defaultModelMap: Record<AiProvider, string> = {
    gemini: "gemini-2.5-flash",
    openai: "gpt-4o-mini",
    deepseek: "deepseek-chat",
    custom: "gpt-4o-mini",
  };
  const model = (process.env.AI_MODEL ?? "").trim() || defaultModelMap[provider];

  const defaultBaseUrlMap: Record<AiProvider, string> = {
    gemini: "https://generativelanguage.googleapis.com/v1beta",
    openai: "https://api.openai.com/v1",
    deepseek: "https://api.deepseek.com/v1",
    custom: "https://api.openai.com/v1",
  };
  const baseUrl = (
    (process.env.AI_BASE_URL ?? "").trim() || defaultBaseUrlMap[provider]
  ).replace(/\/+$/, "");

  const parsedLimit = Number(process.env.AI_RATE_LIMIT_PER_MIN ?? "20");
  const rateLimitPerMin =
    Number.isFinite(parsedLimit) && parsedLimit > 0
      ? Math.floor(parsedLimit)
      : 20;

  return { provider, apiKey, model, baseUrl, rateLimitPerMin };
}

/**
 * Enforces per-user sliding window rate limit (default 20 requests / 60s).
 * Throws AiClientError(429) when exceeded.
 */
export function checkAiRateLimit(userId: string, nowMs: number = Date.now()): void {
  const { rateLimitPerMin } = getAiConfig();
  const cutoff = nowMs - RATE_LIMIT_WINDOW_MS;

  const existing = userRateLimitBuckets.get(userId) ?? [];
  const recent = existing.filter((ts) => ts > cutoff);

  if (recent.length >= rateLimitPerMin) {
    userRateLimitBuckets.set(userId, recent);
    throw new AiClientError(
      429,
      `Bạn đã vượt giới hạn ${rateLimitPerMin} yêu cầu AI/phút. Vui lòng thử lại sau ít giây.`
    );
  }

  recent.push(nowMs);
  userRateLimitBuckets.set(userId, recent);

  // Periodic cleanup of stale buckets to keep memory bounded
  if (userRateLimitBuckets.size > 500) {
    for (const [key, timestamps] of userRateLimitBuckets.entries()) {
      if (timestamps.every((ts) => ts <= cutoff)) {
        userRateLimitBuckets.delete(key);
      }
    }
  }
}

/**
 * Clears rate limit state (useful for unit tests).
 */
export function resetAiRateLimitForTest(userId?: string): void {
  if (userId) {
    userRateLimitBuckets.delete(userId);
  } else {
    userRateLimitBuckets.clear();
  }
}

function extractTaskCode(text: string): string | undefined {
  const fullMatch = text.match(/\b(CV-\d{4}-\d{3,}-\d+(?:-\d+)?)\b/i);
  if (fullMatch) return fullMatch[1].toUpperCase();
  return undefined;
}

function extractCatalogCode(text: string): string | undefined {
  const match = text.match(/\b(CV-\d{2})\b/i);
  return match ? match[1].toUpperCase() : undefined;
}

function extractDateHint(text: string): string | undefined {
  const lower = text.toLowerCase();
  if (lower.includes("hôm nay") || lower.includes("hom nay")) return "today";
  if (lower.includes("ngày mai") || lower.includes("ngay mai")) return "tomorrow";
  if (lower.includes("ngày mốt") || lower.includes("ngay kia")) return "day_after_tomorrow";

  const dmy = text.match(/\b(\d{1,2})[/-](\d{1,2})(?:[/-](\d{4}))?\b/);
  if (dmy) {
    const day = dmy[1].padStart(2, "0");
    const month = dmy[2].padStart(2, "0");
    const year = dmy[3] ?? String(new Date().getFullYear());
    return `${year}-${month}-${day}`;
  }
  return undefined;
}

function extractComplexityHint(text: string): "EASY" | "NORMAL" | "HARD" | undefined {
  const lower = text.toLowerCase();
  if (/\b(khó|phức tạp|trọng tâm|nặng)\b/.test(lower)) return "HARD";
  if (/\b(dễ|đơn giản|nhẹ)\b/.test(lower)) return "EASY";
  return undefined;
}

function extractHourTypeHint(text: string): "PRODUCT" | "MEETING" | undefined {
  const lower = text.toLowerCase();
  if (/\b(họp|hội nghị|giao ban|tập huấn)\b/.test(lower)) return "MEETING";
  return undefined;
}

function extractMinutesHint(text: string): number | undefined {
  const minMatch = text.match(/\b(\d{1,3})\s*(?:phút|phut|p)\b/i);
  if (minMatch) return Number(minMatch[1]);
  const hourMatch = text.match(/\b(\d{1,2}(?:[.,]\d)?)\s*(?:giờ|gio|tiếng|tieng|h)\b/i);
  if (hourMatch) {
    const hours = Number(hourMatch[1].replace(",", "."));
    if (Number.isFinite(hours) && hours > 0) return Math.round(hours * 60);
  }
  return undefined;
}

function extractPeriodHint(text: string): string {
  const lower = text.toLowerCase();
  if (lower.includes("đảng ủy") || lower.includes("dang uy")) return "PARTY_15";
  if (lower.includes("mttq tỉnh") || lower.includes("mặt trận tỉnh")) return "MTTQ_13";
  if (lower.includes("ccb") || lower.includes("cựu chiến binh")) return "CCB_10";
  if (lower.includes("hôm nay") || lower.includes("hom nay")) return "DAY";
  if (lower.includes("tuần") || lower.includes("tuan")) return "WEEK";
  if (lower.includes("năm") || lower.includes("nam nay")) return "YEAR";
  return "MONTH";
}

/**
 * Local Vietnamese intent parser used when AI_API_KEY is missing or the external
 * LLM call fails/times out. Guarantees uninterrupted assistant availability.
 */
export function parseVietnameseIntentFallback(
  message: string,
  _availableTools: AiToolDeclaration[] = []
): AiModelResponse {
  void _availableTools;
  const trimmed = message.trim();
  const lower = trimmed.toLowerCase();
  const taskCode = extractTaskCode(trimmed);
  const catalogCode = extractCatalogCode(trimmed);

  // 1. Submit task result intent
  if (
    /(nộp kết quả|cập nhật kết quả|báo cáo kết quả|hoàn thành việc|hoàn thành nhiệm vụ|đã làm xong|xong việc|nộp minh chứng)/.test(
      lower
    )
  ) {
    const actualMinutes = extractMinutesHint(trimmed);
    const summaryMatch = trimmed.match(/(?:kết quả|nội dung|tóm tắt)\s*[:\-]\s*(.+)$/i);
    const resultSummary = summaryMatch
      ? summaryMatch[1].trim()
      : trimmed
          .replace(
            /^(?:nộp|cập nhật|báo cáo)\s*kết quả\s*(?:nhiệm vụ|việc)?\s*/i,
            ""
          )
          .trim() || "Đã hoàn thành nhiệm vụ theo kế hoạch.";

    return {
      reply: "Đã phân tích yêu cầu cập nhật kết quả (chế độ nội bộ).",
      toolCall: {
        name: "submit_task_result",
        args: {
          ...(taskCode ? { taskCode } : {}),
          resultSummary,
          ...(actualMinutes ? { actualMinutes } : {}),
        },
      },
      providerMode: "fallback",
    };
  }

  // 2. Update task definition intent
  if (
    /(sửa việc|sửa nhiệm vụ|chỉnh sửa việc|chỉnh sửa nhiệm vụ|đổi hạn|dời lịch|gia hạn|cập nhật thông tin việc)/.test(
      lower
    )
  ) {
    const scheduledDate = extractDateHint(trimmed);
    const complexity = extractComplexityHint(trimmed);
    const hourType = extractHourTypeHint(trimmed);
    const estimatedMinutes = extractMinutesHint(trimmed);

    const titleMatch = trimmed.match(/(?:tiêu đề|tên mới|đổi tên thành)\s*[:\-]\s*(.+)$/i);

    return {
      reply: "Đã phân tích yêu cầu sửa thông tin nhiệm vụ (chế độ nội bộ).",
      toolCall: {
        name: "update_task",
        args: {
          ...(taskCode ? { taskCode } : {}),
          ...(titleMatch ? { title: titleMatch[1].trim() } : {}),
          ...(scheduledDate ? { scheduledDate } : {}),
          ...(complexity ? { complexity } : {}),
          ...(hourType ? { hourType } : {}),
          ...(estimatedMinutes ? { estimatedMinutes } : {}),
        },
      },
      providerMode: "fallback",
    };
  }

  // 3. Create task intent
  if (
    /(thêm việc|tạo việc|đăng ký việc|giao việc|thêm nhiệm vụ|tạo nhiệm vụ|lên lịch việc)/.test(
      lower
    )
  ) {
    const scheduledDate = extractDateHint(trimmed) ?? "today";
    const complexity = extractComplexityHint(trimmed);
    const hourType = extractHourTypeHint(trimmed);
    const estimatedMinutes = extractMinutesHint(trimmed);

    const cleanedTitle = trimmed
      .replace(
        /^(?:hãy\s+)?(?:thêm|tạo|đăng ký|giao|lên lịch)\s+(?:việc|nhiệm vụ|công việc)\s*(?:hôm nay|ngày mai|ngày mốt)?\s*[:\-]?\s*/i,
        ""
      )
      .trim();

    return {
      reply: "Đã phân tích yêu cầu tạo nhiệm vụ mới (chế độ nội bộ).",
      toolCall: {
        name: "create_task",
        args: {
          title: cleanedTitle || "Công việc chuyên môn theo kế hoạch",
          ...(catalogCode ? { catalogCode } : {}),
          scheduledDate,
          ...(complexity ? { complexity } : {}),
          ...(hourType ? { hourType } : {}),
          ...(estimatedMinutes ? { estimatedMinutes } : {}),
        },
      },
      providerMode: "fallback",
    };
  }

  // 4. Query tasks / KPI / catalog intent
  if (
    /(quá hạn|hôm nay|ngày mai|tương lai|sắp tới|kpi|điểm|xếp loại|tiến độ|danh mục|đầu việc|tra cứu|thống kê|tổng hợp|việc của|bao nhiêu việc|cv-\d{2})/.test(
      lower
    )
  ) {
    let queryType = "summary";
    if (lower.includes("quá hạn")) {
      queryType = "overdue";
    } else if (lower.includes("kpi") || lower.includes("điểm") || lower.includes("xếp loại")) {
      queryType = "kpi";
    } else if (
      catalogCode ||
      lower.includes("danh mục") ||
      lower.includes("đầu việc chuẩn") ||
      lower.includes("38 đầu việc")
    ) {
      queryType = "catalog";
    } else if (lower.includes("hôm nay")) {
      queryType = "today";
    } else if (lower.includes("tương lai") || lower.includes("sắp tới") || lower.includes("ngày mai")) {
      queryType = "future";
    } else if (lower.includes("tiến độ")) {
      queryType = "progress";
    }

    return {
      reply: "Đang tra cứu dữ liệu công việc (chế độ nội bộ).",
      toolCall: {
        name: "query_tasks",
        args: {
          queryType,
          period: extractPeriodHint(trimmed),
          ...(catalogCode ? { catalogCode } : {}),
        },
      },
      providerMode: "fallback",
    };
  }

  return {
    reply:
      "Tôi là Trợ lý công vụ AI (chế độ phân tích nội bộ). Bạn có thể hỏi: \"Việc quá hạn?\", \"Việc hôm nay?\", \"Điểm KPI tháng\", \"Tra cứu danh mục CV-01\", hoặc ra lệnh \"Thêm việc hôm nay: ...\", \"Cập nhật kết quả ...\".",
    toolCall: null,
    providerMode: "fallback",
  };
}

async function callGemini(params: {
  apiKey: string;
  model: string;
  baseUrl: string;
  systemPrompt: string;
  message: string;
  history: AiChatHistoryItem[];
  tools: AiToolDeclaration[];
}): Promise<AiModelResponse> {
  const url = `${params.baseUrl}/models/${encodeURIComponent(params.model)}:generateContent?key=${encodeURIComponent(params.apiKey)}`;

  const contents = [
    ...params.history.map((item) => ({
      role: item.role === "assistant" ? "model" : "user",
      parts: [{ text: item.content }],
    })),
    {
      role: "user",
      parts: [{ text: params.message }],
    },
  ];

  const payload: Record<string, unknown> = {
    systemInstruction: {
      parts: [{ text: params.systemPrompt }],
    },
    contents,
    generationConfig: {
      temperature: 0.2,
    },
  };

  if (params.tools.length > 0) {
    payload.tools = [{ functionDeclarations: params.tools }];
  }

  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(AI_TIMEOUT_MS),
  });

  if (!res.ok) {
    throw new Error(`Gemini HTTP ${res.status}`);
  }

  const data = (await res.json()) as {
    candidates?: Array<{
      content?: {
        parts?: Array<{
          text?: string;
          functionCall?: { name?: string; args?: Record<string, unknown> };
        }>;
      };
    }>;
  };

  const parts = data.candidates?.[0]?.content?.parts ?? [];
  const fnPart = parts.find((p) => p.functionCall?.name);
  const textPart = parts.find((p) => typeof p.text === "string");

  if (fnPart?.functionCall?.name) {
    return {
      reply: textPart?.text?.trim() ?? "",
      toolCall: {
        name: fnPart.functionCall.name,
        args: fnPart.functionCall.args ?? {},
      },
      providerMode: "gemini",
    };
  }

  return {
    reply:
      textPart?.text?.trim() ||
      "Xin lỗi, tôi chưa hiểu rõ yêu cầu của bạn. Vui lòng diễn đạt cụ thể hơn.",
    toolCall: null,
    providerMode: "gemini",
  };
}

async function callOpenAiCompatible(params: {
  provider: "openai" | "deepseek" | "custom";
  apiKey: string;
  model: string;
  baseUrl: string;
  systemPrompt: string;
  message: string;
  history: AiChatHistoryItem[];
  tools: AiToolDeclaration[];
}): Promise<AiModelResponse> {
  const url = `${params.baseUrl}/chat/completions`;

  const messages = [
    { role: "system", content: params.systemPrompt },
    ...params.history.map((item) => ({
      role: item.role,
      content: item.content,
    })),
    { role: "user", content: params.message },
  ];

  const payload: Record<string, unknown> = {
    model: params.model,
    messages,
    temperature: 0.2,
  };

  if (params.tools.length > 0) {
    payload.tools = params.tools.map((tool) => ({
      type: "function",
      function: {
        name: tool.name,
        description: tool.description,
        parameters: tool.parameters,
      },
    }));
  }

  const res = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${params.apiKey}`,
    },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(AI_TIMEOUT_MS),
  });

  if (!res.ok) {
    throw new Error(`${params.provider} HTTP ${res.status}`);
  }

  const data = (await res.json()) as {
    choices?: Array<{
      message?: {
        content?: string | null;
        tool_calls?: Array<{
          function?: { name?: string; arguments?: string };
        }>;
      };
    }>;
  };

  const msg = data.choices?.[0]?.message;
  const firstTool = msg?.tool_calls?.[0]?.function;

  if (firstTool?.name) {
    let parsedArgs: Record<string, unknown> = {};
    if (firstTool.arguments) {
      try {
        parsedArgs = JSON.parse(firstTool.arguments) as Record<string, unknown>;
      } catch {
        parsedArgs = {};
      }
    }

    return {
      reply: msg?.content?.trim() ?? "",
      toolCall: {
        name: firstTool.name,
        args: parsedArgs,
      },
      providerMode: params.provider,
    };
  }

  return {
    reply:
      msg?.content?.trim() ||
      "Xin lỗi, tôi chưa hiểu rõ yêu cầu của bạn. Vui lòng diễn đạt cụ thể hơn.",
    toolCall: null,
    providerMode: params.provider,
  };
}

/**
 * Calls the configured LLM provider with a hard 15-second timeout.
 * Automatically falls back to the local Vietnamese intent parser if
 * AI_API_KEY is missing or the upstream API fails/times out.
 */
export async function callAiModel(params: {
  message: string;
  history?: AiChatHistoryItem[];
  systemPrompt: string;
  tools: AiToolDeclaration[];
}): Promise<AiModelResponse> {
  const { provider, apiKey, model, baseUrl } = getAiConfig();
  const history = (params.history ?? []).slice(-8);

  if (!apiKey) {
    const fallback = parseVietnameseIntentFallback(params.message, params.tools);
    return { ...fallback, fallbackReason: "MISSING_API_KEY" };
  }

  try {
    if (provider === "gemini") {
      return await callGemini({
        apiKey,
        model,
        baseUrl,
        systemPrompt: params.systemPrompt,
        message: params.message,
        history,
        tools: params.tools,
      });
    }

    return await callOpenAiCompatible({
      provider,
      apiKey,
      model,
      baseUrl,
      systemPrompt: params.systemPrompt,
      message: params.message,
      history,
      tools: params.tools,
    });
  } catch (error) {
    const reason = error instanceof Error ? error.message : "UNKNOWN_ERROR";
    console.warn(`[AI Client] Provider ${provider} failed (${reason}); using fallback.`);
    const fallback = parseVietnameseIntentFallback(params.message, params.tools);
    return { ...fallback, fallbackReason: reason };
  }
}
