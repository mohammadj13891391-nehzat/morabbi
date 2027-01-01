import { Injectable, inject, signal } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable, OperatorFunction, catchError, from, map, of, switchMap, tap, throwError } from 'rxjs';
import { environment } from '../../../environments/environment';
import {
  AiAssistantResult,
  AiLessonPlanResult,
  AiEvaluateResult,
  ApproveUserPayload,
  Attendance,
  AuthUserDto,
  LoginResponse,
  RegisterPayload,
  BookDetail,
  BookSummary,
  CreateBookPayload,
  AwardRecognitionPayload,
  BoardEntry,
  Branch,
  BranchManagerInfo,
  ChangePasswordPayload,
  CalendarEvent,
  CalendarOccasion,
  CreateCalendarEventPayload,
  UpdateCalendarEventPayload,
  UpdateBookPayload,
  CreateBranchPayload,
  CreateEvaluationPayload,
  CreateFeedbackPayload,
  CreateHadithPayload,
  CreateLessonPlanPayload,
  CreateMaktabPayload,
  CreateMethodologyPayload,
  CreatePersonPayload,
  CreateQuranVersePayload,
  CreateReportPayload,
  CreateSessionPayload,
  CreateTaskPayload,
  DashboardData,
  BranchTeamSummary,
  WeeklyKpis,
  EvaluationMetrics,
  BranchComparison,
  SmartReminderItem,
  SmartReminderResult,
  StrategicOverview,
  PolicyItem,
  PolicyListResult,
  CreatePolicyPayload,
  Comment,
  CreateCommentPayload,
  UpdatePolicyPayload,
  DailyReport,
  DailyTracker,
  DeleteUserResult,
  DocumentRevision,
  Evaluation,
  EvaluationCriteria,
  EvaluationSummary,
  EvaluationTrendPoint,
  AiTranscribeResult,
  AiOcrResult,
  TrainingSample,
  FeedbackItem,
  FeedbackDigest,
  FeedbackDigestSendResult,
  TrainingReportDigest,
  TrainingReportSendResult,
  FeedbackListResult,
  FeedbackStats,
  FeedbackVoteResult,
  GlobalSearchResult,
  LessonPlan,
  Maktab,
  Methodology,
  MorabbiHadith,
  MorabbiSession,
  MorabbiTask,
  NotificationListResponse,
  Person,
  PointTransaction,
  QuranVerse,
  Recognition,
  SearchResults,
  SetAttendancePayload,
  UpdateBranchPayload,
  UpdateEvaluationPayload,
  UpdateFeedbackPayload,
  UpdateHadithPayload,
  UpdateLessonPlanPayload,
  UpdateMaktabPayload,
  UpdateMethodologyPayload,
  UpdatePersonPayload,
  UpdateQuranVersePayload,
  UpdateReportPayload,
  UpdateSessionPayload,
  UpdateTaskPayload,
  UpdateUserPayload,
  UpsertTrackerPayload,
  UserListItem,
  UserListResult,
  UserRoleItem,
  UserRolesResult,
  RoleMatrixResult,
  AnalyticsResult,
  ChartsResult,
  InstructorStat,
  RefBook,
  RefBookSearchResult,
  RefBookChunksResult,
  AcademyCertification,
  AcademyCourseDetail,
  AcademyCourseSummary,
  AcademyEnrollmentRow,
  AcademyPendingSubmission,
  MyAcademyResult
} from '../models/morabbi.models';

const TOKEN_KEY = 'morabbi_token';
const USER_KEY = 'morabbi_user';
const SCOPED_ROLE_KEY = 'morabbi_scoped_role';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly base = environment.apiUrl;

  readonly user = signal<AuthUserDto | null>(this.restoreUser());
  readonly isAuthenticated = signal<boolean>(!!localStorage.getItem(TOKEN_KEY));
  /**
   * نقشِ نشستِ سوییچ‌شده (scoped session). در این حالت توکنِ ذخیره‌شده فقط یک claim «role»
   * دارد و گاردهای **سرور** دسترسی نقش‌های دیگر را قفل کرده‌اند — نه فقط UI.
   * null = نشست کامل (همۀ نقش‌های فعال).
   */
  readonly scopedRole = signal<string | null>(this.restoreScopedRole());
  /** آخرین پاسخ sso-status؛ برای بستن هم‌زمان نشست SSO هنگام خروج استفاده می‌شود. */
  private ssoEnabledFlag = false;

  /** نقش اصلی (واقعی) کاربرِ لاگین‌شده. */
  realRole(): string | null {
    return this.user()?.role ?? null;
  }

  /** نقش مؤثر برای نمایش/دسترسی UI: در نشست سوییچ‌شده، همان نقشِ انتخابی. */
  effectiveRole(): string | null {
    const scoped = this.scopedRole();
    if (scoped) return scoped;
    return this.realRole();
  }

  /** آیا نشست فعلی تک‌نقشی (سوییچ‌شده) است؟ */
  isScopedSession(): boolean {
    return this.scopedRole() !== null;
  }

  /** نقش‌های فعال (تأییدشده) کاربر — مبنا برای انتخابگر سوییچ نقش. */
  activeRoles(): string[] {
    const u = this.user();
    if (!u) return [];
    if (u.allRoles && u.allRoles.length > 0) return u.allRoles;
    const set = new Set<string>([u.role]);
    if (u.secondRole && u.secondRoleStatus === 'approved') set.add(u.secondRole);
    return Array.from(set);
  }

  /**
   * سوییچ نقش در همان نشست: توکن تازهٔ تک‌claimی از سرور می‌آید و ذخیره می‌شود؛
   * نقش خالی = بازگشت به نشست کامل (همۀ نقش‌ها).
   */
  switchRole(role: string | null): Observable<LoginResponse> {
    return this.http.post<LoginResponse>(`${this.base}/api/auth/switch-role`, { role: role ?? '' }).pipe(
      tap((res) => {
        localStorage.setItem(TOKEN_KEY, res.token);
        localStorage.setItem(USER_KEY, JSON.stringify(res.user));
        this.user.set(res.user);
        this.setScopedLocal(role);
      })
    );
  }

  private setScopedLocal(role: string | null): void {
    if (role) {
      localStorage.setItem(SCOPED_ROLE_KEY, role);
      this.scopedRole.set(role);
    } else {
      this.clearScoped();
    }
  }

  /** پاک‌کردن حالت سوییچ (ورود/خروج تازه = نشست کامل). */
  private clearScoped(): void {
    localStorage.removeItem(SCOPED_ROLE_KEY);
    this.scopedRole.set(null);
  }

  private restoreScopedRole(): string | null {
    try {
      return localStorage.getItem(SCOPED_ROLE_KEY) || null;
    } catch {
      return null;
    }
  }

  get token(): string | null {
    return localStorage.getItem(TOKEN_KEY);
  }

  // Called by the OAuth2 callback route: persists the token handed over by the
  // backend, then loads the current user before the SPA continues.
  completeSsoLogin(token: string): Observable<AuthUserDto> {
    localStorage.setItem(TOKEN_KEY, token);
    this.isAuthenticated.set(true);
    return this.me().pipe(
      tap((user) => {
        localStorage.setItem(USER_KEY, JSON.stringify(user));
        this.user.set(user);
      })
    );
  }

  /** ذخیره نشست پس از بازگشت از ورود SSO (توکن محلی صادرشده توسط BFF). */
  storeSession(token: string, user: AuthUserDto): void {
    localStorage.setItem(TOKEN_KEY, token);
    localStorage.setItem(USER_KEY, JSON.stringify(user));
    this.user.set(user);
    this.isAuthenticated.set(true);
    this.clearScoped();
  }

  /** توکن محلی را می‌گیرد تا interceptor (مثلاً در me()) از آن استفاده کند. */
  adoptLocalToken(token: string): void {
    localStorage.setItem(TOKEN_KEY, token);
    this.isAuthenticated.set(true);
    this.clearScoped();
  }

  /** حذف توکن محلی بدون پاک‌کردن cache کاربر (برای مسیر خطای callback). */
  dropLocalToken(): void {
    localStorage.removeItem(TOKEN_KEY);
    this.isAuthenticated.set(false);
  }

  /** آدرس callback که BFF پس از موفقیت به آن ریدایرکت می‌کند (با hash-routing). */
  ssoCallbackPath(): string {
    return '/auth/callback';
  }

  /** ورود با حساب نهضت (otuh2): ناوبری کامل مرورگر به BFF بک‌اند. */
  ssoLogin(returnTo?: string): void {
    const target = returnTo || this.currentHashRoute() || '/dashboard';
    window.location.href = `${this.base}/api/auth/login?returnTo=${encodeURIComponent(target)}`;
  }

  /** آیا SSO روی این سرور پیکربندی شده؟ (برای نمایش/عدم نمایش دکمه) */
  ssoStatus(): Observable<{ enabled: boolean }> {
    return this.http.get<{ enabled: boolean }>(`${this.base}/api/auth/sso-status`).pipe(
      tap((s) => (this.ssoEnabledFlag = !!s.enabled)),
      catchError(() => of({ enabled: false }))
    );
  }

  /**
   * بستن نشست SSO نهضت (end-session). فقط با ناوبری top-level ممکن است، نه fetch/iframe؛
   * پس در یک پنجرهٔ کوچک باز می‌شود و بعد از اتمام، بسته می‌شود.
   * اگر SSO فعال نباشد کاری نمی‌کند. توکن محلی جداگانه در logout() پاک می‌شود.
   */
  endSsoSession(): void {
    if (!this.ssoEnabledFlag) return;
    const w = window.open(
      `${this.base}/api/auth/otuh2/logout`,
      'morabbi-sso-logout',
      'popup,width=64,height=64,left=0,top=0'
    );
    if (!w) return;
    setTimeout(() => {
      try {
        w.close();
      } catch {
        /* پنجرهٔ cross-origin؛ close همیشه مجاز است ولی خطا را نادیده می‌گیریم */
      }
    }, 4000);
  }

  /** مسیر فعلی داخل hash (با hash-location، pathname همیشه پایه است). */
  private currentHashRoute(): string {
    const hash = window.location.hash || '';
    const path = hash.replace(/^#/, '').split('?')[0];
    return path.startsWith('/') ? path : '';
  }

  login(phone: string, password: string): Observable<LoginResponse> {
    return this.http.post<LoginResponse>(`${this.base}/api/auth/local`, { phone, password }).pipe(
      tap((res) => {
        localStorage.setItem(TOKEN_KEY, res.token);
        localStorage.setItem(USER_KEY, JSON.stringify(res.user));
        this.user.set(res.user);
        this.isAuthenticated.set(true);
        this.clearScoped();
      })
    );
  }

  register(payload: RegisterPayload): Observable<{ message: string; user: AuthUserDto }> {
    return this.http.post<{ message: string; user: AuthUserDto }>(`${this.base}/api/auth/register`, payload);
  }

  me(): Observable<AuthUserDto> {
    return this.http.get<AuthUserDto>(`${this.base}/api/auth/me`);
  }

  /** تازه‌سازی نقش‌ها و شعبۀ کاربر از سرور (پس از تأیید نقش دوم یا ویرایش مدیر). */
  refreshUser(): Observable<AuthUserDto> {
    return this.http.get<AuthUserDto>(`${this.base}/api/auth/me`).pipe(
      tap((u) => {
        localStorage.setItem(USER_KEY, JSON.stringify(u));
        this.user.set(u);
      })
    );
  }

  changePassword(payload: ChangePasswordPayload): Observable<{ message: string }> {
    return this.http.post<{ message: string }>(`${this.base}/api/auth/change-password`, payload);
  }

  pendingApprovals(): Observable<AuthUserDto[]> {
    return this.http.get<AuthUserDto[]>(`${this.base}/api/auth/pending-approvals`);
  }

  /** فهرست کوتاه شعب برای فرم‌ها (نیاز به لاگین ندارد). */
  publicBranches(): Observable<{ id: number; name: string }[]> {
    return this.http.get<{ id: number; name: string }[]>(`${this.base}/api/branches/public`);
  }

  /** مسئولین شعبۀ کاربر جاری — برای کارت «ارتباط با مسؤول شعبه» (بازخورد #۲۰). */
  myBranchManagers(): Observable<BranchManagerInfo[]> {
    return this.http.get<BranchManagerInfo[]>(`${this.base}/api/users/me/branch-managers`);
  }

  approveUser(payload: ApproveUserPayload): Observable<AuthUserDto> {
    return this.http.post<AuthUserDto>(`${this.base}/api/auth/approve`, payload);
  }

  /** درخواست نقش دوم از سوی خود کاربر (منتظر تأیید مدیر). */
  requestSecondRole(payload: { role: string; branchId?: number | null; reason?: string | null }): Observable<{ message: string; user: AuthUserDto }> {
    return this.http.post<{ message: string; user: AuthUserDto }>(`${this.base}/api/auth/second-role`, payload);
  }

  /** تأیید/رد نقش دوم توسط مدیر. */
  reviewSecondRole(payload: { userId: number; approved: boolean; note?: string | null }): Observable<AuthUserDto> {
    return this.http.post<AuthUserDto>(`${this.base}/api/auth/second-role/review`, payload);
  }

  /** فهرست درخواست‌های نقش دوم در انتظار تأیید. */
  pendingSecondRoles(): Observable<AuthUserDto[]> {
    return this.http.get<AuthUserDto[]>(`${this.base}/api/users/pending-second-roles`);
  }

  /** مدیریت کاربران: فهرست، ویرایش، غیرفعال‌سازی، حذف. */
  adminListUsers(params: {
    search?: string;
    role?: string;
    branchId?: number | null;
    approvalStatus?: string;
    onlyMissingBranch?: boolean;
    includeInactive?: boolean;
    page?: number;
    pageSize?: number;
  }): Observable<UserListResult> {
    let http = new HttpParams();
    if (params.search) http = http.set('search', params.search);
    if (params.role) http = http.set('role', params.role);
    if (params.branchId != null) http = http.set('branchId', params.branchId.toString());
    if (params.approvalStatus) http = http.set('approvalStatus', params.approvalStatus);
    if (params.onlyMissingBranch) http = http.set('onlyMissingBranch', 'true');
    if (params.includeInactive === false) http = http.set('includeInactive', 'false');
    if (params.page) http = http.set('page', params.page.toString());
    if (params.pageSize) http = http.set('pageSize', params.pageSize.toString());
    return this.http.get<UserListResult>(`${this.base}/api/users`, { params: http });
  }

  adminUpdateUser(id: number, payload: UpdateUserPayload): Observable<UserListItem> {
    return this.http.put<UserListItem>(`${this.base}/api/users/${id}`, payload);
  }

  adminSetUserActive(id: number, active: boolean): Observable<UserListItem> {
    return this.http.patch<UserListItem>(`${this.base}/api/users/${id}/active`, { active });
  }

  adminSetSecondRole(id: number, payload: { role: string | null; status?: string | null }): Observable<UserListItem> {
    return this.http.patch<UserListItem>(`${this.base}/api/users/${id}/second-role`, payload);
  }

  /** همۀ نقش‌های یک کاربر با وضعیت (GET /api/users/{id}/roles). */
  adminListUserRoles(id: number): Observable<UserRolesResult> {
    return this.http.get<UserRolesResult>(`${this.base}/api/users/${id}/roles`);
  }

  /** اعطای نقش تکمیلی (POST /api/users/{id}/roles). */
  adminGrantRole(id: number, role: string, status?: string): Observable<UserRolesResult> {
    return this.http.post<UserRolesResult>(`${this.base}/api/users/${id}/roles`, { role, status: status ?? 'approved' });
  }

  /** عزلی نقش تکمیلی (DELETE /api/users/{id}/roles/{role}). */
  adminRevokeRole(id: number, role: string): Observable<UserRolesResult> {
    return this.http.delete<UserRolesResult>(`${this.base}/api/users/${id}/roles/${encodeURIComponent(role)}`);
  }

  /**
   * تغییر/حذف نقش درخواستیِ ثبت‌نام (PATCH /api/users/{id}/requested-role).
   * رشتهٔ خالی = حذف نقش درخواستی؛ فقط admin/manager.
   */
  adminSetRequestedRole(id: number, role: string | null): Observable<UserListItem> {
    return this.http.patch<UserListItem>(`${this.base}/api/users/${id}/requested-role`, { role: role ?? '' });
  }

  /** ماتریس رسمی نقش‌ها و دسترسی‌ها (GET /api/roles/matrix). */
  getRoleMatrix(): Observable<RoleMatrixResult> {
    return this.http.get<RoleMatrixResult>(`${this.base}/api/roles/matrix`);
  }

  adminDeleteUser(id: number): Observable<DeleteUserResult> {
    return this.http.delete<DeleteUserResult>(`${this.base}/api/users/${id}`);
  }

  // ===== بازخورد کاربران =====

  /** ثبت بازخورد؛ در صفحهٔ ورود (بدون لاگین) هم کار می‌کند. */
  submitFeedback(payload: CreateFeedbackPayload): Observable<FeedbackItem> {
    return this.http.post<FeedbackItem>(`${this.base}/api/feedback`, payload);
  }

  myFeedback(): Observable<FeedbackItem[]> {
    return this.http.get<FeedbackItem[]>(`${this.base}/api/feedback/mine`);
  }

  /** بازخوردهای در جریان برای رأی دادن (هویت فرستنده نمایش داده نمی‌شود). */
  communityFeedback(): Observable<FeedbackItem[]> {
    return this.http.get<FeedbackItem[]>(`${this.base}/api/feedback/community`);
  }

  voteFeedback(id: number): Observable<FeedbackVoteResult> {
    return this.http.post<FeedbackVoteResult>(`${this.base}/api/feedback/${id}/vote`, null);
  }

  /** ویرایش متن بازخورد توسط صاحب آن (تا زمانی که بسته نشده باشد). */
  editMyFeedback(id: number, message: string): Observable<FeedbackItem> {
    return this.http.patch<FeedbackItem>(`${this.base}/api/feedback/${id}/edit`, { message });
  }

  adminListFeedback(params: {
    status?: string;
    category?: string;
    search?: string;
    sort?: string;
    page?: number;
    pageSize?: number;
  }): Observable<FeedbackListResult> {
    let http = new HttpParams();
    if (params.status) http = http.set('status', params.status);
    if (params.category) http = http.set('category', params.category);
    if (params.search) http = http.set('search', params.search);
    if (params.sort) http = http.set('sort', params.sort);
    if (params.page) http = http.set('page', params.page.toString());
    if (params.pageSize) http = http.set('pageSize', params.pageSize.toString());
    return this.http.get<FeedbackListResult>(`${this.base}/api/feedback`, { params: http });
  }

  feedbackStats(): Observable<FeedbackStats> {
    return this.http.get<FeedbackStats>(`${this.base}/api/feedback/stats`);
  }

  adminUpdateFeedback(id: number, payload: UpdateFeedbackPayload): Observable<FeedbackItem> {
    return this.http.patch<FeedbackItem>(`${this.base}/api/feedback/${id}`, payload);
  }

  /** تعداد پاسخ‌های دیده‌نشدهٔ مدیر (نشان روی دکمهٔ بازخورد). */
  feedbackUnreadCount(): Observable<{ unread: number }> {
    return this.http.get<{ unread: number }>(`${this.base}/api/feedback/mine/unread-count`);
  }

  markFeedbackSeen(): Observable<{ marked: number }> {
    return this.http.post<{ marked: number }>(`${this.base}/api/feedback/mine/seen`, null);
  }

  /**
   * پیوست تصویر به بازخورد خودم (JSON/base64 با جداساز «-» هر ۶۴ کاراکتر).
   * ModSecurity پروداکشن Plesk وقتی بدنه شامل رشتهٔ پیوستهٔ base64 بلند باشد یا درخواست
   * multipart باشد، هدر Authorization را حذف می‌کند → ۴۰۱. درج «-» (خارج از الفبای
   * base64) رشته را می‌شکند و سرور قبل از decode همه را حذف می‌کند. (نکتۀ WAF: «!» و «.»
   * خودشان الگوی CRS می‌زنند و دوباره ۴۰۱ تولید می‌کنند — آزمایش ۲۰۲۶-۱۲-۲۹؛ «-» و «|» عبور می‌کنند.)
   */
  uploadFeedbackScreenshot(id: number, file: File): Observable<FeedbackItem> {
    return from(this.fileToBase64(file)).pipe(
      switchMap(base64 =>
        this.http.post<FeedbackItem>(`${this.base}/api/feedback/${id}/screenshot`, {
          fileName: file.name,
          contentBase64: base64.replace(/(.{64})/g, '$1-'),
        })),
    );
  }

  private fileToBase64(file: File): Promise<string> {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const dataUrl = reader.result as string;
        resolve(dataUrl.slice(dataUrl.indexOf(',') + 1));
      };
      reader.onerror = () => reject(reader.error);
      reader.readAsDataURL(file);
    });
  }

  /** دریافت تصویر پیوست به‌صورت blob (هدر احراز هویت لازم است، پس img مستقیم کار نمی‌کند). */
  feedbackScreenshotBlob(id: number): Observable<Blob> {
    return this.http.get(`${this.base}/api/feedback/${id}/screenshot`, { responseType: 'blob' });
  }

  /** خلاصهٔ هفتگی بازخورد (۷ روز اخیر + موارد باز پررأی). */
  feedbackDigest(): Observable<FeedbackDigest> {
    return this.http.get<FeedbackDigest>(`${this.base}/api/feedback/digest`);
  }

  /** ارسال خلاصهٔ هفتگی به مدیران/مسئولین. */
  sendFeedbackDigest(): Observable<FeedbackDigestSendResult> {
    return this.http.post<FeedbackDigestSendResult>(`${this.base}/api/feedback/digest/send`, null);
  }

  /** گزارش آماری تربیتی (هفتگی/دو هفتگی/ماهانه). */
  trainingReport(period: 'week' | 'biweek' | 'month' = 'week', branchId?: number): Observable<TrainingReportDigest> {
    let params = new HttpParams().set('period', period);
    if (branchId != null) params = params.set('branchId', branchId.toString());
    return this.http.get<TrainingReportDigest>(`${this.base}/api/training-report`, { params });
  }

  sendTrainingReport(period: 'week' | 'biweek' | 'month' = 'week'): Observable<TrainingReportSendResult> {
    const params = new HttpParams().set('period', period);
    return this.http.post<TrainingReportSendResult>(`${this.base}/api/training-report/send`, null, { params });
  }

  getDashboard(): Observable<DashboardData> {
    return this.http.get<DashboardData>(`${this.base}/api/dashboard`);
  }

  getBranchTeam(branchId?: number): Observable<BranchTeamSummary> {
    let params = new HttpParams();
    if (branchId != null) params = params.set('branchId', branchId.toString());
    return this.http.get<BranchTeamSummary>(`${this.base}/api/dashboard/branch-team`, { params });
  }

  getWeeklyKpis(branchId?: number): Observable<WeeklyKpis> {
    let params = new HttpParams();
    if (branchId != null) params = params.set('branchId', branchId.toString());
    return this.http.get<WeeklyKpis>(`${this.base}/api/dashboard/weekly-kpis`, { params });
  }

  getEvaluationMetrics(branchId?: number): Observable<EvaluationMetrics> {
    let params = new HttpParams();
    if (branchId != null) params = params.set('branchId', branchId.toString());
    return this.http.get<EvaluationMetrics>(`${this.base}/api/dashboard/evaluation-metrics`, { params });
  }

  getBranchComparison(): Observable<BranchComparison> {
    return this.http.get<BranchComparison>(`${this.base}/api/dashboard/branch-comparison`);
  }

  sendSmartReminders(branchId?: number): Observable<SmartReminderResult> {
    let params = new HttpParams();
    if (branchId != null) params = params.set('branchId', branchId.toString());
    return this.http.post<SmartReminderResult>(`${this.base}/api/dashboard/smart-reminders`, null, { params });
  }

  getStrategicOverview(): Observable<StrategicOverview> {
    return this.http.get<StrategicOverview>(`${this.base}/api/dashboard/strategic-overview`);
  }

  getPolicies(status?: string): Observable<PolicyListResult> {
    const params: Record<string, string> = status ? { status } : {};
    return this.http.get<PolicyListResult>(`${this.base}/api/policies`, { params });
  }

  getPolicy(id: number): Observable<PolicyItem> {
    return this.http.get<PolicyItem>(`${this.base}/api/policies/${id}`);
  }

  createPolicy(payload: CreatePolicyPayload): Observable<PolicyItem> {
    return this.http.post<PolicyItem>(`${this.base}/api/policies`, payload);
  }

  updatePolicy(id: number, payload: UpdatePolicyPayload): Observable<PolicyItem> {
    return this.http.patch<PolicyItem>(`${this.base}/api/policies/${id}`, payload);
  }

  deletePolicy(id: number): Observable<{ deleted: boolean }> {
    return this.http.delete<{ deleted: boolean }>(`${this.base}/api/policies/${id}`);
  }

  setPolicyProgress(id: number, branchId: number, percent: number, notes?: string): Observable<PolicyItem> {
    return this.http.put<PolicyItem>(`${this.base}/api/policies/${id}/progress`, { branchId, percent, notes });
  }

  getReports(branchId?: number): Observable<DailyReport[]> {
    let params = new HttpParams();
    if (branchId) params = params.set('branchId', branchId.toString());
    return this.http.get<DailyReport[]>(`${this.base}/api/reports`, { params });
  }

  getReport(id: number): Observable<DailyReport> {
    return this.http.get<DailyReport>(`${this.base}/api/reports/${id}`);
  }

  /** تاریخچۀ ویرایش‌های یک گزارش (جدیدترین اول) — نویسنده و مدیران می‌بینند */
  getReportRevisions(id: number): Observable<DocumentRevision[]> {
    return this.http.get<DocumentRevision[]>(`${this.base}/api/reports/${id}/revisions`);
  }

  /** تاریخچۀ ویرایش‌های یک طرح درس (جدیدترین اول) */
  getLessonPlanRevisions(id: number): Observable<DocumentRevision[]> {
    return this.http.get<DocumentRevision[]>(`${this.base}/api/lesson-plans/${id}/revisions`);
  }

  createReport(payload: CreateReportPayload): Observable<{ report: DailyReport }> {
    return this.http.post<{ report: DailyReport }>(`${this.base}/api/reports`, payload);
  }

  updateReport(id: number, payload: UpdateReportPayload): Observable<{ report: DailyReport }> {
    return this.http.put<{ report: DailyReport }>(`${this.base}/api/reports/${id}`, payload);
  }

  returnReport(id: number, comment: string | null): Observable<{ message: string }> {
    return this.http.post<{ message: string }>(`${this.base}/api/reports/${id}/return`, { comment });
  }

  getComments(targetType: string, targetId: number): Observable<Comment[]> {
    const params = new HttpParams().set('targetType', targetType).set('targetId', String(targetId));
    return this.http.get<Comment[]>(`${this.base}/api/comments`, { params });
  }

  addComment(payload: CreateCommentPayload): Observable<{ comment: Comment }> {
    return this.http.post<{ comment: Comment }>(`${this.base}/api/comments`, payload);
  }

  deleteComment(id: number): Observable<unknown> {
    return this.http.delete(`${this.base}/api/comments/${id}`);
  }

  // ---- Analytics ----
  getAnalytics(scope?: string, maktabId?: number): Observable<AnalyticsResult> {
    let p = new HttpParams();
    if (scope) p = p.set('scope', scope);
    if (maktabId) p = p.set('maktabId', maktabId.toString());
    return this.http.get<AnalyticsResult>(`${this.base}/api/analytics`, { params: p });
  }

  getAnalyticsCharts(): Observable<ChartsResult> {
    return this.http.get<ChartsResult>(`${this.base}/api/analytics/charts`);
  }

  getAnalyticsInstructors(branchId?: number, maktabId?: number): Observable<InstructorStat[]> {
    let p = new HttpParams();
    if (branchId) p = p.set('branchId', branchId.toString());
    if (maktabId) p = p.set('maktabId', maktabId.toString());
    return this.http.get<InstructorStat[]>(`${this.base}/api/analytics/instructors`, { params: p });
  }

  // ---- Reference books ----
  getRefBooks(search?: string, take = 100): Observable<RefBook[]> {
    let p = new HttpParams().set('take', take.toString());
    if (search) p = p.set('search', search);
    return this.http.get<RefBook[]>(`${this.base}/api/reference-books`, { params: p });
  }

  getRefBook(id: number): Observable<RefBook> {
    return this.http.get<RefBook>(`${this.base}/api/reference-books/${id}`);
  }

  searchRefBook(id: number, q: string, take = 10, page = 0): Observable<RefBookSearchResult> {
    const p = new HttpParams().set('q', q).set('take', take.toString()).set('page', page.toString());
    return this.http.get<RefBookSearchResult>(`${this.base}/api/reference-books/${id}/search`, { params: p });
  }

  refBookChunks(id: number, take = 20, page = 0): Observable<RefBookChunksResult> {
    const p = new HttpParams().set('take', take.toString()).set('page', page.toString());
    return this.http.get<RefBookChunksResult>(`${this.base}/api/reference-books/${id}/chunks`, { params: p });
  }

  // ---- PDF export (blob) ----
  downloadReportPdf(id: number): Observable<Blob> {
    return this.http.get(`${this.base}/api/reports/${id}/pdf`, { responseType: 'blob' })
      .pipe(this.blobError('دریافت PDF'));
  }

  downloadReportDocx(id: number): Observable<Blob> {
    return this.http.get(`${this.base}/api/reports/${id}/docx`, { responseType: 'blob' })
      .pipe(this.blobError('دریافت Word'));
  }

  downloadLessonPlanPdf(id: number): Observable<Blob> {
    return this.http.get(`${this.base}/api/lesson-plans/${id}/pdf`, { responseType: 'blob' })
      .pipe(this.blobError('دریافت PDF'));
  }

  /** گنجینۀ گزارش‌های الگو — برخلاف گنجینۀ طرح‌ها فقط مدیران می‌خوانند (نام متربی در گزارش است) */
  getReportModels(): Observable<DailyReport[]> {
    return this.http.get<DailyReport[]>(`${this.base}/api/reports/models`);
  }

  /** علامت «گزارش الگو» (فقط مدیران) */
  toggleReportModel(id: number, note: string | null): Observable<{ report: DailyReport; message: string }> {
    return this.http.put<{ report: DailyReport; message: string }>(`${this.base}/api/reports/${id}/model`, { note });
  }

  getLessonPlans(branchId?: number): Observable<LessonPlan[]> {
    let params = new HttpParams();
    if (branchId) params = params.set('branchId', branchId.toString());
    return this.http.get<LessonPlan[]>(`${this.base}/api/lesson-plans`, { params });
  }

  getLessonPlan(id: number): Observable<LessonPlan> {
    return this.http.get<LessonPlan>(`${this.base}/api/lesson-plans/${id}`);
  }

  createLessonPlan(payload: CreateLessonPlanPayload): Observable<{ lessonPlan: LessonPlan }> {
    return this.http.post<{ lessonPlan: LessonPlan }>(`${this.base}/api/lesson-plans`, payload);
  }

  updateLessonPlan(id: number, payload: UpdateLessonPlanPayload): Observable<{ lessonPlan: LessonPlan }> {
    return this.http.put<{ lessonPlan: LessonPlan }>(`${this.base}/api/lesson-plans/${id}`, payload);
  }

  returnLessonPlan(id: number, comment: string | null): Observable<{ message: string }> {
    return this.http.post<{ message: string }>(`${this.base}/api/lesson-plans/${id}/return`, { comment });
  }

  /** گنجینۀ طرح‌های الگو — برای همه نقش‌ها خواندنی */
  getPlanModels(): Observable<LessonPlan[]> {
    return this.http.get<LessonPlan[]>(`${this.base}/api/lesson-plans/models`);
  }

  /** علامت «طرح الگو» (فقط مدیران) */
  togglePlanModel(id: number, note: string | null): Observable<{ lessonPlan: LessonPlan; message: string }> {
    return this.http.put<{ lessonPlan: LessonPlan; message: string }>(
      `${this.base}/api/lesson-plans/${id}/model`,
      { note }
    );
  }

  getCriteria(type: 'REPORT' | 'LESSON_PLAN'): Observable<EvaluationCriteria[]> {
    return this.http.get<EvaluationCriteria[]>(`${this.base}/api/evaluation-criteria`, {
      params: new HttpParams().set('type', type)
    });
  }

  getEvaluations(targetType: string, targetId: number): Observable<{ evaluations: Evaluation[] }> {
    return this.http.get<{ evaluations: Evaluation[] }>(`${this.base}/api/evaluations`, {
      params: new HttpParams().set('targetType', targetType).set('targetId', targetId.toString())
    });
  }

  /** روند امتیازهای خودِ مربی (یک نقطه به ازای هر طرح/گزارش ارزیابی‌شده). */
  getMyEvaluationTrend(targetType?: string, take = 30): Observable<{ points: EvaluationTrendPoint[]; average: number | null }> {
    let params = new HttpParams().set('take', take.toString());
    if (targetType) params = params.set('targetType', targetType);
    return this.http.get<{ points: EvaluationTrendPoint[]; average: number | null }>(
      `${this.base}/api/evaluations/my-trend`,
      { params }
    );
  }

  createEvaluation(payload: CreateEvaluationPayload): Observable<{ evaluation: Evaluation }> {
    return this.http.post<{ evaluation: Evaluation }>(`${this.base}/api/evaluations`, payload);
  }

  updateEvaluation(id: number, payload: UpdateEvaluationPayload): Observable<{ evaluation: Evaluation }> {
    return this.http.put<{ evaluation: Evaluation }>(`${this.base}/api/evaluations/${id}`, payload);
  }

  getRecognitionBoard(branchId?: number): Observable<BoardEntry[]> {
    let params = new HttpParams();
    if (branchId) params = params.set('branchId', branchId.toString());
    return this.http.get<BoardEntry[]>(`${this.base}/api/recognition/board`, { params });
  }

  getRecognitions(userId?: number): Observable<Recognition[]> {
    let params = new HttpParams();
    if (userId) params = params.set('userId', userId.toString());
    return this.http.get<Recognition[]>(`${this.base}/api/recognition`, { params });
  }

  awardRecognition(payload: AwardRecognitionPayload): Observable<{ recognition: Recognition }> {
    return this.http.post<{ recognition: Recognition }>(`${this.base}/api/recognition`, payload);
  }

  getPoints(userId: number): Observable<PointTransaction[]> {
    return this.http.get<PointTransaction[]>(`${this.base}/api/points`, {
      params: new HttpParams().set('userId', userId.toString())
    });
  }

  getNotifications(): Observable<NotificationListResponse> {
    return this.http.get<NotificationListResponse>(`${this.base}/api/notifications`);
  }

  markAllNotificationsRead(): Observable<{ message: string }> {
    return this.http.post<{ message: string }>(`${this.base}/api/notifications/read-all`, null);
  }

  getMaktabs(): Observable<Maktab[]> {
    return this.http.get<Maktab[]>(`${this.base}/api/maktabs`);
  }

  createMaktab(payload: CreateMaktabPayload): Observable<Maktab> {
    return this.http.post<Maktab>(`${this.base}/api/maktabs`, payload);
  }

  updateMaktab(id: number, payload: UpdateMaktabPayload): Observable<Maktab> {
    return this.http.put<Maktab>(`${this.base}/api/maktabs/${id}`, payload);
  }

  deleteMaktab(id: number): Observable<void> {
    return this.http.delete<void>(`${this.base}/api/maktabs/${id}`);
  }

  getBranches(): Observable<Branch[]> {
    return this.http.get<Branch[]>(`${this.base}/api/branches`);
  }

  createBranch(payload: CreateBranchPayload): Observable<Branch> {
    return this.http.post<Branch>(`${this.base}/api/branches`, payload);
  }

  updateBranch(id: number, payload: UpdateBranchPayload): Observable<Branch> {
    return this.http.put<Branch>(`${this.base}/api/branches/${id}`, payload);
  }

  deleteBranch(id: number): Observable<void> {
    return this.http.delete<void>(`${this.base}/api/branches/${id}`);
  }

  // ===== Person =====
  /**
   * فهرست افراد بر اساس دامنۀ کاربر.
   * @param branchId فقط برای کادر مرکزی معنی دارد: null = همه، 0 = «بدون تخصیص»،
   * وگرنه همان شعبه. کادر شعبه‌ای فیلتر نمی‌شود (همیشه شعبه‌های خودش).
   */
  getPeople(branchId?: number | null): Observable<Person[]> {
    let params = new HttpParams();
    if (branchId !== undefined && branchId !== null) params = params.set('branchId', branchId.toString());
    return this.http.get<Person[]>(`${this.base}/api/people`, { params });
  }
  createPerson(payload: CreatePersonPayload): Observable<Person> {
    return this.http.post<Person>(`${this.base}/api/people`, payload);
  }
  updatePerson(id: number, payload: UpdatePersonPayload): Observable<Person> {
    return this.http.put<Person>(`${this.base}/api/people/${id}`, payload);
  }
  deletePerson(id: number): Observable<void> {
    return this.http.delete<void>(`${this.base}/api/people/${id}`);
  }

  // ===== Attendance =====
  getAttendance(date?: string): Observable<Attendance[]> {
    let params = new HttpParams();
    if (date) params = params.set('date', date);
    return this.http.get<Attendance[]>(`${this.base}/api/attendance`, { params });
  }
  setAttendance(payload: SetAttendancePayload): Observable<Attendance> {
    return this.http.post<Attendance>(`${this.base}/api/attendance`, payload);
  }
  getAttendanceHistory(personId?: number, days = 7): Observable<Attendance[]> {
    let params = new HttpParams().set('days', days.toString());
    if (personId) params = params.set('personId', personId.toString());
    return this.http.get<Attendance[]>(`${this.base}/api/attendance/history`, { params });
  }

  // ===== Session =====
  getSessions(): Observable<MorabbiSession[]> {
    return this.http.get<MorabbiSession[]>(`${this.base}/api/sessions`);
  }
  createSession(payload: CreateSessionPayload): Observable<MorabbiSession> {
    return this.http.post<MorabbiSession>(`${this.base}/api/sessions`, payload);
  }
  updateSession(id: number, payload: UpdateSessionPayload): Observable<MorabbiSession> {
    return this.http.put<MorabbiSession>(`${this.base}/api/sessions/${id}`, payload);
  }
  deleteSession(id: number): Observable<void> {
    return this.http.delete<void>(`${this.base}/api/sessions/${id}`);
  }

  // ===== Task =====
  getTasks(): Observable<MorabbiTask[]> {
    return this.http.get<MorabbiTask[]>(`${this.base}/api/tasks`);
  }
  createTask(payload: CreateTaskPayload): Observable<MorabbiTask> {
    return this.http.post<MorabbiTask>(`${this.base}/api/tasks`, payload);
  }
  toggleTask(id: number, done: boolean): Observable<MorabbiTask> {
    return this.http.put<MorabbiTask>(`${this.base}/api/tasks/${id}`, { done } as UpdateTaskPayload);
  }
  deleteTask(id: number): Observable<void> {
    return this.http.delete<void>(`${this.base}/api/tasks/${id}`);
  }

  // ===== DailyTracker =====
  getTracker(days = 7): Observable<DailyTracker[]> {
    return this.http.get<DailyTracker[]>(`${this.base}/api/daily-trackers`, {
      params: new HttpParams().set('days', days.toString())
    });
  }
  upsertTracker(payload: UpsertTrackerPayload): Observable<DailyTracker> {
    return this.http.post<DailyTracker>(`${this.base}/api/daily-trackers`, payload);
  }

  // ===== Methodology =====
  getMethodologies(): Observable<Methodology[]> {
    return this.http.get<Methodology[]>(`${this.base}/api/methodologies`);
  }
  createMethodology(payload: CreateMethodologyPayload): Observable<Methodology> {
    return this.http.post<Methodology>(`${this.base}/api/methodologies`, payload);
  }
  updateMethodology(id: number, payload: UpdateMethodologyPayload): Observable<Methodology> {
    return this.http.put<Methodology>(`${this.base}/api/methodologies/${id}`, payload);
  }
  deleteMethodology(id: number): Observable<void> {
    return this.http.delete<void>(`${this.base}/api/methodologies/${id}`);
  }

  // ===== QuranVerse =====
  getQuranVerse(id: number): Observable<QuranVerse | null> {
    return this.http.get<QuranVerse | null>(`${this.base}/api/quran-verses/${id}`);
  }
  getQuranVerses(): Observable<QuranVerse[]> {
    return this.http.get<QuranVerse[]>(`${this.base}/api/quran-verses`);
  }
  searchQuranVerses(q: string, take = 50): Observable<SearchResults<QuranVerse>> {
    return this.http.get<SearchResults<QuranVerse>>(`${this.base}/api/quran-verses/search`, {
      params: { q, take: String(take) }
    });
  }
  createQuranVerse(payload: CreateQuranVersePayload): Observable<QuranVerse> {
    return this.http.post<QuranVerse>(`${this.base}/api/quran-verses`, payload);
  }
  updateQuranVerse(id: number, payload: UpdateQuranVersePayload): Observable<QuranVerse> {
    return this.http.put<QuranVerse>(`${this.base}/api/quran-verses/${id}`, payload);
  }
  deleteQuranVerse(id: number): Observable<void> {
    return this.http.delete<void>(`${this.base}/api/quran-verses/${id}`);
  }

  // ===== Hadith =====
  getHadith(id: number): Observable<MorabbiHadith | null> {
    return this.http.get<MorabbiHadith | null>(`${this.base}/api/hadiths/${id}`);
  }
  getHadiths(): Observable<MorabbiHadith[]> {
    return this.http.get<MorabbiHadith[]>(`${this.base}/api/hadiths`);
  }
  searchHadiths(q: string, includeText = false, take = 30): Observable<SearchResults<MorabbiHadith>> {
    return this.http.get<SearchResults<MorabbiHadith>>(`${this.base}/api/hadiths/search`, {
      params: { q, includeText: String(includeText), take: String(take) }
    });
  }
  createHadith(payload: CreateHadithPayload): Observable<MorabbiHadith> {
    return this.http.post<MorabbiHadith>(`${this.base}/api/hadiths`, payload);
  }
  updateHadith(id: number, payload: UpdateHadithPayload): Observable<MorabbiHadith> {
    return this.http.put<MorabbiHadith>(`${this.base}/api/hadiths/${id}`, payload);
  }
  deleteHadith(id: number): Observable<void> {
    return this.http.delete<void>(`${this.base}/api/hadiths/${id}`);
  }

  // ===== AI =====
  globalSearch(q: string, perType = 5): Observable<GlobalSearchResult> {
    return this.http.get<GlobalSearchResult>(`${this.base}/api/search`, {
      params: { q, perType: String(perType) }
    });
  }

  /** تبدیل بدنهٔ خطای Blob به پیام خوانا — با responseType=blob، بدنۀ 401/403/500 هم
   *  Blob است و پیام واقعی گم می‌شد (بازخورد #38: فقط «خطا در خروجی CSV» دیده می‌شد). */
  private blobError(action: string): OperatorFunction<Blob, Blob> {
    return (source) => source.pipe(
      catchError((err: unknown): Observable<never> => {
        const e = err as { status?: number; error?: Blob };
        if (!(e.error instanceof Blob)) return throwError(() => err);
        return from(e.error.text()).pipe(
          switchMap((text): Observable<never> => {
            let message = '';
            try {
              message = String((JSON.parse(text) as { message?: string }).message ?? '');
            } catch {
              /* بدنهٔ غیر JSON (مثلاً صفحهٔ خطای WAF) */
            }
            const friendly =
              e.status === 401 ? 'نشست شما تمام شده؛ دوباره وارد شوید.' :
              e.status === 403 ? 'دسترسی به این خروجی برای نقش شما مجاز نیست.' :
              message || `خطای ${e.status ?? 'شبکه'} در ${action}`;
            return throwError(() => ({ status: e.status, message: friendly }));
          })
        );
      })
    );
  }

  exportCsv(type: string, fileName: string): Observable<Blob> {
    const options: { params: { type: string }; responseType: 'blob' } = { params: { type }, responseType: 'blob' };
    return this.http.get(`${this.base}/api/export`, options).pipe(
      this.blobError('دریافت خروجی CSV'),
      tap((blob) => {
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = fileName;
        document.body.appendChild(a);
        a.click();
        a.remove();
        window.URL.revokeObjectURL(url);
      })
    );
  }

  aiStatus(): Observable<{ configured: boolean }> {
    return this.http.get<{ configured: boolean }>(`${this.base}/api/ai/status`);
  }

  aiEvaluate(targetType: string, targetId: number): Observable<AiEvaluateResult> {
    return this.http.post<AiEvaluateResult>(`${this.base}/api/ai/evaluate`, { targetType, targetId });
  }

  aiAssistant(message: string, context?: string | null): Observable<AiAssistantResult> {
    return this.http.post<AiAssistantResult>(`${this.base}/api/ai/assistant`, { message, context });
  }

  aiLessonPlan(subject: string, grade?: string | null, sessionCount?: number): Observable<AiLessonPlanResult> {
    return this.http.post<AiLessonPlanResult>(`${this.base}/api/ai/lesson-plan`, {
      subject,
      grade: grade ?? null,
      sessionCount: sessionCount ?? 1
    });
  }

  /** ترنسکرایب صوت با مدل AI سرور (POST multipart). */
  aiTranscribe(file: File): Observable<AiTranscribeResult> {
    const form = new FormData();
    form.append('file', file, file.name);
    return this.http.post<AiTranscribeResult>(`${this.base}/api/ai/transcribe`, form);
  }

  /** OCR تصویر دست‌نویس/مدرک با مدل AI سرور (POST multipart). */
  aiOcr(file: File): Observable<AiOcrResult> {
    const form = new FormData();
    form.append('file', file, file.name);
    return this.http.post<AiOcrResult>(`${this.base}/api/ai/ocr`, form);
  }

  // ===== صف تبدیل صوت به متن (مدل C: worker محلی کاربر، بدون سرور همیشه‌روشن) =====
  /** فایل صوتی در صف سرور می‌کَنَد تا worker محلی (nehzat-asr) آن را پردازش کند. */
  aiTranscribeQueue(file: File): Observable<{ id: string; status: string }> {
    const form = new FormData();
    form.append('file', file, file.name);
    return this.http.post<{ id: string; status: string }>(`${this.base}/api/ai/transcribe-queue`, form);
  }

  /** وضعیت/نتیچۀ یک نمونهٔ صف (202 = هنوز در صف). */
  aiTranscribeResult(id: string): Observable<{ status: string; text?: string; message?: string }> {
    return this.http.get<{ status: string; text?: string; message?: string }>(
      `${this.base}/api/ai/transcribe-result/${id}`
    );
  }

  // ===== تمرین صوتی (Whisper محلی) =====
  getTrainingSamples(limit = 50): Observable<TrainingSample[]> {
    return this.http.get<TrainingSample[]>(`${this.base}/api/training/samples`, {
      params: new HttpParams().set('limit', limit.toString())
    });
  }

  trainingLocalTranscribe(file: File, language = 'fa'): Observable<{ text: string }> {
    const form = new FormData();
    form.append('file', file, file.name);
    form.append('language', language);
    return this.http.post<{ text: string }>(`${this.base}/api/training/local-transcribe`, form);
  }

  trainingSaveSample(file: File, text: string): Observable<{ id: string; audioPath: string }> {
    const form = new FormData();
    form.append('file', file, file.name);
    form.append('text', text);
    return this.http.post<{ id: string; audioPath: string }>(`${this.base}/api/training/samples`, form);
  }

  // ===== خلاصهٔ ارزیابی =====
  getEvaluationSummary(targetType: string, targetId: number): Observable<EvaluationSummary> {
    return this.http.get<EvaluationSummary>(`${this.base}/api/evaluations/summary`, {
      params: new HttpParams().set('targetType', targetType).set('targetId', targetId.toString())
    });
  }

  createCriterion(payload: {
    type: string;
    title: string;
    description?: string | null;
    weight?: number;
    rubricLevels?: string | null;
  }): Observable<EvaluationCriteria> {
    return this.http.post<EvaluationCriteria>(`${this.base}/api/evaluation-criteria`, payload);
  }

  updateCriterion(
    id: number,
    payload: { title?: string | null; description?: string | null; weight?: number; rubricLevels?: string | null; active?: boolean }
  ): Observable<EvaluationCriteria> {
    return this.http.put<EvaluationCriteria>(`${this.base}/api/evaluation-criteria/${id}`, payload);
  }

  deleteCriterion(id: number): Observable<void> {
    return this.http.delete<void>(`${this.base}/api/evaluation-criteria/${id}`);
  }

  /** PDF گزارش‌های یک ماه (فقط نقش‌های مدیریتی). */
  downloadMonthlyPdf(year: number, month: number): Observable<Blob> {
    const p = new HttpParams().set('year', year.toString()).set('month', month.toString());
    return this.http.get(`${this.base}/api/reports/monthly-pdf`, { params: p, responseType: 'blob' })
      .pipe(this.blobError('دریافت PDF ماهانه'));
  }

  // ===== Book =====
  getBooks(q?: string, loop?: string): Observable<BookSummary[]> {
    let params = new HttpParams();
    if (q) params = params.set('q', q);
    if (loop) params = params.set('loop', loop);
    return this.http.get<BookSummary[]>(`${this.base}/api/books`, { params });
  }

  getBook(id: number): Observable<BookDetail> {
    return this.http.get<BookDetail>(`${this.base}/api/books/${id}`);
  }

  createBook(payload: CreateBookPayload): Observable<BookDetail> {
    return this.http.post<BookDetail>(`${this.base}/api/books`, payload);
  }

  updateBook(id: number, payload: UpdateBookPayload): Observable<BookDetail> {
    return this.http.put<BookDetail>(`${this.base}/api/books/${id}`, payload);
  }

  deleteBook(id: number): Observable<{ ok: boolean }> {
    return this.http.delete<{ ok: boolean }>(`${this.base}/api/books/${id}`);
  }

  setUserLoop(userId: number, loop: string): Observable<{ ok: boolean }> {
    return this.http.put<{ ok: boolean }>(`${this.base}/api/books/users/${userId}/loop`, { loop });
  }

  getUsers(): Observable<AuthUserDto[]> {
    return this.http.get<AuthUserDto[]>(`${this.base}/api/books/users`);
  }

  // ===== آکادمی مربی =====
  academyCourses(): Observable<AcademyCourseSummary[]> {
    return this.http.get<AcademyCourseSummary[]>(`${this.base}/api/academy/courses`);
  }

  academyCourse(id: number): Observable<AcademyCourseDetail> {
    return this.http.get<AcademyCourseDetail>(`${this.base}/api/academy/courses/${id}`);
  }

  myAcademy(): Observable<MyAcademyResult | null> {
    return this.http.get<MyAcademyResult | null>(`${this.base}/api/academy/me`);
  }

  /** اتصال تمرین (طرح درس/گزارش موجود) به هفتهٔ دوره. */
  academySubmit(lessonId: number, payload: { targetType: string; targetId: number }): Observable<{ submission: unknown; message: string }> {
    return this.http.post<{ submission: unknown; message: string }>(`${this.base}/api/academy/lessons/${lessonId}/submit`, payload);
  }

  academyPendingSubmissions(branchId?: number): Observable<AcademyPendingSubmission[]> {
    let params = new HttpParams();
    if (branchId != null) params = params.set('branchId', branchId.toString());
    return this.http.get<AcademyPendingSubmission[]>(`${this.base}/api/academy/manage/submissions`, { params });
  }

  academyReview(id: number, payload: { decision: string; score?: number | null; note?: string | null }): Observable<{ submission: unknown; message: string }> {
    return this.http.post<{ submission: unknown; message: string }>(`${this.base}/api/academy/submissions/${id}/review`, payload);
  }

  academyEnrollments(params: { branchId?: number; courseId?: number; status?: string } = {}): Observable<AcademyEnrollmentRow[]> {
    let http = new HttpParams();
    if (params.branchId != null) http = http.set('branchId', params.branchId.toString());
    if (params.courseId != null) http = http.set('courseId', params.courseId.toString());
    if (params.status) http = http.set('status', params.status);
    return this.http.get<AcademyEnrollmentRow[]>(`${this.base}/api/academy/manage/enrollments`, { params: http });
  }

  createAcademyCourse(payload: {
    title: string;
    description?: string | null;
    courseLevel: number;
    passScore?: number | null;
    startsAt?: string | null;
    bonusNote?: string | null;
  }): Observable<{ course: { id: number } }> {
    return this.http.post<{ course: { id: number } }>(`${this.base}/api/academy/courses`, payload);
  }

  updateAcademyCourse(id: number, payload: Record<string, unknown>): Observable<{ course: unknown }> {
    return this.http.put<{ course: unknown }>(`${this.base}/api/academy/courses/${id}`, payload);
  }

  addAcademyLesson(courseId: number, payload: {
    weekNo: number;
    title: string;
    contentMd?: string | null;
    exerciseType?: string;
    taskNote?: string | null;
  }): Observable<{ lesson: unknown }> {
    return this.http.post<{ lesson: unknown }>(`${this.base}/api/academy/courses/${courseId}/lessons`, payload);
  }

  academyEnroll(payload: { courseId: number; userIds: number[]; branchId?: number | null }): Observable<{ created: unknown[]; message: string }> {
    return this.http.post<{ created: unknown[]; message: string }>(`${this.base}/api/academy/enroll`, payload);
  }

  academyCertify(enrollmentId: number): Observable<{ certification: AcademyCertification; message: string }> {
    return this.http.post<{ certification: AcademyCertification; message: string }>(
      `${this.base}/api/academy/enrollments/${enrollmentId}/certify`,
      null
    );
  }

  academySetLevel(userId: number, level: string): Observable<{ id: number; name: string; coachLevel: string }> {
    return this.http.patch<{ id: number; name: string; coachLevel: string }>(`${this.base}/api/academy/users/${userId}/level`, { level });
  }

  // ===== تقویم و مناسبت‌ها (فاز ۱) =====
  /** فهرست مناسبت‌ها (دینی/ملی/بین‌المللی) — تاریخ‌های هجری/جلالی/میلادی روی سمت کلاینت تبدیل می‌شوند. */
  getCalendarOccasions(category?: string): Observable<CalendarOccasion[]> {
    const p = category ? new HttpParams().set('category', category) : undefined;
    return this.http.get<CalendarOccasion[]>(`${this.base}/api/calendar/occasions`, { params: p });
  }

  /** رویدادهای بازهٔ ISO (yyyy-MM-dd) — با دامنۀ شعبه‌ایِ کاربر. */
  getCalendarEvents(from?: string, to?: string): Observable<CalendarEvent[]> {
    let params = new HttpParams();
    if (from) params = params.set('from', from);
    if (to) params = params.set('to', to);
    return this.http.get<CalendarEvent[]>(`${this.base}/api/calendar/events`, { params });
  }

  getCalendarEvent(id: number): Observable<CalendarEvent> {
    return this.http.get<CalendarEvent>(`${this.base}/api/calendar/events/${id}`);
  }

  /** صف تأیید: رویدادهای proposed (فقط مدیران/مسئولین). */
  getProposedCalendarEvents(): Observable<CalendarEvent[]> {
    return this.http.get<CalendarEvent[]>(`${this.base}/api/calendar/events`, {
      params: new HttpParams().set('proposedOnly', 'true')
    });
  }

  createCalendarEvent(payload: CreateCalendarEventPayload): Observable<CalendarEvent> {
    return this.http.post<CalendarEvent>(`${this.base}/api/calendar/events`, payload);
  }

  updateCalendarEvent(id: number, payload: UpdateCalendarEventPayload): Observable<CalendarEvent> {
    return this.http.patch<CalendarEvent>(`${this.base}/api/calendar/events/${id}`, payload);
  }

  deleteCalendarEvent(id: number): Observable<void> {
    return this.http.delete<void>(`${this.base}/api/calendar/events/${id}`);
  }

  approveCalendarEvent(id: number): Observable<CalendarEvent> {
    return this.http.post<CalendarEvent>(`${this.base}/api/calendar/events/${id}/approve`, {});
  }

  rejectCalendarEvent(id: number): Observable<CalendarEvent> {
    return this.http.post<CalendarEvent>(`${this.base}/api/calendar/events/${id}/reject`, {});
  }

  logout(): void {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
    this.clearScoped();
    this.user.set(null);
    this.isAuthenticated.set(false);
  }

  // Clears the local session and ends the OAuth2 session as well, otherwise
  // the SSO provider would silently log the user back in.
  ssoLogout(): void {
    this.logout();
    window.location.href = `${this.base}/api/auth/otuh2/logout`;
  }

  hasRole(...roles: string[]): boolean {
    const u = this.user();
    if (!u) return false;
    // نشست سوییچ‌شده: فقط همان نقشِ فعالِ انتخابی (محدودیت واقعی، نه فقط نمایشی).
    const scoped = this.scopedRole();
    if (scoped) {
      return roles.some((r) => r.toLowerCase() === scoped.toLowerCase());
    }
    const active = new Set<string>();
    const list = u.allRoles && u.allRoles.length > 0 ? u.allRoles : [u.role];
    for (const r of list) active.add(r.toLowerCase());
    if (u.secondRole && u.secondRoleStatus === 'approved') active.add(u.secondRole.toLowerCase());
    return roles.some((r) => active.has(r.toLowerCase()));
  }

  isStaff(): boolean {
    return this.hasRole(
      'admin',
      'manager',
      'branch_manager',
      'branch_exec_manager',
      'evaluator',
      'brothers_skills_supervisor',
      'sisters_skills_supervisor',
      'quran_officer',
      'quran_officer_brothers',
      'quran_officer_sisters'
    );
  }

  canEvaluate(): boolean {
    // «خط تربیتی» (هم‌قرارداد RoleNames/RolePermissions بکند): ارزیابی + چک‌لیست ۱+۱
    // فقط ارزیاب/مسئول آموزش/ستاد؛ مسئول شعبه «خط اداری» را دارد (canApprove).
    return this.hasRole('evaluator', 'manager', 'admin');
  }

  isAdminManager(): boolean {
    return this.hasRole('admin', 'manager');
  }

  /**
   * نقش‌های «سراسری» — قلمروی کل سامانه است و به شعبه متصل نیستند
   * (همان RoleNames.GlobalScope در بکند). این کادر در صفحۀ «افراد» می‌تواند
   * بین شعبه‌ها فیلتر کند و به متربیان شعبه تخصیص دهد.
   */
  isGlobalScope(): boolean {
    return this.hasRole(
      'admin',
      'manager',
      'quran_officer',
      'quran_officer_brothers',
      'quran_officer_sisters'
    );
  }

  canApprove(): boolean {
    return this.hasRole('admin', 'manager', 'branch_manager', 'branch_exec_manager');
  }

  private restoreUser(): AuthUserDto | null {
    try {
      const raw = localStorage.getItem(USER_KEY);
      return raw ? (JSON.parse(raw) as AuthUserDto) : null;
    } catch {
      return null;
    }
  }
}
