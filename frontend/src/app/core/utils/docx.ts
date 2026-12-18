/**
 * استخراج متن از فایل Word (.docx) بدون هیچ وابستگی خارجی.
 * بازخورد کاربر (#۷): «امکان بارگذاری فایل ورد … تا کادرها پیش‌پر شود».
 *
 * ساختار .docx = فایل ZIP با عضو word/document.xml؛ ما مستقیماً
 * central-directory را میخوانیم و با DecompressionStream (ساخت مرورگر و Node 18+)
 * inflate می‌کنیم. سپس پاراگراف‌های <w:p> و runs <w:t> به متن تبدیل می‌شوند.
 */

const td = new TextDecoder('utf-8');

function readUint16(view: DataView, off: number): number {
  return view.getUint16(off, true);
}
function readUint32(view: DataView, off: number): number {
  return view.getUint32(off, true);
}

/** اینفلیت raw-deflate با API استاندارد مرورگر؛ در دسترس نبود null برمی‌گرداند. */
async function inflateRaw(data: Uint8Array): Promise<Uint8Array | null> {
  const DS = (globalThis as { DecompressionStream?: typeof DecompressionStream }).DecompressionStream;
  if (!DS) return null;
  const stream = new Blob([data as BlobPart]).stream().pipeThrough(new DS('deflate-raw'));
  const buf = await new Response(stream).arrayBuffer();
  return new Uint8Array(buf);
}

/** متن عضو ZIP با نام داده‌شده (یا null اگر نبود). */
async function zipEntryText(bytes: Uint8Array, wanted: string): Promise<string | null> {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  // End of central directory (امضای PK\x05\x06) — بیش از 64KB ته فایل را می‌کاویم
  let eocd = -1;
  const scanFrom = Math.max(0, bytes.byteLength - 66_000);
  for (let i = bytes.byteLength - 22; i >= scanFrom; i--) {
    if (readUint32(view, i) === 0x06054b50) {
      eocd = i;
      break;
    }
  }
  if (eocd < 0) return null;
  const cdCount = readUint16(view, eocd + 10);
  let off = readUint32(view, eocd + 16);
  if (off === 0xffffffff) return null; // zip64 پشتیبانی نمی‌شود (در .docx واقعی نادر است)

  for (let n = 0; n < cdCount; n++) {
    if (readUint32(view, off) !== 0x02014b50) break;
    const method = readUint16(view, off + 10);
    const compSize = readUint32(view, off + 20);
    const nameLen = readUint16(view, off + 28);
    const extraLen = readUint16(view, off + 30);
    const commentLen = readUint16(view, off + 32);
    const localOff = readUint32(view, off + 42);
    const name = td.decode(bytes.subarray(off + 46, off + 46 + nameLen));
    if (name === wanted) {
      const lhNameLen = readUint16(view, localOff + 26);
      const lhExtraLen = readUint16(view, localOff + 28);
      const dataStart = localOff + 30 + lhNameLen + lhExtraLen;
      const raw = bytes.subarray(dataStart, dataStart + compSize);
      if (method === 0) return td.decode(raw);
      if (method === 8) {
        const inflated = await inflateRaw(raw);
        return inflated ? td.decode(inflated) : null;
      }
      return null;
    }
    off += 46 + nameLen + extraLen + commentLen;
  }
  return null;
}

/** document.xml ← پاراگراف‌به‌پاراگراف متن (بولد/کرسر نادیده؛ فهرست‌ها با خط جدید). */
function xmlToParagraphs(xml: string): string {
  const paras: string[] = [];
  for (const p of xml.split(/<w:p[ >]/).slice(1)) {
    const body = p.split('</w:p>')[0];
    let text = '';
    for (const m of body.matchAll(/<w:t(?:\s[^>]*)?>([\s\S]*?)<\/w:t>|<w:(?:tab|br)(?:\s[^>]*)?\/?>/g)) {
      if (m[1] !== undefined) text += m[1];
      else text += ' ';
    }
    // بازگردانی entity های رایج XML
    text = text
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&quot;/g, '"')
      .replace(/&apos;/g, "'")
      .replace(/&amp;/g, '&')
      .replace(/\u00a0/g, ' ')
      .trim();
    if (text) paras.push(text);
  }
  return paras.join('\n');
}

/**
 * فایل ورد یا متن‌خام → متن ساده پاراگرافی.
 * - .docx: استخراج document.xml
 * - .txt/.md: همان متن (UTF-8)
 * در غیر این صورت Error با پیام فارسی.
 */
export async function extractDocText(file: File): Promise<string> {
  const name = (file.name || '').toLowerCase();
  const buf = new Uint8Array(await file.arrayBuffer());
  if (name.endsWith('.docx') || name.endsWith('.zip') || (buf[0] === 0x50 && buf[1] === 0x4b)) {
    const xml = await zipEntryText(buf, 'word/document.xml');
    if (!xml) throw new Error('فایل ورد معتبر نیست (بخش document.xml پیدا نشد).');
    return xmlToParagraphs(xml);
  }
  if (name.endsWith('.doc')) {
    throw new Error('فرمت .doc قدیمی پشتیبانی نمی‌شود؛ در Word آن را به .docx ذخیره کنید.');
  }
  // متن‌خام یا هر فایل متنی
  return td.decode(buf);
}
