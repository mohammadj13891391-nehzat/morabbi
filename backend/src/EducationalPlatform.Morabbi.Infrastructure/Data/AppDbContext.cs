using EducationalPlatform.Morabbi.Domain.Entities;
using Microsoft.EntityFrameworkCore;

namespace EducationalPlatform.Morabbi.Infrastructure.Data;

public class AppDbContext : DbContext
{
    public AppDbContext(DbContextOptions<AppDbContext> options) : base(options) { }

    public DbSet<Maktab> Maktabs => Set<Maktab>();
    public DbSet<Branch> Branches => Set<Branch>();
    public DbSet<MorabbiUser> Users => Set<MorabbiUser>();
    public DbSet<DailyReport> DailyReports => Set<DailyReport>();
    public DbSet<LessonPlan> LessonPlans => Set<LessonPlan>();
    public DbSet<DocumentRevision> DocumentRevisions => Set<DocumentRevision>();
    public DbSet<EvaluationCriteria> EvaluationCriteria => Set<EvaluationCriteria>();
    public DbSet<Evaluation> Evaluations => Set<Evaluation>();
    public DbSet<PointTransaction> PointTransactions => Set<PointTransaction>();
    public DbSet<Recognition> Recognitions => Set<Recognition>();
    public DbSet<Notification> Notifications => Set<Notification>();
    public DbSet<PushSubscription> PushSubscriptions => Set<PushSubscription>();
    public DbSet<Person> People => Set<Person>();
    public DbSet<Attendance> Attendances => Set<Attendance>();
    public DbSet<Session> Sessions => Set<Session>();
    public DbSet<TaskItem> Tasks => Set<TaskItem>();
    public DbSet<DailyTracker> DailyTrackers => Set<DailyTracker>();
    public DbSet<Methodology> Methodologies => Set<Methodology>();
    public DbSet<QuranVerse> QuranVerses => Set<QuranVerse>();
    public DbSet<Hadith> Hadiths => Set<Hadith>();
    public DbSet<HadithChunk> HadithChunks => Set<HadithChunk>();
    public DbSet<Comment> Comments => Set<Comment>();
    public DbSet<Book> Books => Set<Book>();
    public DbSet<Policy> Policies => Set<Policy>();
    public DbSet<PolicyBranch> PolicyBranches => Set<PolicyBranch>();
    public DbSet<UserFeedback> UserFeedbacks => Set<UserFeedback>();
    public DbSet<UserRole> UserRoles => Set<UserRole>();
    public DbSet<UserBranch> UserBranches => Set<UserBranch>();
    public DbSet<EvaluatorBranch> EvaluatorBranches => Set<EvaluatorBranch>();
    public DbSet<AuditLog> AuditLogs => Set<AuditLog>();
    public DbSet<FeedbackVote> FeedbackVotes => Set<FeedbackVote>();
    public DbSet<RefBook> RefBooks => Set<RefBook>();
    public DbSet<TrainingCourse> TrainingCourses => Set<TrainingCourse>();
    public DbSet<TrainingLesson> TrainingLessons => Set<TrainingLesson>();
    public DbSet<TrainingEnrollment> TrainingEnrollments => Set<TrainingEnrollment>();
    public DbSet<TrainingSubmission> TrainingSubmissions => Set<TrainingSubmission>();
    public DbSet<TrainingCertification> TrainingCertifications => Set<TrainingCertification>();
    public DbSet<CalendarOccasion> CalendarOccasions => Set<CalendarOccasion>();
    public DbSet<CalendarEvent> CalendarEvents => Set<CalendarEvent>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        base.OnModelCreating(modelBuilder);

        // All Morabbi tables live in the "morabbi" schema so several apps can share
        // one SQL Server database (auth, nehzat, personality, ...).
        modelBuilder.HasDefaultSchema("morabbi");

        modelBuilder.Entity<Maktab>(entity =>
        {
            entity.HasIndex(e => e.Name).IsUnique();
            entity.HasIndex(e => e.Code).IsUnique();
        });

        modelBuilder.Entity<Branch>(entity =>
        {
            entity.HasIndex(e => e.Code).IsUnique();
            entity.HasOne(e => e.Maktab)
                .WithMany()
                .HasForeignKey(e => e.MaktabId)
                .OnDelete(DeleteBehavior.SetNull);
        });

        modelBuilder.Entity<MorabbiUser>(entity =>
        {
            entity.HasIndex(e => e.Phone).IsUnique();
            entity.HasIndex(e => e.NationalId).IsUnique();
            // صف‌های مدیریتی: تأیید حساب‌ها و تأیید نقش دوم
            entity.HasIndex(e => e.ApprovalStatus);
            entity.HasIndex(e => e.SecondRoleStatus);
            entity.HasOne(e => e.Branch)
                .WithMany()
                .HasForeignKey(e => e.BranchId)
                .OnDelete(DeleteBehavior.SetNull);
            entity.HasOne(e => e.Maktab)
                .WithMany()
                .HasForeignKey(e => e.MaktabId)
                .OnDelete(DeleteBehavior.SetNull);
        });

        // چند-نقشی: هر نقش تکمیلی، یک‌بار برای هر کاربر.
        modelBuilder.Entity<UserRole>(entity =>
        {
            entity.HasIndex(e => new { e.UserId, e.Role }).IsUnique();
            entity.HasIndex(e => new { e.Role, e.Status });
            entity.HasOne(e => e.User)
                .WithMany(u => u.Roles)
                .HasForeignKey(e => e.UserId)
                .OnDelete(DeleteBehavior.Cascade);
        });

        // چند-شعبگی: شعبه‌های اضافی (غیر از BranchId اصلی). حذف کاربر → حذف ردیف‌ها؛
        // حذف شعبه درحالی‌که کاربری آن را مسئولیتی دارد، مسدود می‌شود (Restrict).
        modelBuilder.Entity<UserBranch>(entity =>
        {
            entity.HasKey(e => new { e.UserId, e.BranchId });
            entity.HasIndex(e => e.BranchId);
            entity.HasOne(e => e.User)
                .WithMany(u => u.UserBranches)
                .HasForeignKey(e => e.UserId)
                .OnDelete(DeleteBehavior.Cascade);
            entity.HasOne(e => e.Branch)
                .WithMany()
                .HasForeignKey(e => e.BranchId)
                .OnDelete(DeleteBehavior.Restrict);
        });

        // دامنهٔ ارزیابی: یک ارزیاب فقط یک بار برای هر شعبه ثبت شود.
        modelBuilder.Entity<EvaluatorBranch>(entity =>
        {
            entity.HasIndex(e => new { e.EvaluatorId, e.BranchId }).IsUnique();
            entity.HasOne(e => e.Evaluator)
                .WithMany()
                .HasForeignKey(e => e.EvaluatorId)
                .OnDelete(DeleteBehavior.Cascade);
            entity.HasOne(e => e.Branch)
                .WithMany()
                .HasForeignKey(e => e.BranchId)
                .OnDelete(DeleteBehavior.Restrict);
        });

        // دفتر ممیزی: رد‌گیری «چه کسی، کی، چه کرد».
        modelBuilder.Entity<AuditLog>(entity =>
        {
            entity.HasIndex(e => e.TargetUserId);
            entity.HasIndex(e => new { e.Action, e.CreatedAt });
            entity.HasOne(e => e.TargetUser)
                .WithMany()
                .HasForeignKey(e => e.TargetUserId)
                .OnDelete(DeleteBehavior.SetNull);
        });

        modelBuilder.Entity<DailyReport>(entity =>
        {
            entity.HasOne(e => e.Instructor)
                .WithMany()
                .HasForeignKey(e => e.InstructorId)
                .OnDelete(DeleteBehavior.ClientCascade);
            entity.HasOne(e => e.Branch)
                .WithMany()
                .HasForeignKey(e => e.BranchId)
                .OnDelete(DeleteBehavior.Restrict);
            entity.HasOne(e => e.Evaluator)
                .WithMany()
                .HasForeignKey(e => e.EvaluatorId)
                .OnDelete(DeleteBehavior.SetNull);
        });

        modelBuilder.Entity<LessonPlan>(entity =>
        {
            entity.HasOne(e => e.Instructor)
                .WithMany()
                .HasForeignKey(e => e.InstructorId)
                .OnDelete(DeleteBehavior.ClientCascade);
            entity.HasOne(e => e.Branch)
                .WithMany()
                .HasForeignKey(e => e.BranchId)
                .OnDelete(DeleteBehavior.Restrict);
            entity.HasOne(e => e.Evaluator)
                .WithMany()
                .HasForeignKey(e => e.EvaluatorId)
                .OnDelete(DeleteBehavior.SetNull);
        });

        // تاریخچۀ ویرایش گزارش/طرح درس: آرشیو نسخه‌های قبلی + «چه کسی، کی، چه چیزی».
        modelBuilder.Entity<DocumentRevision>(entity =>
        {
            entity.HasIndex(e => new { e.EntityType, e.EntityId });
            entity.HasOne(e => e.Editor)
                .WithMany()
                .HasForeignKey(e => e.EditorId)
                .OnDelete(DeleteBehavior.Restrict);
        });

        modelBuilder.Entity<Evaluation>(entity =>
        {
            entity.HasIndex(e => new { e.TargetType, e.TargetId });
            entity.HasOne(e => e.Evaluator)
                .WithMany()
                .HasForeignKey(e => e.EvaluatorId)
                .OnDelete(DeleteBehavior.Restrict);
        });

        modelBuilder.Entity<PointTransaction>(entity =>
        {
            entity.HasOne(e => e.User)
                .WithMany()
                .HasForeignKey(e => e.UserId)
                .OnDelete(DeleteBehavior.Cascade);
            entity.HasOne(e => e.Branch)
                .WithMany()
                .HasForeignKey(e => e.BranchId)
                .OnDelete(DeleteBehavior.SetNull);
        });

        modelBuilder.Entity<Recognition>(entity =>
        {
            entity.HasOne(e => e.User)
                .WithMany()
                .HasForeignKey(e => e.UserId)
                .OnDelete(DeleteBehavior.Cascade);
            entity.HasOne(e => e.Branch)
                .WithMany()
                .HasForeignKey(e => e.BranchId)
                .OnDelete(DeleteBehavior.SetNull);
        });

        modelBuilder.Entity<Notification>(entity =>
        {
            entity.HasOne(e => e.User)
                .WithMany()
                .HasForeignKey(e => e.UserId)
                .OnDelete(DeleteBehavior.Cascade);
        });

        modelBuilder.Entity<PushSubscription>(entity =>
        {
            entity.HasIndex(e => e.Endpoint).IsUnique();
            entity.HasOne(e => e.User)
                .WithMany()
                .HasForeignKey(e => e.UserId)
                .OnDelete(DeleteBehavior.SetNull);
        });

        modelBuilder.Entity<Person>(entity =>
        {
            entity.HasIndex(e => e.Name);
            entity.HasIndex(e => e.BranchId);
            // فرد به شعبه تعلق دارد؛ حذف شعبه، افراد را یتیم نمی‌کند (بدون تخصیص می‌شوند).
            entity.HasOne(e => e.Branch)
                .WithMany()
                .HasForeignKey(e => e.BranchId)
                .OnDelete(DeleteBehavior.SetNull);
        });

        modelBuilder.Entity<Attendance>(entity =>
        {
            entity.HasIndex(e => new { e.PersonId, e.Date }).IsUnique();
            entity.HasOne(e => e.Person)
                .WithMany()
                .HasForeignKey(e => e.PersonId)
                .OnDelete(DeleteBehavior.Cascade);
        });

        modelBuilder.Entity<Session>(entity =>
        {
            entity.HasOne(e => e.Instructor)
                .WithMany()
                .HasForeignKey(e => e.InstructorId)
                .OnDelete(DeleteBehavior.ClientCascade);
        });

        modelBuilder.Entity<TaskItem>(entity =>
        {
            entity.HasOne(e => e.Instructor)
                .WithMany()
                .HasForeignKey(e => e.InstructorId)
                .OnDelete(DeleteBehavior.ClientCascade);
        });

        modelBuilder.Entity<DailyTracker>(entity =>
        {
            entity.HasIndex(e => new { e.InstructorId, e.Date }).IsUnique();
            entity.HasOne(e => e.Instructor)
                .WithMany()
                .HasForeignKey(e => e.InstructorId)
                .OnDelete(DeleteBehavior.ClientCascade);
        });

        modelBuilder.Entity<Methodology>(entity =>
        {
            entity.HasIndex(e => e.Name).IsUnique();
        });

        modelBuilder.Entity<QuranVerse>(entity =>
        {
            entity.HasIndex(e => e.Surah);
        });

        modelBuilder.Entity<Hadith>(entity =>
        {
            entity.HasIndex(e => e.Source);
        });

        modelBuilder.Entity<HadithChunk>(entity =>
        {
            entity.HasIndex(e => new { e.HadithId, e.ChunkIndex }).IsUnique();
            entity.HasOne(e => e.Hadith)
                .WithMany()
                .HasForeignKey(e => e.HadithId)
                .OnDelete(DeleteBehavior.Cascade);
        });

        modelBuilder.Entity<Comment>(entity =>
        {
            entity.HasIndex(e => new { e.TargetType, e.TargetId });
            entity.HasOne(e => e.Author)
                .WithMany()
                .HasForeignKey(e => e.AuthorId)
                .OnDelete(DeleteBehavior.Restrict);
            entity.HasOne(e => e.Parent)
                .WithMany()
                .HasForeignKey(e => e.ParentId)
                .OnDelete(DeleteBehavior.NoAction);
        });

        modelBuilder.Entity<Policy>(entity =>
        {
            entity.HasIndex(e => e.Status);
            entity.HasOne(e => e.Owner)
                .WithMany()
                .HasForeignKey(e => e.OwnerId)
                .OnDelete(DeleteBehavior.SetNull);
        });

        modelBuilder.Entity<PolicyBranch>(entity =>
        {
            entity.HasIndex(e => new { e.PolicyId, e.BranchId }).IsUnique();
            entity.HasOne(e => e.Policy)
                .WithMany(p => p.Branches)
                .HasForeignKey(e => e.PolicyId)
                .OnDelete(DeleteBehavior.Cascade);
            entity.HasOne(e => e.Branch)
                .WithMany()
                .HasForeignKey(e => e.BranchId)
                .OnDelete(DeleteBehavior.Cascade);
        });

        // بازخورد کاربران: صف تریاژ، رأی‌گیری و گزارش آماری.
        modelBuilder.Entity<UserFeedback>(entity =>
        {
            entity.HasIndex(e => e.Status);
            entity.HasIndex(e => e.Category);
            entity.HasIndex(e => e.CreatedAt);
            entity.HasOne(e => e.User)
                .WithMany()
                .HasForeignKey(e => e.UserId)
                .OnDelete(DeleteBehavior.SetNull);
        });

        modelBuilder.Entity<RefBook>(entity =>
        {
            entity.HasIndex(e => e.ExternalRef).IsUnique();
            entity.HasIndex(e => e.Title);
        });

        modelBuilder.Entity<FeedbackVote>(entity =>
        {
            entity.HasIndex(e => new { e.FeedbackId, e.UserId }).IsUnique();
            entity.HasOne(e => e.Feedback)
                .WithMany(f => f.Votes)
                .HasForeignKey(e => e.FeedbackId)
                .OnDelete(DeleteBehavior.Cascade);
            entity.HasOne(e => e.User)
                .WithMany()
                .HasForeignKey(e => e.UserId)
                .OnDelete(DeleteBehavior.Cascade);
        });

        // آکادمی مربی: دوره → هفته → ثبت‌نام → تمرین → مدرک
        modelBuilder.Entity<TrainingCourse>(entity =>
        {
            entity.HasIndex(e => e.Status);
        });

        modelBuilder.Entity<TrainingEnrollment>(entity =>
        {
            entity.Property(e => e.FinalScore).HasPrecision(9, 2);
        });

        modelBuilder.Entity<TrainingSubmission>(entity =>
        {
            entity.Property(e => e.Score).HasPrecision(9, 2);
        });

        modelBuilder.Entity<TrainingCertification>(entity =>
        {
            entity.Property(e => e.BaseScore).HasPrecision(9, 2);
            entity.Property(e => e.FinalScore).HasPrecision(9, 2);
        });

        modelBuilder.Entity<TrainingLesson>(entity =>
        {
            entity.HasIndex(e => new { e.CourseId, e.WeekNo }).IsUnique();
            entity.HasOne(e => e.Course)
                .WithMany()
                .HasForeignKey(e => e.CourseId)
                .OnDelete(DeleteBehavior.Cascade);
        });

        modelBuilder.Entity<TrainingEnrollment>(entity =>
        {
            entity.HasIndex(e => new { e.CourseId, e.UserId }).IsUnique();
            entity.HasIndex(e => e.Status);
            entity.HasOne(e => e.Course)
                .WithMany()
                .HasForeignKey(e => e.CourseId)
                .OnDelete(DeleteBehavior.Cascade);
            entity.HasOne(e => e.User)
                .WithMany()
                .HasForeignKey(e => e.UserId)
                .OnDelete(DeleteBehavior.ClientCascade);
            entity.HasOne(e => e.Branch)
                .WithMany()
                .HasForeignKey(e => e.BranchId)
                .OnDelete(DeleteBehavior.SetNull);
        });

        modelBuilder.Entity<TrainingSubmission>(entity =>
        {
            entity.HasIndex(e => new { e.EnrollmentId, e.LessonId });
            entity.HasIndex(e => new { e.UserId, e.Status });
            entity.HasOne(e => e.Enrollment)
                .WithMany()
                .HasForeignKey(e => e.EnrollmentId)
                .OnDelete(DeleteBehavior.Cascade);
            entity.HasOne(e => e.Lesson)
                .WithMany()
                .HasForeignKey(e => e.LessonId)
                .OnDelete(DeleteBehavior.Restrict);
            entity.HasOne(e => e.User)
                .WithMany()
                .HasForeignKey(e => e.UserId)
                .OnDelete(DeleteBehavior.ClientCascade);
        });

        modelBuilder.Entity<TrainingCertification>(entity =>
        {
            entity.HasIndex(e => e.CertificateNo).IsUnique();
            entity.HasOne(e => e.Enrollment)
                .WithMany()
                .HasForeignKey(e => e.EnrollmentId)
                .OnDelete(DeleteBehavior.Cascade);
            entity.HasOne(e => e.User)
                .WithMany()
                .HasForeignKey(e => e.UserId)
                .OnDelete(DeleteBehavior.ClientCascade);
            entity.HasOne(e => e.Course)
                .WithMany()
                .HasForeignKey(e => e.CourseId)
                .OnDelete(DeleteBehavior.Restrict);
            entity.HasOne(e => e.IssuedBy)
                .WithMany()
                .HasForeignKey(e => e.IssuedById)
                .OnDelete(DeleteBehavior.Restrict);
        });

        // تقویم و مناسبت‌ها (فاز ۱): مناسبت‌های ثابت + رویدادهای برنامه‌ریزی تربیتی.
        modelBuilder.Entity<CalendarOccasion>(entity =>
        {
            entity.HasIndex(e => new { e.Category, e.SortOrder });
        });

        modelBuilder.Entity<CalendarEvent>(entity =>
        {
            entity.HasIndex(e => e.StartDate);
            entity.HasIndex(e => e.Status);
            entity.HasOne(e => e.Occasion)
                .WithMany()
                .HasForeignKey(e => e.OccasionId)
                .OnDelete(DeleteBehavior.SetNull);
            entity.HasOne(e => e.Branch)
                .WithMany()
                .HasForeignKey(e => e.BranchId)
                .OnDelete(DeleteBehavior.SetNull);
            entity.HasOne(e => e.Owner)
                .WithMany()
                .HasForeignKey(e => e.OwnerId)
                .OnDelete(DeleteBehavior.SetNull);
        });
    }
}
