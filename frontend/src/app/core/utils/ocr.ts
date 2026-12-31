/**
 * OCR محلی با Tesseract.js — کاملاً رایگان، بدون سرور و بدون کلید.
 * لایۀ پشتیبان «خواندن تصویر»: اگر سرویس AI سرور در دسترس نبود، در خودِ
 * مرورگر خوانده می‌شود تا هیچ کاربری گیر نکند.
 * ⚠ کیفیت: روی متن چاپی قابل‌قبول، روی دست‌خط فارسی ضعیف — مصرف‌کننده
 * باید تذکر دهد و از کاربر بخواهد متن را بازبینی کند.
 */

export interface LocalOcrProgress {
  status: string;
  progress: number; // 0..1
}

/**
 * خواندن متن تصویر با موتور محلی (فارسی).
 * پیکربندی مدل/موتور هنگام فراخوانی از CDN بار می‌شود (~چند مگابایت، یک‌بار کش می‌شود).
 */
export async function localOcr(file: File, onProgress?: (p: LocalOcrProgress) => void): Promise<string> {
  const { createWorker } = await import('tesseract.js');
  const worker = await createWorker('fas', 1, {
    logger: (m: { status?: string; progress?: number }) =>
      onProgress?.({ status: String(m?.status ?? ''), progress: Number(m?.progress ?? 0) })
  });
  try {
    const { data } = await worker.recognize(file);
    return String(data?.text ?? '').trim();
  } finally {
    await worker.terminate();
  }
}
