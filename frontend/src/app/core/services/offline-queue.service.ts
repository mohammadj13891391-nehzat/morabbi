import { Injectable, inject, signal } from '@angular/core';
import { Observable } from 'rxjs';
import { AuthService } from './api.service';
import { toFaDigits } from '../utils/jalali';
import { CreateLessonPlanPayload, CreateReportPayload } from '../models/morabbi.models';
import {
  bumpTries,
  dequeueSubmission,
  enqueueSubmission,
  queueCount,
  readQueue,
  type QueuedSubmission
} from '../utils/offline-queue';

/**
 * نگهبان صف آفلاین: ثبتی که در قطعی اینترنت مانده، آنلاین‌شدن خودش ارسال می‌شود.
 * (رویداد online + تلاش هنگام بالا آمدن برنامه + تلاش دستی از داشبورد.)
 */
@Injectable({ providedIn: 'root' })
export class OfflineQueueService {
  private readonly auth = inject(AuthService);

  readonly pending = signal(queueCount());
  readonly flushing = signal(false);
  /** پیام انسانیِ آخرین تلاش — برای چیپ/بنر رابط. */
  readonly lastResult = signal<string | null>(null);

  private readonly onOnline = () => this.flush();

  constructor() {
    window.addEventListener('online', this.onOnline);
    if (this.pending() > 0 && navigator.onLine) this.flush();
  }

  /** ثبت یک payload در صف (از فرم‌ها هنگام خطای شبکه). */
  enqueue(kind: QueuedSubmission['kind'], payload: Record<string, unknown>, title: string): void {
    enqueueSubmission(kind, payload, title);
    this.pending.set(queueCount());
  }

  faPending(): string {
    return toFaDigits(this.pending());
  }

  /** یکی‌یکی (به ترتیب ثبت) ارسال می‌کند؛ خطای شبکه = توقف و ماندن در صف. */
  flush(): void {
    if (this.flushing() || !navigator.onLine) return;
    const list = readQueue();
    if (list.length === 0) {
      this.pending.set(0);
      return;
    }
    this.flushing.set(true);
    this.sendNext(list, 0, 0);
  }

  private sendNext(list: QueuedSubmission[], i: number, sent: number): void {
    if (i >= list.length) {
      this.finish(sent, true);
      return;
    }
    const item = list[i];
    const obs =
      item.kind === 'report'
        ? (this.auth.createReport(item.payload as unknown as CreateReportPayload) as Observable<unknown>)
        : (this.auth.createLessonPlan(item.payload as unknown as CreateLessonPlanPayload) as Observable<unknown>);
    obs.subscribe({
      next: () => {
        dequeueSubmission(item.id);
        this.sendNext(list, i + 1, sent + 1);
      },
      error: (err: { status?: number }) => {
        if (err?.status === 0 || err?.status === undefined) {
          // هنوز قطعی — بقیه هم نرو؛ صف دست‌نخورده می‌ماند
          this.finish(sent, false);
          return;
        }
        // خطای اعتبارسنجی: چند تلاش بی‌فایده است — حذف از صف با پیام صادق
        const { givenUp } = bumpTries(item.id);
        if (givenUp) this.lastResult.set('یک مورد چند بار رد شد و از صف خارج شد؛ در فرم دوباره ثبتش کن.');
        this.sendNext(list, i + 1, sent);
      }
    });
  }

  private finish(sent: number, completed: boolean): void {
    this.flushing.set(false);
    this.pending.set(queueCount());
    if (sent > 0) {
      this.lastResult.set(`${sent} ثبتِ در صف‌مانده، ارسال شد ✓`);
    } else if (!completed) {
      this.lastResult.set('هنوز اتصال نیست؛ صف دست‌نخورده ماند.');
    }
  }
}
