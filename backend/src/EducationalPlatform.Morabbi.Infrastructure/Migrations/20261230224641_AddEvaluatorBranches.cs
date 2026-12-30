using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace EducationalPlatform.Morabbi.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class AddEvaluatorBranches : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "Morabbi_evaluator_branches",
                schema: "morabbi",
                columns: table => new
                {
                    Id = table.Column<int>(type: "int", nullable: false)
                        .Annotation("SqlServer:Identity", "1, 1"),
                    EvaluatorId = table.Column<int>(type: "int", nullable: false),
                    BranchId = table.Column<int>(type: "int", nullable: false),
                    Reason = table.Column<string>(type: "nvarchar(max)", nullable: true),
                    Active = table.Column<bool>(type: "bit", nullable: false),
                    CreatedAt = table.Column<DateTime>(type: "datetime2", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_Morabbi_evaluator_branches", x => x.Id);
                    table.ForeignKey(
                        name: "FK_Morabbi_evaluator_branches_Morabbi_branches_BranchId",
                        column: x => x.BranchId,
                        principalSchema: "morabbi",
                        principalTable: "Morabbi_branches",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_Morabbi_evaluator_branches_Morabbi_users_EvaluatorId",
                        column: x => x.EvaluatorId,
                        principalSchema: "morabbi",
                        principalTable: "Morabbi_users",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "IX_Morabbi_evaluator_branches_BranchId",
                schema: "morabbi",
                table: "Morabbi_evaluator_branches",
                column: "BranchId");

            migrationBuilder.CreateIndex(
                name: "IX_Morabbi_evaluator_branches_EvaluatorId_BranchId",
                schema: "morabbi",
                table: "Morabbi_evaluator_branches",
                columns: new[] { "EvaluatorId", "BranchId" },
                unique: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "Morabbi_evaluator_branches",
                schema: "morabbi");
        }
    }
}
