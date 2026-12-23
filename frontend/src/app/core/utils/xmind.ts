/**
 * استخراج متن از فایل XMind (.xmind) بدون هیچ وابستگی خارجی (بازخورد #30).
 *
 * ساختار .xmind = فایل ZIP:
 * - XMind جدید (۲۰۲۰ به بعد): عضو content.json — آرایه‌ای از sheetها با topic درختی
 *   ({ id, title, children: { attached: [...] } }).
 * - XMind قدیمی (Zen/8): عضو content.xml — تگ‌های <sheet><topic><topic>.
 * خروجی: متن خط‌به‌خط با سلسله‌مراتب (هر زیرموضوع در خط خودش با «— ») که برای
 * موتور پیش‌پرکردن (text-prefill) و خواندن انسان مناسب است.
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

/** نام‌های محتمل اعضای محتوای XMmind در ترتیب اولویت. */
const CONTENT_ENTRIES = ['content.json', 'content.xml', 'JSONObject', 'JSONObject.xml'];

/** متن عضو ZIP با نام داده‌شده (یا null اگر نبود). */
async function zipEntryText(bytes: Uint8Array, wanted: string): Promise<string | null> {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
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
  if (off === 0xffffffff) return null;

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

// ===== تبدیل ساختار XMind به متن =====

function cleanTitle(s: string): string {
  return (s ?? '')
    .replace(/[\u200b\u200e\u200f\u202a-\u202e]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function decodeEntities(s: string): string {
  return s
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, '&');
}

/** topic درختی (content.json) → خطوط متنی به ترتیب ظهور (والد قبل از فرزندان). */
function jsonTopicLines(topic: unknown, out: string[]): void {
  if (!topic || typeof topic !== 'object') return;
  const t = topic as { title?: unknown; children?: { attached?: unknown[] } };
  const title = cleanTitle(String(t.title ?? ''));
  if (title) out.push(title);
  const attached = Array.isArray(t.children?.attached) ? t.children!.attached! : [];
  for (const child of attached) jsonTopicLines(child, out);
}

/**
 * content.xml (قدیمی) → topic‌ها به ترتیب ظهور (والد قبل از فرزندان).
 * عنوان یا در خود تگ self-close (title="...") یا در اولین <title> بعد از تگ است.
 */
function xmlTopicLines(xml: string, out: string[]): void {
  const tokenRe = /<topic(?:\s[^>]*?)?(\/)?>|<\/topic>/g;
  let m: RegExpExecArray | null;
  while ((m = tokenRe.exec(xml)) !== null) {
    const tag = m[0];
    if (tag === '</topic>') continue;
    const selfClose = m[1] === '/';
    let title = '';
    const attrM = /title\s*=\s*"([^"]*)"/.exec(tag);
    if (attrM) {
      title = decodeEntities(attrM[1]);
    } else if (!selfClose) {
      const after = xml.slice(m.index + tag.length, m.index + tag.length + 500);
      const tm = /<title(?:\s[^>]*)?>([\s\S]*?)<\/title>/.exec(after);
      if (tm) title = decodeEntities(tm[1]);
    }
    const t = cleanTitle(title);
    if (t) out.push(t);
    // تگ‌های خود-بسته‌شده چیزی روی استک نگه نمی‌دارند
  }
}

/**
 * فایل XMind → متن سادهٔ خط‌به‌خط.
 * - .xmind (و هر ZIP حاوی content.json/xml)
 * - در غیر این صورت Error با پیام فارسی
 */
export async function extractXmindText(file: File): Promise<string> {
  const name = (file.name || '').toLowerCase();
  const buf = new Uint8Array(await file.arrayBuffer());
  if (!(buf[0] === 0x50 && buf[1] === 0x4b)) {
    throw new Error('فایل XMind معتبر نیست (فرمت ZIP ندارد).');
  }
  const lines: string[] = [];
  for (const entry of CONTENT_ENTRIES) {
    const content = await zipEntryText(buf, entry);
    if (!content) continue;
    if (entry.endsWith('.json') || entry === 'JSONObject') {
      let sheets: unknown;
      try {
        sheets = JSON.parse(content);
      } catch {
        throw new Error('فایل XMind معتبر نیست (content.json قابل تجزیه نیست).');
      }
      if (Array.isArray(sheets)) {
        for (const sheet of sheets as { title?: unknown; rootTopic?: unknown }[]) {
          const sheetTitle = cleanTitle(String(sheet?.title ?? ''));
          if (sheetTitle) lines.push(sheetTitle);
          jsonTopicLines(sheet?.rootTopic, lines);
        }
      } else if (sheets && typeof sheets === 'object') {
        jsonTopicLines((sheets as { rootTopic?: unknown }).rootTopic, lines);
      }
    } else {
      xmlTopicLines(content, lines);
    }
    if (lines.length) return lines.join('\n');
  }
  throw new Error('در فایل XMind ساختار موضوعات پیدا نشد (content.json یا content.xml).');
}
