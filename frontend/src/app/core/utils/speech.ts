/**
 * گفتار به متن با Web Speech API مرورگر (بدون سرور، بدون وابستگی).
 * پشتیبانی: Chromium (دسکتاپ/اندروید). در سایر مرورگرها speechSupported()=false
 * و دکمهٔ 🎙 در UI نمایش داده نمی‌شود. زبان: fa-IR.
 */

export function speechSupported(): boolean {
  const w = window as unknown as Record<string, unknown>;
  return Boolean(w['SpeechRecognition'] || w['webkitSpeechRecognition']);
}

export interface SpeechSession {
  stop(): void;
}

export interface SpeechHandlers {
  /** جملهٔ نهایی‌شده (قطع‌شده با سکوت یا پایان). */
  onFinal(text: string): void;
  onError(message: string): void;
  onEnd(): void;
}

/** شروع جلسات؛ در خطا روی «not-allowed» پیام مجوز می‌دهد.
 * بازخورد #53: Web Speech هنگام سکوت/قطع لحظه‌ای خودکار `onend` می‌دهد و دیکتهٔ بعدی گم می‌شد.
 * این utility خودکار جلسه را restart می‌کند تا گوش دادن ادامه یابد؛ فقط کاربر با stop() متوقفش می‌کند. */
export function startSpeech(handlers: SpeechHandlers): SpeechSession | null {
  const w = window as unknown as Record<string, unknown>;
  const Impl = (w['SpeechRecognition'] || w['webkitSpeechRecognition']) as (new () => any) | undefined;
  if (!Impl) {
    handlers.onError('مرورگر شما گفتار به متن را پشتیبانی نمی‌کند.');
    return null;
  }
  let stopped = false;
  let rec: any = null;

  const run = () => {
    rec = new Impl();
    rec.lang = 'fa-IR';
    rec.continuous = true;
    rec.interimResults = false;
    rec.onresult = (ev: any) => {
      for (let i = ev.resultIndex; i < ev.results.length; i++) {
        const r = ev.results[i];
        if (r.isFinal) {
          const t = String(r[0]?.transcript ?? '').trim();
          if (t) handlers.onFinal(t);
        }
      }
    };
    rec.onerror = (ev: any) => {
      const code = String(ev?.error ?? '');
      if (code === 'not-allowed' || code === 'service-not-allowed') {
        stopped = true;
        handlers.onError('دسترسی میکروفن داده نشد؛ از تنظیمات مرورگر اجازه دهید.');
      } else if (code === 'no-speech' || code === 'aborted') {
        // سکوت یا لغو لحظه‌ای — با restart خودکار ادامه می‌دهیم (بازخورد #53).
      } else {
        handlers.onError('خطا در شناسایی گفتار' + (code ? ` (${code})` : ''));
      }
    };
    rec.onend = () => {
      if (stopped) return;
      try {
        rec.start();
      } catch {
        stopped = true;
        handlers.onEnd();
      }
    };
  };

  run();
  try {
    rec.start();
  } catch {
    handlers.onError('شروع گفتار ممکن نشد.');
    return null;
  }
  return {
    stop() {
      stopped = true;
      try {
        rec?.stop();
      } catch {
        // ignore
      }
    }
  };
}
