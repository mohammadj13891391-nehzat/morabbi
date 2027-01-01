import { CommonModule } from '@angular/common';
import { Component, input, signal } from '@angular/core';
import { DocumentRevision, FieldChange } from '../../core/models/morabbi.models';
import { formatDate as formatDateFn } from '../../core/utils/labels';
import { DiffPiece, diffWords } from '../../core/utils/word-diff';

/**
 * تاریخچۀ ویرایش گزارش/طرح درس — کی، چه‌کسی، چه چیزی را عوض کرد.
 * هر بازنگری با کلیک باز می‌شود و فیلدهای تغییرکرده با diff کلمه‌ای نمایش داده می‌شوند.
 */
@Component({
  selector: 'app-revision-history',
  imports: [CommonModule],
  styles: [
    `
      .rev-item {
        border-bottom: 1px solid var(--lp-border, #e2e8f0);
        padding: 8px 0;
      }
      .rev-item:last-child {
        border-bottom: 0;
      }
      .rev-head {
        display: flex;
        align-items: center;
        gap: 8px;
        cursor: pointer;
        font-size: 13px;
      }
      .rev-head .rev-name {
        font-weight: 600;
        color: var(--lp-text, #0f172a);
      }
      .rev-head .rev-date {
        color: var(--lp-muted, #64748b);
        font-size: 12px;
      }
      .rev-summary {
        color: var(--lp-muted, #64748b);
        font-size: 12px;
      }
      .rev-body {
        margin-top: 8px;
      }
      .rev-field {
        margin-bottom: 10px;
      }
      .rev-field-label {
        font-weight: 600;
        font-size: 13px;
        margin-bottom: 4px;
      }
      .rev-diff {
        font-size: 13px;
        line-height: 1.9;
        white-space: pre-wrap;
        background: var(--lp-surface-2, #f8fafc);
        border-radius: 6px;
        padding: 6px 8px;
      }
      .rev-added {
        background: #dcfce7;
        color: #166534;
        border-radius: 3px;
        padding: 0 2px;
      }
      .rev-removed {
        background: #fee2e2;
        color: #991b1b;
        text-decoration: line-through;
        border-radius: 3px;
        padding: 0 2px;
      }
      .rev-same {
        color: var(--lp-text, #0f172a);
      }
      .rev-arrow {
        color: var(--lp-muted, #64748b);
        font-size: 12px;
      }
    `
  ],
  template: `
    <div class="card" style="margin-top: 16px">
      <h3 class="card-title">🕰 تاریخچۀ ویرایش</h3>
      <p class="hint" *ngIf="revisions().length === 0" style="margin: 0">هنوز ویرایشی روی این سند انجام نشده است.</p>

      <div class="rev-item" *ngFor="let rev of revisions()">
        <div class="rev-head" (click)="toggle(rev.id)">
          <span>{{ openIds().has(rev.id) ? '▾' : '◂' }}</span>
          <span class="rev-name">{{ rev.editorName }}</span>
          <span class="rev-date">{{ formatDate(rev.createdAt) }}</span>
          <span class="rev-summary">— {{ rev.summary || 'تغییر' }}</span>
        </div>

        <div class="rev-body" *ngIf="openIds().has(rev.id)">
          <div class="rev-field" *ngFor="let ch of changesOf(rev)">
            <div class="rev-field-label">{{ ch.label }}</div>

            <!-- مقدار قبل از ویرایش -->
            <div class="rev-diff" *ngIf="ch.before !== null">
              <span *ngFor="let piece of beforePieces(ch)" [ngClass]="pieceClass(piece.type)">{{ piece.text }}</span>
            </div>
            <div class="rev-diff" *ngIf="ch.before === null">
              <span class="rev-removed">— خالی بوده —</span>
            </div>

            <div class="rev-arrow">⬇</div>

            <!-- مقدار بعد از ویرایش -->
            <div class="rev-diff" *ngIf="ch.after !== null">
              <span *ngFor="let piece of afterPieces(ch)" [ngClass]="pieceClass(piece.type)">{{ piece.text }}</span>
            </div>
            <div class="rev-diff" *ngIf="ch.after === null">
              <span class="rev-added">— اکنون خالی است —</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  `
})
export class RevisionHistoryComponent {
  readonly revisions = input<DocumentRevision[]>([]);
  readonly formatDate = formatDateFn;
  readonly openIds = signal<Set<number>>(new Set());

  toggle(id: number): void {
    this.openIds.update((set) => {
      const next = new Set(set);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  changesOf(rev: DocumentRevision): FieldChange[] {
    try {
      const parsed = JSON.parse(rev.changes);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  /** قطعه‌های نمای «قبل» — فقط کلمات مشترک + حذف‌شده */
  beforePieces(ch: FieldChange): DiffPiece[] {
    return diffWords(ch.before ?? '', ch.after ?? '').filter((p) => p.type !== 'added');
  }

  /** قطعه‌های نمای «بعد» — کلمات مشترک + اضافه‌شده */
  afterPieces(ch: FieldChange): DiffPiece[] {
    return diffWords(ch.before ?? '', ch.after ?? '').filter((p) => p.type !== 'removed');
  }

  pieceClass(type: string): Record<string, boolean> {
    return {
      'rev-added': type === 'added',
      'rev-removed': type === 'removed',
      'rev-same': type === 'same'
    };
  }
}