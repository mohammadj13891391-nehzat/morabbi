using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace EducationalPlatform.Morabbi.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class AddReportIsModel : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<bool>(
                name: "IsModel",
                schema: "morabbi",
                table: "Morabbi_daily_reports",
                type: "bit",
                nullable: false,
                defaultValue: false);

            migrationBuilder.AddColumn<string>(
                name: "ModelNote",
                schema: "morabbi",
                table: "Morabbi_daily_reports",
                type: "nvarchar(500)",
                nullable: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "IsModel",
                schema: "morabbi",
                table: "Morabbi_daily_reports");

            migrationBuilder.DropColumn(
                name: "ModelNote",
                schema: "morabbi",
                table: "Morabbi_daily_reports");
        }
    }
}
