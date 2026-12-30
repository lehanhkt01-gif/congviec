import { NextRequest, NextResponse } from "next/server";
import { mkdir, writeFile } from "fs/promises";
import path from "path";
import crypto from "crypto";
import { Role } from "@prisma/client";
import { RbacError, requireSession } from "@/lib/rbac";
import { handleApiError } from "@/app/api/_lib/response";

const MAX_IMAGES = 5;
const MAX_IMAGE_BYTES = 2 * 1024 * 1024; // 2 MB
const MAX_DOC_BYTES = 15 * 1024 * 1024; // 15 MB

const IMAGE_EXTS = new Set([".jpg", ".jpeg", ".png", ".webp", ".gif"]);
const DOC_EXTS = new Set([
  ".pdf",
  ".doc",
  ".docx",
  ".xls",
  ".xlsx",
  ".ppt",
  ".pptx",
  ".txt",
  ".csv",
]);

function sanitizeFileName(name: string): string {
  const base = path.basename(name);
  const ext = path.extname(base).toLowerCase();
  const stem = path
    .basename(base, ext)
    .replace(/[^a-zA-Z0-9._-]+/g, "_")
    .slice(0, 60);
  return `${stem || "file"}${ext}`;
}

export async function POST(req: NextRequest) {
  try {
    const user = await requireSession();
    if (user.role === Role.GUEST) {
      throw new RbacError(403, "Tài khoản Khách không có quyền tải tệp lên.");
    }

    const formData = await req.formData();
    const entries = formData.getAll("files");
    const files = entries.filter((f): f is File => f instanceof File);

    if (files.length === 0) {
      return NextResponse.json(
        { error: "Vui lòng chọn ít nhất 01 tệp văn bản hoặc hình ảnh." },
        { status: 400 }
      );
    }

    const existingImageCount = Number(formData.get("existingImageCount") ?? 0);
    let imageCount = Number.isFinite(existingImageCount)
      ? Math.max(0, existingImageCount)
      : 0;

    for (const file of files) {
      const ext = path.extname(file.name).toLowerCase();
      const isImage = IMAGE_EXTS.has(ext) || file.type.startsWith("image/");
      const isDoc = DOC_EXTS.has(ext);

      if (!isImage && !isDoc) {
        return NextResponse.json(
          {
            error: `Định dạng tệp "${file.name}" không được hỗ trợ. Chỉ chấp nhận ảnh (JPG/PNG/WEBP/GIF) và văn bản (PDF/Word/Excel/PPT/TXT).`,
          },
          { status: 400 }
        );
      }

      if (isImage) {
        imageCount += 1;
        if (imageCount > MAX_IMAGES) {
          return NextResponse.json(
            { error: `Chỉ được đính kèm tối đa ${MAX_IMAGES} tấm ảnh.` },
            { status: 400 }
          );
        }
        if (file.size > MAX_IMAGE_BYTES) {
          return NextResponse.json(
            {
              error: `Ảnh "${file.name}" vượt quá 2MB sau khi nén. Vui lòng chọn ảnh nhỏ hơn.`,
            },
            { status: 400 }
          );
        }
      } else if (file.size > MAX_DOC_BYTES) {
        return NextResponse.json(
          { error: `Tệp văn bản "${file.name}" vượt quá giới hạn 15MB.` },
          { status: 400 }
        );
      }
    }

    const uploadsDir = path.resolve(process.cwd(), "uploads");
    await mkdir(uploadsDir, { recursive: true });

    const uploaded: Array<{
      fileName: string;
      fileUrl: string;
      size: number;
      isImage: boolean;
    }> = [];

    for (const file of files) {
      const safeName = sanitizeFileName(file.name);
      const storedName = `${Date.now()}-${crypto.randomUUID().slice(0, 8)}-${safeName}`;
      const targetPath = path.join(uploadsDir, storedName);
      const buffer = Buffer.from(await file.arrayBuffer());
      await writeFile(targetPath, buffer);

      const ext = path.extname(safeName).toLowerCase();
      uploaded.push({
        fileName: file.name,
        fileUrl: `/api/uploads/${encodeURIComponent(storedName)}`,
        size: file.size,
        isImage: IMAGE_EXTS.has(ext) || file.type.startsWith("image/"),
      });
    }

    return NextResponse.json({ files: uploaded }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
