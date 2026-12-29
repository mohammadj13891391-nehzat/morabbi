import { CommonModule } from '@angular/common';
import { Component, computed, inject, input, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Comment } from '../../core/models/morabbi.models';
import { AuthService } from '../../core/services/api.service';
import { formatDate as formatDateFn } from '../../core/utils/labels';

/**
 * یادداشت‌ها (کامنت‌ها) روی گزارش/طرح درس — تودرتو با پاسخ و حذف.
 * حذف: فقط نویسنده یا staff (بکند هم اعمال می‌کند؛ 403 → پیام خطا).
 */
@Component({
  selector: 'app-comments',
  imports: [CommonModule, FormsModule],
  styles: [
    `
      .cm-item {
        padding: 10px 0;
        border-bottom: 1px solid var(--lp-border, #e2e8f0);
      }
      .cm-item:last-child {
        border-bottom: 0;
      }
      .cm-head {
        display: flex;
        align-items: center;
        gap: 8px;
        font-size: 12px;
        color: var(--lp-muted, #64748b);
        margin-bottom: 4px;
      }
      .cm-head .cm-name {
        font-weight: 600;
        color: var(--lp-text, #0f172a);
      }
      .cm-body {
        white-space: pre-wrap;
        line-height: 1.8;
      }
      .cm-actions {
        margin-top: 6px;
        display: flex;
        gap: 8px;
      }
      .cm-replies {
        margin-inline-start: 18px;
        border-inline-start: 2px solid var(--lp-border, #e2e8f0);
        padding-inline-start: 10px;
      }
      .cm-reply-form {
        margin-top: 8px;
        display: flex;
        gap: 6px;
      }
      .cm-reply-form textarea {
        flex: 1;
      }
    `,
  ],
  template: `
    <div class="card" style="margin-top: 16px">
      <h3 class="card-title">💬 یادداشت‌ها</h3>

      <div class="alert alert-error" *ngIf="error()">{{ error() }}</div>

      <div class="cm-item">
        <textarea
          [(ngModel)]="body"
          name="commentBody"
          rows="2"
          placeholder="نظر یا یادداشت خود را بنویسید..."
        ></textarea>
        <div class="cm-actions">
          <button class="btn btn-sm" [disabled]="busy() || !body.trim()" (click)="add()">ثبت یادداشت</button>
        </div>
      </div>

      <div *ngIf="items().length === 0" class="empty" style="padding: 10px 0">هنوز یادداشتی ثبت نشده است.</div>

      <div *ngFor="let c of items()" class="cm-item" style="border-bottom: 0; padding-bottom: 4px">
        <div class="cm-head">
          <span class="cm-name">{{ nameOf(c) }}</span>
          <span>{{ formatDate(c.createdAt) }}</span>
        </div>
        <div class="cm-body">{{ c.body }}</div>
        <div class="cm-actions">
          <button class="btn btn-secondary btn-sm" (click)="toggleReply(c.id)">✎ پاسخ</button>
          <button *ngIf="canDelete(c)" class="btn btn-secondary btn-sm" (click)="remove(c)">حذف</button>
        </div>

        <div class="cm-reply-form" *ngIf="replyFor() === c.id">
          <textarea [(ngModel)]="replyBody" name="replyBody" rows="1" placeholder="پاسخ..."></textarea>
          <button class="btn btn-sm" [disabled]="busy() || !replyBody.trim()" (click)="reply(c)">ثبت</button>
        </div>

        <div class="cm-replies" *ngIf="replies(c.id).length > 0">
          <div *ngFor="let r of replies(c.id)" class="cm-item" style="border-bottom: 0">
            <div class="cm-head">
              <span class="cm-name">{{ nameOf(r) }}</span>
              <span>{{ formatDate(r.createdAt) }}</span>
            </div>
            <div class="cm-body">{{ r.body }}</div>
            <div class="cm-actions" *ngIf="canDelete(r)">
              <button class="btn btn-secondary btn-sm" (click)="remove(r)">حذف</button>
            </div>
          </div>
        </div>
      </div>
    </div>
  `,
})
export class CommentsComponent implements OnInit {
  readonly targetType = input.required<string>();
  readonly targetId = input.required<number>();

  readonly auth = inject(AuthService);
  readonly formatDate = formatDateFn;

  readonly all = signal<Comment[]>([]);
  readonly items = computed(() => this.all().filter((c) => c.parentId === null));
  readonly busy = signal(false);
  readonly error = signal<string | null>(null);
  readonly replyFor = signal<number | null>(null);

  body = '';
  replyBody = '';

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.auth.getComments(this.targetType(), this.targetId()).subscribe({
      next: (list) => this.all.set(list ?? []),
      error: (err) => this.error.set((err as { error?: { message?: string } })?.error?.message ?? 'خطا در دریافت یادداشت‌ها')
    });
  }

  nameOf(c: Comment): string {
    if (c.authorId === this.auth.user()?.id) return 'شما';
    return c.author?.name ?? '—';
  }

  canDelete(c: Comment): boolean {
    const u = this.auth.user();
    return !!u && (c.authorId === u.id || this.auth.isStaff());
  }

  replies(parentId: number): Comment[] {
    return this.all().filter((c) => c.parentId === parentId);
  }

  toggleReply(id: number): void {
    this.replyFor.update((cur) => (cur === id ? null : id));
    this.replyBody = '';
  }

  add(): void {
    this.post(null, this.body);
  }

  reply(parent: Comment): void {
    this.post(parent.id, this.replyBody, (ok) => {
      if (ok) this.replyFor.set(null);
      this.replyBody = '';
    });
  }

  private post(parentId: number | null, body: string, onDone?: (ok: boolean) => void): void {
    const text = body.trim();
    if (!text) return;
    this.busy.set(true);
    this.error.set(null);
    this.auth.addComment({ targetType: this.targetType(), targetId: this.targetId(), body: text, parentId: parentId ?? null }).subscribe({
      next: (res) => {
        this.all.update((list) => [...list, res.comment]);
        this.body = '';
        this.busy.set(false);
        onDone?.(true);
      },
      error: (err) => {
        this.busy.set(false);
        this.error.set((err as { error?: { message?: string } })?.error?.message ?? 'خطا در ثبت یادداشت');
        onDone?.(false);
      }
    });
  }

  remove(c: Comment): void {
    this.busy.set(true);
    this.error.set(null);
    this.auth.deleteComment(c.id).subscribe({
      next: () => {
        this.all.update((list) => list.filter((x) => x.id !== c.id && x.parentId !== c.id));
        this.busy.set(false);
      },
      error: (err) => {
        this.busy.set(false);
        this.error.set((err as { error?: { message?: string } })?.error?.message ?? 'خطا در حذف');
      }
    });
  }
}
