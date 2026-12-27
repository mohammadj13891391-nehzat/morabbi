using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace EducationalPlatform.Morabbi.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class AddPolicyTracking : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "Morabbi_policies",
                schema: "morabbi",
                columns: table => new
                {
                    Id = table.Column<int>(type: "int", nullable: false)
                        .Annotation("SqlServer:Identity", "1, 1"),
                    Title = table.Column<string>(type: "nvarchar(300)", nullable: false),
                    Description = table.Column<string>(type: "nvarchar(max)", nullable: true),
                    Category = table.Column<string>(type: "nvarchar(30)", nullable: false),
                    Status = table.Column<string>(type: "nvarchar(20)", nullable: false),
                    Priority = table.Column<string>(type: "nvarchar(10)", nullable: false),
                    StartDate = table.Column<DateTime>(type: "datetime2", nullable: false),
                    DueDate = table.Column<DateTime>(type: "datetime2", nullable: true),
                    OwnerId = table.Column<int>(type: "int", nullable: true),
                    CreatedAt = table.Column<DateTime>(type: "datetime2", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "datetime2", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_Morabbi_policies", x => x.Id);
                    table.ForeignKey(
                        name: "FK_Morabbi_policies_Morabbi_users_OwnerId",
                        column: x => x.OwnerId,
                        principalSchema: "morabbi",
                        principalTable: "Morabbi_users",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.SetNull);
                });

            migrationBuilder.CreateTable(
                name: "Morabbi_policy_branches",
                schema: "morabbi",
                columns: table => new
                {
                    Id = table.Column<int>(type: "int", nullable: false)
                        .Annotation("SqlServer:Identity", "1, 1"),
                    PolicyId = table.Column<int>(type: "int", nullable: false),
                    BranchId = table.Column<int>(type: "int", nullable: false),
                    ProgressPercent = table.Column<int>(type: "int", nullable: false),
                    Notes = table.Column<string>(type: "nvarchar(1000)", nullable: true),
                    UpdatedAt = table.Column<DateTime>(type: "datetime2", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_Morabbi_policy_branches", x => x.Id);
                    table.ForeignKey(
                        name: "FK_Morabbi_policy_branches_Morabbi_branches_BranchId",
                        column: x => x.BranchId,
                        principalSchema: "morabbi",
                        principalTable: "Morabbi_branches",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "FK_Morabbi_policy_branches_Morabbi_policies_PolicyId",
                        column: x => x.PolicyId,
                        principalSchema: "morabbi",
                        principalTable: "Morabbi_policies",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "IX_Morabbi_policies_OwnerId",
                schema: "morabbi",
                table: "Morabbi_policies",
                column: "OwnerId");

            migrationBuilder.CreateIndex(
                name: "IX_Morabbi_policies_Status",
                schema: "morabbi",
                table: "Morabbi_policies",
                column: "Status");

            migrationBuilder.CreateIndex(
                name: "IX_Morabbi_policy_branches_BranchId",
                schema: "morabbi",
                table: "Morabbi_policy_branches",
                column: "BranchId");

            migrationBuilder.CreateIndex(
                name: "IX_Morabbi_policy_branches_PolicyId_BranchId",
                schema: "morabbi",
                table: "Morabbi_policy_branches",
                columns: new[] { "PolicyId", "BranchId" },
                unique: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "Morabbi_policy_branches",
                schema: "morabbi");

            migrationBuilder.DropTable(
                name: "Morabbi_policies",
                schema: "morabbi");
        }
    }
}
