using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace EducationalPlatform.Morabbi.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class AddUserSecondRole : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "SecondRole",
                schema: "morabbi",
                table: "Morabbi_users",
                type: "nvarchar(50)",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "SecondRoleApprovedBy",
                schema: "morabbi",
                table: "Morabbi_users",
                type: "nvarchar(200)",
                nullable: true);

            migrationBuilder.AddColumn<DateTime>(
                name: "SecondRoleRequestedAt",
                schema: "morabbi",
                table: "Morabbi_users",
                type: "datetime2",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "SecondRoleStatus",
                schema: "morabbi",
                table: "Morabbi_users",
                type: "nvarchar(20)",
                nullable: true);

            migrationBuilder.CreateIndex(
                name: "IX_Morabbi_users_ApprovalStatus",
                schema: "morabbi",
                table: "Morabbi_users",
                column: "ApprovalStatus");

            migrationBuilder.CreateIndex(
                name: "IX_Morabbi_users_SecondRoleStatus",
                schema: "morabbi",
                table: "Morabbi_users",
                column: "SecondRoleStatus");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "IX_Morabbi_users_ApprovalStatus",
                schema: "morabbi",
                table: "Morabbi_users");

            migrationBuilder.DropIndex(
                name: "IX_Morabbi_users_SecondRoleStatus",
                schema: "morabbi",
                table: "Morabbi_users");

            migrationBuilder.DropColumn(
                name: "SecondRole",
                schema: "morabbi",
                table: "Morabbi_users");

            migrationBuilder.DropColumn(
                name: "SecondRoleApprovedBy",
                schema: "morabbi",
                table: "Morabbi_users");

            migrationBuilder.DropColumn(
                name: "SecondRoleRequestedAt",
                schema: "morabbi",
                table: "Morabbi_users");

            migrationBuilder.DropColumn(
                name: "SecondRoleStatus",
                schema: "morabbi",
                table: "Morabbi_users");
        }
    }
}
