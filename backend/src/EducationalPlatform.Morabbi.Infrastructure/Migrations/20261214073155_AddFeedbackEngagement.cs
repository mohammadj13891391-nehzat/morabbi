using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace EducationalPlatform.Morabbi.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class AddFeedbackEngagement : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<bool>(
                name: "IsHelpful",
                schema: "morabbi",
                table: "Morabbi_user_feedback",
                type: "bit",
                nullable: false,
                defaultValue: false);

            migrationBuilder.AddColumn<bool>(
                name: "PointsAwarded",
                schema: "morabbi",
                table: "Morabbi_user_feedback",
                type: "bit",
                nullable: false,
                defaultValue: false);

            migrationBuilder.AddColumn<string>(
                name: "ScreenshotPath",
                schema: "morabbi",
                table: "Morabbi_user_feedback",
                type: "nvarchar(500)",
                nullable: true);

            migrationBuilder.AddColumn<DateTime>(
                name: "UserSeenAt",
                schema: "morabbi",
                table: "Morabbi_user_feedback",
                type: "datetime2",
                nullable: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "IsHelpful",
                schema: "morabbi",
                table: "Morabbi_user_feedback");

            migrationBuilder.DropColumn(
                name: "PointsAwarded",
                schema: "morabbi",
                table: "Morabbi_user_feedback");

            migrationBuilder.DropColumn(
                name: "ScreenshotPath",
                schema: "morabbi",
                table: "Morabbi_user_feedback");

            migrationBuilder.DropColumn(
                name: "UserSeenAt",
                schema: "morabbi",
                table: "Morabbi_user_feedback");
        }
    }
}
