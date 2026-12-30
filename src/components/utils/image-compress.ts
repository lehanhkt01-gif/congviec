const TWO_MB = 2 * 1024 * 1024;
const TARGET_MAX_BYTES = 1.9 * 1024 * 1024;

export function isImageFileNameOrType(name: string, mimeType?: string): boolean {
  if (mimeType && mimeType.startsWith("image/")) return true;
  return /\.(jpg|jpeg|png|webp|gif)$/i.test(name);
}

/**
 * Compresses an image client-side using Canvas whenever its size exceeds 2 MB,
 * stepping down max dimensions and JPEG quality until the file is strictly < 2 MB.
 */
export async function compressImageUnder2MB(file: File): Promise<File> {
  if (!isImageFileNameOrType(file.name, file.type) || file.size <= TWO_MB) {
    return file;
  }

  const imageUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("Không thể đọc dữ liệu ảnh."));
      el.src = imageUrl;
    });

    const maxDimensions = [1920, 1440, 1280, 1024, 800];
    const qualities = [0.85, 0.72, 0.6, 0.48, 0.36];

    for (const maxDim of maxDimensions) {
      const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
      const width = Math.max(1, Math.round(img.width * scale));
      const height = Math.max(1, Math.round(img.height * scale));

      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d");
      if (!ctx) continue;

      ctx.fillStyle = "#FFFFFF";
      ctx.fillRect(0, 0, width, height);
      ctx.drawImage(img, 0, 0, width, height);

      for (const quality of qualities) {
        const blob = await new Promise<Blob | null>((resolve) =>
          canvas.toBlob(resolve, "image/jpeg", quality)
        );
        if (blob && blob.size <= TARGET_MAX_BYTES) {
          const baseName = file.name.replace(/\.[^.]+$/, "");
          return new File([blob], `${baseName}.jpg`, {
            type: "image/jpeg",
            lastModified: Date.now(),
          });
        }
      }
    }

    return file;
  } finally {
    URL.revokeObjectURL(imageUrl);
  }
}
