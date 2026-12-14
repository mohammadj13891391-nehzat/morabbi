using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace EducationalPlatform.Morabbi.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class AddUserFeedback : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "Morabbi_user_feedback",
                schema: "morabbi",
                columns: table => new
                {
                    Id = table.Column<int>(type: "int", nullable: false)
                        .Annotation("SqlServer:Identity", "1, 1"),
                    UserId = table.Column<int>(type: "int", nullable: true),
                    PageUrl = table.Column<string>(type: "nvarchar(500)", nullable: true),
                    Category = table.Column<string>(type: "nvarchar(20)", nullable: false),
                    Message = table.Column<string>(type: "nvarchar(4000)", nullable: false),
                    Status = table.Column<string>(type: "nvarchar(20)", nullable: false),
                    Priority = table.Column<string>(type: "nvarchar(10)", nullable: false),
                    AdminNote = table.Column<string>(type: "nvarchar(2000)", nullable: true),
                    ResolvedBy = table.Column<string>(type: "nvarchar(200)", nullable: true),
                    CreatedAt = table.Column<DateTime>(type: "datetime2", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "datetime2", nullable: true),
                    ResolvedAt = table.Column<DateTime>(type: "datetime2", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_Morabbi_user_feedback", x => x.Id);
                    table.ForeignKey(
                        name: "FK_Morabbi_user_feedback_Morabbi_users_UserId",
                        column: x => x.UserId,
                        principalSchema: "morabbi",
                        principalTable: "Morabbi_users",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.SetNull);
                });

            migrationBuilder.CreateTable(
                name: "Morabbi_feedback_votes",
                schema: "morabbi",
                columns: table => new
                {
                    Id = table.Column<int>(type: "int", nullable: false)
                        .Annotation("SqlServer:Identity", "1, 1"),
                    FeedbackId = table.Column<int>(type: "int", nullable: false),
                    UserId = table.Column<int>(type: "int", nullable: false),
                    CreatedAt = table.Column<DateTime>(type: "datetime2", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_Morabbi_feedback_votes", x => x.Id);
                    table.ForeignKey(
                        name: "FK_Morabbi_feedback_votes_Morabbi_user_feedback_FeedbackId",
                        column: x => x.FeedbackId,
                        principalSchema: "morabbi",
                        principalTable: "Morabbi_user_feedback",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "FK_Morabbi_feedback_votes_Morabbi_users_UserId",
                        column: x => x.UserId,
                        principalSchema: "morabbi",
                        principalTable: "Morabbi_users",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "IX_Morabbi_feedback_votes_FeedbackId_UserId",
                schema: "morabbi",
                table: "Morabbi_feedback_votes",
                columns: new[] { "FeedbackId", "UserId" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_Morabbi_feedback_votes_UserId",
                schema: "morabbi",
                table: "Morabbi_feedback_votes",
                column: "UserId");

            migrationBuilder.CreateIndex(
                name: "IX_Morabbi_user_feedback_Category",
                schema: "morabbi",
                table: "Morabbi_user_feedback",
                column: "Category");

            migrationBuilder.CreateIndex(
                name: "IX_Morabbi_user_feedback_CreatedAt",
                schema: "morabbi",
                table: "Morabbi_user_feedback",
                column: "CreatedAt");

            migrationBuilder.CreateIndex(
                name: "IX_Morabbi_user_feedback_Status",
                schema: "morabbi",
                table: "Morabbi_user_feedback",
                column: "Status");

            migrationBuilder.CreateIndex(
                name: "IX_Morabbi_user_feedback_UserId",
                schema: "morabbi",
                table: "Morabbi_user_feedback",
                column: "UserId");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "Morabbi_feedback_votes",
                schema: "morabbi");

            migrationBuilder.DropTable(
                name: "Morabbi_user_feedback",
                schema: "morabbi");
        }
    }
}
