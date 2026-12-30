import { NextRequest, NextResponse } from "next/server";
import { readFile } from "fs/promises";
import path from "path";
import { requireSession } from "@/lib/rbac";
import { handleApiError } from "@/app/api/_lib/response";

const MIME_MAP: Record<string, string> = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
  ".gif": "image/gif",
  ".pdf": "application/pdf",
  ".doc": "application/msword",
  ".docx":
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  ".xls": "application/vnd.ms-excel",
  ".xlsx":
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  ".ppt": "application/vnd.ms-powerpoint",
  ".pptx":
    "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  ".txt": "text/plain; charset=utf-8",
  ".csv": "text/csv; charset=utf-8",
};

type RouteContext = { params: Promise<{ filename: string }> };

export async function GET(_req: NextRequest, context: RouteContext) {
  try {
    await requireSession();
    const { filename } = await context.params;
    const safeName = path.basename(decodeURIComponent(filename));

    if (!safeName || safeName === "." || safeName === "..") {
      return NextResponse.json({ error: "Tên tệp không hợp lệ." }, { status: 400 });
    }

    const uploadsDir = path.resolve(process.cwd(), "uploads");
    const targetPath = path.resolve(uploadsDir, safeName);
    if (!targetPath.startsWith(uploadsDir + path.sep)) {
      return NextResponse.json({ error: "Truy cập bị từ chối." }, { status: 403 });
    }

    const data = await readFile(targetPath);
    const ext = path.extname(safeName).toLowerCase();
    const contentType = MIME_MAP[ext] ?? "application/octet-stream";

    return new NextResponse(new Uint8Array(data), {
      status: 200,
      headers: {
        "Content-Type": contentType,
        "Content-Disposition": `inline; filename="${safeName}"`,
        "Cache-Control": "private, max-age=3600",
      },
    });
  } catch (error) {
    if (
      error &&
      typeof error === "object" &&
      "code" in error &&
      (error as { code?: string }).code === "ENOENT"
    ) {
      return NextResponse.json({ error: "Không tìm thấy tệp." }, { status: 404 });
    }
    return handleApiError(error);
  }
}
