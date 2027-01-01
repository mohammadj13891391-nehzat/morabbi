/** یک ردیف نقش در نمایش چندنقشی (UserRoleItemDto در بکند). */
export interface UserRoleItem {
  role: string;
  status: string; // approved | pending | rejected
  requestedAt?: string | null;
  approvedAt?: string | null;
}

export interface AuthUserDto {
  id: number;
  name: string;
  phone: string;
  nationalId: string | null;
  role: string;
  trainingLoop: string | null;
  branchId: number | null;
  maktabId: number | null;
  approvalStatus: string;
  totalPoints: number;
  recognitionsCount: number;
  /** نقش دوم درخواست‌شده (possible pending | approved | rejected) */
  secondRole?: string | null;
  secondRoleStatus?: string | null;
  /** نقشی که کاربر در زمان ثبت‌نام درخواست کرده و مدیر تأیید/رد کرده است */
  requestedRole?: string | null;
  branchName?: string | null;
  /** همۀ نقش‌های فعال (تأییدشده) کاربر — از توکن/دیتابیس. */
  allRoles?: string[];
  /** نقش‌های کاربر با وضعیت (اصلی + تکمیلی) — منبع چип‌ها و انتخابگر سوییچ. */
  roleItems?: UserRoleItem[];
  /** نقش‌هایی که کاربر می‌تواند بدون خروج به آن‌ها سوییچ کند. */
  switchableRoles?: string[];
  /** جنسیت: male | female | null — برای عنوان «آقای/خانم». */
  gender?: string | null;
  /** شعبه‌های مؤثر کاربر (اصلی + اضافی) — برای نقش‌های سراسری خالی. */
  branchIds?: number[];
  /** false = حساب SSO بدون رمز محلی؛ فرم «تغییر رمز» پنهان می‌شود (بازخورد #50). */
  hasLocalPassword?: boolean;
}

export interface LoginResponse {
  token: string;
  user: AuthUserDto;
}

/** مسئول/مدیر اجرایی یک شعبه — پاسخ /api/users/me/branch-managers (بازخورد #۲۰). */
export interface BranchManagerInfo {
  id: number;
  name: string;
  phone: string;
  role: string;
}

/** رکورد فهرست «مدیریت کاربران» (UserListItemDto در بکند). */
export interface UserListItem {
  id: number;
  name: string;
  phone: string;
  nationalId: string | null;
  role: string;
  secondRole: string | null;
  secondRoleStatus: string | null;
  requestedRole: string | null;
  branchId: number | null;
  branchName: string | null;
  trainingLoop: string | null;
  approvalStatus: string;
  active: boolean;
  createdAt: string;
  secondRoleRequestedAt: string | null;
  /** همۀ نقش‌ها با وضعیت (نقش اصلی + تکمیلی‌ها) — منبع چип‌های UI. */
  roleItems?: UserRoleItem[];
  /** نقش‌های فعال (تأییدشده) — برای «سوییچ» و فیلتر. */
  activeRoleList?: string[];
  /** جنسیت: male | female | null. */
  gender?: string | null;
  /** شعبه‌های مؤثر کاربر (اصلی + اضافی). برای نقش‌های سراسری خالی است. */
  branchIds?: number[];
  /** نام قابل نمایش با لحاظ حریم خصوصی. */
  displayName?: string | null;
}

/** ستون نقش در ماتریس دسترسی (GET /api/roles/matrix). */
export interface RoleMatrixColumn {
  value: string;
  label: string;
  needsBranch: boolean;
  scope: string;
}

/** یک توانایی در ماتریس دسترسی. */
export interface RoleMatrixCapability {
  key: string;
  label: string;
  description: string;
  roles: string[];
}

/** پاسخ ماتریس رسمی نقش‌ها و دسترسی‌ها. */
export interface RoleMatrixResult {
  roles: RoleMatrixColumn[];
  capabilities: RoleMatrixCapability[];
  myRoles: string[];
  mine: string[];
}

/** وضعیت نقش‌های یک کاربر پس از اعمال تغییر (UserRolesResult در بکند). */
export interface UserRolesResult {
  roles: UserRoleItem[];
  activeRoles: string[];
  message: string;
}

export interface UserListResult {
  items: UserListItem[];
  total: number;
  pendingCount: number;
  missingBranchCount: number;
  inactiveCount: number;
  pendingSecondRoleCount: number;
}

export interface UpdateUserPayload {
  name?: string;
  role?: string;
  secondRole?: string | null;
  secondRoleStatus?: string | null;
  branchId?: number | null;
  maktabId?: number | null;
  trainingLoop?: string | null;
  active?: boolean;
  approvalStatus?: string;
  /** جنسیت: male | female | '' = حذف. */
  gender?: string | null;
  /**
   * مجموعۀ کاملِ شعبه‌های کاربر (شعبهٔ اصلی = اولین مورد).
   * null/غیاب = دست‌نخورده. برای نقش‌های سراسری نادیده گرفته می‌شود.
   */
  branchIds?: number[] | null;
}

export interface DeleteUserResult {
  deleted: boolean;
  blocked: boolean;
  blockingRecords: number;
  message: string;
}

/** بازخورد کاربران (FeedbackItemDto در بکند). */
export interface FeedbackItem {
  id: number;
  userId: number | null;
  userName: string | null;
  userPhone: string | null;
  userRole: string | null;
  pageUrl: string | null;
  contact: string | null;
  category: string;
  message: string;
  status: string;
  priority: string;
  adminNote: string | null;
  isHelpful: boolean;
  hasScreenshot: boolean;
  votesCount: number;
  votedByMe: boolean;
  isMine: boolean;
  createdAt: string;
  updatedAt: string | null;
  resolvedAt: string | null;
  resolvedBy: string | null;
}

export interface FeedbackListResult {
  items: FeedbackItem[];
  total: number;
  newCount: number;
  inReviewCount: number;
  plannedCount: number;
  resolvedCount: number;
  rejectedCount: number;
}

export interface FeedbackStats {
  total: number;
  open: number;
  resolvedThisMonth: number;
  averageResolutionDays: number;
  resolutionRate: number;
  byCategory: { category: string; total: number; open: number }[];
  lastSixMonths: { month: string; received: number; resolved: number }[];
}

export interface CreateFeedbackPayload {
  message: string;
  category?: string;
  pageUrl?: string | null;
  contact?: string | null;
}

export interface UpdateFeedbackPayload {
  status?: string;
  priority?: string;
  adminNote?: string | null;
  isHelpful?: boolean;
}

export interface FeedbackVoteResult {
  feedbackId: number;
  votesCount: number;
  voted: boolean;
}

export interface FeedbackDigest {
  since: string;
  newCount: number;
  resolvedCount: number;
  openCount: number;
  votesCount: number;
  topOpen: FeedbackItem[];
  byCategory: { category: string; total: number; open: number }[];
  lastSentAt: string | null;
}

export interface FeedbackDigestSendResult {
  sent: boolean;
  recipients: number;
  message: string;
  sentAt: string | null;
}

export interface TrainingReportDigest {
  period: 'week' | 'biweek' | 'month' | string;
  periodLabel: string;
  from: string;
  to: string;
  scopeLabel: string;
  branchId: number | null;
  branchName: string | null;
  reportsCount: number;
  reportsSubmittedCount: number;
  activeCoachesCount: number;
  lessonPlansCount: number;
  lessonPlansApprovedCount: number;
  sessionsHeldCount: number;
  attendancePresentCount: number;
  attendanceTotalCount: number;
  attendanceRate: number;
  evaluationsCount: number;
  averageEvaluationScore: number | null;
  recognitionsCount: number;
  generatedAt: string;
  lastSentAt: string | null;
}

export interface TrainingReportSendResult {
  sent: boolean;
  recipients: number;
  message: string;
  sentAt: string | null;
}

export interface AiEvaluateResult {
  suggestedPercent: number | null;
  suggestedComment: string | null;
  suggestedScores: Record<string, number | string> | null;
  suggestions: string[];
}

export interface AiAssistantResult {
  response: string;
  quranSources: string[];
  hadithSources: string[];
}

export interface AiLessonPlanResult {
  plan: Record<string, unknown> | null;
  quranSources: string[];
  hadithSources: string[];
}

export interface CommentAuthor {
  id: number;
  name: string;
}

export interface Comment {
  id: number;
  targetType: string;
  targetId: number;
  authorId: number;
  author: CommentAuthor | null;
  body: string;
  anchor: string | null;
  parentId: number | null;
  createdAt: string;
}

export interface CreateCommentPayload {
  targetType: string;
  targetId: number;
  body: string;
  anchor?: string | null;
  parentId?: number | null;
}

// ---- Analytics (backend AnalyticsDtos.cs) ----
export interface CriterionAnalysis {
  criterionId: number;
  title: string;
  type: string;
  weight: number;
  averagePercent: number;
  evaluatedCount: number;
  isWeakness: boolean;
}
export interface AnalyticsResult {
  scope: string;
  totalEvaluations: number;
  criteriaAnalysis: CriterionAnalysis[];
  weaknesses: CriterionAnalysis[];
  message: string | null;
}
export interface MonthPoint {
  month: string;
  year: number;
  total: number;
  approved: number;
  pending: number;
  returned: number;
}
export interface StatusDistribution {
  draft: number;
  submitted: number;
  underReview: number;
  approved: number;
  returned: number;
}
export interface MaktabComparison {
  id: number;
  name: string;
  reportCount: number;
  planCount: number;
}
export interface TopPerformer {
  id: number;
  name: string;
  role: string;
  branchName: string | null;
  totalPoints: number;
  recognitionsCount: number;
}
export interface ChartsResult {
  monthlyTrend: MonthPoint[];
  statusDistribution: StatusDistribution;
  maktabComparison: MaktabComparison[];
  topPerformers: TopPerformer[];
}
export interface InstructorStat {
  id: number;
  name: string;
  branchName: string | null;
  totalReports: number;
  approvedReports: number;
  totalPlans: number;
  approvedPlans: number;
  averageEvaluationPercent: number | null;
  totalPoints: number;
  recognitionsCount: number;
}

// ---- Reference books (backend RefBook + ReferenceBooksController) ----
export interface RefBook {
  id: number;
  externalRef: string;
  title: string;
  author: string | null;
  category: string | null;
  source: string | null;
  textPath: string | null;
  chunkCount: number;
  volume: string | null;
  createdAt: string;
  updatedAt: string;
}
export interface RefBookChunk {
  id: string;
  text: string;
  textHl?: string | null;
  title?: string | null;
  meta: string | null;
}
export interface RefBookSearchResult {
  book: RefBook;
  total: number;
  page: number;
  take: number;
  chunks: RefBookChunk[];
}
export interface RefBookChunksResult {
  total: number;
  chunks: RefBookChunk[];
}

export interface SearchHit {
  type: string;
  id: number;
  title: string;
  subtitle: string | null;
  date: string | null;
  status: string | null;
}

export interface GlobalSearchResult {
  reports: SearchHit[];
  lessonPlans: SearchHit[];
  people: SearchHit[];
  quranVerses: SearchHit[];
  hadiths: SearchHit[];
  tasks: SearchHit[];
}

export interface BookSummary {
  id: number;
  title: string;
  author: string | null;
  category: string | null;
  description: string | null;
  loops: string[];
}

export interface BookDetail extends BookSummary {
  content: string;
  isActive: boolean;
}

export interface CreateBookPayload {
  title: string;
  author?: string | null;
  category?: string | null;
  description?: string | null;
  content: string;
  loops: string[];
}

export interface UpdateBookPayload {
  title?: string;
  author?: string | null;
  category?: string | null;
  description?: string | null;
  content?: string;
  loops?: string[];
  isActive?: boolean;
}

export interface RegisterPayload {
  phone: string;
  name: string;
  nationalId?: string | null;
  password: string;
  requestedRole?: string | null;
  branchId?: number | null;
  maktabId?: number | null;
}

export interface Maktab {
  id: number;
  name: string;
  code: string;
  description: string | null;
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Branch {
  id: number;
  name: string;
  code: string;
  address: string | null;
  phone: string | null;
  maktabId: number | null;
  maktab: Maktab | null;
  isBoys: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface MorabbiUser {
  id: number;
  name: string;
  nationalId: string | null;
  phone: string;
  passwordHash: string | null;
  oidcSubject: string | null;
  role: string;
  requestedRole: string | null;
  branchId: number | null;
  branch: Branch | null;
  maktabId: number | null;
  maktab: Maktab | null;
  approvalStatus: string;
  approvedBy: string | null;
  approvedAt: string | null;
  active: boolean;
  totalPoints: number;
  recognitionsCount: number;
  createdAt: string;
  updatedAt: string;
}

export type TargetStatus = 'DRAFT' | 'SUBMITTED' | 'UNDER_REVIEW' | 'APPROVED' | 'RETURNED';

export interface DailyReport {
  id: number;
  instructorId: number;
  instructor: MorabbiUser | null;
  branchId: number;
  branch: Branch | null;
  date: string;
  subject: string;
  summary: string | null;
  reportPattern: string | null;
  reportStyle: string | null;
  content: string;
  recommendations: string | null;
  audience: string | null;
  attendeesCount: number;
  quranRefs: string;
  hadithRefs: string;
  challenges: string | null;
  solutions: string | null;
  pedagogicalNotes: string | null;
  attachments: string;
  transcriptionSource: string;
  transcriptionConfidence: number | null;
  planType: string;
  approach: string | null;
  traineeCount: number;
  stagePresentation: string | null;
  stageThinking: string | null;
  stageDiscussion: string | null;
  stageReporting: string | null;
  groupEndurance: string | null;
  groupSemiSpeed: string | null;
  groupSpeed: string | null;
  evaluationSelf: string | null;
  evaluationResult: string | null;
  status: TargetStatus | null;
  evaluatorId: number | null;
  evaluator: MorabbiUser | null;
  evaluatedAt: string | null;
  createdAt: string;
  updatedAt: string;
  /**
   * «گزارش الگو» — علامت مدیر برای گنجینۀ گزارش‌ها.
   * برخلاف گنجینۀ طرح‌ها، این گنجینه فقط برای مدیران است (نام متربی در گزارش هست).
   */
  isModel?: boolean;
  modelNote?: string | null;
}

export interface CreateReportPayload {
  branchId?: number | null;
  date?: string | null;
  subject: string;
  summary?: string | null;
  reportPattern?: string | null;
  reportStyle?: string | null;
  content?: string | null;
  recommendations?: string | null;
  audience?: string | null;
  attendeesCount?: number | null;
  quranRefs?: string | null;
  hadithRefs?: string | null;
  challenges?: string | null;
  solutions?: string | null;
  pedagogicalNotes?: string | null;
  transcriptionSource?: string | null;
  transcriptionConfidence?: number | null;
  planType?: string | null;
  approach?: string | null;
  traineeCount?: number | null;
  stagePresentation?: string | null;
  stageThinking?: string | null;
  stageDiscussion?: string | null;
  stageReporting?: string | null;
  groupEndurance?: string | null;
  groupSemiSpeed?: string | null;
  groupSpeed?: string | null;
  evaluationSelf?: string | null;
  status?: TargetStatus | null;
}

export type UpdateReportPayload = Omit<CreateReportPayload, 'branchId' | 'date'>;

export interface LessonPlan {
  id: number;
  instructorId: number;
  instructor: MorabbiUser | null;
  branchId: number;
  branch: Branch | null;
  title: string;
  subject: string;
  grade: string | null;
  sessionCount: number;
  generalObjective: string | null;
  objectives: string;
  behavioralObjectives: string | null;
  subHeadings: string | null;
  prerequisites: string | null;
  diagnosticEvaluation: string | null;
  preparationPhase: string | null;
  introductionPhase: string | null;
  presentationPhase: string | null;
  summaryPhase: string | null;
  evaluationPhase: string | null;
  supplementaryActivities: string | null;
  teachingMethod: string | null;
  teachingAids: string | null;
  evaluationQuestions: string | null;
  contentOutline: string | null;
  evaluationMethod: string | null;
  quranRefs: string;
  hadithRefs: string;
  sources: string;
  planType: string;
  approach: string | null;
  traineeCount: number;
  stagePresentation: string | null;
  stageThinking: string | null;
  stageDiscussion: string | null;
  stageReporting: string | null;
  groupEndurance: string | null;
  groupSemiSpeed: string | null;
  groupSpeed: string | null;
  evaluationSelf: string | null;
  evaluationResult: string | null;
  status: TargetStatus | null;
  /** «طرح الگو» — علامت مدیر برای ورود به گنجینه */
  isModel?: boolean;
  modelNote?: string | null;
  evaluatorId: number | null;
  evaluator: MorabbiUser | null;
  evaluatedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CreateLessonPlanPayload {
  branchId?: number | null;
  title: string;
  subject?: string | null;
  grade?: string | null;
  sessionCount?: number | null;
  generalObjective?: string | null;
  objectives?: string | null;
  behavioralObjectives?: string | null;
  subHeadings?: string | null;
  prerequisites?: string | null;
  diagnosticEvaluation?: string | null;
  preparationPhase?: string | null;
  introductionPhase?: string | null;
  presentationPhase?: string | null;
  summaryPhase?: string | null;
  evaluationPhase?: string | null;
  supplementaryActivities?: string | null;
  teachingMethod?: string | null;
  teachingAids?: string | null;
  evaluationQuestions?: string | null;
  contentOutline?: string | null;
  evaluationMethod?: string | null;
  quranRefs?: string | null;
  hadithRefs?: string | null;
  sources?: string | null;
  planType?: string | null;
  approach?: string | null;
  traineeCount?: number | null;
  stagePresentation?: string | null;
  stageThinking?: string | null;
  stageDiscussion?: string | null;
  stageReporting?: string | null;
  groupEndurance?: string | null;
  groupSemiSpeed?: string | null;
  groupSpeed?: string | null;
  evaluationSelf?: string | null;
  status?: TargetStatus | null;
}

export type UpdateLessonPlanPayload = Omit<CreateLessonPlanPayload, 'branchId'>;

export interface Evaluation {
  id: number;
  targetType: string;
  targetId: number;
  evaluatorId: number;
  evaluator: MorabbiUser | null;
  scores: string;
  overallComment: string | null;
  /** چک‌لیست بازبین ارزیاب (JSON) — قرارداد: core/utils/eval-review.ts */
  checklist: string | null;
  status: string;
  createdAt: string;
  updatedAt: string;
}

export interface CreateEvaluationPayload {
  targetType: string;
  targetId: number;
  scores?: string | null;
  overallComment?: string | null;
  status?: string | null;
  checklist?: string | null;
}

/** یک نقطه از روند امتیازهای مربی (endpoint: /api/evaluations/my-trend). */
export interface EvaluationTrendPoint {
  targetType: string;
  targetId: number;
  title: string;
  evaluatedAt: string;
  percent: number | null;
  status: string;
}

/** خلاصهٔ ارزیابی یک هدف — endpoint: GET /api/evaluations/summary. */
export interface EvaluationSummary {
  targetType: string;
  targetId: number;
  weightedPercent: number | null;
  criteriaCount: number;
  scoredCount: number;
  evaluations: Evaluation[];
}

/** پاسخ POST /api/ai/transcribe. */
export interface AiTranscribeResult {
  text: string;
  confidence: number | null;
}

/** پاسخ POST /api/ai/ocr. */
export interface AiOcrResult {
  text: string;
}

/** یک نمونهٔ صوتی ذخیره‌شدهٔ تمرین — endpoint: GET /api/training/samples. */
export interface TrainingSample {
  audio: string;
  text: string;
  user: string | null;
  at: string;
}

export interface UpdateEvaluationPayload {
  scores?: string | null;
  overallComment?: string | null;
  status?: 'DRAFT' | 'FINAL' | 'REVISED' | null;
  checklist?: string | null;
}

export interface EvaluationCriteria {
  id: number;
  type: string;
  title: string;
  description: string | null;
  weight: number;
  rubricLevels: string;
  active: boolean;
  version: number;
  definedBy: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface Recognition {
  id: number;
  userId: number;
  user: MorabbiUser | null;
  branchId: number | null;
  branch: Branch | null;
  level: string;
  title: string;
  description: string | null;
  period: string | null;
  awardedBy: string | null;
  aiSuggested: boolean;
  createdAt: string;
}

export interface AwardRecognitionPayload {
  userId: number;
  level: string;
  title: string;
  description?: string | null;
  period?: string | null;
  points: number;
}

export interface PointTransaction {
  id: number;
  userId: number;
  user: MorabbiUser | null;
  branchId: number | null;
  branch: Branch | null;
  amount: number;
  reason: string;
  description: string | null;
  sourceType: string | null;
  sourceId: string | null;
  awardedBy: string | null;
  createdAt: string;
}

export interface BoardEntry {
  id: number;
  name: string;
  role: string;
  branchId: number | null;
  branchName: string;
  totalPoints: number;
  recognitionsCount: number;
}

export interface Notification {
  id: number;
  userId: number;
  user: MorabbiUser | null;
  type: string;
  title: string;
  body: string | null;
  payload: string | null;
  isRead: boolean;
  createdAt: string;
}

export interface NotificationListResponse {
  notifications: Notification[];
  unreadCount: number;
}

export interface TargetCounts {
  total: number;
  draft: number;
  submitted: number;
  approved: number;
  returned: number;
}

export interface DashboardData {
  user: {
    id: number;
    name: string;
    role: string;
    branchId: number | null;
    totalPoints: number;
    recognitionsCount: number;
  } | null;
  reports: TargetCounts;
  lessonPlans: TargetCounts;
  pendingApprovals: number;
  recentNotifications: Notification[];
}

// ===== Branch team (branch manager monitoring) =====
export interface BranchTeamCoach {
  coachId: number;
  name: string;
  role: string;
  totalPoints: number;
  reports30d: number;
  lastReportAt: string | null;
  trackedDays7d: number;
  inactive: boolean;
}

export interface BranchTeamSummary {
  branchId: number | null;
  totalCoaches: number;
  activeCoaches: number;
  inactiveCoaches: number;
  totalReports30d: number;
  coaches: BranchTeamCoach[];
}

// ===== Weekly KPIs (manager/evaluator) =====
export interface WeeklyKpis {
  period: { from: string; to: string };
  coachCount: number;
  trackerCoveragePercent: number;
  reportsWeek: number;
  reportsPrevWeek: number;
  reportDeltaPercent: number;
  reportsApproved: number;
  reportsReturned: number;
  plansWeek: number;
  sessionsWeek: number;
}

// ===== Evaluation Metrics (evaluator/manager) =====
export interface EvaluationMetrics {
  evaluatorId: number;
  period: { from: string; to: string };
  totalEvaluations: number;
  approvedEvaluations: number;
  evaluationsThisMonth: number;
  averageScore: number | null;
  totalSessions: number;
  sessionsThisMonth: number;
  sessionCoveragePercent: number;
  studentsThisMonth: number;
  attendanceRecords: number;
  attendanceRatePercent: number;
}

// ===== Branch Comparison (admin/manager) =====
export interface BranchComparisonRow {
  branchId: number;
  branchName: string;
  coachCount: number;
  activeCoaches: number;
  reports30d: number;
  tracker7d: number;
  trackerCoveragePercent: number;
  sessionsCount: number;
}

export interface BranchComparison {
  generatedAt: string;
  branches: BranchComparisonRow[];
}

// ===== Smart Reminders (staff) =====
export interface SmartReminderItem {
  coachId: number;
  coachName: string;
  kind: 'report' | 'tracker';
  lastReport: string | null;
  lastTracker: string | null;
}

export interface SmartReminderResult {
  sent: number;
  skipped: number;
  branchId: number | null;
  reminded: SmartReminderItem[];
}

// ===== Strategic Overview (phase 3 — admin/manager) =====
export interface StrategicWeekPoint {
  week: string;
  reports: number;
  trackers: number;
}

export interface StrategicBranchRank {
  branchId: number;
  branchName: string;
  coaches: number;
  reports30d: number;
  activeCoaches: number;
  activityRatePercent: number;
}

export interface StrategicOverview {
  generatedAt: string;
  organization: {
    branches: number;
    activeUsers: number;
    coaches: number;
    students: number;
    totalSessions: number;
    pendingApprovals: number;
    recognitions: number;
  };
  monthly: {
    from: string;
    reports: number;
    prevMonthReports: number;
    deltaPercent: number;
    evaluations: number;
    sessions: number;
  };
  weeklyTrend: StrategicWeekPoint[];
  branchRanking: StrategicBranchRank[];
  alerts: {
    coachesNoReport7d: number;
    coachesNoTracker3d: number;
    pendingApprovals: number;
  };
}

export interface ApproveUserPayload {
  userId: number;
  approved: boolean;
}

export interface ChangePasswordPayload {
  oldPassword: string;
  newPassword: string;
}

export interface CreateMaktabPayload {
  name: string;
  code: string;
  description?: string | null;
  active?: boolean | null;
}

export type UpdateMaktabPayload = Partial<CreateMaktabPayload>;

export interface CreateBranchPayload {
  name: string;
  code: string;
  address?: string | null;
  phone?: string | null;
  maktabId?: number | null;
  isBoys: boolean;
}

export interface UpdateBranchPayload {
  name?: string | null;
  code?: string | null;
  address?: string | null;
  phone?: string | null;
  maktabId?: number | null;
  isBoys?: boolean | null;
}

// ===== Person =====
export interface Person {
  id: number;
  name: string;
  code: string | null;
  age: number | null;
  phone: string | null;
  grade: string | null;
  group: string;
  joinDate: string | null;
  note: string | null;
  createdAt: string;
  /** شعبۀ فرد (null = «بدون تخصیص») — برای فیلتر و ستون شعبه. */
  branchId?: number | null;
  /** نام شعبه (سرور پر می‌کند) — برای نمایش. */
  branchName?: string | null;
}

export interface CreatePersonPayload {
  name: string;
  code?: string | null;
  age?: number | null;
  phone?: string | null;
  grade?: string | null;
  group?: string;
  joinDate?: string | null;
  note?: string | null;
  /** تخصیص شعبه — فقط برای کادر مرکزی پذیرفته می‌شود (کادر شعبه‌ای: شعبۀ خودش). */
  branchId?: number | null;
}

export type UpdatePersonPayload = CreatePersonPayload;

// ===== Attendance =====
export interface Attendance {
  id: number;
  personId: number;
  person: Person | null;
  date: string;
  status: string;
  /** علت غیبت (بازخورد #32) — هنگام «غایب» ثبت می‌شود. */
  note?: string | null;
  createdAt: string;
}

export interface SetAttendancePayload {
  personId: number;
  date?: string | null;
  status: string;
  /** علت غیبت — برای کادر سراسری/شعبه‌ای فرستاده می‌شود؛ خالی = پاک‌شدن علت قبلی. */
  note?: string | null;
}

// ===== Session =====
export interface MorabbiSession {
  id: number;
  instructorId: number;
  instructor: MorabbiUser | null;
  name: string;
  date: string | null;
  title: string;
  attendees: string | null;
  place: string | null;
  agenda: string | null;
  decisions: string | null;
  followup: string | null;
  note: string | null;
  createdAt: string;
}

export interface CreateSessionPayload {
  title: string;
  date?: string | null;
  attendees?: string | null;
  place?: string | null;
  agenda?: string | null;
  decisions?: string | null;
  followup?: string | null;
  note?: string | null;
}

export type UpdateSessionPayload = CreateSessionPayload;

// ===== Task =====
export interface MorabbiTask {
  id: number;
  instructorId: number;
  instructor: MorabbiUser | null;
  text: string;
  priority: string;
  due: string | null;
  done: boolean;
  createdAt: string;
}

export interface CreateTaskPayload {
  text: string;
  priority?: string;
  due?: string | null;
}

export interface UpdateTaskPayload {
  text?: string | null;
  priority?: string | null;
  due?: string | null;
  done?: boolean | null;
}

// ===== DailyTracker =====
export interface DailyTracker {
  id: number;
  instructorId: number;
  date: string;
  salat_fajr: boolean;
  salat_zuhr: boolean;
  salat_asr: boolean;
  salat_maghrib: boolean;
  salat_isha: boolean;
  dhikr_morning: boolean;
  dhikr_evening: boolean;
  quran: boolean;
  fasting: boolean;
  study: boolean;
  createdAt: string;
}

export interface UpsertTrackerPayload {
  date?: string | null;
  salat_fajr: boolean;
  salat_zuhr: boolean;
  salat_asr: boolean;
  salat_maghrib: boolean;
  salat_isha: boolean;
  dhikr_morning: boolean;
  dhikr_evening: boolean;
  quran: boolean;
  fasting: boolean;
  study: boolean;
}

// ===== Methodology =====
export interface Methodology {
  id: number;
  name: string;
  desc: string | null;
  steps: string | null;
  createdAt: string;
}

export interface CreateMethodologyPayload {
  name: string;
  desc?: string | null;
  steps?: string | null;
}

export type UpdateMethodologyPayload = CreateMethodologyPayload;

// ===== QuranVerse =====
export interface QuranVerse {
  id: number;
  surah: string;
  verseNo: number;
  textAr: string;
  textFa: string | null;
  topic: string | null;
  createdAt: string;
}

export interface CreateQuranVersePayload {
  surah: string;
  verseNo: number;
  textAr: string;
  textFa?: string | null;
  topic?: string | null;
}

export type UpdateQuranVersePayload = Partial<CreateQuranVersePayload>;

// ===== Hadith =====
export interface MorabbiHadith {
  id: number;
  source: string;
  narrator: string;
  textAr: string;
  textFa: string | null;
  topic: string | null;
  reference?: string | null;
  createdAt: string;
}

export interface CreateHadithPayload {
  source: string;
  narrator: string;
  textAr: string;
  textFa?: string | null;
  topic?: string | null;
}

export type UpdateHadithPayload = Partial<CreateHadithPayload>;

// ===== Search results =====
export interface SearchResults<T> {
  results: T[];
  count: number;
  totalCount?: number;
}

// ===== Policies (phase 3 — policy tracking) =====
export interface PolicyRollout {
  branchId: number;
  branchName?: string | null;
  progressPercent: number;
  notes?: string | null;
  updatedAt?: string;
}

export interface PolicyItem {
  id: number;
  title: string;
  description?: string | null;
  category: string;
  status: string;
  priority: string;
  startDate: string;
  dueDate?: string | null;
  createdAt?: string;
  updatedAt?: string;
  ownerName?: string | null;
  branchesAssigned?: number;
  avgProgress?: number;
  completedBranches?: number;
  isOverdue?: boolean;
  rollouts: PolicyRollout[];
}

export interface PolicyListResult {
  policies: PolicyItem[];
  total: number;
}

export interface CreatePolicyPayload {
  title: string;
  description?: string | null;
  category?: string;
  status?: string;
  priority?: string;
  startDate?: string;
  dueDate?: string | null;
  branchIds?: number[];
}

export type UpdatePolicyPayload = Partial<CreatePolicyPayload>;

// ===== آکادمی مربی =====

export interface AcademySubmissionInfo {
  id: number;
  status: string; // open | submitted | passed | rejected
  score?: number | null;
  submittedAt?: string | null;
  reviewNote?: string | null;
  onTime?: boolean;
  firstTryPassed?: boolean;
}

export interface AcademyLesson {
  id: number;
  weekNo: number;
  title: string;
  contentMd?: string | null;
  exerciseType: string; // LESSON_PLAN | REPORT
  taskNote?: string | null;
  submission?: AcademySubmissionInfo | null;
}

export interface AcademyEnrollmentInfo {
  id: number;
  status: string; // active | completed | failed
  startedAt?: string;
  finalScore?: number | null;
  grade?: string | null;
}

export interface AcademyCourseSummary {
  id: number;
  title: string;
  description?: string | null;
  courseLevel: number;
  passScore: number;
  status: string; // draft | published | archived
  startsAt?: string | null;
  bonusNote?: string | null;
  lessonCount: number;
  myEnrollment?: AcademyEnrollmentInfo | null;
}

export interface AcademyCourseDetail {
  course: Pick<AcademyCourseSummary, 'id' | 'title' | 'description' | 'courseLevel' | 'passScore' | 'status' | 'startsAt' | 'bonusNote'>;
  lessons: AcademyLesson[];
  enrollment?: AcademyEnrollmentInfo | null;
}

export interface AcademyCertification {
  id: number;
  certificateNo: string;
  baseScore: number;
  bonusPoints: number;
  finalScore: number;
  grade: string; // PASS | GOOD | EXCELLENT | SUPERB
  issuedAt: string;
}

export interface MyAcademyResult {
  enrollment: (AcademyEnrollmentInfo & {
    courseId: number;
    courseTitle?: string | null;
    passScore: number;
    coachLevel?: string | null;
    lessons: Array<Pick<AcademyLesson, 'id' | 'weekNo' | 'title' | 'exerciseType'> & { submission?: AcademySubmissionInfo | null }>;
  }) | null;
  certifications: AcademyCertification[];
}

export interface AcademyPendingSubmission {
  id: number;
  userId: number;
  userName?: string | null;
  branchName?: string | null;
  courseTitle?: string | null;
  weekNo?: number | null;
  lessonTitle?: string | null;
  targetType: string;
  targetId: number;
  targetTitle?: string | null;
  targetStatus?: string | null;
  submittedAt?: string | null;
  onTime: boolean;
  firstTryPassed: boolean;
  autoScore?: number | null;
}

export interface AcademyEnrollmentRow {
  id: number;
  userId: number;
  userName?: string | null;
  coachLevel?: string | null;
  branchId?: number | null;
  branchName?: string | null;
  courseId: number;
  courseTitle?: string | null;
  status: string;
  startedAt?: string;
  finalScore?: number | null;
  grade?: string | null;
  passedCount: number;
  totalLessons: number;
  avgScore?: number | null;
  readyToCertify: boolean;
}

// ===== تاریخچۀ ویرایش (گزارش / طرح درس) =====

/** یک فیلدِ تغییرکرده در یک ویرایش — قبل/بعد برای نمایش diff */
export interface FieldChange {
  field: string;
  label: string;
  before: string | null;
  after: string | null;
}

/** یک بازنگری (نسخۀ آرشیوشده قبل از ویرایش) */
export interface DocumentRevision {
  id: number;
  editorId: number;
  editorName: string;
  summary: string | null;
  /** JSON آرایۀ FieldChange — رشته است تا parse با try/catch انجام شود */
  changes: string;
  createdAt: string;
}

// ===== تقویم و مناسبت‌ها (فاز ۱) =====

/** مناسبت تقویم — فیلد month/day بر اساس calendarType تفسیر می‌شود (hijri = قمری، jalali = شمسی، gregorian = میلادی). */
export interface CalendarOccasion {
  id: number;
  title: string;
  /** religious | national | international */
  category: string;
  /** hijri | jalali | gregorian */
  calendarType: string;
  month: number;
  day: number;
  description: string | null;
  sortOrder: number;
}

/** رویداد تقویم: مناسبت، اردو، جلسه، آزمون یا غیره — با گردش‌کار proposed → active/rejected. */
export interface CalendarEvent {
  id: number;
  title: string;
  /** occasion | trip | session | exam | other */
  eventType: string;
  /** ISO میلادی yyyy-MM-dd */
  startDate: string;
  endDate: string | null;
  location: string | null;
  occasionId: number | null;
  occasionTitle: string | null;
  branchId: number | null;
  branchName: string | null;
  ownerId: number | null;
  ownerName: string | null;
  /** proposed | active | rejected */
  status: string;
  /** JSON آرایۀ رشته‌ها (کارهای آماده‌سازی) — رشته است تا parse با try/catch انجام شود */
  tasksJson: string | null;
  notes: string | null;
  createdAt: string;
  reminder5SentAt: string | null;
  reminder3SentAt: string | null;
}

export interface CreateCalendarEventPayload {
  title: string;
  eventType?: string;
  startDate: string;
  endDate?: string | null;
  location?: string | null;
  occasionId?: number | null;
  branchId?: number | null;
  tasksJson?: string | null;
  notes?: string | null;
}

export type UpdateCalendarEventPayload = Partial<CreateCalendarEventPayload>;
