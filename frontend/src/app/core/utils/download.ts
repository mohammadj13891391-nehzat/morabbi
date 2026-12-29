/** ذخیرهٔ blob روی دیسک کاربر (PDF/CSV). ponytail: بدون library — یک anchor موقت کافی است. */
export function saveBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
