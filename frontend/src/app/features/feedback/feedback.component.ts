import { CommonModule } from '@angular/common';
import { Component, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AuthService } from '../../core/services/api.service';
import { FeedbackDigest, FeedbackItem, FeedbackListResult, FeedbackStats } from '../../core/models/morabbi.models';
import { HelpTipComponent } from '../../shared/help-tip.component';
import {
  FEEDBACK_CATEGORY_LABELS,
  FEEDBACK_PRIORITY_LABELS,
  FEEDBACK_STATUS_LABELS,
  feedbackCategoryLabel,
  feedbackPriorityLabel,
  feedbackStatusLabel,
  formatDate
} from '../../core/utils/labels';

/**
 * بازخورد: پیگیری شخصی، رأی‌گیری «من هم این را می‌خواهم» و صف تریاژ مدیر
 * با گزارش آماری. ارسال از ویجت شناور سراسری انجام می‌شود.
 */
@Component({
  selector: 'app-feedback',
  imports: [CommonModule, FormsModule, HelpTipComponent],
  template: `
    <div class="page-header">
      <h1 class="page-title">بازخورد</h1>
      <p class="page-sub">
        مشکلات، ایده‌ها و پیشنهادها را از دکمهٔ «بازخورد» در پایین صفحه بفرستید؛ وضعیت رسیدگی را همین‌جا
        ببینید.
      </p>
    </div>

    <div class="alert alert-error" *ngIf="error()">{{ error() }}</div>
    <div class="alert alert-success" *ngIf="info()">{{ info() }}</div>

    <!-- ===== صف تریاژ مدیر ===== -->
    <div class="card" *ngIf="auth.isAdminManager()">
      <div class="card-head">
        <h2>صف رسیدگی <app-help-tip text="اینجا صف تریاژ مدیر است؛ می‌توانید وضعیت، اولویت و یادداشت هر بازخورد را تعیین کنید. رنگ چیپ وضعیت‌ها: آبی=جدید/در برنامه، زرد=در حال بررسی، سبز=انجام‌شده، قرمز=ردشده."></app-help-tip></h2>
        <span class="muted">دسته‌بندی، اولویت و وضعیت هر بازخورد را اینجا تعیین کنید. <app-help-tip text="در هر ردیف می‌توانید وضعیت و اولویت را عوض کنید، یادداشتی بنویسید (به فرستنده اعلان می‌شود)، تیک «مفید بود» را بزنید (۵ امتیاز تشویقی به فرستنده می‌دهد) و تصویر پیوست را ببینید؛ تغییرات فقط با دکمه «ذخیره» همان ردیف روی سرور ثبت می‌شود."></app-help-tip></span>
      </div>

      <div class="stats" *ngIf="stats() as s">
        <app-help-tip text="آمارهای بالا یعنی: کل بازخوردهای ثبت‌شده، تعداد در جریان، انجام‌شدۀ همین ماه، میانگین روزها تا انجام، و نرخ رسیدگی (درصد انجام‌شده از کل). بهتان می‌گوید صف چقدر سبک یا سنگین است."></app-help-tip>
        <div class="stat">
          <span class="stat-num">{{ s.total }}</span>
          <span class="stat-cap">کل بازخوردها</span>
        </div>
        <div class="stat">
          <span class="stat-num">{{ s.open }}</span>
          <span class="stat-cap">در جریان</span>
        </div>
        <div class="stat">
          <span class="stat-num">{{ s.resolvedThisMonth }}</span>
          <span class="stat-cap">انجام‌شدهٔ این ماه</span>
        </div>
        <div class="stat">
          <span class="stat-num">{{ s.averageResolutionDays }}</span>
          <span class="stat-cap">میانگین روز تا انجام</span>
        </div>
        <div class="stat">
          <span class="stat-num">{{ s.resolutionRate }}٪</span>
          <span class="stat-cap">نرخ رسیدگی</span>
        </div>
      </div>

      <div class="digest" *ngIf="digest() as d" [class.due]="digestDue()">
        <div class="digest-head">
          <div>
            <h3>خلاصهٔ هفتگی <app-help-tip text="برگهٔ کاری یک هفتهٔ اخیر: تعداد بازخورد تازه، انجام‌شده، رأی‌ها و بازهای باقی‌مانده به‌همراه مهم‌ترین بازخوردهای باز. اگر کادر زرد/نارنجی شد، یعنی وقت ارسال خلاصه به مدیران رسیده است."></app-help-tip></h3>
            <span class="muted">
              آخرین ارسال: {{ d.lastSentAt ? formatDate(d.lastSentAt) : 'هنوز ارسال نشده' }}
            </span>
          </div>
          <button class="btn btn-sm" type="button" [disabled]="sendingDigest()" (click)="sendDigest()">
            {{ sendingDigest() ? 'در حال ارسال…' : 'ارسال خلاصه به مدیران' }}
          </button>
          <app-help-tip text="خلاصهٔ همین هفته را با ایمیل/پیامک برای همهٔ مدیران می‌فرستد و تاریخ «آخرین ارسال» را به‌روز می‌کند. خودِ خلاصه چیزی را تغییر نمی‌دهد، فقط اطلاع‌رسانی است." />
        </div>
        <div class="digest-nums">
          <span>۷ روز اخیر: <strong>{{ d.newCount }}</strong> تازه</span>
          <span><strong>{{ d.resolvedCount }}</strong> انجام‌شده</span>
          <span><strong>{{ d.votesCount }}</strong> رأی</span>
          <span><strong>{{ d.openCount }}</strong> باز</span>
        </div>
        <ul class="digest-list" *ngIf="d.topOpen.length > 0">
          <li *ngFor="let f of d.topOpen">
            <span class="chip cat">{{ categoryLabel(f.category) }}</span>
            {{ f.message }}
            <span class="chip votes">▲ {{ f.votesCount }}</span>
          </li>
        </ul>
      </div>

      <div class="report-row" *ngIf="stats() as s">
        <div class="mini-report">
          <h3>به تفکیک دسته <app-help-tip text="می‌بینید هر دسته (باگ، ایده،…) چند بازخورد دارد و چندتایش هنوز باز است؛ اینجا سریع مشخص می‌شود درد اصلی سامانه کجاست."></app-help-tip></h3>
          <div class="cat-chips">
            <span class="chip" *ngFor="let c of s.byCategory">
              {{ categoryLabel(c.category) }}: {{ c.total }} <small>({{ c.open }} باز)</small>
            </span>
          </div>
        </div>
        <div class="mini-report">
          <h3>شش ماه اخیر <app-help-tip text="روند دریافت و انجام بازخوردها را ماه‌به‌ماه نشان می‌دهد؛ ستون «دریافتی» چند بازخورد آمده و «انجام‌شده» چندتایش بسته شده است."></app-help-tip></h3>
          <table class="mini-table">
            <thead>
              <tr><th>ماه</th><th>دریافتی</th><th>انجام‌شده</th></tr>
            </thead>
            <tbody>
              <tr *ngFor="let m of s.lastSixMonths">
                <td>{{ monthLabel(m.month) }}</td>
                <td>{{ m.received }}</td>
                <td>{{ m.resolved }}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <div class="shot-overlay" *ngIf="shotUrl() as src">
        <div class="shot-box">
          <div class="shot-head">
            <strong>تصویر پیوست #{{ shotFor() }}</strong>
            <button class="btn btn-secondary btn-sm" type="button" (click)="closeScreenshot()">بستن</button>
            <app-help-tip text="پنجرۀ نمایش تصویر را می‌بندد و به همان صفحۀ بازخورد برمی‌گردید؛ هیچ داده‌ای پاک یا تغییر نمی‌کند." />
          </div>
          <img [src]="src" alt="تصویر پیوست بازخورد" />
        </div>
      </div>

      <div class="filters">
        <div class="field">
          <label>جستجو <app-help-tip text="اینجا کلمه‌ای از متن بازخورد، یادداشت مدیر یا نام فرستنده را بنویسید؛ لیست خودکار (کمی بعد از تایپ) فیلتر می‌شود."></app-help-tip></label>
          <input name="fbQ" [(ngModel)]="search" (ngModelChange)="applySearch()" placeholder="متن، یادداشت یا نام فرستنده" />
        </div>
        <div class="field">
          <label>وضعیت <app-help-tip text="فقط بازخوردهای با وضعیت انتخابی را ببینید؛ مثلاً «جدید» برای کارهای نرسیده‌به‌صف. گزینهٔ خالی یعنی همه."></app-help-tip></label>
          <select name="fbStatus" [(ngModel)]="statusFilter" (ngModelChange)="reloadAdmin()">
            <option value="">همه</option>
            <option *ngFor="let s of statuses" [value]="s.value">{{ s.label }}</option>
          </select>
        </div>
        <div class="field">
          <label>دسته <app-help-tip text="بازخوردها را بر اساس موضوع (باگ، ایده، محتوای تربیتی و…) فیلتر می‌کند؛ اگر چیزی انتخاب نکنید همهٔ دسته‌ها نمایش داده می‌شود."></app-help-tip></label>
          <select name="fbCategory" [(ngModel)]="categoryFilter" (ngModelChange)="reloadAdmin()">
            <option value="">همه</option>
            <option *ngFor="let c of categories" [value]="c.value">{{ c.label }}</option>
          </select>
        </div>
        <div class="field">
          <label>ترتیب <app-help-tip text="«تازه‌ترین» بر اساس تاریخ ارسال و «پررأی‌ترین» بر اساس تعداد رأی‌های متربی‌ها مرتب می‌کند؛ پررأی‌ترین یعنی پرتقاضاترین خواسته."></app-help-tip></label>
          <select name="fbSort" [(ngModel)]="sort" (ngModelChange)="reloadAdmin()">
            <option value="newest">تازه‌ترین</option>
            <option value="votes">پررأی‌ترین</option>
          </select>
        </div>
      </div>

      <div class="empty" *ngIf="loadingAdmin()">در حال بارگذاری…</div>
      <div class="empty" *ngIf="!loadingAdmin() && adminRows().length === 0">بازخوردی با این فیلترها نیست.</div>

      <div class="admin-list" *ngIf="adminRows().length > 0">
        <div class="admin-item" *ngFor="let f of adminRows()">
          <div class="admin-item-head">
            <span class="chip cat">{{ categoryLabel(f.category) }}</span>
            <span class="chip votes">▲ {{ f.votesCount }}</span>
            <span class="muted" *ngIf="f.userName">{{ f.userName }} <span dir="ltr" *ngIf="f.userPhone">({{ f.userPhone }})</span></span>
            <span class="muted" *ngIf="!f.userName">
              ناشناس
              <span *ngIf="f.contact"> — تماس: {{ f.contact }}</span>
            </span>
            <span class="muted" *ngIf="f.pageUrl" dir="ltr">{{ f.pageUrl }}</span>
            <span class="muted date">{{ formatDate(f.createdAt) }}</span>
          </div>
          <div class="admin-message">{{ f.message }}</div>
          <div class="admin-controls">
            <label class="mini-field">
              <span>وضعیت</span>
              <select [(ngModel)]="f.status">
                <option *ngFor="let s of statuses" [value]="s.value">{{ s.label }}</option>
              </select>
            </label>
            <label class="mini-field">
              <span>اولویت</span>
              <select [(ngModel)]="f.priority">
                <option *ngFor="let p of priorities" [value]="p.value">{{ p.label }}</option>
              </select>
            </label>
            <label class="mini-field grow">
              <span>یادداشت مدیر (به فرستنده اعلان می‌شود)</span>
              <input [(ngModel)]="f.adminNote" placeholder="توضیح کوتاه…" />
            </label>
            <label class="mini-check" title="به فرستنده ۵ امتیاز تشویقی داده می‌شود">
              <input type="checkbox" [(ngModel)]="f.isHelpful" />
              مفید بود
            </label>
            <button class="btn btn-secondary btn-sm" type="button" *ngIf="f.hasScreenshot" (click)="viewScreenshot(f)">
              تصویر
            </button>
            <button class="btn btn-sm" type="button" [disabled]="savingId() === f.id" (click)="save(f)">
              {{ savingId() === f.id ? 'ذخیره…' : 'ذخیره' }}
            </button>
          </div>
        </div>
      </div>

      <div class="pager" *ngIf="counters() && counters()!.total > pageSize">
        <button class="btn btn-secondary btn-sm" type="button" [disabled]="page <= 1" (click)="goPage(page - 1)">
          قبلی
        </button>
        <app-help-tip text="می‌روید به صفحۀ قبل از بازخوردها؛ اگر غیرفعال است یعنی در اولین صفحه‌اید." />
        <span>صفحهٔ {{ page }} از {{ totalPages() }}</span>
        <button
          class="btn btn-secondary btn-sm"
          type="button"
          [disabled]="page >= totalPages()"
          (click)="goPage(page + 1)"
        >
          بعدی
        </button>
        <app-help-tip text="صفحۀ بعدی از همان فیلترها را بارگذاری می‌کند (هر صفحه ۲۵ بازخورد)؛ چیزی ذخیره یا حذف نمی‌شود." />
      </div>
    </div>

    <!-- ===== رأی‌گیری روی بازخوردهای در جریان ===== -->
    <div class="card">
      <div class="card-head">
        <h2>بازخوردهای در جریان <app-help-tip text="اینجا بازخوردهای سایر کاربران را می‌بینید؛ با کلیک روی دکمۀ ▲ «من هم این را می‌خواهم» رأی می‌دهید و اولویت آن بازخورد برای مدیر بالا می‌رود (به بازخورد خودتان نمی‌توانید رأی دهید). رنگ وضعیت‌ها: آبی=جدید، زرد=در حال بررسی، سبز=انجام‌شده، قرمز=ردشده."></app-help-tip></h2>
        <span class="muted">اگر مشکلی را شما هم دارید، رأی دهید تا اولویت پیدا کند.</span>
      </div>
      <div class="empty" *ngIf="community().length === 0">فعلاً بازخورد در جریانی نیست.</div>
      <ul class="vote-list">
        <li class="vote-item" *ngFor="let f of community()">
          <div class="vote-main">
            <div class="vote-head">
              <span class="chip cat">{{ categoryLabel(f.category) }}</span>
              <span class="chip status" [class]="'status-' + f.status">{{ statusLabel(f.status) }}</span>
              <span class="muted date">{{ formatDate(f.createdAt) }}</span>
            </div>
            <div class="vote-message">{{ f.message }}</div>
          </div>
          <button
            class="vote-btn"
            type="button"
            [class.voted]="f.votedByMe"
            [disabled]="f.isMine || votingId() === f.id"
            [title]="f.isMine ? 'بازخورد خودتان است' : 'من هم این را می‌خواهم'"
            (click)="vote(f)"
          >
            ▲ {{ f.votesCount }}
          </button>
        </li>
      </ul>
    </div>

    <!-- ===== بازخوردهای من ===== -->
    <div class="card">
      <div class="card-head">
        <h2>بازخوردهای من <app-help-tip text="فهرست بازخوردهای خودتان با وضعیت رسیدگی و پاسخ مدیر. با «تصویر ارسالی» پیوست را دوباره می‌بینید؛ با «ویرایش متن» تا وقتی بازخورد بسته نشده (انجام‌شده/ردشده) می‌توانید متنش را اصلاح کنید."></app-help-tip></h2>
        <span class="muted">وضعیت رسیدگی و پاسخ مدیر؛ پاسخ‌ها تنها برای شما و مسؤول سامانه قابل مشاهده است.</span>
      </div>
      <div class="empty" *ngIf="mine().length === 0">هنوز بازخوردی نفرستاده‌اید.</div>
      <ul class="mine-list">
        <li class="mine-item" *ngFor="let f of mine()">
          <div class="vote-head">
            <span class="chip cat">{{ categoryLabel(f.category) }}</span>
            <span class="chip status" [class]="'status-' + f.status">{{ statusLabel(f.status) }}</span>
            <span class="muted date">{{ formatDate(f.createdAt) }}</span>
            <span class="muted" *ngIf="f.resolvedBy">— {{ f.resolvedBy }}</span>
            <span class="mine-actions">
              <button class="btn btn-secondary btn-sm" type="button" *ngIf="f.hasScreenshot" (click)="viewScreenshot(f)">
                تصویر ارسالی
              </button>
              <button class="btn btn-secondary btn-sm" type="button" *ngIf="!isClosed(f.status)" (click)="startEdit(f)">
                ویرایش متن
              </button>
            </span>
          </div>
          <div class="vote-message" *ngIf="editingId() !== f.id">{{ f.message }}</div>
          <div class="edit-box" *ngIf="editingId() === f.id">
            <textarea
              [(ngModel)]="editText"
              rows="4"
              maxlength="4000"
              placeholder="متن بازخورد را ویرایش کنید…"
            ></textarea>
            <app-help-tip text="متن جدید بازخورد را اینجا بنویسید (حداکثر ۴۰۰۰ کاراکتر)؛ فقط وقتی ذخیره کنید روی سرور جایگزین متن قبلی می‌شود."></app-help-tip>
            <div class="edit-actions">
              <button class="btn btn-sm" type="button" [disabled]="savingEditId() === f.id" (click)="saveEdit(f)">
                {{ savingEditId() === f.id ? 'ذخیره…' : 'ذخیره تغییرات' }}
              </button>
              <app-help-tip text="متن ویرایش‌شده را روی سرور ذخیره می‌کند و به همان فهرست برمی‌گردید؛ مدیر آخرین متن را می‌بیند." />
              <button class="btn btn-secondary btn-sm" type="button" (click)="cancelEdit()">انصراف</button>
              <app-help-tip text="از ویرایش می‌گذرد؛ متن اصلی بازخورد دست‌نخورده می‌ماند و کادر ویرایش بسته می‌شود." />
            </div>
          </div>
          <div class="admin-note" *ngIf="f.adminNote">یادداشت مدیر: {{ f.adminNote }}</div>
        </li>
      </ul>
    </div>
  `,
  styles: `
    .card {
      margin-bottom: 16px;
    }
    .card-head {
      display: flex;
      align-items: baseline;
      justify-content: space-between;
      gap: 10px;
      flex-wrap: wrap;
      margin-bottom: 12px;
    }
    .card-head h2 {
      margin: 0;
      font-size: 16px;
    }
    .muted {
      color: var(--lp-muted, #6b7280);
      font-size: 12px;
    }
    .stats {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(140px, 1fr));
      gap: 10px;
      margin-bottom: 14px;
    }
    .stat {
      background: var(--lp-surface-2);
      border-radius: 10px;
      padding: 10px 12px;
      display: flex;
      flex-direction: column;
      gap: 2px;
    }
    .stat-num {
      font-size: 22px;
      font-weight: 700;
    }
    .stat-cap {
      font-size: 12px;
      color: var(--lp-muted);
    }
    .report-row {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
      gap: 14px;
      margin-bottom: 14px;
    }
    .digest {
      border: 1px solid var(--lp-border);
      border-radius: 10px;
      padding: 10px 12px;
      margin-bottom: 14px;
    }
    .digest.due {
      border-color: #f59e0b;
      background: #fffbeb;
    }
    .digest-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      flex-wrap: wrap;
    }
    .digest-head h3 {
      margin: 0;
      font-size: 13px;
    }
    .digest-nums {
      display: flex;
      flex-wrap: wrap;
      gap: 14px;
      margin-top: 8px;
      font-size: 12px;
      color: var(--lp-muted);
    }
    .digest-list {
      list-style: none;
      margin: 8px 0 0;
      padding: 0;
      display: flex;
      flex-direction: column;
      gap: 4px;
      font-size: 12px;
    }
    .digest-list li {
      display: flex;
      align-items: center;
      gap: 6px;
      flex-wrap: wrap;
    }
    .mini-report h3 {
      margin: 0 0 6px;
      font-size: 13px;
    }
    .cat-chips {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
    }
    .mini-table {
      width: 100%;
      border-collapse: collapse;
      font-size: 12px;
    }
    .mini-table th,
    .mini-table td {
      border-bottom: 1px solid #eee;
      padding: 4px 6px;
      text-align: right;
    }
    .filters {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(160px, 1fr));
      gap: 10px;
      margin-bottom: 12px;
    }
    .admin-list {
      display: flex;
      flex-direction: column;
      gap: 10px;
    }
    .admin-item {
      border: 1px solid var(--lp-border);
      border-radius: 10px;
      padding: 10px 12px;
    }
    .admin-item-head {
      display: flex;
      align-items: center;
      gap: 8px;
      flex-wrap: wrap;
      font-size: 12px;
    }
    .admin-message {
      margin: 8px 0;
      font-size: 13px;
      line-height: 1.7;
      white-space: pre-wrap;
    }
    .admin-controls {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
      align-items: end;
    }
    .mini-field {
      display: flex;
      flex-direction: column;
      gap: 4px;
      font-size: 11px;
      color: var(--lp-muted);
    }
    .mini-field.grow {
      flex: 1 1 200px;
    }
    .mini-check {
      display: flex;
      align-items: center;
      gap: 4px;
      font-size: 12px;
      padding-bottom: 8px;
    }
    .shot-overlay {
      position: fixed;
      inset: 0;
      background: rgba(0, 0, 0, 0.55);
      z-index: 1300;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 20px;
    }
    .shot-box {
      background: var(--lp-surface);
      border-radius: 12px;
      padding: 12px;
      max-width: min(800px, 95vw);
      max-height: 90vh;
      overflow: auto;
      direction: rtl;
    }
    .shot-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      margin-bottom: 10px;
      font-size: 13px;
    }
    .shot-box img {
      max-width: 100%;
      display: block;
      border-radius: 8px;
    }
    .mini-field select,
    .mini-field input {
      border: 1px solid var(--lp-border);
      border-radius: 8px;
      padding: 6px 8px;
      font: inherit;
      font-size: 12px;
      width: 100%;
      box-sizing: border-box;
    }
    .pager {
      display: flex;
      align-items: center;
      gap: 10px;
      justify-content: center;
      margin-top: 12px;
      font-size: 12px;
    }
    .vote-list,
    .mine-list {
      list-style: none;
      margin: 0;
      padding: 0;
      display: flex;
      flex-direction: column;
      gap: 8px;
    }
    .vote-item {
      display: flex;
      align-items: center;
      gap: 10px;
      border: 1px solid var(--lp-border);
      border-radius: 10px;
      padding: 8px 12px;
    }
    .vote-main {
      flex: 1;
      min-width: 0;
    }
    .vote-head {
      display: flex;
      align-items: center;
      gap: 8px;
      flex-wrap: wrap;
      font-size: 12px;
    }
    .vote-message {
      margin-top: 4px;
      font-size: 13px;
      line-height: 1.7;
      white-space: pre-wrap;
    }
    .vote-btn {
      flex-shrink: 0;
      min-width: 56px;
      border: 1px solid var(--lp-border);
      background: var(--lp-surface);
      border-radius: 999px;
      padding: 6px 10px;
      cursor: pointer;
      font: inherit;
      font-size: 12px;
    }
    .vote-btn.voted {
      background: var(--lp-primary, #1f6f5c);
      border-color: var(--lp-primary, #1f6f5c);
      color: #fff;
    }
    .vote-btn:disabled {
      opacity: 0.55;
      cursor: default;
    }
    .mine-item {
      border: 1px solid var(--lp-border);
      border-radius: 10px;
      padding: 8px 12px;
    }
    .mine-actions {
      margin-inline-start: auto;
      display: inline-flex;
      gap: 6px;
    }
    .edit-box textarea {
      width: 100%;
      box-sizing: border-box;
      border: 1px solid var(--lp-border);
      border-radius: 8px;
      padding: 8px 10px;
      font: inherit;
      font-size: 13px;
      line-height: 1.7;
      margin-top: 4px;
    }
    .edit-actions {
      display: flex;
      gap: 8px;
      margin-top: 8px;
    }
    .admin-note {
      margin-top: 6px;
      font-size: 12px;
      background: #f0fdf4;
      border-radius: 8px;
      padding: 6px 8px;
    }
    .chip {
      display: inline-block;
      border-radius: 999px;
      padding: 2px 8px;
      font-size: 11px;
      background: var(--lp-surface-2);
    }
    .chip.cat {
      background: var(--lp-info-bg);
      color: var(--lp-info);
    }
    .chip.votes {
      background: #fff7ed;
      color: #9a3412;
    }
    .chip.status-new {
      background: var(--lp-info-bg);
      color: var(--lp-info);
    }
    .chip.status-in_review {
      background: #fefce8;
      color: #854d0e;
    }
    .chip.status-planned {
      background: var(--lp-info-bg);
      color: #0369a1;
    }
    .chip.status-resolved {
      background: #f0fdf4;
      color: #166534;
    }
    .chip.status-rejected {
      background: #fef2f2;
      color: #991b1b;
    }
    .date {
      margin-inline-start: auto;
    }
  `
})
export class FeedbackComponent implements OnInit {
  readonly auth = inject(AuthService);

  readonly categories = Object.entries(FEEDBACK_CATEGORY_LABELS).map(([value, label]) => ({ value, label }));
  readonly statuses = Object.entries(FEEDBACK_STATUS_LABELS).map(([value, label]) => ({ value, label }));
  readonly priorities = Object.entries(FEEDBACK_PRIORITY_LABELS).map(([value, label]) => ({ value, label }));

  readonly mine = signal<FeedbackItem[]>([]);
  readonly community = signal<FeedbackItem[]>([]);
  readonly adminRows = signal<FeedbackItem[]>([]);
  readonly counters = signal<FeedbackListResult | null>(null);
  readonly stats = signal<FeedbackStats | null>(null);
  readonly digest = signal<FeedbackDigest | null>(null);
  readonly sendingDigest = signal(false);
  readonly error = signal<string | null>(null);
  readonly info = signal<string | null>(null);
  readonly loadingAdmin = signal(false);
  readonly savingId = signal<number | null>(null);
  readonly votingId = signal<number | null>(null);
  readonly shotUrl = signal<string | null>(null);
  readonly shotFor = signal<number | null>(null);
  readonly editingId = signal<number | null>(null);
  readonly savingEditId = signal<number | null>(null);
  editText = '';

  search = '';
  statusFilter = '';
  categoryFilter = '';
  sort = 'newest';
  page = 1;
  readonly pageSize = 25;
  private searchTimer: ReturnType<typeof setTimeout> | null = null;

  readonly categoryLabel = feedbackCategoryLabel;
  readonly statusLabel = feedbackStatusLabel;
  readonly priorityLabel = feedbackPriorityLabel;
  readonly formatDate = formatDate;

  ngOnInit(): void {
    this.loadMine();
    this.loadCommunity();
    if (this.auth.isAdminManager()) {
      this.reloadAdmin();
    }
  }

  private fail(err: unknown): void {
    this.error.set((err as { error?: { message?: string } })?.error?.message ?? 'خطایی رخ داد.');
  }

  loadMine(): void {
    this.auth.myFeedback().subscribe({ next: (l) => this.mine.set(l), error: (e) => this.fail(e) });
  }

  isClosed(status: string): boolean {
    return status === 'resolved' || status === 'rejected';
  }

  /** شروع ویرایش متن یک بازخورد من (بازخورد #۲۷). */
  startEdit(f: FeedbackItem): void {
    this.editingId.set(f.id);
    this.editText = f.message;
  }

  cancelEdit(): void {
    this.editingId.set(null);
    this.editText = '';
  }

  saveEdit(f: FeedbackItem): void {
    const message = this.editText.trim();
    if (!message) {
      this.error.set('متن بازخورد نمی‌تواند خالی باشد.');
      return;
    }
    this.savingEditId.set(f.id);
    this.error.set(null);
    this.auth.editMyFeedback(f.id, message).subscribe({
      next: (updated) => {
        this.savingEditId.set(null);
        this.editingId.set(null);
        this.mine.update((list) => list.map((x) => (x.id === updated.id ? updated : x)));
        this.info.set('متن بازخورد ویرایش شد.');
      },
      error: (e) => {
        this.savingEditId.set(null);
        this.fail(e);
      }
    });
  }

  loadCommunity(): void {
    this.auth.communityFeedback().subscribe({ next: (l) => this.community.set(l), error: (e) => this.fail(e) });
  }

  reloadAdmin(): void {
    this.page = 1;
    this.loadAdmin();
  }

  applySearch(): void {
    if (this.searchTimer) clearTimeout(this.searchTimer);
    this.searchTimer = setTimeout(() => this.reloadAdmin(), 350);
  }

  loadAdmin(): void {
    this.loadingAdmin.set(true);
    this.auth
      .adminListFeedback({
        status: this.statusFilter || undefined,
        category: this.categoryFilter || undefined,
        search: this.search || undefined,
        sort: this.sort,
        page: this.page,
        pageSize: this.pageSize
      })
      .subscribe({
        next: (r) => {
          this.adminRows.set(r.items);
          this.counters.set(r);
          this.loadingAdmin.set(false);
        },
        error: (e) => {
          this.loadingAdmin.set(false);
          this.fail(e);
        }
      });
    this.auth.feedbackStats().subscribe({ next: (s) => this.stats.set(s), error: (e) => this.fail(e) });
    this.loadDigest();
  }

  loadDigest(): void {
    this.auth.feedbackDigest().subscribe({ next: (d) => this.digest.set(d), error: (e) => this.fail(e) });
  }

  digestDue(): boolean {
    const d = this.digest();
    if (!d) return false;
    if (!d.lastSentAt) return true;
    return new Date(d.lastSentAt).getTime() < Date.now() - 7 * 24 * 3600 * 1000;
  }

  sendDigest(): void {
    this.sendingDigest.set(true);
    this.error.set(null);
    this.auth.sendFeedbackDigest().subscribe({
      next: (r) => {
        this.sendingDigest.set(false);
        this.info.set(r.sent ? r.message + ' (' + r.recipients + ' نفر)' : r.message);
        this.loadDigest();
      },
      error: (e) => {
        this.sendingDigest.set(false);
        this.fail(e);
      }
    });
  }

  totalPages(): number {
    const total = this.counters()?.total ?? 0;
    return Math.max(1, Math.ceil(total / this.pageSize));
  }

  goPage(page: number): void {
    this.page = Math.min(Math.max(1, page), this.totalPages());
    this.loadAdmin();
  }

  save(f: FeedbackItem): void {
    this.savingId.set(f.id);
    this.error.set(null);
    this.info.set(null);
    this.auth
      .adminUpdateFeedback(f.id, { status: f.status, priority: f.priority, adminNote: f.adminNote, isHelpful: f.isHelpful })
      .subscribe({
        next: (updated) => {
          this.savingId.set(null);
          this.adminRows.update((rows) => rows.map((r) => (r.id === updated.id ? updated : r)));
          this.info.set('بازخورد #' + updated.id + ' ذخیره شد.');
          if (updated.status === 'resolved' || updated.status === 'rejected') {
            this.loadCommunity();
            this.loadMine();
          }
          this.auth.feedbackStats().subscribe({ next: (s) => this.stats.set(s), error: () => undefined });
        },
        error: (e) => {
          this.savingId.set(null);
          this.fail(e);
        }
      });
  }

  vote(f: FeedbackItem): void {
    this.votingId.set(f.id);
    this.auth.voteFeedback(f.id).subscribe({
      next: (r) => {
        this.votingId.set(null);
        this.community.update((list) =>
          list.map((x) => (x.id === r.feedbackId ? { ...x, votesCount: r.votesCount, votedByMe: r.voted } : x))
        );
      },
      error: (e) => {
        this.votingId.set(null);
        this.fail(e);
      }
    });
  }

  viewScreenshot(f: FeedbackItem): void {
    this.closeScreenshot();
    this.auth.feedbackScreenshotBlob(f.id).subscribe({
      next: (blob) => {
        this.shotFor.set(f.id);
        this.shotUrl.set(URL.createObjectURL(blob));
      },
      error: (e) => this.fail(e)
    });
  }

  closeScreenshot(): void {
    const url = this.shotUrl();
    if (url) URL.revokeObjectURL(url);
    this.shotUrl.set(null);
    this.shotFor.set(null);
  }

  monthLabel(month: string): string {
    const [y, m] = month.split('-').map((n) => Number(n));
    if (!y || !m) return month;
    try {
      return new Date(y, m - 1, 1).toLocaleDateString('fa-IR', { month: 'short', year: '2-digit' });
    } catch {
      return month;
    }
  }
}
