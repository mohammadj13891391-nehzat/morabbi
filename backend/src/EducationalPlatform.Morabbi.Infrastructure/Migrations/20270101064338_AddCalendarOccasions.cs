using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace EducationalPlatform.Morabbi.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class AddCalendarOccasions : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "Morabbi_calendar_occasions",
                schema: "morabbi",
                columns: table => new
                {
                    Id = table.Column<int>(type: "int", nullable: false)
                        .Annotation("SqlServer:Identity", "1, 1"),
                    Title = table.Column<string>(type: "nvarchar(300)", nullable: false),
                    Category = table.Column<string>(type: "nvarchar(20)", nullable: false),
                    CalendarType = table.Column<string>(type: "nvarchar(20)", nullable: false),
                    Month = table.Column<int>(type: "int", nullable: false),
                    Day = table.Column<int>(type: "int", nullable: false),
                    Description = table.Column<string>(type: "nvarchar(max)", nullable: true),
                    SortOrder = table.Column<int>(type: "int", nullable: false),
                    CreatedAt = table.Column<DateTime>(type: "datetime2", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_Morabbi_calendar_occasions", x => x.Id);
                });

            migrationBuilder.CreateTable(
                name: "Morabbi_calendar_events",
                schema: "morabbi",
                columns: table => new
                {
                    Id = table.Column<int>(type: "int", nullable: false)
                        .Annotation("SqlServer:Identity", "1, 1"),
                    Title = table.Column<string>(type: "nvarchar(300)", nullable: false),
                    EventType = table.Column<string>(type: "nvarchar(30)", nullable: false),
                    StartDate = table.Column<string>(type: "nvarchar(10)", nullable: false),
                    EndDate = table.Column<string>(type: "nvarchar(10)", nullable: true),
                    Location = table.Column<string>(type: "nvarchar(300)", nullable: true),
                    OccasionId = table.Column<int>(type: "int", nullable: true),
                    BranchId = table.Column<int>(type: "int", nullable: true),
                    OwnerId = table.Column<int>(type: "int", nullable: true),
                    Status = table.Column<string>(type: "nvarchar(20)", nullable: false),
                    TasksJson = table.Column<string>(type: "nvarchar(max)", nullable: true),
                    Notes = table.Column<string>(type: "nvarchar(max)", nullable: true),
                    Reminder5SentAt = table.Column<DateTime>(type: "datetime2", nullable: true),
                    Reminder3SentAt = table.Column<DateTime>(type: "datetime2", nullable: true),
                    CreatedAt = table.Column<DateTime>(type: "datetime2", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "datetime2", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_Morabbi_calendar_events", x => x.Id);
                    table.ForeignKey(
                        name: "FK_Morabbi_calendar_events_Morabbi_branches_BranchId",
                        column: x => x.BranchId,
                        principalSchema: "morabbi",
                        principalTable: "Morabbi_branches",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.SetNull);
                    table.ForeignKey(
                        name: "FK_Morabbi_calendar_events_Morabbi_calendar_occasions_OccasionId",
                        column: x => x.OccasionId,
                        principalSchema: "morabbi",
                        principalTable: "Morabbi_calendar_occasions",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.SetNull);
                    table.ForeignKey(
                        name: "FK_Morabbi_calendar_events_Morabbi_users_OwnerId",
                        column: x => x.OwnerId,
                        principalSchema: "morabbi",
                        principalTable: "Morabbi_users",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.SetNull);
                });

            migrationBuilder.CreateIndex(
                name: "IX_Morabbi_calendar_events_BranchId",
                schema: "morabbi",
                table: "Morabbi_calendar_events",
                column: "BranchId");

            migrationBuilder.CreateIndex(
                name: "IX_Morabbi_calendar_events_OccasionId",
                schema: "morabbi",
                table: "Morabbi_calendar_events",
                column: "OccasionId");

            migrationBuilder.CreateIndex(
                name: "IX_Morabbi_calendar_events_OwnerId",
                schema: "morabbi",
                table: "Morabbi_calendar_events",
                column: "OwnerId");

            migrationBuilder.CreateIndex(
                name: "IX_Morabbi_calendar_events_StartDate",
                schema: "morabbi",
                table: "Morabbi_calendar_events",
                column: "StartDate");

            migrationBuilder.CreateIndex(
                name: "IX_Morabbi_calendar_events_Status",
                schema: "morabbi",
                table: "Morabbi_calendar_events",
                column: "Status");

            migrationBuilder.CreateIndex(
                name: "IX_Morabbi_calendar_occasions_Category_SortOrder",
                schema: "morabbi",
                table: "Morabbi_calendar_occasions",
                columns: new[] { "Category", "SortOrder" });
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "Morabbi_calendar_events",
                schema: "morabbi");

            migrationBuilder.DropTable(
                name: "Morabbi_calendar_occasions",
                schema: "morabbi");
        }
    }
}
