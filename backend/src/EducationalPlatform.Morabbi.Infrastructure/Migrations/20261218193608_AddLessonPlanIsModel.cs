using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace EducationalPlatform.Morabbi.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class AddLessonPlanIsModel : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<bool>(
                name: "IsModel",
                schema: "morabbi",
                table: "Morabbi_lesson_plans",
                type: "bit",
                nullable: false,
                defaultValue: false);

            migrationBuilder.AddColumn<string>(
                name: "ModelNote",
                schema: "morabbi",
                table: "Morabbi_lesson_plans",
                type: "nvarchar(500)",
                nullable: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "IsModel",
                schema: "morabbi",
                table: "Morabbi_lesson_plans");

            migrationBuilder.DropColumn(
                name: "ModelNote",
                schema: "morabbi",
                table: "Morabbi_lesson_plans");
        }
    }
}
