import { Component, HostListener, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthService } from './core/services/api.service';
import { OfflineQueueService } from './core/services/offline-queue.service';
import { ThemeService } from './core/services/theme.service';
import { UpdateService } from './core/services/update.service';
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
      <header class="mobile-bar" *ngIf="auth.isAuthenticated()">
        <button
          type="button"
          class="menu-btn"
          (click)="drawerOpen.set(!drawerOpen())"
          [attr.aria-expanded]="drawerOpen()"
          aria-label="باز و بستن منو"
        >☰</button>
        <span class="mobile-brand">مربی</span>
        <span class="mobile-user" *ngIf="auth.user()">{{ auth.user()!.name }}</span>
      </header>
      <div class="sidebar-backdrop" *ngIf="drawerOpen()" (click)="drawerOpen.set(false)"></div>
      <aside class="sidebar" [class.open]="drawerOpen()" *ngIf="auth.isAuthenticated()">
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

        <nav class="nav" (click)="drawerOpen.set(false)">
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
          <a routerLink="/criteria" routerLinkActive="active" *ngIf="auth.isAdminManager()">
            <span class="ico">📏</span> معیارهای ارزیابی
          </a>
          <div class="nav-section">نهضت تربیتی</div>
          <a routerLink="/calendar" routerLinkActive="active"> <span class="ico">🗓️</span> تقویم و مناسبت‌ها </a>
          <a routerLink="/people" routerLinkActive="active"> <span class="ico">👤</span> افراد </a>
          <a routerLink="/attendance" routerLinkActive="active"> <span class="ico">📆</span> حضور و غیاب </a>
          <a routerLink="/sessions" routerLinkActive="active"> <span class="ico">🕐</span> جلسات </a>
          <a routerLink="/tasks" routerLinkActive="active"> <span class="ico">📌</span> کارهای در پیش </a>
          <a routerLink="/daily-tracker" routerLinkActive="active"> <span class="ico">📈</span> ردیاب روزانه </a>
          <a routerLink="/methodologies" routerLinkActive="active"> <span class="ico">💡</span> روش‌های تربیتی </a>
          <a routerLink="/quran-verses" routerLinkActive="active"> <span class="ico">📖</span> آیات قرآن </a>
          <a routerLink="/hadiths" routerLinkActive="active"> <span class="ico">💬</span> احادیث </a>
          <a routerLink="/books" routerLinkActive="active"> <span class="ico">📚</span> کتاب‌ها </a>
          <a routerLink="/reference-books" routerLinkActive="active"> <span class="ico">📖</span> کتابخانهٔ مرجع </a>
          <a routerLink="/analytics" routerLinkActive="active"> <span class="ico">📊</span> تحلیل‌ها </a>
          <a routerLink="/feedback" routerLinkActive="active"> <span class="ico">📮</span> بازخورد </a>
          <a routerLink="/ocr-training" routerLinkActive="active">
            <span class="ico">✍️</span> آموزش خوانش تصویر
          </a>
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
      </aside>
      <main class="main">
        <!-- تاپ‌بار (#۹/#۱۲/#۱۳ + پیل نقش): کارت کاربر (راست) — نام = پروفایل، نقش = دکمهٔ سوییچ — تم/خروج (چپ) -->
        <header class="topbar" *ngIf="auth.isAuthenticated()">
          <div class="user-chip" *ngIf="auth.user()">
            <span class="user-avatar" aria-hidden="true">{{ initials() }}</span>
            <span class="user-meta">
              <a class="user-name" routerLink="/profile" title="پروفایل من">{{ auth.user()!.name }}</a>
              <!-- پیل نقش: برای چندنقشی‌ها خودِ نقش دکمه است (۱ تپ تا منوی سوییچ؛ بدون منوی رمزآلود ⋮) -->
              <span class="role-menu-wrap" *ngIf="switchableRoles().length > 1">
                <button
                  type="button"
                  class="role-pill"
                  [class.open]="menuOpen()"
                  title="تغییر نقش"
                  (click)="menuOpen.set(!menuOpen())"
                >
                  <span>{{ roleLabel(auth.effectiveRole()) }}</span>
                  <span class="chev" aria-hidden="true">{{ menuOpen() ? '▲' : '▼' }}</span>
                </button>
                <div class="menu-pop" *ngIf="menuOpen()">
                  <label>تغییر نقش (بدون خروج)</label>
                  <button
                    type="button"
                    class="menu-role-row"
                    [class.active]="!auth.scopedRole()"
                    [disabled]="roleSwitching()"
                    (click)="switchToRole(null)"
                  >
                    <span class="tick" aria-hidden="true">{{ !auth.scopedRole() ? '✓' : '' }}</span>
                    <span>نشست کامل (همه نقش‌ها)</span>
                  </button>
                  <button
                    type="button"
                    class="menu-role-row"
                    *ngFor="let r of switchableRoles()"
                    [class.active]="auth.scopedRole() === r"
                    [disabled]="roleSwitching()"
                    (click)="switchToRole(r)"
                  >
                    <span class="tick" aria-hidden="true">{{ auth.scopedRole() === r ? '✓' : '' }}</span>
                    <span>{{ roleLabel(r) }}</span>
                  </button>
                  <div class="menu-role-error" *ngIf="roleSwitchError()">{{ roleSwitchError() }}</div>
                </div>
              </span>
              <span class="user-role" *ngIf="switchableRoles().length <= 1">{{ roleLabel(auth.effectiveRole()) }}</span>
            </span>
          </div>
          <div class="topbar-actions">
            <button
              class="topbar-btn"
              type="button"
              (click)="theme.toggle()"
              [title]="theme.mode() === 'dark' ? 'روشن کردن صفحه' : 'تاریک کردن صفحه'"
            >
              {{ theme.mode() === 'dark' ? '☀️' : '🌙' }}
            </button>
            <button class="btn btn-secondary btn-sm" type="button" (click)="logout()">خروج از برنامه</button>
          </div>
        </header>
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
      min-height: 100dvh;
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
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 4px;
      padding: 18px 14px 14px;
      border-bottom: 1px solid rgba(255, 255, 255, 0.08);
    }
    .brand-logo {
      width: 56px;
      height: 56px;
      border-radius: 14px;
      object-fit: cover;
      border: 1px solid rgba(255, 255, 255, 0.15);
    }
    .brand-title {
      display: block;
      font-size: 20px;
      font-weight: 700;
      color: #fff;
    }
    .brand-sub {
      display: block;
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
    /* تاپ‌بار (#۹/#۱۲/#۱۳): کارت کاربر راست، تم/منو/خروج چپ — همه از سایدبار به اینجا منتقل شدند */
    .topbar {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      flex-wrap: wrap;
      margin: 0 0 16px;
      padding: 8px 12px;
      background: var(--lp-surface);
      border: 1px solid var(--lp-border);
      border-radius: var(--lp-radius);
      box-shadow: var(--lp-shadow);
    }
    .user-chip {
      display: flex;
      align-items: center;
      gap: 10px;
      min-width: 0;
    }
    .user-avatar {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 34px;
      height: 34px;
      border-radius: 50%;
      background: var(--lp-primary);
      color: #fff;
      font-weight: 700;
      font-size: 15px;
      flex-shrink: 0;
    }
    .user-meta {
      display: flex;
      flex-direction: column;
      line-height: 1.3;
      min-width: 0;
    }
    .user-name {
      display: block;
      color: var(--lp-text);
      font-size: 13px;
      font-weight: 600;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      text-decoration: none;
    }
    .user-name:hover {
      color: var(--lp-primary);
    }
    .user-role {
      color: var(--lp-muted);
      font-size: 11px;
    }
    /* پیل نقش: چندنقشی‌ها نقش را مستقیم از تاپ‌بار عوض می‌کنند (بدون منوی رمزآلود ⋮) */
    .role-menu-wrap {
      position: relative;
      display: inline-block;
    }
    .role-pill {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      padding: 2px 9px;
      border-radius: 999px;
      border: 1px solid var(--lp-border);
      background: transparent;
      color: var(--lp-muted);
      font-size: 11px;
      font-family: inherit;
      line-height: 1.6;
      cursor: pointer;
    }
    .role-pill:hover {
      border-color: var(--lp-primary);
      color: var(--lp-primary);
    }
    .role-pill.open {
      border-color: var(--lp-primary);
      background: var(--lp-surface-2);
      color: var(--lp-primary);
    }
    .role-pill .chev {
      font-size: 8px;
    }
    .topbar-actions {
      display: flex;
      align-items: center;
      gap: 8px;
    }
    .topbar-btn {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 34px;
      height: 34px;
      border-radius: 50%;
      border: 1px solid var(--lp-border);
      background: var(--lp-surface);
      color: var(--lp-text);
      font-size: 15px;
      line-height: 1;
      cursor: pointer;
    }
    .topbar-btn:hover {
      background: var(--lp-surface-2);
    }
    .menu-pop {
      position: absolute;
      top: calc(100% + 6px);
      right: 0;
      left: auto;
      z-index: 80;
      min-width: 220px;
      background: var(--lp-surface);
      border: 1px solid var(--lp-border);
      border-radius: 10px;
      box-shadow: 0 10px 30px rgba(0, 0, 0, 0.25);
      padding: 6px;
    }
    .menu-pop a {
      display: block;
      padding: 8px 10px;
      border-radius: 8px;
      color: var(--lp-text);
      font-size: 13px;
      text-decoration: none;
    }
    .menu-pop a:hover {
      background: var(--lp-surface-2);
      text-decoration: none;
    }
    .menu-sep {
      height: 1px;
      background: var(--lp-border);
      margin: 5px 4px;
    }
    .menu-pop label {
      font-size: 11px;
      color: var(--lp-muted);
      padding: 2px 10px 6px;
    }
    .menu-role-row {
      display: flex;
      align-items: center;
      gap: 8px;
      width: 100%;
      padding: 8px 10px;
      border: none;
      border-radius: 8px;
      background: transparent;
      color: var(--lp-text);
      font-size: 13px;
      text-align: right;
      cursor: pointer;
    }
    .menu-role-row:hover:not(:disabled) {
      background: var(--lp-surface-2);
    }
    .menu-role-row.active {
      font-weight: 700;
      color: var(--lp-primary);
    }
    .menu-role-row:disabled {
      opacity: 0.6;
      cursor: wait;
    }
    .menu-role-row .tick {
      width: 16px;
      flex-shrink: 0;
      text-align: center;
      color: var(--lp-primary);
      font-size: 12px;
    }
    .menu-role-error {
      font-size: 11px;
      color: var(--lp-danger);
      padding: 4px 10px 2px;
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
      background: var(--lp-surface);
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
      background: var(--lp-info-bg);
      border: 1px solid #90caf9;
      color: #0d47a1;
      border-radius: 10px;
      font-size: 13px;
    }
    .notif-list {
      list-style: none;
      margin: 0;
      padding: 0;
      display: flex;
      flex-direction: column;
      gap: 6px;
    }
    .notif-item {
      border: 1px solid var(--lp-border);
      border-radius: 8px;
      padding: 8px 10px;
      background: var(--lp-surface-2);
    }
    .notif-item.unread {
      border-color: #c6e6d6;
      background: var(--lp-surface-2);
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
      background: var(--lp-surface);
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
    .mobile-bar,
    .sidebar-backdrop {
      display: none;
    }
    @media (max-width: 800px) {
      .shell {
        flex-direction: column;
      }
      .mobile-bar {
        position: sticky;
        top: 0;
        z-index: 60;
        display: flex;
        align-items: center;
        gap: 12px;
        min-height: 56px;
        padding: 8px 14px;
        background: var(--lp-sidebar);
        color: #fff;
        box-shadow: 0 2px 10px rgba(0, 0, 0, 0.18);
      }
      .menu-btn {
        display: flex;
        align-items: center;
        justify-content: center;
        width: 40px;
        height: 40px;
        flex-shrink: 0;
        border: 1px solid rgba(255, 255, 255, 0.16);
        border-radius: 9px;
        background: rgba(255, 255, 255, 0.08);
        color: #fff;
        font-size: 19px;
      }
      .mobile-brand {
        font-size: 18px;
        font-weight: 700;
      }
      .mobile-user {
        margin-inline-start: auto;
        max-width: 50%;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
        font-size: 12px;
        opacity: 0.8;
      }
      .sidebar {
        position: fixed;
        inset-block: 0;
        inset-inline-start: 0;
        z-index: 80;
        width: min(300px, 86vw);
        transform: translateX(100%);
        transition: transform 0.2s ease;
        box-shadow: -8px 0 30px rgba(0, 0, 0, 0.3);
      }
      .sidebar.open {
        transform: translateX(0);
      }
      .sidebar .brand {
        display: none;
      }
      .nav {
        padding-top: 10px;
      }
      .nav a {
        padding: 12px;
        font-size: 15px;
      }
      .sidebar-backdrop {
        display: block;
        position: fixed;
        inset: 0;
        z-index: 70;
        background: rgba(0, 0, 0, 0.45);
      }
      .main {
        padding: 16px 14px 28px;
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
  /** تم روشن/شب (#۱۱) — دکمهٔ ماه/خورشید در تاپ‌بار. */
  readonly theme = inject(ThemeService);
  readonly roleLabel = roleLabelFn;
  readonly roleSwitching = signal(false);
  readonly roleSwitchError = signal<string | null>(null);
  /** منوی سوییچ نقش روی پیلِ تاپ‌بار (باز/بسته). */
  readonly menuOpen = signal(false);

  /** حرف اول نام کاربر — آواتار تاپ‌بار. */
  initials(): string {
    const name = this.auth.user()?.name?.trim() ?? '';
    return name ? name.charAt(0) : '؟';
  }

  /** کلیک بیرون از منوی نقش ⇒ بسته می‌شود. */
  @HostListener('document:click', ['$event'])
  onDocumentClick(event: Event): void {
    if (!this.menuOpen()) return;
    const target = event.target as HTMLElement | null;
    if (!target?.closest('.role-menu-wrap')) this.menuOpen.set(false);
  }

  /** کلید Escape ⇒ منو بسته می‌شود (الگوهای رایج دسکتاپ). */
  @HostListener('document:keydown.escape')
  onEscape(): void {
    if (this.menuOpen()) this.menuOpen.set(false);
  }

  /** نقش‌های فعال (تأییدشده) کاربر — فقط اگر بیش از یک باشد، انتخابگر سوییچ نمایش داده می‌شود. */
  switchableRoles(): string[] {
    return this.auth.activeRoles();
  }

  /** سوییچ ۱-تپی از منوی تاپ‌بار: اگر همان حالت فعلی است، درخواست اضافی نمی‌رود. */
  switchToRole(role: string | null): void {
    if (this.auth.scopedRole() === role) return;
    this.onRoleSwitch(role ?? '');
  }

  /** سوییچ واقعی نقش: توکن تازهٔ تک‌claimی از سرور می‌آید و گاردهای سرور اجرا می‌شوند. */
  onRoleSwitch(value: string): void {
    if (this.roleSwitching()) return;
    this.roleSwitching.set(true);
    this.roleSwitchError.set(null);
    this.auth.switchRole(value || null).subscribe({
      next: () => {
        this.roleSwitching.set(false);
        this.menuOpen.set(false);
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
  /** منوی کشویی سایدبار در موبایل. */
  readonly drawerOpen = signal(false);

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

  private readonly update = inject(UpdateService);

  constructor() {
    // ثبت service worker فقط در main.ts انجام می‌شود (با مسیر <base href>);
    // ثبت اینجا باعث 404 روی ریشهٔ دامنه (/sw.js) می‌شد.
    if (this.auth.isAuthenticated()) {
      this.loadNotifs();
    }
    // آشکارساز نسخۀ جدید: نوار «🔄 به‌روزرسانی» بدون نیاز به بستن اپ.
    this.update.start();
  }

  logout(): void {
    this.auth.logout();
    // بستن نشست SSO نهضت (اگر فعال باشد) تا دفعهٔ بعد دوباره رمز پرسیده شود؛
    // توکن محلی مورابی همین الان پاک شد، پس این خط خطری برای نشست فعلی ندارد.
    this.auth.endSsoSession();
    this.router.navigate(['/login']);
  }
}
