import { extractXmindText } from './xmind';
import { prefillFromText, LESSON_PLAN_RULES } from './text-prefill';

/** ساخت ZIP با یک عضو ذخیره‌شده (method 0) — مسیر inflate در مرورگر تست دستی می‌شود. */
function makeZipStore(name: string, data: Uint8Array): Uint8Array {
  const enc = new TextEncoder();
  const nm = enc.encode(name);
  const parts: number[] = [];
  const push = (...arr: (number[] | Uint8Array)[]) => arr.forEach((a) => parts.push(...Array.from(a)));
  const u16 = (v: number) => [v & 0xff, (v >> 8) & 0xff];
  const u32 = (v: number) => [v & 0xff, (v >> 8) & 0xff, (v >> 16) & 0xff, (v >>> 24) & 0xff];

  push([0x50, 0x4b, 0x03, 0x04], u16(20), u16(0), u16(0), u16(0), u16(0), u32(0), u32(data.length), u32(data.length), u16(nm.length), u16(0));
  push(nm, data);
  const cdOff = parts.length;
  push([0x50, 0x4b, 0x01, 0x02], u16(20), u16(20), u16(0), u16(0), u16(0), u16(0), u32(0), u32(data.length), u32(data.length), u16(nm.length), u16(0), u16(0), u16(0), u16(0), u32(0), u32(0));
  push(nm);
  push([0x50, 0x4b, 0x05, 0x06], u16(0), u16(0), u16(1), u16(1), u32(parts.length - cdOff), u32(cdOff), u16(0));
  return new Uint8Array(parts);
}

/** content.json XMmind جدید: ساختار sheet → rootTopic → children.attached */
const CONTENT_JSON = JSON.stringify([
  {
    id: 'sheet1',
    title: 'طرح درس: نماز جماعت',
    rootTopic: {
      id: 'root',
      title: 'نماز جماعت',
      children: {
        attached: [
          {
            id: 'a',
            title: 'هدف کلی',
            children: { attached: [{ id: 'a1', title: 'آشنایی شاگردان با آداب نماز جماعت' }] }
          },
          {
            id: 'b',
            title: 'مرحله ارائه',
            children: { attached: [{ id: 'b1', title: 'شرح نماز از ابتدا تا انتها' }] }
          },
          { id: 'c', title: 'منابع', children: { attached: [{ id: 'c1', title: 'مصحف شریف' }] } }
        ]
      }
    }
  }
]);

/** content.xml قدیمی (XMmind 8/Zen) با عنوان در <title> و self-close */
const CONTENT_XML =
  '<xmap-content version="2.0"><sheet id="s1"><topic id="r">' +
  '<title>طرح درس قدیمی</title>' +
  '<children><topics type="attached">' +
  '<topic id="t1"><title>هدف کلی</title><children><topics type="attached"><topic id="t1b"><title>یادگیری اجزای نماز</title></topic></topics></children></topic>' +
  '<topic id="t2"><title>جمع‌بندی</title></topic>' +
  '<topic id="t3" title="تکالیف" />' +
  '</topics></children></topic>' +
  '</sheet></xmap-content>';

describe('extractXmindText', () => {
  it('content.json را به خطوط والد-قبل-فرزند تبدیل می‌کند', async () => {
    const file = new File([makeZipStore('content.json', new TextEncoder().encode(CONTENT_JSON))], 'plan.xmind');
    expect(await extractXmindText(file)).toBe(
      ['طرح درس: نماز جماعت', 'نماز جماعت', 'هدف کلی', 'آشنایی شاگردان با آداب نماز جماعت', 'مرحله ارائه', 'شرح نماز از ابتدا تا انتها', 'منابع', 'مصحف شریف'].join('\n')
    );
  });

  it('content.xml قدیمی را هم به همان شکل خط‌به‌خط می‌دهد', async () => {
    const file = new File([makeZipStore('content.xml', new TextEncoder().encode(CONTENT_XML))], 'old.xmind');
    expect(await extractXmindText(file)).toBe(
      ['طرح درس قدیمی', 'هدف کلی', 'یادگیری اجزای نماز', 'جمع‌بندی', 'تکالیف'].join('\n')
    );
  });

  it('خروجی XMmind با قواعد طرح درس پیش‌پر می‌کند', async () => {
    const file = new File([makeZipStore('content.json', new TextEncoder().encode(CONTENT_JSON))], 'plan.xmind');
    const text = await extractXmindText(file);
    const fields: Record<string, string> = {};
    const res = prefillFromText(
      text,
      LESSON_PLAN_RULES,
      (k) => fields[k] ?? '',
      (k, v) => { fields[k] = v; }
    );
    expect(res.filled).toEqual(['هدف کلی', 'مرحله ارائه', 'منابع']);
    expect(fields['generalObjective']).toBe('آشنایی شاگردان با آداب نماز جماعت');
    expect(fields['presentationPhase']).toBe('شرح نماز از ابتدا تا انتها');
    expect(fields['sources']).toBe('مصحف شریف');
    expect(res.leftover).toContain('نماز جماعت');
  });

  it('فایل غیر-ZIP خطای فارسی می‌دهد', async () => {
    const file = new File([new TextEncoder().encode('not a zip')], 'bad.xmind');
    await expect(extractXmindText(file)).rejects.toThrow('معتبر نیست');
  });

  it('zip بدون content خطای واضح می‌دهد', async () => {
    const file = new File([makeZipStore('other.xml', new TextEncoder().encode('<a/>'))], 'x.xmind');
    await expect(extractXmindText(file)).rejects.toThrow('پیدا نشد');
  });
});
