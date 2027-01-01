import { Routes } from '@angular/router';
import { authGuard, roleGuard } from './core/guards/auth.guard';

export const appRoutes: Routes = [
  {
    path: 'login',
    loadComponent: () => import('./features/auth/sso-login.component').then((m) => m.SsoLoginComponent)
  },
  {
    path: 'auth/callback',
    loadComponent: () => import('./features/auth/auth-callback.component').then((m) => m.AuthCallbackComponent)
  },
  {
    path: '',
    canActivate: [authGuard],
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'dashboard' },
      {
        path: 'dashboard',
        loadComponent: () => import('./features/dashboard/dashboard.component').then((m) => m.DashboardComponent)
      },
      {
        path: 'reports',
        loadComponent: () => import('./features/reports/reports-list.component').then((m) => m.ReportsListComponent)
      },
      {
        path: 'reports/new',
        loadComponent: () => import('./features/reports/report-form.component').then((m) => m.ReportFormComponent)
      },
      {
        path: 'reports/:id',
        loadComponent: () => import('./features/reports/report-detail.component').then((m) => m.ReportDetailComponent)
      },
      {
        path: 'reports/:id/edit',
        loadComponent: () => import('./features/reports/report-form.component').then((m) => m.ReportFormComponent)
      },
      {
        path: 'lesson-plans',
        loadComponent: () =>
          import('./features/lesson-plans/lesson-plans-list.component').then((m) => m.LessonPlansListComponent)
      },
      {
        path: 'lesson-plans/new',
        loadComponent: () =>
          import('./features/lesson-plans/lesson-plan-form.component').then((m) => m.LessonPlanFormComponent)
      },
      {
        path: 'lesson-plans/:id',
        loadComponent: () =>
          import('./features/lesson-plans/lesson-plan-detail.component').then((m) => m.LessonPlanDetailComponent)
      },
      {
        path: 'lesson-plans/:id/edit',
        loadComponent: () =>
          import('./features/lesson-plans/lesson-plan-form.component').then((m) => m.LessonPlanFormComponent)
      },
      {
        path: 'plan-treasury',
        loadComponent: () =>
          import('./features/lesson-plans/plan-treasury.component').then((m) => m.PlanTreasuryComponent)
      },
      {
        // گنجینۀ گزارش‌ها: نام متربی در متن است، پس فقط مدیران وارد می‌شوند
        path: 'report-treasury',
        canActivate: [roleGuard('admin', 'manager', 'branch_manager', 'branch_exec_manager')],
        loadComponent: () =>
          import('./features/reports/report-treasury.component').then((m) => m.ReportTreasuryComponent)
      },
      {
        path: 'recognition',
        loadComponent: () => import('./features/recognition/recognition.component').then((m) => m.RecognitionComponent)
      },
      {
        path: 'academy',
        loadComponent: () => import('./features/academy/academy-courses.component').then((m) => m.AcademyCoursesComponent)
      },
      {
        path: 'academy/course/:id',
        loadComponent: () => import('./features/academy/academy-course.component').then((m) => m.AcademyCourseComponent)
      },
      {
        path: 'academy/manage',
        canActivate: [roleGuard('admin', 'manager', 'branch_manager', 'branch_exec_manager', 'evaluator')],
        loadComponent: () => import('./features/academy/academy-manage.component').then((m) => m.AcademyManageComponent)
      },
      {
        path: 'approvals',
        canActivate: [roleGuard('admin', 'manager', 'branch_manager', 'branch_exec_manager')],
        loadComponent: () => import('./features/approvals/approvals.component').then((m) => m.ApprovalsComponent)
      },
      {
        path: 'users',
        canActivate: [roleGuard('admin', 'manager', 'branch_manager', 'branch_exec_manager')],
        loadComponent: () => import('./features/users/users-admin.component').then((m) => m.UsersAdminComponent)
      },
      {
        path: 'organization',
        canActivate: [roleGuard('admin', 'manager')],
        loadComponent: () =>
          import('./features/organization/organization.component').then((m) => m.OrganizationComponent)
      },
      {
        path: 'criteria',
        canActivate: [roleGuard('admin', 'manager')],
        loadComponent: () =>
          import('./features/criteria/criteria-manage.component').then((m) => m.CriteriaManageComponent)
      },
      {
        path: 'policies',
        loadComponent: () => import('./features/policies/policies.component').then((m) => m.PoliciesComponent)
      },
      {
        path: 'feedback',
        loadComponent: () => import('./features/feedback/feedback.component').then((m) => m.FeedbackComponent)
      },
      {
        path: 'guide',
        loadComponent: () => import('./features/guide/guide.component').then((m) => m.GuideComponent)
      },
      {
        path: 'role-guide',
        loadComponent: () => import('./features/roles/role-matrix.component').then((m) => m.RoleMatrixComponent)
      },
      {
        path: 'people',
        loadComponent: () => import('./features/people/people.component').then((m) => m.PeopleComponent)
      },
      {
        path: 'attendance',
        loadComponent: () => import('./features/attendance/attendance.component').then((m) => m.AttendanceComponent)
      },
      {
        path: 'calendar',
        loadComponent: () => import('./features/calendar/calendar.component').then((m) => m.CalendarComponent)
      },
      {
        path: 'people/new',
        loadComponent: () => import('./features/people/person-form.component').then((m) => m.PersonFormComponent)
      },
      {
        path: 'people/:id',
        loadComponent: () => import('./features/people/person-form.component').then((m) => m.PersonFormComponent)
      },
      {
        path: 'sessions',
        loadComponent: () => import('./features/sessions/sessions.component').then((m) => m.SessionsComponent)
      },
      {
        path: 'sessions/new',
        loadComponent: () => import('./features/sessions/session-form.component').then((m) => m.SessionFormComponent)
      },
      {
        path: 'sessions/:id',
        loadComponent: () => import('./features/sessions/session-form.component').then((m) => m.SessionFormComponent)
      },
      {
        path: 'tasks',
        loadComponent: () => import('./features/tasks/tasks.component').then((m) => m.TasksComponent)
      },
      {
        path: 'daily-tracker',
        loadComponent: () =>
          import('./features/daily-tracker/daily-tracker.component').then((m) => m.DailyTrackerComponent)
      },
      {
        path: 'methodologies',
        loadComponent: () =>
          import('./features/methodologies/methodologies.component').then((m) => m.MethodologiesComponent)
      },
      {
        path: 'methodologies/new',
        loadComponent: () =>
          import('./features/methodologies/methodology-form.component').then((m) => m.MethodologyFormComponent)
      },
      {
        path: 'methodologies/:id',
        loadComponent: () =>
          import('./features/methodologies/methodology-form.component').then((m) => m.MethodologyFormComponent)
      },
      {
        path: 'books',
        loadComponent: () => import('./features/books/books-list.component').then((m) => m.BooksListComponent)
      },
      {
        path: 'books/new',
        loadComponent: () => import('./features/books/book-form.component').then((m) => m.BookFormComponent)
      },
      {
        path: 'books/:id',
        loadComponent: () => import('./features/books/book-form.component').then((m) => m.BookFormComponent)
      },
      {
        path: 'quran-verses',
        loadComponent: () =>
          import('./features/quran-verses/quran-verses.component').then((m) => m.QuranVersesComponent)
      },
      {
        path: 'quran-verses/new',
        loadComponent: () => import('./features/quran-verses/verse-form.component').then((m) => m.VerseFormComponent)
      },
      {
        path: 'quran-verses/:id',
        loadComponent: () => import('./features/quran-verses/verse-form.component').then((m) => m.VerseFormComponent)
      },
      {
        path: 'hadiths',
        loadComponent: () => import('./features/hadiths/hadiths.component').then((m) => m.HadithsComponent)
      },
      {
        path: 'hadiths/new',
        loadComponent: () => import('./features/hadiths/hadith-form.component').then((m) => m.HadithFormComponent)
      },
      {
        path: 'hadiths/:id',
        loadComponent: () => import('./features/hadiths/hadith-form.component').then((m) => m.HadithFormComponent)
      },
      {
        path: 'analytics',
        loadComponent: () => import('./features/analytics/analytics.component').then((m) => m.AnalyticsComponent)
      },
      {
        path: 'reference-books',
        loadComponent: () =>
          import('./features/reference-books/reference-books.component').then((m) => m.ReferenceBooksComponent)
      },
      {
        path: 'stt-training',
        loadComponent: () =>
          import('./features/stt-training/stt-training.component').then((m) => m.SttTrainingComponent)
      },
      {
        path: 'ocr-training',
        loadComponent: () =>
          import('./features/ocr-training/ocr-training.component').then((m) => m.OcrTrainingComponent)
      },
      {
        path: 'profile',
        loadComponent: () => import('./features/profile/profile.component').then((m) => m.ProfileComponent)
      },
      { path: '**', redirectTo: 'dashboard' }
    ]
  }
];
