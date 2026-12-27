using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace EducationalPlatform.Morabbi.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class AddAcademyModule : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "CoachLevel",
                schema: "morabbi",
                table: "Morabbi_users",
                type: "nvarchar(30)",
                nullable: true);

            migrationBuilder.CreateTable(
                name: "Morabbi_training_courses",
                schema: "morabbi",
                columns: table => new
                {
                    Id = table.Column<int>(type: "int", nullable: false)
                        .Annotation("SqlServer:Identity", "1, 1"),
                    Title = table.Column<string>(type: "nvarchar(200)", nullable: false),
                    Description = table.Column<string>(type: "nvarchar(max)", nullable: true),
                    CourseLevel = table.Column<int>(type: "int", nullable: false),
                    PassScore = table.Column<int>(type: "int", nullable: false),
                    Status = table.Column<string>(type: "nvarchar(20)", nullable: false),
                    StartsAt = table.Column<DateTime>(type: "datetime2", nullable: true),
                    BonusNote = table.Column<string>(type: "nvarchar(500)", nullable: true),
                    CreatedAt = table.Column<DateTime>(type: "datetime2", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "datetime2", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_Morabbi_training_courses", x => x.Id);
                });

            migrationBuilder.CreateTable(
                name: "Morabbi_training_enrollments",
                schema: "morabbi",
                columns: table => new
                {
                    Id = table.Column<int>(type: "int", nullable: false)
                        .Annotation("SqlServer:Identity", "1, 1"),
                    CourseId = table.Column<int>(type: "int", nullable: false),
                    UserId = table.Column<int>(type: "int", nullable: false),
                    BranchId = table.Column<int>(type: "int", nullable: true),
                    Status = table.Column<string>(type: "nvarchar(20)", nullable: false),
                    StartedAt = table.Column<DateTime>(type: "datetime2", nullable: false),
                    CompletedAt = table.Column<DateTime>(type: "datetime2", nullable: true),
                    FinalScore = table.Column<decimal>(type: "decimal(9,2)", precision: 9, scale: 2, nullable: true),
                    Grade = table.Column<string>(type: "nvarchar(20)", nullable: true),
                    CreatedAt = table.Column<DateTime>(type: "datetime2", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "datetime2", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_Morabbi_training_enrollments", x => x.Id);
                    table.ForeignKey(
                        name: "FK_Morabbi_training_enrollments_Morabbi_branches_BranchId",
                        column: x => x.BranchId,
                        principalSchema: "morabbi",
                        principalTable: "Morabbi_branches",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.SetNull);
                    table.ForeignKey(
                        name: "FK_Morabbi_training_enrollments_Morabbi_training_courses_CourseId",
                        column: x => x.CourseId,
                        principalSchema: "morabbi",
                        principalTable: "Morabbi_training_courses",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "FK_Morabbi_training_enrollments_Morabbi_users_UserId",
                        column: x => x.UserId,
                        principalSchema: "morabbi",
                        principalTable: "Morabbi_users",
                        principalColumn: "Id");
                });

            migrationBuilder.CreateTable(
                name: "Morabbi_training_lessons",
                schema: "morabbi",
                columns: table => new
                {
                    Id = table.Column<int>(type: "int", nullable: false)
                        .Annotation("SqlServer:Identity", "1, 1"),
                    CourseId = table.Column<int>(type: "int", nullable: false),
                    WeekNo = table.Column<int>(type: "int", nullable: false),
                    Title = table.Column<string>(type: "nvarchar(300)", nullable: false),
                    ContentMd = table.Column<string>(type: "nvarchar(max)", nullable: true),
                    ExerciseType = table.Column<string>(type: "nvarchar(20)", nullable: false),
                    TaskNote = table.Column<string>(type: "nvarchar(max)", nullable: true),
                    CreatedAt = table.Column<DateTime>(type: "datetime2", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "datetime2", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_Morabbi_training_lessons", x => x.Id);
                    table.ForeignKey(
                        name: "FK_Morabbi_training_lessons_Morabbi_training_courses_CourseId",
                        column: x => x.CourseId,
                        principalSchema: "morabbi",
                        principalTable: "Morabbi_training_courses",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "Morabbi_training_certifications",
                schema: "morabbi",
                columns: table => new
                {
                    Id = table.Column<int>(type: "int", nullable: false)
                        .Annotation("SqlServer:Identity", "1, 1"),
                    EnrollmentId = table.Column<int>(type: "int", nullable: false),
                    UserId = table.Column<int>(type: "int", nullable: false),
                    CourseId = table.Column<int>(type: "int", nullable: false),
                    CertificateNo = table.Column<string>(type: "nvarchar(40)", nullable: false),
                    BaseScore = table.Column<decimal>(type: "decimal(9,2)", precision: 9, scale: 2, nullable: false),
                    BonusPoints = table.Column<int>(type: "int", nullable: false),
                    FinalScore = table.Column<decimal>(type: "decimal(9,2)", precision: 9, scale: 2, nullable: false),
                    Grade = table.Column<string>(type: "nvarchar(20)", nullable: false),
                    IssuedById = table.Column<int>(type: "int", nullable: false),
                    IssuedAt = table.Column<DateTime>(type: "datetime2", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_Morabbi_training_certifications", x => x.Id);
                    table.ForeignKey(
                        name: "FK_Morabbi_training_certifications_Morabbi_training_courses_CourseId",
                        column: x => x.CourseId,
                        principalSchema: "morabbi",
                        principalTable: "Morabbi_training_courses",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_Morabbi_training_certifications_Morabbi_training_enrollments_EnrollmentId",
                        column: x => x.EnrollmentId,
                        principalSchema: "morabbi",
                        principalTable: "Morabbi_training_enrollments",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "FK_Morabbi_training_certifications_Morabbi_users_IssuedById",
                        column: x => x.IssuedById,
                        principalSchema: "morabbi",
                        principalTable: "Morabbi_users",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_Morabbi_training_certifications_Morabbi_users_UserId",
                        column: x => x.UserId,
                        principalSchema: "morabbi",
                        principalTable: "Morabbi_users",
                        principalColumn: "Id");
                });

            migrationBuilder.CreateTable(
                name: "Morabbi_training_submissions",
                schema: "morabbi",
                columns: table => new
                {
                    Id = table.Column<int>(type: "int", nullable: false)
                        .Annotation("SqlServer:Identity", "1, 1"),
                    EnrollmentId = table.Column<int>(type: "int", nullable: false),
                    LessonId = table.Column<int>(type: "int", nullable: false),
                    UserId = table.Column<int>(type: "int", nullable: false),
                    TargetType = table.Column<string>(type: "nvarchar(20)", nullable: false),
                    TargetId = table.Column<int>(type: "int", nullable: false),
                    Status = table.Column<string>(type: "nvarchar(20)", nullable: false),
                    Score = table.Column<decimal>(type: "decimal(9,2)", precision: 9, scale: 2, nullable: true),
                    FirstTryPassed = table.Column<bool>(type: "bit", nullable: false),
                    OnTime = table.Column<bool>(type: "bit", nullable: false),
                    SubmittedAt = table.Column<DateTime>(type: "datetime2", nullable: true),
                    ReviewedAt = table.Column<DateTime>(type: "datetime2", nullable: true),
                    ReviewedById = table.Column<int>(type: "int", nullable: true),
                    ReviewNote = table.Column<string>(type: "nvarchar(500)", nullable: true),
                    CreatedAt = table.Column<DateTime>(type: "datetime2", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "datetime2", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_Morabbi_training_submissions", x => x.Id);
                    table.ForeignKey(
                        name: "FK_Morabbi_training_submissions_Morabbi_training_enrollments_EnrollmentId",
                        column: x => x.EnrollmentId,
                        principalSchema: "morabbi",
                        principalTable: "Morabbi_training_enrollments",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "FK_Morabbi_training_submissions_Morabbi_training_lessons_LessonId",
                        column: x => x.LessonId,
                        principalSchema: "morabbi",
                        principalTable: "Morabbi_training_lessons",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_Morabbi_training_submissions_Morabbi_users_UserId",
                        column: x => x.UserId,
                        principalSchema: "morabbi",
                        principalTable: "Morabbi_users",
                        principalColumn: "Id");
                });

            migrationBuilder.CreateIndex(
                name: "IX_Morabbi_training_certifications_CertificateNo",
                schema: "morabbi",
                table: "Morabbi_training_certifications",
                column: "CertificateNo",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_Morabbi_training_certifications_CourseId",
                schema: "morabbi",
                table: "Morabbi_training_certifications",
                column: "CourseId");

            migrationBuilder.CreateIndex(
                name: "IX_Morabbi_training_certifications_EnrollmentId",
                schema: "morabbi",
                table: "Morabbi_training_certifications",
                column: "EnrollmentId");

            migrationBuilder.CreateIndex(
                name: "IX_Morabbi_training_certifications_IssuedById",
                schema: "morabbi",
                table: "Morabbi_training_certifications",
                column: "IssuedById");

            migrationBuilder.CreateIndex(
                name: "IX_Morabbi_training_certifications_UserId",
                schema: "morabbi",
                table: "Morabbi_training_certifications",
                column: "UserId");

            migrationBuilder.CreateIndex(
                name: "IX_Morabbi_training_courses_Status",
                schema: "morabbi",
                table: "Morabbi_training_courses",
                column: "Status");

            migrationBuilder.CreateIndex(
                name: "IX_Morabbi_training_enrollments_BranchId",
                schema: "morabbi",
                table: "Morabbi_training_enrollments",
                column: "BranchId");

            migrationBuilder.CreateIndex(
                name: "IX_Morabbi_training_enrollments_CourseId_UserId",
                schema: "morabbi",
                table: "Morabbi_training_enrollments",
                columns: new[] { "CourseId", "UserId" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_Morabbi_training_enrollments_Status",
                schema: "morabbi",
                table: "Morabbi_training_enrollments",
                column: "Status");

            migrationBuilder.CreateIndex(
                name: "IX_Morabbi_training_enrollments_UserId",
                schema: "morabbi",
                table: "Morabbi_training_enrollments",
                column: "UserId");

            migrationBuilder.CreateIndex(
                name: "IX_Morabbi_training_lessons_CourseId_WeekNo",
                schema: "morabbi",
                table: "Morabbi_training_lessons",
                columns: new[] { "CourseId", "WeekNo" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_Morabbi_training_submissions_EnrollmentId_LessonId",
                schema: "morabbi",
                table: "Morabbi_training_submissions",
                columns: new[] { "EnrollmentId", "LessonId" });

            migrationBuilder.CreateIndex(
                name: "IX_Morabbi_training_submissions_LessonId",
                schema: "morabbi",
                table: "Morabbi_training_submissions",
                column: "LessonId");

            migrationBuilder.CreateIndex(
                name: "IX_Morabbi_training_submissions_UserId_Status",
                schema: "morabbi",
                table: "Morabbi_training_submissions",
                columns: new[] { "UserId", "Status" });
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "Morabbi_training_certifications",
                schema: "morabbi");

            migrationBuilder.DropTable(
                name: "Morabbi_training_submissions",
                schema: "morabbi");

            migrationBuilder.DropTable(
                name: "Morabbi_training_enrollments",
                schema: "morabbi");

            migrationBuilder.DropTable(
                name: "Morabbi_training_lessons",
                schema: "morabbi");

            migrationBuilder.DropTable(
                name: "Morabbi_training_courses",
                schema: "morabbi");

            migrationBuilder.DropColumn(
                name: "CoachLevel",
                schema: "morabbi",
                table: "Morabbi_users");
        }
    }
}
