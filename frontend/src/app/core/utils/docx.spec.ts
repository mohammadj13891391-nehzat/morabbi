import { extractDocText } from './docx';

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

const XML =
  '<?xml version="1.0"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>' +
  '<w:p><w:r><w:t>خلاصه</w:t></w:r></w:p>' +
  '<w:p><w:r><w:t>متن &lt;اول&gt;</w:t></w:r></w:p>' +
  '<w:p><w:r><w:t>شرح</w:t></w:r><w:r><w:t> کامل</w:t></w:r><w:r><w:tab/><w:t>ادامه</w:t></w:r></w:p>' +
  '</w:body></w:document>';

describe('extractDocText', () => {
  it('member word/document.xml را از zip خوانده و به پاراگراف تبدیل می‌کند', async () => {
    const bytes = makeZipStore('word/document.xml', new TextEncoder().encode(XML));
    const file = new File([bytes], 'plan.docx');
    const text = await extractDocText(file);
    expect(text).toBe('خلاصه\nمتن <اول>\nشرح کامل ادامه');
  });

  it('فایل .doc قدیمی را با پیام فارسی رد می‌کند', async () => {
    const file = new File([new Uint8Array([0xd0, 0xcf, 0x11, 0xe0])], 'old.doc');
    await expect(extractDocText(file)).rejects.toThrow('.doc');
  });

  it('متن‌خام را دست‌نخورده برمی‌گرداند', async () => {
    const file = new File([new TextEncoder().encode('سلام دنیا')], 'g.txt');
    expect(await extractDocText(file)).toBe('سلام دنیا');
  });

  it('zip بی‌document.xml خطای واضح می‌دهد', async () => {
    const bytes = makeZipStore('other.xml', new TextEncoder().encode('<a/>'));
    const file = new File([bytes], 'x.docx');
    await expect(extractDocText(file)).rejects.toThrow('معتبر نیست');
  });
});
