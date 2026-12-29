import { CommonModule } from '@angular/common';
import { Component, effect, inject, OnInit, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../core/services/api.service';
import { DailyTracker, BranchTeamSummary, DashboardData, MorabbiTask, WeeklyKpis, EvaluationMetrics, BranchComparison, SmartReminderResult, StrategicOverview, TrainingReportDigest, EvaluationTrendPoint, DailyReport, LessonPlan, MorabbiSession } from '../../core/models/morabbi.models';
import { notificationTypeLabel as notificationTypeLabelFn, roleLabel as roleLabelFn, formatDate } from '../../core/utils/labels';
import { JournalEntry, journalAnniversaries, readJournal } from '../../core/utils/journal';
import { WeeklyGoal, goalProgress, readWeeklyGoal, saveWeeklyGoal, setWeeklyGoalAchieved } from '../../core/utils/weekly-goal';
import { toFaDigits } from '../../core/utils/jalali';
import { HelpTipComponent } from '../../shared/help-tip.component';

@Component({
  selector: 'app-dashboard',
  imports: [CommonModule, RouterLink, HelpTipComponent],
  template: `
    <div class="page-header">
      <div>
        <h1 class="page-title">داشبورد</h1>
        <p class="page-subtitle" *ngIf="data()?.user">خوش آمدید، {{ data()!.user!.name }}</p>
      </div>
      <span class="badge" *ngIf="data()?.user">{{ roleLabel(data()!.user!.role) }}</span>
    </div>

    <div class="alert alert-error" *ngIf="error()">{{ error() }}</div>

    <!-- Quick actions for coach/staff -->
    <div class="card quick-card">
      <h3 class="card-title">اقدام سریع</h3>
      <div class="quick-actions">
        <a routerLink="/daily-tracker" class="btn btn-sm">ثبت ردیاب روزانه</a>
        <app-help-tip text="صفحۀ ردیاب امروز را باز می‌کند؛ ده آیتم (نمازها، ذکر صبح و عصر، قرآن، روزه، مطالعه) را تیک بزنید تا امتیاز امروزتان پر شود." />
        <a routerLink="/reports/new" class="btn btn-sm btn-secondary">ثبت گزارش روزانه</a>
        <app-help-tip text="فرم گزارش روزانۀ جدید را باز می‌کند. می‌توانید پیش‌نویس بنویسید، بعداً کامل و ثبت نهایی کنید." />
        <a routerLink="/tasks" class="btn btn-sm btn-secondary">وظایف من</a>
        <app-help-tip text="فهرست کامل وظایف شما را باز می‌کند؛ آنجا می‌توانید کار جدید اضافه کنید یا کارهای انجام‌شده را تیک بزنید." />
        <a routerLink="/sessions" class="btn btn-sm btn-secondary">جلسات</a>
        <app-help-tip text="بخش جلسات را باز می‌کند؛ فهرست جلسات برگزارشده و ثبت جلسۀ جدید با حاضرین همین‌جاست." />
      </div>
    </div>

    <!-- Branch team monitoring (staff only) -->
    <div class="card" style="margin-top: 16px" *ngIf="auth.isStaff() && team()">
      <h3 class="card-title">نظارت تیم شعبه <app-help-tip text="وضعیت مربیان شعبۀ شما در یک نگاه: تعداد کل، فعال (دارای اقدام در ۷ روز اخیر)، کم‌فعال/بدون گزارش و مجموع گزارش ۳۰ روز اخیر. برای پیگیری مربی کم‌فعال، ردیفش را در جدول پایین ببینید." /></h3>
      <div class="today-row">
        <div class="today-metric">
          <div class="today-num">{{ team()!.totalCoaches }}</div>
          <div class="today-label">مربیان شعبه</div>
        </div>
        <div class="today-metric">
          <div class="today-num">{{ team()!.activeCoaches }}</div>
          <div class="today-label">فعال (۷ روز اخیر)</div>
        </div>
        <div class="today-metric">
          <div class="today-num" [class.warn-num]="team()!.inactiveCoaches > 0">{{ team()!.inactiveCoaches }}</div>
          <div class="today-label">کم‌فعال / بدون گزارش</div>
        </div>
        <div class="today-metric">
          <div class="today-num">{{ team()!.totalReports30d }}</div>
          <div class="today-label">گزارش ۳۰ روز اخیر</div>
        </div>
      </div>

      <div class="table-wrap" *ngIf="team()!.coaches.length > 0">
        <table class="lp-table">
          <thead>
            <tr>
              <th>مربی</th>
              <th>گزارش (۳۰ روز)</th>
              <th>آخرین گزارش</th>
              <th>ردیاب (۷ روز)</th>
              <th>وضعیت <app-help-tip text="نشان سبز «فعال» یعنی مربی در ۷ روز اخیر فعالیت داشته؛ نشان نارنجی «کم‌فعال» هشدار پیگیری است — با او تماس بگیرید." /></th>
            </tr>
          </thead>
          <tbody>
            <tr *ngFor="let c of team()!.coaches">
              <td>{{ c.name }}</td>
              <td>{{ c.reports30d }}</td>
              <td dir="ltr">{{ c.lastReportAt ? (c.lastReportAt | date: 'yyyy/MM/dd') : '—' }}</td>
              <td>{{ c.trackedDays7d }}/7</td>
              <td>
                <span class="badge" [class.badge-warn]="c.inactive">
                  {{ c.inactive ? 'کم‌فعال' : 'فعال' }}
                </span>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <div class="empty" *ngIf="team()!.coaches.length === 0">مربی فعالی در این شعبه ثبت نشده است.</div>
    </div>

    <!-- Weekly KPIs (staff only) -->
    <div class="card" style="margin-top: 16px" *ngIf="auth.isStaff() && kpis()">
      <h3 class="card-title">شاخص‌های هفتگی <app-help-tip text="شاخص‌های هفتهٔ جاری شعبه (بازۀ اعلام‌شده زیر تیتر): درصد پوشش ردیاب، تعداد گزارش، روند نسبت به هفته قبل، طرح‌ها و جلسات. عدد نارنجی «روند» یعنی افت نسبت به هفتهٔ گذشته؛ پیام ⚠ پایین کارت جای نیازمند پیگیری را نشان می‌دهد." /></h3>
      <p class="hint" style="margin: 0 0 10px">دوره: {{ kpis()!.period.from }} تا {{ kpis()!.period.to }}</p>
      <div class="today-row">
        <div class="today-metric">
          <div class="today-num">{{ kpis()!.trackerCoveragePercent }}%</div>
          <div class="today-label">پوشش ردیاب هفتگی</div>
        </div>
        <div class="today-metric">
          <div class="today-num">{{ kpis()!.reportsWeek }}</div>
          <div class="today-label">گزارش این هفته</div>
        </div>
        <div class="today-metric">
          <div class="today-num" [class.warn-num]="kpis()!.reportDeltaPercent < 0">
            {{ kpis()!.reportDeltaPercent > 0 ? '+' : '' }}{{ kpis()!.reportDeltaPercent }}%
          </div>
          <div class="today-label">روند نسبت به هفته قبل</div>
        </div>
        <div class="today-metric">
          <div class="today-num">{{ kpis()!.plansWeek }}</div>
          <div class="today-label">طرح درس هفته</div>
        </div>
        <div class="today-metric">
          <div class="today-num">{{ kpis()!.sessionsWeek }}</div>
          <div class="today-label">جلسات هفته</div>
        </div>
        <div class="today-metric">
          <div class="today-num">{{ kpis()!.reportsApproved }}/{{ kpis()!.reportsWeek }}</div>
          <div class="today-label">گزارش تأییدشده</div>
        </div>
      </div>
      <div class="kpi-note" [class.warn]="kpis()!.trackerCoveragePercent < 50">
        <span *ngIf="kpis()!.trackerCoveragePercent >= 50">پوشش ردیاب قابل قبول است.</span>
        <span *ngIf="kpis()!.trackerCoveragePercent < 50">⚠ پوشش ردیاب زیر ۵۰٪ است — پیگیری مربیان توصیه می‌شود.</span>
        <span *ngIf="kpis()!.reportsReturned > 0"> {{ kpis()!.reportsReturned }} گزارش این هفته بازگشت خورده است.</span>
      </div>
    </div>

    <!-- Evaluation Metrics (staff only) -->
    <div class="card" style="margin-top: 16px" *ngIf="auth.isStaff() && evalMetrics()">
      <h3 class="card-title">شاخص‌های ارزیابی <app-help-tip text="آمار ارزیابی‌های انجام‌شدۀ شعبه در دورۀ اعلام‌شده: تعداد کل، تأییدشده، ارزیابی این ماه، میانگین نمره و پوشش جلسات. ⚠ نارنجی یعنی نرخ حضور زیر ۷۰٪ است و پیگیری شاگردان توصیه می‌شود؛ «—» در میانگین نمره یعنی هنوز نمره‌ای ثبت نشده." /></h3>
      <p class="hint" style="margin: 0 0 10px">دوره: {{ evalMetrics()!.period.from }} تا {{ evalMetrics()!.period.to }}</p>
      <div class="today-row">
        <div class="today-metric">
          <div class="today-num">{{ evalMetrics()!.totalEvaluations }}</div>
          <div class="today-label">ارزیابی کل</div>
        </div>
        <div class="today-metric">
          <div class="today-num">{{ evalMetrics()!.approvedEvaluations }}</div>
          <div class="today-label">تأییدشده</div>
        </div>
        <div class="today-metric">
          <div class="today-num">{{ evalMetrics()!.evaluationsThisMonth }}</div>
          <div class="today-label">این ماه</div>
        </div>
        <div class="today-metric">
          <div class="today-num" *ngIf="evalMetrics()!.averageScore; else noScore">
            {{ evalMetrics()!.averageScore }}
          </div>
          <ng-template #noScore>—</ng-template>
          <div class="today-label">میانگین نمره</div>
        </div>
        <div class="today-metric">
          <div class="today-num">{{ evalMetrics()!.sessionCoveragePercent }}%</div>
          <div class="today-label">پوشش جلسات</div>
        </div>
      </div>
      <div class="kpi-note" [class.warn]="evalMetrics()!.attendanceRatePercent < 70">
        <span *ngIf="evalMetrics()!.attendanceRatePercent >= 70">نرخ حضور قابل قبول است.</span>
        <span *ngIf="evalMetrics()!.attendanceRatePercent < 70">⚠ نرخ حضور زیر ۷۰٪ است — پیگیری شاگردان توصیه می‌شود.</span>
        <span *ngIf="evalMetrics()!.evaluationsThisMonth === 0">هیچ ارزیابی این ماه انجام نشده است.</span>
      </div>
    </div>

    <!-- Training report (manager / branch manager) -->
    <div class="card" style="margin-top: 16px" *ngIf="auth.isStaff() && trainingReport()">
      <div style="display: flex; align-items: center; justify-content: space-between; gap: 8px; flex-wrap: wrap">
        <h3 class="card-title" style="margin: 0">گزارش آماری تربیتی <app-help-tip text="خلاصۀ عملکرد تربیتی در دورۀ انتخابی (هرچه داخل پرانتز نوشته شده، تفکیک وضعیت همان عدد است): گزارش و طرح‌های درس با شمارۀ ثبت‌شده/تأیید، جلسات، نرخ حضور، ارزیابی با میانگین نمره، مربیان فعال و تشویق‌ها." /></h3>
        <div style="display:flex; gap:6px; flex-wrap:wrap; align-items:center">
          <button class="btn btn-sm" [class.btn-secondary]="trainingPeriod()!=='week'" (click)="setTrainingPeriod('week')">هفتگی</button>
          <button class="btn btn-sm" [class.btn-secondary]="trainingPeriod()!=='biweek'" (click)="setTrainingPeriod('biweek')">دو هفتگی</button>
          <button class="btn btn-sm" [class.btn-secondary]="trainingPeriod()!=='month'" (click)="setTrainingPeriod('month')">ماهانه</button>
          <app-help-tip text="این سه دکمه دورۀ آمار را عوض می‌کند: هفتگی، دو هفتگی یا ماهانه. دکمۀ پررنگ، دورۀ فعلی است و اعداد کارت بلافاصله به‌روز می‌شوند." />
          <button class="btn btn-sm" *ngIf="auth.isAdminManager()" (click)="sendTrainingReport()" [disabled]="trainingBusy()">
            {{ trainingBusy() ? 'در حال ارسال…' : 'ارسال به مدیر/مسئول شعبه' }}
          </button>
          <app-help-tip text="همین خلاصه را برای مدیر/مسئول شعبه ارسال می‌کند و پیام نتیجه زیر کارت نمایش داده می‌شود؛ در جدول نیز آخرین زمان ارسال ثبت می‌ماند." />
        </div>
      </div>
      <p class="hint" style="margin: 6px 0 10px">
        بازه: {{ trainingReport()!.from | date:'yyyy-MM-dd' }} تا {{ trainingReport()!.to | date:'yyyy-MM-dd' }}
        · محدوده: {{ trainingReport()!.scopeLabel }}
      </p>
      <div class="today-row">
        <div class="today-metric">
          <div class="today-num">{{ trainingReport()!.reportsCount }}</div>
          <div class="today-label">گزارش (ثبت‌شده: {{ trainingReport()!.reportsSubmittedCount }})</div>
        </div>
        <div class="today-metric">
          <div class="today-num">{{ trainingReport()!.lessonPlansCount }}</div>
          <div class="today-label">طرح درس (تأیید: {{ trainingReport()!.lessonPlansApprovedCount }})</div>
        </div>
        <div class="today-metric">
          <div class="today-num">{{ trainingReport()!.sessionsHeldCount }}</div>
          <div class="today-label">جلسات</div>
        </div>
        <div class="today-metric">
          <div class="today-num">{{ trainingReport()!.attendanceRate }}%</div>
          <div class="today-label">نرخ حضور ({{ trainingReport()!.attendancePresentCount }}/{{ trainingReport()!.attendanceTotalCount }})</div>
        </div>
        <div class="today-metric">
          <div class="today-num">{{ trainingReport()!.evaluationsCount }}</div>
          <div class="today-label">ارزیابی {{ trainingReport()!.averageEvaluationScore != null ? '(میانگین ' + trainingReport()!.averageEvaluationScore + ')' : '' }}</div>
        </div>
        <div class="today-metric">
          <div class="today-num">{{ trainingReport()!.activeCoachesCount }}</div>
          <div class="today-label">مربی فعال</div>
        </div>
        <div class="today-metric">
          <div class="today-num">{{ trainingReport()!.recognitionsCount }}</div>
          <div class="today-label">تشویق</div>
        </div>
      </div>
      <p class="hint" style="margin-top:8px" *ngIf="trainingReport()!.lastSentAt">آخرین ارسال خودکار/دستی: {{ trainingReport()!.lastSentAt | date:'yyyy-MM-dd HH:mm' }}</p>
      <p class="hint" style="margin-top:8px" *ngIf="trainingMsg()">{{ trainingMsg() }}</p>
    </div>

    <!-- Branch comparison (staff only) -->
    <div class="card" style="margin-top: 16px" *ngIf="auth.isStaff() && branchCompare()">
      <div style="display: flex; align-items: center; justify-content: space-between; gap: 8px; flex-wrap: wrap">
        <h3 class="card-title">مقایسه شعبه‌ها <app-help-tip text="عملکرد همهٔ شعبه‌ها را کنار هم نشان می‌دهد: تعداد مربیان، فعال ۳۰ روز اخیر، گزارش‌های ۳۰ روز، ردیاب ۷ روز و پوشش ردیاب. پوشش ردیاب زیر ۵۰٪ با نشان نارنجی هشدار داده می‌شود." /></h3>
        <button class="btn btn-sm" (click)="sendReminders()" [disabled]="reminderBusy()">
          {{ reminderBusy() ? 'در حال ارسال…' : 'ارسال یادآوری هوشمند' }}
        </button>
        <app-help-tip text="برای مربیان کم‌فعال (بدون گزارش یا ردیاب) یادآوری خودکار ارسال می‌کند؛ مربیان فعال یا کسی که اخیراً یادآوری گرفته رد می‌شود. نتیجه با ✅ و فهرست نام‌ها زیر جدول مشخص می‌شود." />
      </div>
      <div class="table-wrap" *ngIf="branchCompare()!.branches.length > 0">
        <table class="lp-table">
          <thead>
            <tr>
              <th>شعبه</th>
              <th>مربیان</th>
              <th>فعال (۳۰ روز)</th>
              <th>گزارش (۳۰ روز)</th>
              <th>ردیاب (۷ روز)</th>
              <th>پوشش ردیاب</th>
              <th>جلسات</th>
            </tr>
          </thead>
          <tbody>
            <tr *ngFor="let b of branchCompare()!.branches">
              <td>{{ b.branchName }}</td>
              <td>{{ b.coachCount }}</td>
              <td>{{ b.activeCoaches }}</td>
              <td>{{ b.reports30d }}</td>
              <td>{{ b.tracker7d }}</td>
              <td>
                <span class="badge" [class.badge-warn]="b.trackerCoveragePercent < 50">
                  {{ b.trackerCoveragePercent }}%
                </span>
              </td>
              <td>{{ b.sessionsCount }}</td>
            </tr>
          </tbody>
        </table>
      </div>
      <div class="empty" *ngIf="branchCompare()!.branches.length === 0">شعبه‌ای ثبت نشده است.</div>
      <div class="kpi-note" *ngIf="reminderResult()" [class.warn]="reminderResult()!.sent === 0">
        <span *ngIf="reminderResult()!.sent > 0">
          ✅ {{ reminderResult()!.sent }} یادآوری ارسال شد
          <span *ngIf="reminderResult()!.skipped > 0">({{ reminderResult()!.skipped }} مربی فعال یا اخیراً یادآوری‌شده رد شد)</span>
        </span>
        <span *ngIf="reminderResult()!.sent === 0">یادآوری جدیدی ارسال نشد — همه مربیان فعال یا اخیراً یادآوری‌شده هستند.</span>
        <span *ngFor="let r of reminderResult()!.reminded"> • {{ r.coachName }} ({{ r.kind === 'report' ? 'گزارش' : 'ردیاب' }})</span>
      </div>
    </div>

    <!-- Strategic overview (staff only, phase 3) -->
    <div class="card" style="margin-top: 16px" *ngIf="auth.isStaff() && strategy()">
      <h3 class="card-title">نمای استراتژیک سازمان <app-help-tip text="نمای کلی کل سازمان: تعداد شعبه، مربی فعال و شاگرد، گزارش و ارزیابی این ماه با روند ماهانه (عدد نارنجی = افت نسبت به ماه قبل). ✅ یعنی وضعیت مطلوب؛ ⚠ تعداد مربیان بدون گزارش/ردیاب و درخواست‌های تأیید معوق را هشدار می‌دهد. در جدول رتبه‌بندی، نرخ فعالیت زیر ۵۰٪ نارنجی است." /></h3>
      <div class="today-row">
        <div class="today-metric">
          <div class="today-num">{{ strategy()!.organization.branches }}</div>
          <div class="today-label">شعبه‌ها</div>
        </div>
        <div class="today-metric">
          <div class="today-num">{{ strategy()!.organization.coaches }}</div>
          <div class="today-label">مربیان فعال</div>
        </div>
        <div class="today-metric">
          <div class="today-num">{{ strategy()!.organization.students }}</div>
          <div class="today-label">شاگردان</div>
        </div>
        <div class="today-metric">
          <div class="today-num">{{ strategy()!.monthly.reports }}</div>
          <div class="today-label">گزارش این ماه</div>
        </div>
        <div class="today-metric">
          <div class="today-num" [class.warn-num]="strategy()!.monthly.deltaPercent < 0">
            {{ strategy()!.monthly.deltaPercent > 0 ? '+' : '' }}{{ strategy()!.monthly.deltaPercent }}%
          </div>
          <div class="today-label">روند ماهانه گزارش</div>
        </div>
        <div class="today-metric">
          <div class="today-num">{{ strategy()!.monthly.evaluations }}</div>
          <div class="today-label">ارزیابی این ماه</div>
        </div>
      </div>

      <div class="trend-wrap" *ngIf="strategy()!.weeklyTrend.length > 0">
        <div class="trend-title">روند ۸ هفته اخیر (گزارش‌ها) <app-help-tip text="ارتفاع هر ستون، تعداد گزارش آن هفته نسبت به پرتراکم‌ترین هفته است؛ با بردن نشانگر روی ستون، عدد دقیق گزارش و ردیاب آن هفته را می‌بینید." /></div>
        <div class="trend-bars">
          <div class="trend-col" *ngFor="let w of strategy()!.weeklyTrend" [title]="w.week + ' — ' + w.reports + ' گزارش / ' + w.trackers + ' ردیاب'">
            <div class="trend-num">{{ w.reports }}</div>
            <div class="trend-bar-track">
              <div class="trend-bar-fill" [style.height.%]="trendBarHeight(w.reports)"></div>
            </div>
            <div class="trend-week" dir="ltr">{{ w.week.slice(5) }}</div>
          </div>
        </div>
      </div>

      <div class="table-wrap" *ngIf="strategy()!.branchRanking.length > 0" style="margin-top: 12px">
        <table class="lp-table">
          <thead>
            <tr>
              <th>رتبه</th>
              <th>شعبه</th>
              <th>مربیان</th>
              <th>فعال (۳۰ روز)</th>
              <th>گزارش (۳۰ روز)</th>
              <th>نرخ فعالیت</th>
            </tr>
          </thead>
          <tbody>
            <tr *ngFor="let b of strategy()!.branchRanking; let i = index">
              <td>{{ i + 1 }}</td>
              <td>{{ b.branchName }}</td>
              <td>{{ b.coaches }}</td>
              <td>{{ b.activeCoaches }}</td>
              <td>{{ b.reports30d }}</td>
              <td>
                <span class="badge" [class.badge-warn]="b.activityRatePercent < 50">
                  {{ b.activityRatePercent }}%
                </span>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <div class="kpi-note" *ngIf="strategy()!.alerts.coachesNoReport7d === 0 && strategy()!.alerts.pendingApprovals === 0">
        ✅ وضعیت کلی مطلوب است — همه مربیان گزارش‌دهی دارند.
      </div>
      <div class="kpi-note warn" *ngIf="strategy()!.alerts.coachesNoReport7d > 0 || strategy()!.alerts.pendingApprovals > 0">
        <span *ngIf="strategy()!.alerts.coachesNoReport7d > 0">⚠ {{ strategy()!.alerts.coachesNoReport7d }} مربی بدون گزارش در ۷ روز اخیر</span>
        <span *ngIf="strategy()!.alerts.coachesNoTracker3d > 0"> • {{ strategy()!.alerts.coachesNoTracker3d }} مربی بدون ردیاب در ۳ روز اخیر</span>
        <span *ngIf="strategy()!.alerts.pendingApprovals > 0"> • {{ strategy()!.alerts.pendingApprovals }} درخواست تأیید معوق</span>
      </div>
    </div>

    <div class="grid-2" style="margin-top: 16px">
      <div class="card">
        <h3 class="card-title">وضعیت امروز من <app-help-tip text="وضعیت خودتان امروز: امتیاز ردیاب از ۱۰ (هر آیتم یک امتیاز: پنج نماز، ذکر صبح و عصر، قرآن، روزه، مطالعه)، روزهایی از ۷ که ردیاب پر کرده‌اید و تعداد وظایف باز. نوار سبز، درصد تکمیل ردیاب امروز است؛ کادر سبز یعنی ثبت شده و زرد یعنی هنوز ثبت نشده — با لینک آبی مستقیم به ردیاب بروید." /></h3>
        <div class="today-row">
          <div class="today-metric">
            <div class="today-num">{{ todayScore() }}/10</div>
            <div class="today-label">امتیاز ردیاب امروز</div>
          </div>
          <div class="today-metric">
            <div class="today-num">{{ weeklyTrackedDays() }}/7</div>
            <div class="today-label">روزهای ثبت‌شده این هفته</div>
          </div>
          <div class="today-metric">
            <div class="today-num">{{ openTasksCount() }}</div>
            <div class="today-label">وظایف باز</div>
          </div>
        </div>

        <div class="progress-wrap">
          <div class="progress-label">
            <span>پیشرفت ردیاب امروز</span>
            <strong>{{ todayPercent() }}%</strong>
          </div>
          <div class="progress-track">
            <div class="progress-fill" [style.width.%]="todayPercent()"></div>
          </div>
        </div>

        <div class="status-line" [class.ok]="todayTracker()" [class.warn]="!todayTracker()">
          <span *ngIf="todayTracker()">ردیاب امروز ثبت شده است.</span>
          <span *ngIf="!todayTracker()">ردیاب امروز هنوز ثبت نشده است.</span>
          <a routerLink="/daily-tracker" class="inline-link">رفتن به ردیاب</a>
        </div>
      </div>

      <div class="card" *ngIf="data()?.user">
        <h3 class="card-title">امتیاز و تشویق <app-help-tip text="جمع امتیازهای شما از فعالیت‌های تأییدشده، تعداد تشویق‌های دریافتی و میانگین امتیاز ردیاب ۷ روز اخیر." /></h3>
        <div class="stats">
          <div class="stat">
            <div class="stat-num">{{ data()!.user!.totalPoints }}</div>
            <div class="stat-label">امتیاز کل</div>
          </div>
          <div class="stat">
            <div class="stat-num">{{ data()!.user!.recognitionsCount }}</div>
            <div class="stat-label">تشویق</div>
          </div>
          <div class="stat">
            <div class="stat-num">{{ weeklyAverageScore() }}</div>
            <div class="stat-label">میانگین هفتگی ردیاب</div>
          </div>
        </div>
        <a routerLink="/recognition" class="btn btn-sm">مشاهده کتابخانه</a>
        <app-help-tip text="کتابخانۀ تشویق‌ها را باز می‌کند؛ نشان‌ها، جوایز و جزئیات امتیازهایتان آنجا نمایش داده می‌شود." />
      </div>
    </div>

    <div class="grid-2" style="margin-top: 16px" *ngIf="data()">
      <div class="card">
        <h3 class="card-title">گزارش‌های روزانه <app-help-tip text="جمع گزارش‌های خودتان به تفکیک وضعیت: کل، ثبت‌شده (منتظر بررسی ارزیاب)، تأییدشده و بازگشتی (نیازمند اصلاح)." /></h3>
        <div class="stats">
          <div class="stat">
            <div class="stat-num">{{ data()!.reports.total }}</div>
            <div class="stat-label">کل گزارش‌ها</div>
          </div>
          <div class="stat">
            <div class="stat-num">{{ data()!.reports.submitted }}</div>
            <div class="stat-label">ثبت‌شده</div>
          </div>
          <div class="stat">
            <div class="stat-num">{{ data()!.reports.approved }}</div>
            <div class="stat-label">تأییدشده</div>
          </div>
          <div class="stat">
            <div class="stat-num">{{ data()!.reports.returned }}</div>
            <div class="stat-label">بازگشتی</div>
          </div>
        </div>
        <a routerLink="/reports" class="btn btn-sm">مشاهده گزارش‌ها</a>
        <app-help-tip text="فهرست کامل گزارش‌هایتان را باز می‌کند؛ آنجا می‌توانید گزارش جدید ثبت یا موارد بازگشتی را اصلاح کنید." />
      </div>

      <div class="card">
        <h3 class="card-title">طرح‌های درس <app-help-tip text="جمع طرح‌های درس خودتان به تفکیک وضعیت: کل، ثبت‌شده (منتظر بررسی)، تأییدشده و بازگشتی (نیازمند اصلاح)." /></h3>
        <div class="stats">
          <div class="stat">
            <div class="stat-num">{{ data()!.lessonPlans.total }}</div>
            <div class="stat-label">کل طرح‌ها</div>
          </div>
          <div class="stat">
            <div class="stat-num">{{ data()!.lessonPlans.submitted }}</div>
            <div class="stat-label">ثبت‌شده</div>
          </div>
          <div class="stat">
            <div class="stat-num">{{ data()!.lessonPlans.approved }}</div>
            <div class="stat-label">تأییدشده</div>
          </div>
          <div class="stat">
            <div class="stat-num">{{ data()!.lessonPlans.returned }}</div>
            <div class="stat-label">بازگشتی</div>
          </div>
        </div>
        <a routerLink="/lesson-plans" class="btn btn-sm">مشاهده طرح‌ها</a>
        <app-help-tip text="فهرست کامل طرح‌های درستان را باز می‌کند؛ می‌توانید طرح جدید بسازید یا طرح بازگشتی را ویرایش کنید." />
      </div>
    </div>

    <!-- حلقۀ معنا: هدف هفتگی + جمع‌بندی هفته (بازخورد #۷) -->
    <div class="grid-2" style="margin-top: 16px" *ngIf="!auth.isStaff()">
      <div class="card">
        <h3 class="card-title">🎯 هدف هفتگی من <app-help-tip text="برای همین هفتهٔ خودتان یک هدف کوچک تعیین کنید؛ فقط در همین دستگاه شما ذخیره می‌شود. حلقۀ سبز، نسبت هدف‌های محققشدۀ ۸ هفتهٔ اخیرتان است." /></h3>
        <div class="goal-row" *ngIf="!weeklyGoal()">
          <input
            #goalInput
            placeholder="این هفته فقط یک چیز… مثلاً: هر روز ۵ دقیقه قرآن با بچه‌ها"
            (keyup.enter)="goalText = goalInput.value; saveGoal()"
          />
          <app-help-tip text="اینجا یک هدف ساده و قابل‌اندازه‌گیری برای همین هفته بنویسید؛ مثلاً «هر روز ۵ دقیقه قرآن با بچه‌ها»." />
          <button class="btn btn-sm" (click)="goalText = goalInput.value; saveGoal()">ثبت</button>
          <app-help-tip text="هدف را ذخیره و همین‌جا نمایش می‌دهد؛ تا آخر هفته بالای کارت می‌ماند." />
        </div>
        <div *ngIf="weeklyGoal() as g">
          <div class="goal-current" [class.done]="g.achieved">
            <label class="goal-check">
              <input type="checkbox" [checked]="g.achieved" (change)="toggleGoalDone()" />
              <span>{{ g.text }}</span>
              <app-help-tip text="اگر به هدفتان رسیدید این تیک را بزنید؛ متن خط‌خورده و کادر سبز می‌شود و در حلقۀ پیشرفت حساب می‌گردد." />
            </label>
            <button class="btn btn-secondary btn-sm" (click)="clearGoal()"> عوض کردن هدف</button>
            <app-help-tip text="هدف فعلی پاک می‌شود تا یکی جدید بنویسید؛ سابقۀ هدف‌های ۸ هفته برای حلقۀ پیشرفت حفظ می‌ماند." />
          </div>
        </div>
        <div class="goal-ring-wrap" *ngIf="goalRing().total > 0">
          <svg width="64" height="64" viewBox="0 0 64 64" class="ring" aria-hidden="true">
            <circle cx="32" cy="32" r="26" class="ring-bg"></circle>
            <circle cx="32" cy="32" r="26" class="ring-fg" [attr.stroke-dasharray]="ringDash()"></circle>
          </svg>
          <div class="ring-label">
            <strong>{{ toFa(goalRing().achieved) }} از {{ toFa(goalRing().total) }}</strong>
            <span>هدفِ ۸ هفتهٔ اخیر محقق شده</span>
          </div>
        </div>
        <p class="hint">هر شنبه، صفحۀ نو. یک هدفِ کوچیکِ خودت، بهتر از ده تکلیفِ دیگران.</p>
      </div>

      <div class="card">
        <h3 class="card-title">🧺 جمع‌بندی این هفته <app-help-tip text="جمع کارهای خودتان در ۷ روز گذشته: تعداد گزارش، طرح درس، جلسه، روزهایی که ردیاب پر کرده‌اید (از ۷) و بازاندیشی‌های این هفته." /></h3>
        <div class="stats">
          <div class="stat">
            <div class="stat-num">{{ toFa(weekReports()) }}</div>
            <div class="stat-label">گزارش</div>
          </div>
          <div class="stat">
            <div class="stat-num">{{ toFa(weekPlans()) }}</div>
            <div class="stat-label">طرح درس</div>
          </div>
          <div class="stat">
            <div class="stat-num">{{ toFa(weekSessions()) }}</div>
            <div class="stat-label">جلسه</div>
          </div>
          <div class="stat">
            <div class="stat-num">{{ toFa(weeklyTrackedDays()) }}/۷</div>
            <div class="stat-label">روزِ ردیاب</div>
          </div>
          <div class="stat">
            <div class="stat-num">{{ toFa(weekJournal()) }}</div>
            <div class="stat-label">بازاندیشی</div>
          </div>
        </div>
        <button class="btn btn-sm" (click)="printWeek()">🖨 چاپ / PDF</button>
        <app-help-tip text="برگۀ جمع‌بندی هفته را در پنجرۀ جدید باز و منوی چاپ را نشان می‌دهد؛ می‌توانید به‌جای چاپ، PDF بگیرید. اگر پنجره باز نشد، pop-up این سایت را اجازه بدهید." />
        <p class="hint">این برگه، آینۀ هفتۀ توست — نه برای قضاوت، برای دیدن.</p>
      </div>
    </div>

    <div class="grid-2" style="margin-top: 16px" *ngIf="!auth.isStaff()">
      <div class="card">
        <h3 class="card-title">🌱 یک سال قبل، امروز <app-help-tip text="نمونۀ نوشتۀ یک سال قبلِ همین روز از دفتر بازاندیشی محلی‌تان؛ نشان «طرح/گزارش» منبع نوشته را مشخص می‌کند و «→ آن روز نوشتی … شد؟» یعنی برای هفته بعد تعهدی گذاشته بودید — ببینید عملی شد یا نه." /></h3>
        <div *ngIf="anniversaries().length === 0" class="empty">
          هنوز «پارسالِ» نوشتنی نداری. امروز یک خط بنویس؛ سالِ بعد همین‌جا قد می‌کشد.
        </div>
        <ul class="simple-list" *ngIf="anniversaries().length > 0">
          <li *ngFor="let j of anniversaries().slice(0, 3)" class="simple-item journal-item">
            <div class="journal-head">
              <span class="badge">{{ j.kind === 'plan' ? 'طرح' : 'گزارش' }}</span>
              <strong>{{ j.title }}</strong>
              <span class="journal-date">{{ formatDate(j.at) }}</span>
            </div>
            <div class="journal-lines">
              <span class="j-next" *ngIf="j.next">→ آن روز نوشتی: «{{ j.next }}» — شد؟</span>
              <span class="j-good" *ngIf="!j.next && j.good">✓ آن روز نوشتی: «{{ j.good }}»</span>
            </div>
          </li>
        </ul>
      </div>

      <div class="card">
        <h3 class="card-title">🤝 حلقۀ تو <app-help-tip text="چهرۀ حلقۀ تربیتی‌ات در ۳۰ روز اخیر: تعداد جلسات برگزارشده و شمار نام‌های متفاوتی که به‌عنوان حاضرین در جلسات ثبت کرده‌ای." /></h3>
        <div class="stats">
          <div class="stat">
            <div class="stat-num">{{ toFa(loopSessions30()) }}</div>
            <div class="stat-label">جلسه در ۳۰ روز اخیر</div>
          </div>
          <div class="stat">
            <div class="stat-num">{{ toFa(loopFaces()) }}</div>
            <div class="stat-label">چهرۀ متفاوت در جلسات</div>
          </div>
        </div>
        <p class="hint">هر اسمِ «حاضرین»، یک نفرِ واقعی است که منتظرِ توست.</p>
        <a routerLink="/sessions" class="btn btn-sm">جلسات را ببین</a>
        <app-help-tip text="فهرست جلسات و حاضرین را باز می‌کند؛ جزئیات هر جلسه و ثبت جلسۀ جدید همان‌جاست." />
      </div>
    </div>

    <!-- دفتر بازاندیشی: حاصل همان آیین ۳ خطیِ پایانِ کار -->
    <div class="card" style="margin-top: 16px">
      <h3 class="card-title">دفتر بازاندیشی من <app-help-tip text="آخرین چهار بازاندیشی شما پس از ثبت هر طرح یا گزارش؛ ✓ سبز = چیزی که خوب بود، ↻ نارنجی = چیزی که بهتر شود، → آبی = تعهد برای هفتهٔ بعد." /></h3>
      <p class="hint" *ngIf="journal().length === 0">
        پس از هر ثبت، سه خط بنویس (چه خوب بود / چه بهتر شود / برای هفتهٔ بعد). این‌جا مجموعهٔ همان خط‌هاست —
        آینهٔ رشد خودت، نه کاری اضافه.
      </p>
      <ul class="simple-list" *ngIf="journal().length > 0">
        <li *ngFor="let j of journal().slice(0, 4)" class="simple-item journal-item">
          <div class="journal-head">
            <span class="badge">{{ j.kind === 'plan' ? 'طرح' : 'گزارش' }}</span>
            <strong>{{ j.title }}</strong>
            <span class="journal-date">{{ formatDate(j.at) }}</span>
          </div>
          <div class="journal-lines">
            <span class="j-good" *ngIf="j.good">✓ {{ j.good }}</span>
            <span class="j-better" *ngIf="j.better">↻ {{ j.better }}</span>
            <span class="j-next" *ngIf="j.next">→ {{ j.next }}</span>
          </div>
        </li>
      </ul>
      <div class="journal-count" *ngIf="journal().length > 0">
        {{ toFa(journal().length) }} بازاندیشی ثبت‌شده — آخرین‌ها همین‌جا؛ برای ادامه، فقط بنویس.
      </div>
    </div>

    <!-- روند امتیازها: حلقۀ بستهٔ ارزیابی — مربی رشد خودش را می‌بیند -->
    <div class="card" style="margin-top: 16px" *ngIf="!auth.isStaff()">
      <h3 class="card-title">روند امتیازهای من <app-help-tip text="آخرین دوازده ارزیابی‌ات به‌صورت ستونی؛ ارتفاع هر ستون درصد آن ارزیابی است (با نشانگر روی ستون، عنوان و عدد را ببینید). میانگین کل، سه ارزیابی اخیر با ▲ سبز (رشد نسبت به ارزیابی قبلی) و ▼ قرمز (افت) و مقایسۀ نخستین با آخرین همین‌جا نمایش داده می‌شود." /></h3>
      <div *ngIf="trend().length === 0" class="empty">
        هنوز ارزیابی‌ای برای تو ثبت نشده. اولین بازخورد که برسد، نمودار همین‌جا شروع می‌شود.
      </div>
      <ng-container *ngIf="trend().length > 0">
        <div class="trend-top">
          <div class="stat">
            <div class="stat-num">{{ toFa(trendAverage() ?? 0) }}٪</div>
            <div class="stat-label">میانگین ارزیابی‌ها</div>
          </div>
          <div class="trend-bars" dir="ltr">
            <div
              *ngFor="let p of trend().slice(0, 12).reverse(); trackBy: trackTrend"
              class="trend-bar"
              [style.height.%]="p.percent || 0"
              [title]="p.title + ' — ' + toFa(pct(p.percent)) + '٪'"
            ></div>
          </div>
        </div>
        <ul class="simple-list">
          <li *ngFor="let t of trendSlice()" class="simple-item">
            <span class="badge">{{ t.targetType === 'report' ? 'گزارش' : 'طرح' }}</span>
            <span class="trend-title">{{ t.title }}</span>
            <span class="trend-score" [class.up]="t.delta !== null && t.delta >= 0" [class.down]="t.delta !== null && t.delta < 0">
              {{ toFa(pct(t.percent)) }}٪<span *ngIf="t.delta !== null"> ({{ t.delta >= 0 ? '▲' : '▼' }} {{ toFa(abs(t.delta!)) }})</span>
            </span>
          </li>
        </ul>
        <div class="trend-fl" *ngIf="firstVsLast() as f">
          نخستین ارزیابی: {{ toFa(pct(f.first.percent)) }}٪ ← آخرین: {{ toFa(pct(f.last.percent)) }}٪
          <span [class.up]="f.diff >= 0" [class.down]="f.diff < 0">
            ({{ f.diff >= 0 ? 'رشد' : 'افت' }} {{ toFa(abs(f.diff)) }} واحدی)
          </span>
        </div>
        <p class="hint">درصد، میانگین وزن‌دار امتیازهای معیارهاست؛ فلش نسبت به ارزیابیِ پیش از آن.</p>
      </ng-container>
    </div>

    <div class="grid-2" style="margin-top: 16px">
      <div class="card">
        <h3 class="card-title">وظایف اخیر <app-help-tip text="آخرین پنج وظیفۀ شما؛ متن خط‌خورده با نشان «انجام‌شده» یعنی تکمیل شده و نشان «باز» یعنی هنوز انجام نشده است." /></h3>
        <div *ngIf="tasks().length === 0" class="empty">وظیفه‌ای ثبت نشده است.</div>
        <ul class="simple-list" *ngIf="tasks().length > 0">
          <li *ngFor="let t of tasks().slice(0, 5)" class="simple-item">
            <span class="task-title" [class.done]="t.done">{{ t.text }}</span>
            <span class="badge">{{ t.done ? 'انجام‌شده' : 'باز' }}</span>
          </li>
        </ul>
        <a routerLink="/tasks" class="btn btn-sm" style="margin-top: 10px">مدیریت وظایف</a>
        <app-help-tip text="صفحۀ کامل وظایف را باز می‌کند؛ افزودن وظیفۀ جدید، تیک زدن کارها و مشاهدهٔ همهٔ موارد همان‌جاست." />
      </div>

      <div class="card" *ngIf="auth.canApprove()">
        <h3 class="card-title">درخواست‌های در انتظار <app-help-tip text="تعداد کاربرانی که ثبت‌نامشان منتظر تأیید شماست؛ اگر عدد صفر است یعنی کار باز ندارید." /></h3>
        <div class="stats">
          <div class="stat">
            <div class="stat-num">{{ data()?.pendingApprovals ?? 0 }}</div>
            <div class="stat-label">کاربر منتظر تأیید</div>
          </div>
        </div>
        <a routerLink="/approvals" class="btn btn-sm">مدیریت تأییدها</a>
        <app-help-tip text="صفحۀ تأیید کاربرها را باز می‌کند؛ جزئیات هر درخواست را ببینید و تأیید یا رد کنید." />
      </div>
    </div>

    <div class="card" style="margin-top: 16px" *ngIf="data()">
      <h3 class="card-title">اعلان‌های اخیر <app-help-tip text="آخرین اعلان‌های سیستم برای شما با نوع و توضیح؛ مثلاً اعلان «تأیید گزارش» یعنی ارزیاب گزارش شما را بررسی و تأیید کرده است." /></h3>
      <div *ngIf="data()!.recentNotifications.length === 0" class="empty">اعلانی وجود ندارد.</div>
      <table class="lp-table" *ngIf="data()!.recentNotifications.length > 0">
        <thead>
          <tr>
            <th>نوع</th>
            <th>عنوان</th>
            <th>توضیحات</th>
          </tr>
        </thead>
        <tbody>
          <tr *ngFor="let n of data()!.recentNotifications">
            <td>
              <span class="badge">{{ notificationTypeLabel(n.type) }}</span>
            </td>
            <td>{{ n.title }}</td>
            <td>{{ n.body || '—' }}</td>
          </tr>
        </tbody>
      </table>
    </div>
  `,
  styles: `
    .page-subtitle {
      margin: 6px 0 0;
      color: var(--lp-muted);
      font-size: 13px;
    }
    .quick-card {
      background: linear-gradient(180deg, #fbfefd 0%, #ffffff 100%);
    }
    .quick-actions {
      display: flex;
      gap: 8px;
      flex-wrap: wrap;
    }
    .stats {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(100px, 1fr));
      gap: 10px;
      margin-bottom: 14px;
    }
    .stat {
      background: var(--lp-bg);
      border-radius: 8px;
      padding: 12px;
      text-align: center;
    }
    .stat-num {
      font-size: 24px;
      font-weight: 700;
      color: var(--lp-primary);
    }
    .stat-label {
      font-size: 12px;
      color: var(--lp-muted);
      margin-top: 4px;
    }
    .today-row {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(120px, 1fr));
      gap: 10px;
      margin-bottom: 14px;
    }
    .today-metric {
      background: var(--lp-bg);
      border-radius: 8px;
      padding: 12px;
      text-align: center;
    }
    .today-num {
      font-size: 22px;
      font-weight: 700;
      color: var(--lp-primary);
    }
    .today-label {
      font-size: 12px;
      color: var(--lp-muted);
      margin-top: 4px;
    }
    .progress-wrap {
      margin-bottom: 12px;
    }
    .progress-label {
      display: flex;
      justify-content: space-between;
      font-size: 12px;
      color: var(--lp-muted);
      margin-bottom: 6px;
    }
    .progress-track {
      width: 100%;
      height: 10px;
      background: var(--lp-surface-2);
      border-radius: 999px;
      overflow: hidden;
    }
    .progress-fill {
      height: 100%;
      background: linear-gradient(90deg, #2f855a, #4aa37a);
      border-radius: 999px;
      transition: width 0.2s ease;
    }
    .status-line {
      display: flex;
      justify-content: space-between;
      gap: 10px;
      align-items: center;
      padding: 10px 12px;
      border-radius: 8px;
      font-size: 13px;
      flex-wrap: wrap;
    }
    .status-line.ok {
      background: var(--lp-surface-2);
      color: #1f6a45;
    }
    .status-line.warn {
      background: #fff8e8;
      color: #8a5a00;
    }
    .inline-link {
      color: var(--lp-primary);
      text-decoration: none;
      font-weight: 600;
    }
    .simple-list {
      list-style: none;
      padding: 0;
      margin: 0;
      display: flex;
      flex-direction: column;
      gap: 8px;
    }
    .simple-item {
      display: flex;
      justify-content: space-between;
      gap: 10px;
      align-items: center;
      padding: 10px 0;
      border-bottom: 1px solid #eef2f0;
    }
    .simple-item:last-child {
      border-bottom: none;
      padding-bottom: 0;
    }
    .task-title.done {
      text-decoration: line-through;
      color: var(--lp-muted);
    }
    .warn-num {
      color: #c05621;
    }
    .badge-warn {
      background: #fff3e0;
      color: #c05621;
    }
    .table-wrap {
      overflow-x: auto;
    }
    .kpi-note {
      font-size: 13px;
      padding: 10px 12px;
      border-radius: 8px;
      background: var(--lp-surface-2);
      color: #1f6a45;
    }
    .kpi-note.warn {
      background: #fff8e8;
      color: #8a5a00;
    }
    .trend-wrap {
      margin-top: 4px;
    }
    .trend-title {
      font-size: 12px;
      color: var(--lp-muted);
      margin-bottom: 8px;
    }
    .trend-bars {
      display: flex;
      align-items: flex-end;
      gap: 8px;
      height: 120px;
    }
    .trend-col {
      flex: 1;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 4px;
      height: 100%;
    }
    .trend-num {
      font-size: 11px;
      font-weight: 700;
      color: var(--lp-primary);
    }
    .trend-bar-track {
      flex: 1;
      width: 70%;
      max-width: 34px;
      background: var(--lp-surface-2);
      border-radius: 6px 6px 0 0;
      display: flex;
      align-items: flex-end;
      overflow: hidden;
    }
    .trend-bar-fill {
      width: 100%;
      min-height: 3px;
      background: linear-gradient(180deg, #4aa37a, #2f855a);
      border-radius: 6px 6px 0 0;
    }
    .trend-week {
      font-size: 10px;
      color: var(--lp-muted);
      direction: ltr;
    }
    .journal-item {
      display: block;
      border-inline-start: 3px solid var(--lp-border, #e2ddd2);
      padding-inline-start: 10px;
      margin-bottom: 10px;
    }
    .journal-head {
      display: flex;
      gap: 8px;
      align-items: center;
      flex-wrap: wrap;
    }
    .journal-date {
      font-size: 11px;
      color: var(--lp-muted);
    }
    .journal-lines {
      display: flex;
      flex-direction: column;
      gap: 2px;
      margin-top: 4px;
      font-size: 13px;
      line-height: 1.9;
    }
    .j-good {
      color: #2e7d32;
    }
    .j-better {
      color: #b26a00;
    }
    .j-next {
      color: #1565c0;
    }
    .journal-count {
      font-size: 12px;
      color: var(--lp-muted);
      margin-top: 6px;
    }
    .trend-top {
      display: flex;
      align-items: flex-end;
      gap: 16px;
      flex-wrap: wrap;
    }
    .trend-bars {
      display: flex;
      align-items: flex-end;
      gap: 4px;
      height: 56px;
      flex: 1;
      min-width: 160px;
    }
    .trend-bar {
      flex: 1;
      min-width: 8px;
      max-width: 22px;
      min-height: 4px;
      background: linear-gradient(180deg, #66bb6a, #2e7d32);
      border-radius: 3px 3px 0 0;
      opacity: 0.85;
    }
    .trend-title {
      flex: 1;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .trend-score {
      font-weight: 600;
      direction: ltr;
      white-space: nowrap;
    }
    .trend-score.up {
      color: #2e7d32;
    }
    .trend-score.down {
      color: #c62828;
    }
    .trend-fl {
      margin-top: 8px;
      font-size: 13px;
      background: var(--lp-info-bg);
      padding: 6px 10px;
      border-radius: 8px;
    }
    .trend-fl .up {
      color: #2e7d32;
      font-weight: 600;
    }
    .trend-fl .down {
      color: #c62828;
      font-weight: 600;
    }
    .goal-row {
      display: flex;
      gap: 8px;
      align-items: stretch;
    }
    .goal-row input {
      flex: 1;
      min-width: 0;
    }
    .goal-current {
      display: flex;
      align-items: center;
      gap: 10px;
      justify-content: space-between;
      flex-wrap: wrap;
      background: var(--lp-info-bg);
      border-radius: 10px;
      padding: 10px 12px;
    }
    .goal-current.done {
      background: #e8f5e9;
    }
    .goal-current.done .goal-check span {
      text-decoration: line-through;
      color: #2e7d32;
    }
    .goal-check {
      display: flex;
      align-items: center;
      gap: 8px;
      font-size: 14px;
      cursor: pointer;
      margin: 0;
    }
    .goal-check input {
      width: 18px;
      height: 18px;
      cursor: pointer;
    }
    .goal-ring-wrap {
      display: flex;
      align-items: center;
      gap: 12px;
      margin-top: 12px;
    }
    .ring {
      transform: rotate(-90deg);
    }
    .ring-bg {
      fill: none;
      stroke: var(--lp-surface-2);
      stroke-width: 7;
    }
    .ring-fg {
      fill: none;
      stroke: #2e7d32;
      stroke-width: 7;
      stroke-linecap: round;
      transition: stroke-dasharray 0.6s ease;
    }
    .ring-label {
      display: flex;
      flex-direction: column;
      font-size: 13px;
      color: var(--lp-muted, #667);
    }
    .ring-label strong {
      font-size: 16px;
      color: #2e7d32;
    }
  `
})
export class DashboardComponent implements OnInit {
  readonly auth = inject(AuthService);
  readonly notificationTypeLabel = notificationTypeLabelFn;
  readonly roleLabel = roleLabelFn;
  readonly data = signal<DashboardData | null>(null);
  readonly tasks = signal<MorabbiTask[]>([]);
  readonly trackers = signal<DailyTracker[]>([]);
  readonly team = signal<BranchTeamSummary | null>(null);
  readonly kpis = signal<WeeklyKpis | null>(null);
  readonly evalMetrics = signal<EvaluationMetrics | null>(null);
  readonly branchCompare = signal<BranchComparison | null>(null);
  readonly reminderResult = signal<SmartReminderResult | null>(null);
  readonly reminderBusy = signal(false);
  readonly strategy = signal<StrategicOverview | null>(null);
  readonly trainingReport = signal<TrainingReportDigest | null>(null);
  readonly trainingPeriod = signal<'week' | 'biweek' | 'month'>('week');
  readonly trainingBusy = signal(false);
  readonly trainingMsg = signal<string | null>(null);
  readonly error = signal<string | null>(null);

  /** دفتر بازاندیشی (محلی) + ابزار نمایش */
  readonly journal = signal<JournalEntry[]>([]);
  /** روند امتیازهای ارزیابی (از بکند) */
  readonly trend = signal<EvaluationTrendPoint[]>([]);
  /** کارت‌های معنا/رغبت مربی: هدف هفتگی + جمع‌بندی هفته + ریشه‌ها + حلقه */
  readonly weeklyGoal = signal<WeeklyGoal | null>(null);
  readonly goalRing = signal<{ total: number; achieved: number; percent: number }>({ total: 0, achieved: 0, percent: 0 });
  goalText = '';
  readonly weekReports = signal(0);
  readonly weekPlans = signal(0);
  readonly weekSessions = signal(0);
  readonly weekJournal = signal(0);
  readonly anniversaries = signal<JournalEntry[]>([]);
  readonly loopFaces = signal(0);
  readonly loopSessions30 = signal(0);
  readonly toFa = toFaDigits;
  readonly formatDate = formatDate;

  constructor() {
    // با تغییر «مشاهده به‌عنوان …» (بدون باردائول) روند دوباره بارگذاری می‌شود
    effect(() => {
      this.auth.scopedRole();
      this.loadTrend();
    }, { allowSignalWrites: true });
  }

  /** کارت روند فقط برای نقش غیرstaff معنا دارد. */
  private loadTrend(): void {
    if (!this.auth.isStaff()) {
      this.auth.getMyEvaluationTrend().subscribe({
        next: (r) => this.trend.set(r.points ?? []),
        error: () => {
          // کارت روند اختیاری است
          this.trend.set([]);
        }
      });
    } else {
      this.trend.set([]);
    }
  }

  /** نمایش درصد با گرد کردن (جلوگیری از ۴۸.۷۵۰۰۰۰۰۰۱٪). */
  pct(n: number | null): number {
    return n === null ? 0 : Math.round(n);
  }

  trendAverage(): number | null {
    const vals = this.trend().map((p) => p.percent).filter((v): v is number => v !== null);
    return vals.length ? Math.round(vals.reduce((a, b) => a + b, 0) / vals.length) : null;
  }

  /** سه ارزیابی اخیر با اختلاف نسبت به ارزیابی پیش از خود. */
  trendSlice(): Array<EvaluationTrendPoint & { delta: number | null }> {
    const list = this.trend();
    return list.slice(0, 3).map((p, i) => {
      const prev = list[i + 1]?.percent;
      const delta = p.percent !== null && typeof prev === 'number' ? Math.round(p.percent) - Math.round(prev) : null;
      return { ...p, delta };
    });
  }

  abs(n: number): number {
    return Math.abs(n);
  }

  /** «نخستین در برابر آخرین» — دیدنِ رشد، ماندگارترین رضایت است. */
  firstVsLast(): { first: EvaluationTrendPoint; last: EvaluationTrendPoint; diff: number } | null {
    const list = this.trend().filter((p) => p.percent !== null);
    if (list.length < 2) return null;
    const last = list[0];
    const first = list[list.length - 1];
    return { first, last, diff: Math.round(last.percent!) - Math.round(first.percent!) };
  }

  trackTrend(_i: number, p: EvaluationTrendPoint): string {
    return `${p.targetType}-${p.targetId}`;
  }

  // ——— کارت‌های معنا (هدف هفتگی / جمع‌بندی / ریشه / حلقه) ———

  saveGoal(): void {
    const g = saveWeeklyGoal(this.goalText);
    this.weeklyGoal.set(g);
    this.goalRing.set(goalProgress());
    if (!g) this.goalText = '';
  }

  toggleGoalDone(): void {
    const g = setWeeklyGoalAchieved(!(this.weeklyGoal()?.achieved ?? false));
    this.weeklyGoal.set(g);
    this.goalRing.set(goalProgress());
  }

  clearGoal(): void {
    this.weeklyGoal.set(saveWeeklyGoal(''));
    this.goalText = '';
    this.goalRing.set(goalProgress());
  }

  /** محیط دایرۀ پیشرفت (r=26) — حلقۀ SVG هدف‌های محقق‌شده. */
  ringDash(): string {
    const c = 2 * Math.PI * 26;
    const filled = (this.goalRing().percent / 100) * c;
    return `${filled.toFixed(1)} ${(c - filled).toFixed(1)}`;
  }

  private within7Days(iso: string | null | undefined): boolean {
    if (!iso) return false;
    const t = new Date(iso).getTime();
    return !isNaN(t) && t >= Date.now() - 7 * 86_400_000;
  }

  private loadCoachMeaning(): void {
    this.weeklyGoal.set(readWeeklyGoal());
    this.goalText = this.weeklyGoal()?.text ?? '';
    this.goalRing.set(goalProgress());
    this.anniversaries.set(journalAnniversaries());
    const cutoff = new Date(Date.now() - 7 * 86_400_000).toISOString().slice(0, 10);
    this.weekJournal.set(this.journal().filter((j) => (j.at || '').slice(0, 10) >= cutoff).length);

    this.auth.getReports().subscribe({
      next: (list) =>
        this.weekReports.set((list ?? []).filter((r: DailyReport) => (r.date || r.createdAt || '').slice(0, 10) >= cutoff).length),
      error: () => undefined
    });
    this.auth.getLessonPlans().subscribe({
      next: (list) =>
        this.weekPlans.set((list ?? []).filter((p: LessonPlan) => (p.createdAt || '').slice(0, 10) >= cutoff).length),
      error: () => undefined
    });
    this.auth.getSessions().subscribe({
      next: (list) => {
        const sessions = list ?? [];
        const d7 = new Date(Date.now() - 7 * 86_400_000);
        const d30 = new Date(Date.now() - 30 * 86_400_000);
        const day = (s: MorabbiSession) => new Date(s.date || s.createdAt);
        this.weekSessions.set(sessions.filter((s) => day(s) >= d7 && !isNaN(day(s).getTime())).length);
        this.loopSessions30.set(sessions.filter((s) => day(s) >= d30 && !isNaN(day(s).getTime())).length);
        const faces = new Set<string>();
        for (const s of sessions) {
          for (const name of (s.attendees || '').split(/[,،、\n؛;]+/)) {
            const t = name.trim();
            if (t) faces.add(t);
          }
        }
        this.loopFaces.set(faces.size);
      },
      error: () => undefined
    });
  }

  /** چاپ جمع‌بندى هفته — برگه‌ای که مربی می‌تواند به خودش (یا مسئولش) نشان دهد. */
  printWeek(): void {
    const win = window.open('', '_blank', 'width=720,height=860');
    if (!win) {
      alert('پنجرۀ چاپ باز نشد؛ لطفاً pop-up این سایت را اجازه بده.');
      return;
    }
    const g = this.weeklyGoal();
    const done = this.weeklyGoal() ? (g!.achieved ? 'محقق شد ✓' : 'در جریان…') : '—';
    const html = `<!doctype html><html dir="rtl" lang="fa"><head><meta charset="utf-8">
      <title>جمع‌بندی هفته — ${this.data()?.user?.name ?? 'مربی'}</title>
      <style>
        body { font-family: Tahoma, sans-serif; padding: 32px; color: var(--lp-text); }
        h1 { font-size: 20px; } h2 { font-size: 15px; color: #1565c0; margin-top: 24px; }
        li { margin: 6px 0; line-height: 1.9; } .meta { color: var(--lp-muted); font-size: 12px; }
      </style></head><body>
      <h1>جمع‌بندی این هفته — ${this.data()?.user?.name ?? 'مربی'}</h1>
      <p class="meta">${formatDate(new Date().toISOString())} — نهضت تربیتی حضرت سیدالشهدا (ع)</p>
      <h2>هدف هفته: ${g ? this.escapeHtml(g.text) : 'هدفی ثبت نشده'}</h2>
      <ul>
        <li>گزارش‌های روزانه: ${this.toFa(this.weekReports())}</li>
        <li>طرح‌های درس: ${this.toFa(this.weekPlans())}</li>
        <li>جلسات: ${this.toFa(this.weekSessions())}</li>
        <li>روزهای ردیاب: ${this.toFa(this.weeklyTrackedDays())} از ۷</li>
        <li>بازاندیشی‌ها: ${this.toFa(this.weekJournal())}</li>
        <li>وضعیت هدف: ${done}</li>
      </ul>
      <script>window.onload = () => setTimeout(() => window.print(), 250);</script>
      </body></html>`;
    win.document.write(html);
    win.document.close();
  }

  private escapeHtml(s: string): string {
    return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
  }

  private readonly today = new Date().toISOString().slice(0, 10);

  ngOnInit(): void {
    this.journal.set(readJournal());
    this.auth.getDashboard().subscribe({
      next: (d) => this.data.set(d),
      error: (err) => this.error.set(err?.error?.message ?? 'خطا در دریافت داشبورد')
    });

    this.auth.getTasks().subscribe({
      next: (list) => this.tasks.set(list ?? []),
      error: () => {
        // Keep dashboard usable even if tasks fail.
      }
    });

    this.auth.getTracker(7).subscribe({
      next: (list) => this.trackers.set(list ?? []),
      error: () => {
        // Keep dashboard usable even if tracker fails.
      }
    });

    if (this.auth.isStaff()) {
      this.auth.getBranchTeam().subscribe({
        next: (t) => this.team.set(t),
        error: () => {
          // Branch team card is optional.
        }
      });
      this.auth.getWeeklyKpis().subscribe({
        next: (k) => this.kpis.set(k),
        error: () => {
          // Weekly KPI card is optional.
        }
      });
      this.auth.getEvaluationMetrics().subscribe({
        next: (e) => this.evalMetrics.set(e),
        error: () => {
          // Evaluation metrics card is optional.
        }
      });
      this.auth.getBranchComparison().subscribe({
        next: (c) => this.branchCompare.set(c),
        error: () => {
          // Branch comparison card is optional.
        }
      });
      this.auth.getStrategicOverview().subscribe({
        next: (s) => this.strategy.set(s),
        error: () => {
          // Strategic overview card is optional.
        }
      });
      this.loadTrainingReport();
    } else {
      this.loadCoachMeaning();
    }
  }

  loadTrainingReport(): void {
    const period = this.trainingPeriod();
    this.auth.trainingReport(period).subscribe({
      next: (r) => this.trainingReport.set(r),
      error: () => {
        // optional card
      }
    });
  }

  setTrainingPeriod(period: 'week' | 'biweek' | 'month'): void {
    this.trainingPeriod.set(period);
    this.trainingMsg.set(null);
    this.loadTrainingReport();
  }

  sendTrainingReport(): void {
    if (this.trainingBusy()) return;
    this.trainingBusy.set(true);
    this.trainingMsg.set(null);
    this.auth.sendTrainingReport(this.trainingPeriod()).subscribe({
      next: (res) => {
        this.trainingMsg.set(res.message);
        this.trainingBusy.set(false);
        this.loadTrainingReport();
      },
      error: (err) => {
        this.trainingMsg.set(err?.error?.message ?? 'ارسال گزارش ناموفق بود.');
        this.trainingBusy.set(false);
      }
    });
  }

  trendBarHeight(reports: number): number {
    const trend = this.strategy()?.weeklyTrend ?? [];
    const max = Math.max(1, ...trend.map((w) => w.reports));
    return Math.round((reports / max) * 100);
  }

  sendReminders(): void {
    if (this.reminderBusy()) return;
    this.reminderBusy.set(true);
    this.auth.sendSmartReminders().subscribe({
      next: (r) => {
        this.reminderResult.set(r);
        this.reminderBusy.set(false);
      },
      error: () => {
        this.reminderBusy.set(false);
      }
    });
  }

  todayTracker(): DailyTracker | undefined {
    return this.trackers().find((t) => t.date === this.today);
  }

  todayScore(): number {
    const t = this.todayTracker();
    if (!t) return 0;
    const keys: Array<keyof DailyTracker> = [
      'salat_fajr',
      'salat_zuhr',
      'salat_asr',
      'salat_maghrib',
      'salat_isha',
      'dhikr_morning',
      'dhikr_evening',
      'quran',
      'fasting',
      'study'
    ];
    return keys.reduce((sum, k) => sum + (t[k] ? 1 : 0), 0);
  }

  todayPercent(): number {
    return Math.round((this.todayScore() / 10) * 100);
  }

  weeklyTrackedDays(): number {
    return this.trackers().length;
  }

  weeklyAverageScore(): number {
    const list = this.trackers();
    if (list.length === 0) return 0;
    const total = list.reduce((sum, t) => sum + this.scoreOf(t), 0);
    return Math.round((total / list.length) * 10) / 10;
  }

  openTasksCount(): number {
    return this.tasks().filter((t) => !t.done).length;
  }

  private scoreOf(t: DailyTracker): number {
    const keys: Array<keyof DailyTracker> = [
      'salat_fajr',
      'salat_zuhr',
      'salat_asr',
      'salat_maghrib',
      'salat_isha',
      'dhikr_morning',
      'dhikr_evening',
      'quran',
      'fasting',
      'study'
    ];
    return keys.reduce((sum, k) => sum + (t[k] ? 1 : 0), 0);
  }
}
