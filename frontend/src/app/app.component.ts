import { Component, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthService } from './core/services/api.service';
import { OfflineQueueService } from './core/services/offline-queue.service';
import { GlobalSearchResult, Notification, SearchHit } from './core/models/morabbi.models';
import { roleLabel as roleLabelFn } from './core/utils/labels';
import { FeedbackWidgetComponent } from './features/feedback/feedback-widget.component';

interface GsGroup {
  label: string;
  hits: SearchHit[];
}

@Component({
  selector: 'app-root',
  imports: [CommonModule, FormsModule, RouterOutlet, RouterLink, RouterLinkActive, FeedbackWidgetComponent],
  template: `
    <div class="shell">
      <aside class="sidebar" *ngIf="auth.isAuthenticated()">
        <div class="brand">
          <span class="brand-title">مربی</span>
          <span class="brand-sub">سامانه تربیت مربیان</span>
        </div>

        <div class="global-search">
          <input
            type="search"
            placeholder="جستجو در گزارش، طرح، آیه، حدیث..."
            [(ngModel)]="gq"
            (ngModelChange)="onGlobalSearch()"
            (focus)="gsFocus.set(true)"
            (blur)="onGlobalBlur()"
          />
          <div
            class="gs-panel"
            [hidden]="!(gsFocus() && gq.trim().length >= 2)"
            (mouseenter)="gsFocus.set(true)"
            (mouseleave)="gsFocus.set(false)"
          >
            <div class="gs-msg" *ngIf="gsBusy()">در حال جستجو...</div>
            <div class="gs-msg" *ngIf="!gsBusy() && !gsHasResults()">چیزی یافت نشد.</div>
            <ng-container *ngIf="!gsBusy()">
              <div *ngFor="let g of gsGroups()" class="gs-group">
                <div class="gs-group-title">{{ g.label }}</div>
                <a *ngFor="let h of g.hits" class="gs-hit" [routerLink]="hitRoute(h)" (click)="gsFocus.set(false)">
                  <div class="gs-hit-title">{{ h.title }}</div>
                  <div class="gs-hit-sub" *ngIf="h.subtitle">{{ h.subtitle }}</div>
                </a>
              </div>
            </ng-container>
          </div>
        </div>

        <nav class="nav">
          <!-- بازخورد #۱: گلیف‌های یونیکد خاص (◈ ▤ ✎ ⌂ …) روی بعضی دستگاه‌ها به‌صورت «؟» رندر می‌شدند؛
               همه با ایموجی‌هایEmoji&nbsp;1.0 (پشتیبانی جهانی) جایگزین شدند. -->
          <a routerLink="/dashboard" routerLinkActive="active"> <span class="ico">📊</span> داشبورد </a>
          <a routerLink="/reports" routerLinkActive="active"> <span class="ico">📝</span> گزارش‌های روزانه </a>
          <a routerLink="/lesson-plans" routerLinkActive="active"> <span class="ico">📋</span> طرح‌های درس </a>
          <a routerLink="/plan-treasury" routerLinkActive="active"> <span class="ico">⭐</span> گنجینۀ طرح‌ها </a>
          <a routerLink="/report-treasury" routerLinkActive="active" *ngIf="auth.canApprove()">
            <span class="ico">📚</span> گنجینۀ گزارش‌ها
          </a>
          <a routerLink="/recognition" routerLinkActive="active"> <span class="ico">⭐</span> تشویق‌ها و امتیازها </a>
          <a routerLink="/academy" routerLinkActive="active"> <span class="ico">🎓</span> آکادمی مربی </a>
          <a routerLink="/academy/manage" routerLinkActive="active" *ngIf="auth.canEvaluate()">
            <span class="ico">🧑‍🏫</span> مدیریت آکادمی
          </a>
          <a routerLink="/approvals" routerLinkActive="active" *ngIf="auth.canApprove()">
            <span class="ico">✅</span> تأیید کاربران
          </a>
          <a routerLink="/policies" routerLinkActive="active">
            <span class="ico">🚩</span> سیاست‌ها
          </a>
          <a routerLink="/organization" routerLinkActive="active" *ngIf="auth.isAdminManager()">
            <span class="ico">🏫</span> مکتب‌ها و شعب
          </a>
          <a routerLink="/users" routerLinkActive="active" *ngIf="auth.canApprove()">
            <span class="ico">👥</span> مدیریت کاربران
          </a>
          <div class="nav-section">نهضت تربیتی</div>
          <a routerLink="/people" routerLinkActive="active"> <span class="ico">👤</span> افراد </a>
          <a routerLink="/attendance" routerLinkActive="active"> <span class="ico">📆</span> حضور و غیاب </a>
          <a routerLink="/sessions" routerLinkActive="active"> <span class="ico">🕐</span> جلسات </a>
          <a routerLink="/tasks" routerLinkActive="active"> <span class="ico">📌</span> کارهای در پیش </a>
          <a routerLink="/daily-tracker" routerLinkActive="active"> <span class="ico">📈</span> ردیاب روزانه </a>
          <a routerLink="/methodologies" routerLinkActive="active"> <span class="ico">💡</span> روش‌های تربیتی </a>
          <a routerLink="/quran-verses" routerLinkActive="active"> <span class="ico">📖</span> آیات قرآن </a>
          <a routerLink="/hadiths" routerLinkActive="active"> <span class="ico">💬</span> احادیث </a>
          <a routerLink="/books" routerLinkActive="active"> <span class="ico">📚</span> کتاب‌ها </a>
          <a routerLink="/feedback" routerLinkActive="active"> <span class="ico">📮</span> بازخورد </a>
          <a routerLink="/guide" routerLinkActive="active"> <span class="ico">🧭</span> راهنمای سامانه </a>
          <a routerLink="/role-guide" routerLinkActive="active"> <span class="ico">🔐</span> راهنمای نقش‌ها </a>
          <a routerLink="/profile" routerLinkActive="active"> <span class="ico">🙂</span> پروفایل </a>
        </nav>
        <div class="notif-area">
          <button class="notif-bell" type="button" (click)="toggleNotifs()" title="اعلان‌ها">
            <span class="bell-ico">🔔</span>
            <span>اعلان‌ها</span>
            <span class="notif-badge" *ngIf="unreadCount() > 0">{{ unreadCount() }}</span>
          </button>
          <div class="notif-panel" *ngIf="notifsOpen()">
            <div class="notif-head">
              <strong>اعلان‌ها</strong>
              <button class="btn btn-secondary btn-sm" type="button" (click)="markAllRead()" *ngIf="unreadCount() > 0">
                خواندن همه
              </button>
            </div>
            <div class="notif-empty" *ngIf="notifs().length === 0">اعلانی وجود ندارد.</div>
            <ul class="notif-list" *ngIf="notifs().length > 0">
              <li *ngFor="let n of notifs().slice(0, 8)" class="notif-item" [class.unread]="!n.isRead">
                <div class="notif-title">{{ n.title }}</div>
                <div class="notif-body" *ngIf="n.body">{{ n.body }}</div>
                <div class="notif-time">{{ n.createdAt | date: 'yyyy/MM/dd HH:mm' }}</div>
              </li>
            </ul>
          </div>
        </div>
        <div class="sidebar-footer">
          <div class="user-chip" *ngIf="auth.user()">
            <div class="user-name">{{ auth.user()!.name }}</div>
            <div class="user-role">{{ roleLabel(auth.effectiveRole()) }}</div>
            <div class="user-real-role" *ngIf="auth.isScopedSession()">نقش اصلی: {{ roleLabel(auth.realRole()) }}</div>
          </div>
          <div class="viewas" *ngIf="switchableRoles().length > 1">
            <label class="viewas-label">تغییر نقش (بدون خروج)</label>
            <select class="viewas-select" [ngModel]="auth.scopedRole() ?? ''" (ngModelChange)="onRoleSwitch($event)" [disabled]="roleSwitching()">
              <option value="">— نشست کامل (همه نقش‌ها) —</option>
              <option *ngFor="let r of switchableRoles()" [value]="r">{{ roleLabel(r) }}</option>
            </select>
            <div class="viewas-error" *ngIf="roleSwitchError()">{{ roleSwitchError() }}</div>
          </div>
          <button class="btn btn-secondary btn-sm" (click)="logout()">خروج از برنامه</button>
        </div>
      </aside>
      <main class="main">
        <div class="viewas-banner" *ngIf="auth.isScopedSession()">
          <span>در حال استفاده از نقش <strong>{{ roleLabel(auth.scopedRole()) }}</strong> هستید (نقش اصلی شما: {{ roleLabel(auth.realRole()) }}) — دسترسی‌ها در سمت سرور فقط روی همین نقش باز است.</span>
          <button type="button" class="btn btn-secondary btn-sm" [disabled]="roleSwitching()" (click)="backToFullSession()">بازگشت به نشست کامل</button>
        </div>
        <!-- صف آفلاین: ثبتِ بی‌اینترنت گم نمی‌شود -->
        <div class="offline-banner" *ngIf="offline.pending() > 0 || offline.lastResult()">
          <span *ngIf="offline.pending() > 0">📤 {{ offline.faPending() }} ثبت بدون اینترنت در صف است — آنلاین که شدی، خودش ارسال می‌شود.</span>
          <span *ngIf="offline.pending() === 0 && offline.lastResult()">✅ {{ offline.lastResult() }}</span>
          <button type="button" class="btn btn-secondary btn-sm" [disabled]="offline.flushing()" (click)="offline.flush()">
            {{ offline.flushing() ? 'در حال ارسال…' : 'حالا تلاش کن' }}
          </button>
          <button *ngIf="offline.pending() === 0" type="button" class="btn btn-secondary btn-sm" (click)="offline.lastResult.set(null)">باشه</button>
        </div>
        <router-outlet />
      </main>
    </div>
    <app-feedback-widget />
  `,
  styles: `
    .shell {
      display: flex;
      min-height: 100vh;
    }
    .sidebar {
      width: 240px;
      background: var(--lp-sidebar);
      color: var(--lp-sidebar-text);
      display: flex;
      flex-direction: column;
      flex-shrink: 0;
    }
    .brand {
      padding: 20px 18px;
      border-bottom: 1px solid rgba(255, 255, 255, 0.08);
    }
    .brand-title {
      display: block;
      font-size: 20px;
      font-weight: 700;
      color: #fff;
    }
    .brand-sub {
      font-size: 11px;
      color: var(--lp-sidebar-text);
      opacity: 0.7;
    }
    .nav {
      flex: 1;
      padding: 12px 8px;
      display: flex;
      flex-direction: column;
      gap: 2px;
      overflow-y: auto;
    }
    .nav a {
      display: flex;
      align-items: center;
      gap: 8px;
      color: var(--lp-sidebar-text);
      padding: 10px 12px;
      border-radius: 8px;
      font-size: 14px;
    }
    .nav a:hover {
      background: rgba(255, 255, 255, 0.06);
      text-decoration: none;
    }
    .nav a.active {
      background: var(--lp-sidebar-active);
      color: #fff;
      font-weight: 600;
    }
    .nav-section {
      padding: 14px 12px 4px;
      font-size: 11px;
      opacity: 0.55;
      letter-spacing: 0.3px;
    }
    .ico {
      width: 18px;
      text-align: center;
      color: var(--lp-accent);
    }
    .sidebar-footer {
      padding: 14px;
      border-top: 1px solid rgba(255, 255, 255, 0.08);
      display: flex;
      flex-direction: column;
      gap: 10px;
    }
    .notif-area {
      position: relative;
      padding: 0 12px 10px;
    }
    .notif-bell {
      width: 100%;
      display: flex;
      align-items: center;
      gap: 8px;
      background: rgba(255, 255, 255, 0.06);
      border: 1px solid rgba(255, 255, 255, 0.1);
      color: var(--lp-sidebar-text);
      border-radius: 8px;
      padding: 9px 12px;
      font-size: 13px;
      cursor: pointer;
    }
    .notif-bell:hover {
      background: rgba(255, 255, 255, 0.1);
    }
    .bell-ico {
      color: var(--lp-accent);
    }
    .notif-badge {
      margin-right: auto;
      background: #e53e3e;
      color: #fff;
      border-radius: 999px;
      font-size: 11px;
      font-weight: 700;
      min-width: 20px;
      height: 20px;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      padding: 0 6px;
    }
    .notif-panel {
      position: absolute;
      bottom: calc(100% + 6px);
      right: 12px;
      left: 12px;
      z-index: 60;
      background: #fff;
      color: var(--lp-text, #222);
      border-radius: 10px;
      box-shadow: 0 10px 30px rgba(0, 0, 0, 0.3);
      padding: 10px;
      max-height: 60vh;
      overflow-y: auto;
    }
    .notif-head {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 8px;
      margin-bottom: 8px;
      font-size: 13px;
    }
    .notif-empty {
      padding: 14px;
      text-align: center;
      font-size: 13px;
      color: var(--lp-muted, #666);
    }

    .viewas-banner {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 12px;
      margin: 12px 16px 0;
      padding: 10px 14px;
      background: #fff8e1;
      border: 1px solid #f0d77a;
      color: #6b4f00;
      border-radius: 10px;
      font-size: 13px;
    }
    .offline-banner {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 12px;
      flex-wrap: wrap;
      margin: 12px 16px 0;
      padding: 10px 14px;
      background: #e3f2fd;
      border: 1px solid #90caf9;
      color: #0d47a1;
      border-radius: 10px;
      font-size: 13px;
    }
    .viewas { display: flex; flex-direction: column; gap: 6px; }
    .viewas-label { font-size: 11px; opacity: .8; }
    .viewas-select {
      width: 100%;
      padding: 8px;
      border-radius: 8px;
      border: 1px solid rgba(255,255,255,.2);
      background: rgba(255,255,255,.08);
      color: #fff;
      font-size: 12px;
    }
    .viewas-select option { color: #111; }
    .viewas-error { font-size: 11px; color: #ffd9d9; }
    .user-real-role { font-size: 11px; color: #ffd966; margin-top: 2px; }
    .notif-list {
      list-style: none;
      margin: 0;
      padding: 0;
      display: flex;
      flex-direction: column;
      gap: 6px;
    }
    .notif-item {
      border: 1px solid #eef2f0;
      border-radius: 8px;
      padding: 8px 10px;
      background: #fbfdfc;
    }
    .notif-item.unread {
      border-color: #c6e6d6;
      background: #f0f7f4;
    }
    .notif-title {
      font-size: 13px;
      font-weight: 600;
    }
    .notif-body {
      font-size: 12px;
      color: var(--lp-muted, #666);
      margin-top: 3px;
    }
    .notif-time {
      font-size: 11px;
      color: var(--lp-muted, #999);
      margin-top: 4px;
      direction: ltr;
      text-align: right;
    }
    .user-name {
      color: #fff;
      font-size: 13px;
      font-weight: 600;
    }
    .user-role {
      font-size: 11px;
      opacity: 0.7;
    }
    .global-search {
      position: relative;
      padding: 10px 12px;
    }
    .global-search input {
      width: 100%;
      box-sizing: border-box;
      background: rgba(255, 255, 255, 0.08);
      border: 1px solid rgba(255, 255, 255, 0.12);
      color: #fff;
      border-radius: 8px;
      padding: 9px 12px;
      font-size: 13px;
    }
    .global-search input::placeholder {
      color: rgba(255, 255, 255, 0.5);
    }
    .gs-panel {
      position: absolute;
      top: calc(100% + 4px);
      right: 12px;
      left: 12px;
      z-index: 50;
      max-height: 60vh;
      overflow-y: auto;
      background: #fff;
      color: var(--lp-text, #222);
      border-radius: 10px;
      box-shadow: 0 10px 30px rgba(0, 0, 0, 0.25);
      padding: 8px;
    }
    /* پنل همیشه در DOM می‌ماند و فقط مخفی می‌شود تا ساختار اطراف input
       هنگام تایپ روی کیبورد موبایل بازسازی نشود (بازخورد #19). */
    .gs-panel[hidden] {
      display: none;
    }
    .gs-msg {
      padding: 12px;
      text-align: center;
      font-size: 13px;
      color: var(--lp-muted, #666);
    }
    .gs-group {
      margin-bottom: 6px;
    }
    .gs-group-title {
      font-size: 11px;
      font-weight: 700;
      color: var(--lp-muted, #888);
      padding: 6px 8px 2px;
    }
    .gs-hit {
      display: block;
      padding: 8px;
      border-radius: 8px;
      text-decoration: none;
      color: inherit;
    }
    .gs-hit:hover {
      background: var(--lp-sidebar-active, #eef2ff);
    }
    .gs-hit-title {
      font-size: 13px;
      font-weight: 600;
    }
    .gs-hit-sub {
      font-size: 11px;
      color: var(--lp-muted, #666);
      margin-top: 2px;
    }
    .main {
      flex: 1;
      padding: 26px 26px 96px; /* نوار ایمن پایین: دکمۀ شناور بازخورد روی دکمه‌های انتهای صفحه نیفتد */
      min-width: 0;
    }
    @media (max-width: 800px) {
      .shell {
        flex-direction: column;
      }
      .sidebar {
        width: 100%;
      }
      .main {
        padding: 14px 14px 80px; /* موبایل: padding کمتر تا فضا بیشتر شود + جای دکمۀ بازخورد */
      }
    }
  `
})
export class AppComponent {
  readonly auth = inject(AuthService);
  /** صف آفلاین: همین‌جا ساخته می‌شود تا شنوندهٔ «online» از آغاز عمر برنامه فعال باشد. */
  readonly offline = inject(OfflineQueueService);
  readonly roleLabel = roleLabelFn;
  readonly roleSwitching = signal(false);
  readonly roleSwitchError = signal<string | null>(null);

  /** نقش‌های فعال (تأییدشده) کاربر — فقط اگر بیش از یک باشد، انتخابگر سوییچ نمایش داده می‌شود. */
  switchableRoles(): string[] {
    return this.auth.activeRoles();
  }

  /** سوییچ واقعی نقش: توکن تازهٔ تک‌claimی از سرور می‌آید و گاردهای سرور اجرا می‌شوند. */
  onRoleSwitch(value: string): void {
    if (this.roleSwitching()) return;
    this.roleSwitching.set(true);
    this.roleSwitchError.set(null);
    this.auth.switchRole(value || null).subscribe({
      next: () => {
        this.roleSwitching.set(false);
        this.router.navigate(['/']);
      },
      error: (err) => {
        this.roleSwitching.set(false);
        this.roleSwitchError.set(err?.error?.message ?? 'خطا در تغییر نقش');
      }
    });
  }

  backToFullSession(): void {
    this.onRoleSwitch('');
  }

  private readonly router = inject(Router);

  gq = '';
  readonly gsFocus = signal(false);
  readonly gsBusy = signal(false);
  readonly gsResult = signal<GlobalSearchResult | null>(null);
  private gsTimer: ReturnType<typeof setTimeout> | null = null;
  private gsBlurTimer: ReturnType<typeof setTimeout> | null = null;
  /** شمارۀ جستجو تا پاسخِ کلمۀ ناقص (قدیمی) روی نتیجهٔ جدید نیفتد (بازخورد #19). */
  private gsSeq = 0;

  readonly notifs = signal<Notification[]>([]);
  readonly unreadCount = signal(0);
  readonly notifsOpen = signal(false);

  toggleNotifs(): void {
    const next = !this.notifsOpen();
    this.notifsOpen.set(next);
    if (next) this.loadNotifs();
  }

  loadNotifs(): void {
    this.auth.getNotifications().subscribe({
      next: (r) => {
        this.notifs.set(r.notifications ?? []);
        this.unreadCount.set(r.unreadCount ?? 0);
      },
      error: () => {
        // Notification panel stays empty on failure.
      }
    });
  }

  markAllRead(): void {
    this.auth.markAllNotificationsRead().subscribe({
      next: () => {
        this.notifs.update((list) => list.map((n) => ({ ...n, isRead: true })));
        this.unreadCount.set(0);
      },
      error: () => {
        // Ignore and keep current state.
      }
    });
  }

  onGlobalSearch(): void {
    if (this.gsTimer) clearTimeout(this.gsTimer);
    const q = this.gq.trim();
    if (q.length < 2) {
      this.gsSeq++; // پاسخ در جریان بی‌اعتبار می‌شود
      this.gsResult.set(null);
      this.gsBusy.set(false);
      return;
    }
    this.gsTimer = setTimeout(() => {
      this.gsBusy.set(true);
      const seq = ++this.gsSeq;
      this.auth.globalSearch(q, 5).subscribe({
        next: (r) => {
          if (seq !== this.gsSeq) return;
          this.gsResult.set(r);
          this.gsBusy.set(false);
        },
        error: () => {
          if (seq !== this.gsSeq) return;
          this.gsResult.set(null);
          this.gsBusy.set(false);
        }
      });
    }, 600);
  }

  onGlobalBlur(): void {
    if (this.gsBlurTimer) clearTimeout(this.gsBlurTimer);
    // کمی صبر — در موبایل گاهی blur کاذب رخ می‌دهد (بازخورد #19)
    this.gsBlurTimer = setTimeout(() => this.gsFocus.set(false), 350);
  }

  gsGroups(): GsGroup[] {
    const r = this.gsResult();
    if (!r) return [];
    const hadiths = r.hadiths.filter((h) => h.type !== 'book');
    const books = r.hadiths.filter((h) => h.type === 'book');
    return [
      { label: 'گزارش‌ها', hits: r.reports },
      { label: 'طرح‌های درس', hits: r.lessonPlans },
      { label: 'افراد', hits: r.people },
      { label: 'آیات قرآن', hits: r.quranVerses },
      { label: 'احادیث', hits: hadiths },
      { label: 'کتاب‌ها', hits: books },
      { label: 'کارها', hits: r.tasks }
    ].filter((g) => g.hits.length > 0);
  }

  gsHasResults(): boolean {
    return this.gsGroups().some((g) => g.hits.length > 0);
  }

  hitRoute(h: SearchHit): string {
    switch (h.type) {
      case 'report':
        return `/reports/${h.id}`;
      case 'lesson_plan':
        return `/lesson-plans/${h.id}`;
      case 'person':
        return `/people/${h.id}`;
      case 'quran':
        return '/quran-verses';
      case 'hadith':
        return '/hadiths';
      case 'book':
        return '/books';
      case 'task':
        return '/tasks';
      default:
        return '/dashboard';
    }
  }

  constructor() {
    // ثبت service worker فقط در main.ts انجام می‌شود (با مسیر <base href>);
    // ثبت اینجا باعث 404 روی ریشهٔ دامنه (/sw.js) می‌شد.
    if (this.auth.isAuthenticated()) {
      this.loadNotifs();
    }
  }

  logout(): void {
    this.auth.logout();
    // بستن نشست SSO نهضت (اگر فعال باشد) تا دفعهٔ بعد دوباره رمز پرسیده شود؛
    // توکن محلی مورابی همین الان پاک شد، پس این خط خطری برای نشست فعلی ندارد.
    this.auth.endSsoSession();
    this.router.navigate(['/login']);
  }
}
