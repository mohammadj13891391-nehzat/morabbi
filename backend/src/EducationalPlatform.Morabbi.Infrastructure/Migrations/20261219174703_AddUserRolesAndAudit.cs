using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace EducationalPlatform.Morabbi.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class AddUserRolesAndAudit : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            // ⚠️ ستون Checklist در مهاجت AddEvaluationChecklist اضافه شده (دیزاینر آن مهاجت
            // هم‌زمان به‌روز نشده بود و EF این ستون را دوباره در diff می‌آورد) — اینجا حذف شد
            // تا روی دیتابیس تازه «Column already exists» نگیرد.
            migrationBuilder.CreateTable(
                name: "Morabbi_audit_logs",
                schema: "morabbi",
                columns: table => new
                {
                    Id = table.Column<int>(type: "int", nullable: false)
                        .Annotation("SqlServer:Identity", "1, 1"),
                    Action = table.Column<string>(type: "nvarchar(60)", nullable: false),
                    TargetUserId = table.Column<int>(type: "int", nullable: true),
                    ActorUserId = table.Column<int>(type: "int", nullable: true),
                    ActorName = table.Column<string>(type: "nvarchar(200)", nullable: true),
                    OldValue = table.Column<string>(type: "nvarchar(max)", nullable: true),
                    NewValue = table.Column<string>(type: "nvarchar(max)", nullable: true),
                    Note = table.Column<string>(type: "nvarchar(300)", nullable: true),
                    CreatedAt = table.Column<DateTime>(type: "datetime2", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_Morabbi_audit_logs", x => x.Id);
                    table.ForeignKey(
                        name: "FK_Morabbi_audit_logs_Morabbi_users_TargetUserId",
                        column: x => x.TargetUserId,
                        principalSchema: "morabbi",
                        principalTable: "Morabbi_users",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.SetNull);
                });

            migrationBuilder.CreateTable(
                name: "Morabbi_user_roles",
                schema: "morabbi",
                columns: table => new
                {
                    Id = table.Column<int>(type: "int", nullable: false)
                        .Annotation("SqlServer:Identity", "1, 1"),
                    UserId = table.Column<int>(type: "int", nullable: false),
                    Role = table.Column<string>(type: "nvarchar(50)", nullable: false),
                    Status = table.Column<string>(type: "nvarchar(20)", nullable: false),
                    RequestedAt = table.Column<DateTime>(type: "datetime2", nullable: true),
                    RequestedByName = table.Column<string>(type: "nvarchar(200)", nullable: true),
                    ApprovedAt = table.Column<DateTime>(type: "datetime2", nullable: true),
                    ApprovedByName = table.Column<string>(type: "nvarchar(200)", nullable: true),
                    RevokedAt = table.Column<DateTime>(type: "datetime2", nullable: true),
                    RevokedByName = table.Column<string>(type: "nvarchar(200)", nullable: true),
                    CreatedAt = table.Column<DateTime>(type: "datetime2", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "datetime2", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_Morabbi_user_roles", x => x.Id);
                    table.ForeignKey(
                        name: "FK_Morabbi_user_roles_Morabbi_users_UserId",
                        column: x => x.UserId,
                        principalSchema: "morabbi",
                        principalTable: "Morabbi_users",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "IX_Morabbi_audit_logs_Action_CreatedAt",
                schema: "morabbi",
                table: "Morabbi_audit_logs",
                columns: new[] { "Action", "CreatedAt" });

            migrationBuilder.CreateIndex(
                name: "IX_Morabbi_audit_logs_TargetUserId",
                schema: "morabbi",
                table: "Morabbi_audit_logs",
                column: "TargetUserId");

            migrationBuilder.CreateIndex(
                name: "IX_Morabbi_user_roles_Role_Status",
                schema: "morabbi",
                table: "Morabbi_user_roles",
                columns: new[] { "Role", "Status" });

            migrationBuilder.CreateIndex(
                name: "IX_Morabbi_user_roles_UserId_Role",
                schema: "morabbi",
                table: "Morabbi_user_roles",
                columns: new[] { "UserId", "Role" },
                unique: true);
            migrationBuilder.Sql(@"
INSERT INTO [morabbi].[Morabbi_user_roles]
    (UserId, Role, Status, RequestedAt, RequestedByName, ApprovedAt, ApprovedByName, CreatedAt, UpdatedAt)
SELECT u.Id, u.SecondRole, N'approved', u.SecondRoleRequestedAt, NULL, NULL, u.SecondRoleApprovedBy, SYSUTCDATETIME(), SYSUTCDATETIME()
FROM [morabbi].[Morabbi_users] AS u
WHERE u.SecondRole IS NOT NULL AND LTRIM(RTRIM(u.SecondRole)) <> N''
  AND u.SecondRoleStatus = N'approved'
  AND NOT EXISTS (SELECT 1 FROM [morabbi].[Morabbi_user_roles] AS r
                  WHERE r.UserId = u.Id AND r.Role = u.SecondRole);");

            migrationBuilder.Sql(@"
INSERT INTO [morabbi].[Morabbi_user_roles]
    (UserId, Role, Status, RequestedAt, RequestedByName, CreatedAt, UpdatedAt)
SELECT u.Id, u.SecondRole, N'pending', u.SecondRoleRequestedAt, NULL, SYSUTCDATETIME(), SYSUTCDATETIME()
FROM [morabbi].[Morabbi_users] AS u
WHERE u.SecondRole IS NOT NULL AND LTRIM(RTRIM(u.SecondRole)) <> N''
  AND u.SecondRoleStatus = N'pending'
  AND NOT EXISTS (SELECT 1 FROM [morabbi].[Morabbi_user_roles] AS r
                  WHERE r.UserId = u.Id AND r.Role = u.SecondRole);");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "Morabbi_audit_logs",
                schema: "morabbi");

            migrationBuilder.DropTable(
                name: "Morabbi_user_roles",
                schema: "morabbi");
        }
    }
}
