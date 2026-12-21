using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace EducationalPlatform.Morabbi.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class AddUserBranches : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "Gender",
                schema: "morabbi",
                table: "Morabbi_users",
                type: "nvarchar(10)",
                nullable: true);

            migrationBuilder.AddColumn<int>(
                name: "BranchId",
                schema: "morabbi",
                table: "Morabbi_people",
                type: "int",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "Note",
                schema: "morabbi",
                table: "Morabbi_attendance",
                type: "nvarchar(300)",
                nullable: true);

            migrationBuilder.CreateTable(
                name: "Morabbi_user_branches",
                schema: "morabbi",
                columns: table => new
                {
                    UserId = table.Column<int>(type: "int", nullable: false),
                    BranchId = table.Column<int>(type: "int", nullable: false),
                    CreatedAt = table.Column<DateTime>(type: "datetime2", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_Morabbi_user_branches", x => new { x.UserId, x.BranchId });
                    table.ForeignKey(
                        name: "FK_Morabbi_user_branches_Morabbi_branches_BranchId",
                        column: x => x.BranchId,
                        principalSchema: "morabbi",
                        principalTable: "Morabbi_branches",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_Morabbi_user_branches_Morabbi_users_UserId",
                        column: x => x.UserId,
                        principalSchema: "morabbi",
                        principalTable: "Morabbi_users",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "IX_Morabbi_people_BranchId",
                schema: "morabbi",
                table: "Morabbi_people",
                column: "BranchId");

            migrationBuilder.CreateIndex(
                name: "IX_Morabbi_user_branches_BranchId",
                schema: "morabbi",
                table: "Morabbi_user_branches",
                column: "BranchId");

            migrationBuilder.AddForeignKey(
                name: "FK_Morabbi_people_Morabbi_branches_BranchId",
                schema: "morabbi",
                table: "Morabbi_people",
                column: "BranchId",
                principalSchema: "morabbi",
                principalTable: "Morabbi_branches",
                principalColumn: "Id",
                onDelete: ReferentialAction.SetNull);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_Morabbi_people_Morabbi_branches_BranchId",
                schema: "morabbi",
                table: "Morabbi_people");

            migrationBuilder.DropTable(
                name: "Morabbi_user_branches",
                schema: "morabbi");

            migrationBuilder.DropIndex(
                name: "IX_Morabbi_people_BranchId",
                schema: "morabbi",
                table: "Morabbi_people");

            migrationBuilder.DropColumn(
                name: "Gender",
                schema: "morabbi",
                table: "Morabbi_users");

            migrationBuilder.DropColumn(
                name: "BranchId",
                schema: "morabbi",
                table: "Morabbi_people");

            migrationBuilder.DropColumn(
                name: "Note",
                schema: "morabbi",
                table: "Morabbi_attendance");
        }
    }
}
