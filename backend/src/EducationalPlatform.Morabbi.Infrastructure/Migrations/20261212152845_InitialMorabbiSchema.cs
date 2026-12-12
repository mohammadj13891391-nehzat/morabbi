using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace EducationalPlatform.Morabbi.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class InitialMorabbiSchema : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.EnsureSchema(
                name: "morabbi");

            migrationBuilder.CreateTable(
                name: "Morabbi_books",
                schema: "morabbi",
                columns: table => new
                {
                    Id = table.Column<int>(type: "int", nullable: false)
                        .Annotation("SqlServer:Identity", "1, 1"),
                    Title = table.Column<string>(type: "nvarchar(300)", nullable: false),
                    Author = table.Column<string>(type: "nvarchar(200)", nullable: true),
                    Category = table.Column<string>(type: "nvarchar(100)", nullable: true),
                    Description = table.Column<string>(type: "nvarchar(1000)", nullable: true),
                    Content = table.Column<string>(type: "nvarchar(max)", nullable: false),
                    Loops = table.Column<string>(type: "nvarchar(100)", nullable: false),
                    IsActive = table.Column<bool>(type: "bit", nullable: false),
                    CreatedAt = table.Column<DateTime>(type: "datetime2", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "datetime2", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_Morabbi_books", x => x.Id);
                });

            migrationBuilder.CreateTable(
                name: "Morabbi_evaluation_criteria",
                schema: "morabbi",
                columns: table => new
                {
                    Id = table.Column<int>(type: "int", nullable: false)
                        .Annotation("SqlServer:Identity", "1, 1"),
                    Type = table.Column<string>(type: "nvarchar(50)", nullable: false),
                    Title = table.Column<string>(type: "nvarchar(300)", nullable: false),
                    Description = table.Column<string>(type: "nvarchar(500)", nullable: true),
                    Weight = table.Column<int>(type: "int", nullable: false),
                    RubricLevels = table.Column<string>(type: "nvarchar(max)", nullable: false),
                    Active = table.Column<bool>(type: "bit", nullable: false),
                    Version = table.Column<int>(type: "int", nullable: false),
                    DefinedBy = table.Column<string>(type: "nvarchar(200)", nullable: true),
                    CreatedAt = table.Column<DateTime>(type: "datetime2", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "datetime2", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_Morabbi_evaluation_criteria", x => x.Id);
                });

            migrationBuilder.CreateTable(
                name: "Morabbi_hadiths",
                schema: "morabbi",
                columns: table => new
                {
                    Id = table.Column<int>(type: "int", nullable: false)
                        .Annotation("SqlServer:Identity", "1, 1"),
                    Source = table.Column<string>(type: "nvarchar(200)", nullable: false),
                    Narrator = table.Column<string>(type: "nvarchar(200)", nullable: false),
                    TextAr = table.Column<string>(type: "nvarchar(max)", nullable: false),
                    TextFa = table.Column<string>(type: "nvarchar(max)", nullable: true),
                    Topic = table.Column<string>(type: "nvarchar(200)", nullable: true),
                    CreatedAt = table.Column<DateTime>(type: "datetime2", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_Morabbi_hadiths", x => x.Id);
                });

            migrationBuilder.CreateTable(
                name: "Morabbi_maktabs",
                schema: "morabbi",
                columns: table => new
                {
                    Id = table.Column<int>(type: "int", nullable: false)
                        .Annotation("SqlServer:Identity", "1, 1"),
                    Name = table.Column<string>(type: "nvarchar(200)", nullable: false),
                    Code = table.Column<string>(type: "nvarchar(50)", nullable: false),
                    Description = table.Column<string>(type: "nvarchar(500)", nullable: true),
                    Active = table.Column<bool>(type: "bit", nullable: false),
                    CreatedAt = table.Column<DateTime>(type: "datetime2", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "datetime2", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_Morabbi_maktabs", x => x.Id);
                });

            migrationBuilder.CreateTable(
                name: "Morabbi_methodologies",
                schema: "morabbi",
                columns: table => new
                {
                    Id = table.Column<int>(type: "int", nullable: false)
                        .Annotation("SqlServer:Identity", "1, 1"),
                    Name = table.Column<string>(type: "nvarchar(300)", nullable: false),
                    Desc = table.Column<string>(type: "nvarchar(1000)", nullable: true),
                    Steps = table.Column<string>(type: "nvarchar(max)", nullable: true),
                    CreatedAt = table.Column<DateTime>(type: "datetime2", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_Morabbi_methodologies", x => x.Id);
                });

            migrationBuilder.CreateTable(
                name: "Morabbi_people",
                schema: "morabbi",
                columns: table => new
                {
                    Id = table.Column<int>(type: "int", nullable: false)
                        .Annotation("SqlServer:Identity", "1, 1"),
                    Name = table.Column<string>(type: "nvarchar(200)", nullable: false),
                    Code = table.Column<string>(type: "nvarchar(20)", nullable: true),
                    Age = table.Column<int>(type: "int", nullable: true),
                    Phone = table.Column<string>(type: "nvarchar(30)", nullable: true),
                    Grade = table.Column<string>(type: "nvarchar(100)", nullable: true),
                    Group = table.Column<string>(type: "nvarchar(50)", nullable: false),
                    JoinDate = table.Column<string>(type: "nvarchar(20)", nullable: true),
                    Note = table.Column<string>(type: "nvarchar(500)", nullable: true),
                    CreatedAt = table.Column<DateTime>(type: "datetime2", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_Morabbi_people", x => x.Id);
                });

            migrationBuilder.CreateTable(
                name: "Morabbi_quran_verses",
                schema: "morabbi",
                columns: table => new
                {
                    Id = table.Column<int>(type: "int", nullable: false)
                        .Annotation("SqlServer:Identity", "1, 1"),
                    Surah = table.Column<string>(type: "nvarchar(100)", nullable: false),
                    VerseNo = table.Column<int>(type: "int", nullable: false),
                    TextAr = table.Column<string>(type: "nvarchar(max)", nullable: false),
                    TextFa = table.Column<string>(type: "nvarchar(max)", nullable: true),
                    Topic = table.Column<string>(type: "nvarchar(200)", nullable: true),
                    CreatedAt = table.Column<DateTime>(type: "datetime2", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_Morabbi_quran_verses", x => x.Id);
                });

            migrationBuilder.CreateTable(
                name: "Morabbi_hadith_chunks",
                schema: "morabbi",
                columns: table => new
                {
                    Id = table.Column<int>(type: "int", nullable: false)
                        .Annotation("SqlServer:Identity", "1, 1"),
                    HadithId = table.Column<int>(type: "int", nullable: false),
                    ChunkIndex = table.Column<int>(type: "int", nullable: false),
                    Reference = table.Column<string>(type: "nvarchar(100)", nullable: true),
                    TextAr = table.Column<string>(type: "nvarchar(max)", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_Morabbi_hadith_chunks", x => x.Id);
                    table.ForeignKey(
                        name: "FK_Morabbi_hadith_chunks_Morabbi_hadiths_HadithId",
                        column: x => x.HadithId,
                        principalSchema: "morabbi",
                        principalTable: "Morabbi_hadiths",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "Morabbi_branches",
                schema: "morabbi",
                columns: table => new
                {
                    Id = table.Column<int>(type: "int", nullable: false)
                        .Annotation("SqlServer:Identity", "1, 1"),
                    Name = table.Column<string>(type: "nvarchar(200)", nullable: false),
                    Code = table.Column<string>(type: "nvarchar(50)", nullable: false),
                    Address = table.Column<string>(type: "nvarchar(500)", nullable: true),
                    Phone = table.Column<string>(type: "nvarchar(30)", nullable: true),
                    MaktabId = table.Column<int>(type: "int", nullable: true),
                    IsBoys = table.Column<bool>(type: "bit", nullable: false),
                    CreatedAt = table.Column<DateTime>(type: "datetime2", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "datetime2", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_Morabbi_branches", x => x.Id);
                    table.ForeignKey(
                        name: "FK_Morabbi_branches_Morabbi_maktabs_MaktabId",
                        column: x => x.MaktabId,
                        principalSchema: "morabbi",
                        principalTable: "Morabbi_maktabs",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.SetNull);
                });

            migrationBuilder.CreateTable(
                name: "Morabbi_attendance",
                schema: "morabbi",
                columns: table => new
                {
                    Id = table.Column<int>(type: "int", nullable: false)
                        .Annotation("SqlServer:Identity", "1, 1"),
                    PersonId = table.Column<int>(type: "int", nullable: false),
                    Date = table.Column<string>(type: "nvarchar(20)", nullable: false),
                    Status = table.Column<string>(type: "nvarchar(50)", nullable: false),
                    CreatedAt = table.Column<DateTime>(type: "datetime2", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_Morabbi_attendance", x => x.Id);
                    table.ForeignKey(
                        name: "FK_Morabbi_attendance_Morabbi_people_PersonId",
                        column: x => x.PersonId,
                        principalSchema: "morabbi",
                        principalTable: "Morabbi_people",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "Morabbi_users",
                schema: "morabbi",
                columns: table => new
                {
                    Id = table.Column<int>(type: "int", nullable: false)
                        .Annotation("SqlServer:Identity", "1, 1"),
                    Name = table.Column<string>(type: "nvarchar(200)", nullable: false),
                    NationalId = table.Column<string>(type: "nvarchar(20)", nullable: true),
                    Phone = table.Column<string>(type: "nvarchar(30)", nullable: false),
                    PasswordHash = table.Column<string>(type: "nvarchar(500)", nullable: true),
                    OidcSubject = table.Column<string>(type: "nvarchar(255)", nullable: true),
                    Role = table.Column<string>(type: "nvarchar(50)", nullable: false),
                    TrainingLoop = table.Column<string>(type: "nvarchar(50)", nullable: true),
                    RequestedRole = table.Column<string>(type: "nvarchar(50)", nullable: true),
                    BranchId = table.Column<int>(type: "int", nullable: true),
                    MaktabId = table.Column<int>(type: "int", nullable: true),
                    ApprovalStatus = table.Column<string>(type: "nvarchar(50)", nullable: false),
                    ApprovedBy = table.Column<string>(type: "nvarchar(200)", nullable: true),
                    ApprovedAt = table.Column<DateTime>(type: "datetime2", nullable: true),
                    Active = table.Column<bool>(type: "bit", nullable: false),
                    TotalPoints = table.Column<int>(type: "int", nullable: false),
                    RecognitionsCount = table.Column<int>(type: "int", nullable: false),
                    CreatedAt = table.Column<DateTime>(type: "datetime2", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "datetime2", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_Morabbi_users", x => x.Id);
                    table.ForeignKey(
                        name: "FK_Morabbi_users_Morabbi_branches_BranchId",
                        column: x => x.BranchId,
                        principalSchema: "morabbi",
                        principalTable: "Morabbi_branches",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.SetNull);
                    table.ForeignKey(
                        name: "FK_Morabbi_users_Morabbi_maktabs_MaktabId",
                        column: x => x.MaktabId,
                        principalSchema: "morabbi",
                        principalTable: "Morabbi_maktabs",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.SetNull);
                });

            migrationBuilder.CreateTable(
                name: "Morabbi_comments",
                schema: "morabbi",
                columns: table => new
                {
                    Id = table.Column<int>(type: "int", nullable: false)
                        .Annotation("SqlServer:Identity", "1, 1"),
                    TargetType = table.Column<string>(type: "nvarchar(50)", nullable: false),
                    TargetId = table.Column<int>(type: "int", nullable: false),
                    AuthorId = table.Column<int>(type: "int", nullable: false),
                    Body = table.Column<string>(type: "nvarchar(max)", nullable: false),
                    Anchor = table.Column<string>(type: "nvarchar(200)", nullable: true),
                    ParentId = table.Column<int>(type: "int", nullable: true),
                    CreatedAt = table.Column<DateTime>(type: "datetime2", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_Morabbi_comments", x => x.Id);
                    table.ForeignKey(
                        name: "FK_Morabbi_comments_Morabbi_comments_ParentId",
                        column: x => x.ParentId,
                        principalSchema: "morabbi",
                        principalTable: "Morabbi_comments",
                        principalColumn: "Id");
                    table.ForeignKey(
                        name: "FK_Morabbi_comments_Morabbi_users_AuthorId",
                        column: x => x.AuthorId,
                        principalSchema: "morabbi",
                        principalTable: "Morabbi_users",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateTable(
                name: "Morabbi_daily_reports",
                schema: "morabbi",
                columns: table => new
                {
                    Id = table.Column<int>(type: "int", nullable: false)
                        .Annotation("SqlServer:Identity", "1, 1"),
                    InstructorId = table.Column<int>(type: "int", nullable: false),
                    BranchId = table.Column<int>(type: "int", nullable: false),
                    Date = table.Column<DateTime>(type: "datetime2", nullable: false),
                    Subject = table.Column<string>(type: "nvarchar(300)", nullable: false),
                    Summary = table.Column<string>(type: "nvarchar(max)", nullable: true),
                    ReportPattern = table.Column<string>(type: "nvarchar(100)", nullable: true),
                    ReportStyle = table.Column<string>(type: "nvarchar(100)", nullable: true),
                    Content = table.Column<string>(type: "nvarchar(max)", nullable: false),
                    Recommendations = table.Column<string>(type: "nvarchar(max)", nullable: true),
                    Audience = table.Column<string>(type: "nvarchar(300)", nullable: true),
                    AttendeesCount = table.Column<int>(type: "int", nullable: false),
                    QuranRefs = table.Column<string>(type: "nvarchar(max)", nullable: false),
                    HadithRefs = table.Column<string>(type: "nvarchar(max)", nullable: false),
                    Challenges = table.Column<string>(type: "nvarchar(max)", nullable: true),
                    Solutions = table.Column<string>(type: "nvarchar(max)", nullable: true),
                    PedagogicalNotes = table.Column<string>(type: "nvarchar(max)", nullable: true),
                    Attachments = table.Column<string>(type: "nvarchar(max)", nullable: false),
                    TranscriptionSource = table.Column<string>(type: "nvarchar(50)", nullable: false),
                    TranscriptionConfidence = table.Column<double>(type: "float", nullable: true),
                    PlanType = table.Column<string>(type: "nvarchar(50)", nullable: false),
                    Approach = table.Column<string>(type: "nvarchar(100)", nullable: true),
                    TraineeCount = table.Column<int>(type: "int", nullable: false),
                    StagePresentation = table.Column<string>(type: "nvarchar(max)", nullable: true),
                    StageThinking = table.Column<string>(type: "nvarchar(max)", nullable: true),
                    StageDiscussion = table.Column<string>(type: "nvarchar(max)", nullable: true),
                    StageReporting = table.Column<string>(type: "nvarchar(max)", nullable: true),
                    GroupEndurance = table.Column<string>(type: "nvarchar(max)", nullable: true),
                    GroupSemiSpeed = table.Column<string>(type: "nvarchar(max)", nullable: true),
                    GroupSpeed = table.Column<string>(type: "nvarchar(max)", nullable: true),
                    EvaluationSelf = table.Column<string>(type: "nvarchar(max)", nullable: true),
                    EvaluationResult = table.Column<string>(type: "nvarchar(max)", nullable: true),
                    Status = table.Column<string>(type: "nvarchar(50)", nullable: false),
                    EvaluatorId = table.Column<int>(type: "int", nullable: true),
                    EvaluatedAt = table.Column<DateTime>(type: "datetime2", nullable: true),
                    CreatedAt = table.Column<DateTime>(type: "datetime2", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "datetime2", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_Morabbi_daily_reports", x => x.Id);
                    table.ForeignKey(
                        name: "FK_Morabbi_daily_reports_Morabbi_branches_BranchId",
                        column: x => x.BranchId,
                        principalSchema: "morabbi",
                        principalTable: "Morabbi_branches",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_Morabbi_daily_reports_Morabbi_users_EvaluatorId",
                        column: x => x.EvaluatorId,
                        principalSchema: "morabbi",
                        principalTable: "Morabbi_users",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.SetNull);
                    table.ForeignKey(
                        name: "FK_Morabbi_daily_reports_Morabbi_users_InstructorId",
                        column: x => x.InstructorId,
                        principalSchema: "morabbi",
                        principalTable: "Morabbi_users",
                        principalColumn: "Id");
                });

            migrationBuilder.CreateTable(
                name: "Morabbi_daily_trackers",
                schema: "morabbi",
                columns: table => new
                {
                    Id = table.Column<int>(type: "int", nullable: false)
                        .Annotation("SqlServer:Identity", "1, 1"),
                    InstructorId = table.Column<int>(type: "int", nullable: false),
                    Date = table.Column<string>(type: "nvarchar(20)", nullable: false),
                    SalatFajr = table.Column<bool>(type: "bit", nullable: false),
                    SalatZuhr = table.Column<bool>(type: "bit", nullable: false),
                    SalatAsr = table.Column<bool>(type: "bit", nullable: false),
                    SalatMaghrib = table.Column<bool>(type: "bit", nullable: false),
                    SalatIsha = table.Column<bool>(type: "bit", nullable: false),
                    DhikrMorning = table.Column<bool>(type: "bit", nullable: false),
                    DhikrEvening = table.Column<bool>(type: "bit", nullable: false),
                    Quran = table.Column<bool>(type: "bit", nullable: false),
                    Fasting = table.Column<bool>(type: "bit", nullable: false),
                    Study = table.Column<bool>(type: "bit", nullable: false),
                    CreatedAt = table.Column<DateTime>(type: "datetime2", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_Morabbi_daily_trackers", x => x.Id);
                    table.ForeignKey(
                        name: "FK_Morabbi_daily_trackers_Morabbi_users_InstructorId",
                        column: x => x.InstructorId,
                        principalSchema: "morabbi",
                        principalTable: "Morabbi_users",
                        principalColumn: "Id");
                });

            migrationBuilder.CreateTable(
                name: "Morabbi_evaluations",
                schema: "morabbi",
                columns: table => new
                {
                    Id = table.Column<int>(type: "int", nullable: false)
                        .Annotation("SqlServer:Identity", "1, 1"),
                    TargetType = table.Column<string>(type: "nvarchar(50)", nullable: false),
                    TargetId = table.Column<int>(type: "int", nullable: false),
                    EvaluatorId = table.Column<int>(type: "int", nullable: false),
                    Scores = table.Column<string>(type: "nvarchar(max)", nullable: false),
                    OverallComment = table.Column<string>(type: "nvarchar(max)", nullable: true),
                    Status = table.Column<string>(type: "nvarchar(50)", nullable: false),
                    CreatedAt = table.Column<DateTime>(type: "datetime2", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "datetime2", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_Morabbi_evaluations", x => x.Id);
                    table.ForeignKey(
                        name: "FK_Morabbi_evaluations_Morabbi_users_EvaluatorId",
                        column: x => x.EvaluatorId,
                        principalSchema: "morabbi",
                        principalTable: "Morabbi_users",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateTable(
                name: "Morabbi_lesson_plans",
                schema: "morabbi",
                columns: table => new
                {
                    Id = table.Column<int>(type: "int", nullable: false)
                        .Annotation("SqlServer:Identity", "1, 1"),
                    InstructorId = table.Column<int>(type: "int", nullable: false),
                    BranchId = table.Column<int>(type: "int", nullable: false),
                    Title = table.Column<string>(type: "nvarchar(300)", nullable: false),
                    Subject = table.Column<string>(type: "nvarchar(300)", nullable: false),
                    Grade = table.Column<string>(type: "nvarchar(100)", nullable: true),
                    SessionCount = table.Column<int>(type: "int", nullable: false),
                    GeneralObjective = table.Column<string>(type: "nvarchar(max)", nullable: true),
                    Objectives = table.Column<string>(type: "nvarchar(max)", nullable: false),
                    BehavioralObjectives = table.Column<string>(type: "nvarchar(max)", nullable: true),
                    SubHeadings = table.Column<string>(type: "nvarchar(max)", nullable: true),
                    Prerequisites = table.Column<string>(type: "nvarchar(max)", nullable: true),
                    DiagnosticEvaluation = table.Column<string>(type: "nvarchar(max)", nullable: true),
                    PreparationPhase = table.Column<string>(type: "nvarchar(max)", nullable: true),
                    IntroductionPhase = table.Column<string>(type: "nvarchar(max)", nullable: true),
                    PresentationPhase = table.Column<string>(type: "nvarchar(max)", nullable: true),
                    SummaryPhase = table.Column<string>(type: "nvarchar(max)", nullable: true),
                    EvaluationPhase = table.Column<string>(type: "nvarchar(max)", nullable: true),
                    SupplementaryActivities = table.Column<string>(type: "nvarchar(max)", nullable: true),
                    TeachingMethod = table.Column<string>(type: "nvarchar(max)", nullable: true),
                    TeachingAids = table.Column<string>(type: "nvarchar(max)", nullable: true),
                    EvaluationQuestions = table.Column<string>(type: "nvarchar(max)", nullable: true),
                    ContentOutline = table.Column<string>(type: "nvarchar(max)", nullable: true),
                    EvaluationMethod = table.Column<string>(type: "nvarchar(max)", nullable: true),
                    QuranRefs = table.Column<string>(type: "nvarchar(max)", nullable: false),
                    HadithRefs = table.Column<string>(type: "nvarchar(max)", nullable: false),
                    Sources = table.Column<string>(type: "nvarchar(max)", nullable: false),
                    PlanType = table.Column<string>(type: "nvarchar(50)", nullable: false),
                    Approach = table.Column<string>(type: "nvarchar(100)", nullable: true),
                    TraineeCount = table.Column<int>(type: "int", nullable: false),
                    StagePresentation = table.Column<string>(type: "nvarchar(max)", nullable: true),
                    StageThinking = table.Column<string>(type: "nvarchar(max)", nullable: true),
                    StageDiscussion = table.Column<string>(type: "nvarchar(max)", nullable: true),
                    StageReporting = table.Column<string>(type: "nvarchar(max)", nullable: true),
                    GroupEndurance = table.Column<string>(type: "nvarchar(max)", nullable: true),
                    GroupSemiSpeed = table.Column<string>(type: "nvarchar(max)", nullable: true),
                    GroupSpeed = table.Column<string>(type: "nvarchar(max)", nullable: true),
                    EvaluationSelf = table.Column<string>(type: "nvarchar(max)", nullable: true),
                    EvaluationResult = table.Column<string>(type: "nvarchar(max)", nullable: true),
                    Status = table.Column<string>(type: "nvarchar(50)", nullable: false),
                    EvaluatorId = table.Column<int>(type: "int", nullable: true),
                    EvaluatedAt = table.Column<DateTime>(type: "datetime2", nullable: true),
                    CreatedAt = table.Column<DateTime>(type: "datetime2", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "datetime2", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_Morabbi_lesson_plans", x => x.Id);
                    table.ForeignKey(
                        name: "FK_Morabbi_lesson_plans_Morabbi_branches_BranchId",
                        column: x => x.BranchId,
                        principalSchema: "morabbi",
                        principalTable: "Morabbi_branches",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_Morabbi_lesson_plans_Morabbi_users_EvaluatorId",
                        column: x => x.EvaluatorId,
                        principalSchema: "morabbi",
                        principalTable: "Morabbi_users",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.SetNull);
                    table.ForeignKey(
                        name: "FK_Morabbi_lesson_plans_Morabbi_users_InstructorId",
                        column: x => x.InstructorId,
                        principalSchema: "morabbi",
                        principalTable: "Morabbi_users",
                        principalColumn: "Id");
                });

            migrationBuilder.CreateTable(
                name: "Morabbi_notifications",
                schema: "morabbi",
                columns: table => new
                {
                    Id = table.Column<int>(type: "int", nullable: false)
                        .Annotation("SqlServer:Identity", "1, 1"),
                    UserId = table.Column<int>(type: "int", nullable: false),
                    Type = table.Column<string>(type: "nvarchar(50)", nullable: false),
                    Title = table.Column<string>(type: "nvarchar(200)", nullable: false),
                    Body = table.Column<string>(type: "nvarchar(max)", nullable: true),
                    Payload = table.Column<string>(type: "nvarchar(max)", nullable: true),
                    IsRead = table.Column<bool>(type: "bit", nullable: false),
                    CreatedAt = table.Column<DateTime>(type: "datetime2", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_Morabbi_notifications", x => x.Id);
                    table.ForeignKey(
                        name: "FK_Morabbi_notifications_Morabbi_users_UserId",
                        column: x => x.UserId,
                        principalSchema: "morabbi",
                        principalTable: "Morabbi_users",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "Morabbi_point_transactions",
                schema: "morabbi",
                columns: table => new
                {
                    Id = table.Column<int>(type: "int", nullable: false)
                        .Annotation("SqlServer:Identity", "1, 1"),
                    UserId = table.Column<int>(type: "int", nullable: false),
                    BranchId = table.Column<int>(type: "int", nullable: true),
                    Amount = table.Column<int>(type: "int", nullable: false),
                    Reason = table.Column<string>(type: "nvarchar(50)", nullable: false),
                    Description = table.Column<string>(type: "nvarchar(500)", nullable: true),
                    SourceType = table.Column<string>(type: "nvarchar(50)", nullable: true),
                    SourceId = table.Column<string>(type: "nvarchar(100)", nullable: true),
                    AwardedBy = table.Column<string>(type: "nvarchar(200)", nullable: true),
                    CreatedAt = table.Column<DateTime>(type: "datetime2", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_Morabbi_point_transactions", x => x.Id);
                    table.ForeignKey(
                        name: "FK_Morabbi_point_transactions_Morabbi_branches_BranchId",
                        column: x => x.BranchId,
                        principalSchema: "morabbi",
                        principalTable: "Morabbi_branches",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.SetNull);
                    table.ForeignKey(
                        name: "FK_Morabbi_point_transactions_Morabbi_users_UserId",
                        column: x => x.UserId,
                        principalSchema: "morabbi",
                        principalTable: "Morabbi_users",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "Morabbi_push_subscriptions",
                schema: "morabbi",
                columns: table => new
                {
                    Id = table.Column<int>(type: "int", nullable: false)
                        .Annotation("SqlServer:Identity", "1, 1"),
                    UserId = table.Column<int>(type: "int", nullable: true),
                    Endpoint = table.Column<string>(type: "nvarchar(1000)", nullable: false),
                    P256dh = table.Column<string>(type: "nvarchar(256)", nullable: false),
                    Auth = table.Column<string>(type: "nvarchar(256)", nullable: false),
                    UserAgent = table.Column<string>(type: "nvarchar(max)", nullable: true),
                    CreatedAt = table.Column<DateTime>(type: "datetime2", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "datetime2", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_Morabbi_push_subscriptions", x => x.Id);
                    table.ForeignKey(
                        name: "FK_Morabbi_push_subscriptions_Morabbi_users_UserId",
                        column: x => x.UserId,
                        principalSchema: "morabbi",
                        principalTable: "Morabbi_users",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.SetNull);
                });

            migrationBuilder.CreateTable(
                name: "Morabbi_recognitions",
                schema: "morabbi",
                columns: table => new
                {
                    Id = table.Column<int>(type: "int", nullable: false)
                        .Annotation("SqlServer:Identity", "1, 1"),
                    UserId = table.Column<int>(type: "int", nullable: false),
                    BranchId = table.Column<int>(type: "int", nullable: true),
                    Level = table.Column<string>(type: "nvarchar(50)", nullable: false),
                    Title = table.Column<string>(type: "nvarchar(200)", nullable: false),
                    Description = table.Column<string>(type: "nvarchar(500)", nullable: true),
                    Period = table.Column<string>(type: "nvarchar(100)", nullable: true),
                    AwardedBy = table.Column<string>(type: "nvarchar(200)", nullable: true),
                    AiSuggested = table.Column<bool>(type: "bit", nullable: false),
                    CreatedAt = table.Column<DateTime>(type: "datetime2", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_Morabbi_recognitions", x => x.Id);
                    table.ForeignKey(
                        name: "FK_Morabbi_recognitions_Morabbi_branches_BranchId",
                        column: x => x.BranchId,
                        principalSchema: "morabbi",
                        principalTable: "Morabbi_branches",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.SetNull);
                    table.ForeignKey(
                        name: "FK_Morabbi_recognitions_Morabbi_users_UserId",
                        column: x => x.UserId,
                        principalSchema: "morabbi",
                        principalTable: "Morabbi_users",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "Morabbi_sessions",
                schema: "morabbi",
                columns: table => new
                {
                    Id = table.Column<int>(type: "int", nullable: false)
                        .Annotation("SqlServer:Identity", "1, 1"),
                    InstructorId = table.Column<int>(type: "int", nullable: false),
                    Name = table.Column<string>(type: "nvarchar(200)", nullable: false),
                    Date = table.Column<string>(type: "nvarchar(20)", nullable: true),
                    Title = table.Column<string>(type: "nvarchar(300)", nullable: false),
                    Attendees = table.Column<string>(type: "nvarchar(500)", nullable: true),
                    Place = table.Column<string>(type: "nvarchar(300)", nullable: true),
                    Agenda = table.Column<string>(type: "nvarchar(max)", nullable: true),
                    Decisions = table.Column<string>(type: "nvarchar(max)", nullable: true),
                    Followup = table.Column<string>(type: "nvarchar(max)", nullable: true),
                    Note = table.Column<string>(type: "nvarchar(max)", nullable: true),
                    CreatedAt = table.Column<DateTime>(type: "datetime2", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_Morabbi_sessions", x => x.Id);
                    table.ForeignKey(
                        name: "FK_Morabbi_sessions_Morabbi_users_InstructorId",
                        column: x => x.InstructorId,
                        principalSchema: "morabbi",
                        principalTable: "Morabbi_users",
                        principalColumn: "Id");
                });

            migrationBuilder.CreateTable(
                name: "Morabbi_tasks",
                schema: "morabbi",
                columns: table => new
                {
                    Id = table.Column<int>(type: "int", nullable: false)
                        .Annotation("SqlServer:Identity", "1, 1"),
                    InstructorId = table.Column<int>(type: "int", nullable: false),
                    Text = table.Column<string>(type: "nvarchar(500)", nullable: false),
                    Priority = table.Column<string>(type: "nvarchar(50)", nullable: false),
                    Due = table.Column<string>(type: "nvarchar(20)", nullable: true),
                    Done = table.Column<bool>(type: "bit", nullable: false),
                    CreatedAt = table.Column<DateTime>(type: "datetime2", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_Morabbi_tasks", x => x.Id);
                    table.ForeignKey(
                        name: "FK_Morabbi_tasks_Morabbi_users_InstructorId",
                        column: x => x.InstructorId,
                        principalSchema: "morabbi",
                        principalTable: "Morabbi_users",
                        principalColumn: "Id");
                });

            migrationBuilder.CreateIndex(
                name: "IX_Morabbi_attendance_PersonId_Date",
                schema: "morabbi",
                table: "Morabbi_attendance",
                columns: new[] { "PersonId", "Date" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_Morabbi_branches_Code",
                schema: "morabbi",
                table: "Morabbi_branches",
                column: "Code",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_Morabbi_branches_MaktabId",
                schema: "morabbi",
                table: "Morabbi_branches",
                column: "MaktabId");

            migrationBuilder.CreateIndex(
                name: "IX_Morabbi_comments_AuthorId",
                schema: "morabbi",
                table: "Morabbi_comments",
                column: "AuthorId");

            migrationBuilder.CreateIndex(
                name: "IX_Morabbi_comments_ParentId",
                schema: "morabbi",
                table: "Morabbi_comments",
                column: "ParentId");

            migrationBuilder.CreateIndex(
                name: "IX_Morabbi_comments_TargetType_TargetId",
                schema: "morabbi",
                table: "Morabbi_comments",
                columns: new[] { "TargetType", "TargetId" });

            migrationBuilder.CreateIndex(
                name: "IX_Morabbi_daily_reports_BranchId",
                schema: "morabbi",
                table: "Morabbi_daily_reports",
                column: "BranchId");

            migrationBuilder.CreateIndex(
                name: "IX_Morabbi_daily_reports_EvaluatorId",
                schema: "morabbi",
                table: "Morabbi_daily_reports",
                column: "EvaluatorId");

            migrationBuilder.CreateIndex(
                name: "IX_Morabbi_daily_reports_InstructorId",
                schema: "morabbi",
                table: "Morabbi_daily_reports",
                column: "InstructorId");

            migrationBuilder.CreateIndex(
                name: "IX_Morabbi_daily_trackers_InstructorId_Date",
                schema: "morabbi",
                table: "Morabbi_daily_trackers",
                columns: new[] { "InstructorId", "Date" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_Morabbi_evaluations_EvaluatorId",
                schema: "morabbi",
                table: "Morabbi_evaluations",
                column: "EvaluatorId");

            migrationBuilder.CreateIndex(
                name: "IX_Morabbi_evaluations_TargetType_TargetId",
                schema: "morabbi",
                table: "Morabbi_evaluations",
                columns: new[] { "TargetType", "TargetId" });

            migrationBuilder.CreateIndex(
                name: "IX_Morabbi_hadith_chunks_HadithId_ChunkIndex",
                schema: "morabbi",
                table: "Morabbi_hadith_chunks",
                columns: new[] { "HadithId", "ChunkIndex" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_Morabbi_hadiths_Source",
                schema: "morabbi",
                table: "Morabbi_hadiths",
                column: "Source");

            migrationBuilder.CreateIndex(
                name: "IX_Morabbi_lesson_plans_BranchId",
                schema: "morabbi",
                table: "Morabbi_lesson_plans",
                column: "BranchId");

            migrationBuilder.CreateIndex(
                name: "IX_Morabbi_lesson_plans_EvaluatorId",
                schema: "morabbi",
                table: "Morabbi_lesson_plans",
                column: "EvaluatorId");

            migrationBuilder.CreateIndex(
                name: "IX_Morabbi_lesson_plans_InstructorId",
                schema: "morabbi",
                table: "Morabbi_lesson_plans",
                column: "InstructorId");

            migrationBuilder.CreateIndex(
                name: "IX_Morabbi_maktabs_Code",
                schema: "morabbi",
                table: "Morabbi_maktabs",
                column: "Code",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_Morabbi_maktabs_Name",
                schema: "morabbi",
                table: "Morabbi_maktabs",
                column: "Name",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_Morabbi_methodologies_Name",
                schema: "morabbi",
                table: "Morabbi_methodologies",
                column: "Name",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_Morabbi_notifications_UserId",
                schema: "morabbi",
                table: "Morabbi_notifications",
                column: "UserId");

            migrationBuilder.CreateIndex(
                name: "IX_Morabbi_people_Name",
                schema: "morabbi",
                table: "Morabbi_people",
                column: "Name");

            migrationBuilder.CreateIndex(
                name: "IX_Morabbi_point_transactions_BranchId",
                schema: "morabbi",
                table: "Morabbi_point_transactions",
                column: "BranchId");

            migrationBuilder.CreateIndex(
                name: "IX_Morabbi_point_transactions_UserId",
                schema: "morabbi",
                table: "Morabbi_point_transactions",
                column: "UserId");

            migrationBuilder.CreateIndex(
                name: "IX_Morabbi_push_subscriptions_Endpoint",
                schema: "morabbi",
                table: "Morabbi_push_subscriptions",
                column: "Endpoint",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_Morabbi_push_subscriptions_UserId",
                schema: "morabbi",
                table: "Morabbi_push_subscriptions",
                column: "UserId");

            migrationBuilder.CreateIndex(
                name: "IX_Morabbi_quran_verses_Surah",
                schema: "morabbi",
                table: "Morabbi_quran_verses",
                column: "Surah");

            migrationBuilder.CreateIndex(
                name: "IX_Morabbi_recognitions_BranchId",
                schema: "morabbi",
                table: "Morabbi_recognitions",
                column: "BranchId");

            migrationBuilder.CreateIndex(
                name: "IX_Morabbi_recognitions_UserId",
                schema: "morabbi",
                table: "Morabbi_recognitions",
                column: "UserId");

            migrationBuilder.CreateIndex(
                name: "IX_Morabbi_sessions_InstructorId",
                schema: "morabbi",
                table: "Morabbi_sessions",
                column: "InstructorId");

            migrationBuilder.CreateIndex(
                name: "IX_Morabbi_tasks_InstructorId",
                schema: "morabbi",
                table: "Morabbi_tasks",
                column: "InstructorId");

            migrationBuilder.CreateIndex(
                name: "IX_Morabbi_users_BranchId",
                schema: "morabbi",
                table: "Morabbi_users",
                column: "BranchId");

            migrationBuilder.CreateIndex(
                name: "IX_Morabbi_users_MaktabId",
                schema: "morabbi",
                table: "Morabbi_users",
                column: "MaktabId");

            migrationBuilder.CreateIndex(
                name: "IX_Morabbi_users_NationalId",
                schema: "morabbi",
                table: "Morabbi_users",
                column: "NationalId",
                unique: true,
                filter: "[NationalId] IS NOT NULL");

            migrationBuilder.CreateIndex(
                name: "IX_Morabbi_users_Phone",
                schema: "morabbi",
                table: "Morabbi_users",
                column: "Phone",
                unique: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "Morabbi_attendance",
                schema: "morabbi");

            migrationBuilder.DropTable(
                name: "Morabbi_books",
                schema: "morabbi");

            migrationBuilder.DropTable(
                name: "Morabbi_comments",
                schema: "morabbi");

            migrationBuilder.DropTable(
                name: "Morabbi_daily_reports",
                schema: "morabbi");

            migrationBuilder.DropTable(
                name: "Morabbi_daily_trackers",
                schema: "morabbi");

            migrationBuilder.DropTable(
                name: "Morabbi_evaluation_criteria",
                schema: "morabbi");

            migrationBuilder.DropTable(
                name: "Morabbi_evaluations",
                schema: "morabbi");

            migrationBuilder.DropTable(
                name: "Morabbi_hadith_chunks",
                schema: "morabbi");

            migrationBuilder.DropTable(
                name: "Morabbi_lesson_plans",
                schema: "morabbi");

            migrationBuilder.DropTable(
                name: "Morabbi_methodologies",
                schema: "morabbi");

            migrationBuilder.DropTable(
                name: "Morabbi_notifications",
                schema: "morabbi");

            migrationBuilder.DropTable(
                name: "Morabbi_point_transactions",
                schema: "morabbi");

            migrationBuilder.DropTable(
                name: "Morabbi_push_subscriptions",
                schema: "morabbi");

            migrationBuilder.DropTable(
                name: "Morabbi_quran_verses",
                schema: "morabbi");

            migrationBuilder.DropTable(
                name: "Morabbi_recognitions",
                schema: "morabbi");

            migrationBuilder.DropTable(
                name: "Morabbi_sessions",
                schema: "morabbi");

            migrationBuilder.DropTable(
                name: "Morabbi_tasks",
                schema: "morabbi");

            migrationBuilder.DropTable(
                name: "Morabbi_people",
                schema: "morabbi");

            migrationBuilder.DropTable(
                name: "Morabbi_hadiths",
                schema: "morabbi");

            migrationBuilder.DropTable(
                name: "Morabbi_users",
                schema: "morabbi");

            migrationBuilder.DropTable(
                name: "Morabbi_branches",
                schema: "morabbi");

            migrationBuilder.DropTable(
                name: "Morabbi_maktabs",
                schema: "morabbi");
        }
    }
}
