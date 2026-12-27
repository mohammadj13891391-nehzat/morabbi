using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace EducationalPlatform.Morabbi.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class AddRefBooks : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "Morabbi_ref_books",
                schema: "morabbi",
                columns: table => new
                {
                    Id = table.Column<int>(type: "int", nullable: false)
                        .Annotation("SqlServer:Identity", "1, 1"),
                    ExternalRef = table.Column<string>(type: "nvarchar(100)", nullable: false),
                    Title = table.Column<string>(type: "nvarchar(300)", nullable: false),
                    Author = table.Column<string>(type: "nvarchar(100)", nullable: true),
                    Category = table.Column<string>(type: "nvarchar(200)", nullable: true),
                    Source = table.Column<string>(type: "nvarchar(200)", nullable: true),
                    TextPath = table.Column<string>(type: "nvarchar(500)", nullable: true),
                    ChunkCount = table.Column<int>(type: "int", nullable: false),
                    Volume = table.Column<string>(type: "nvarchar(100)", nullable: true),
                    CreatedAt = table.Column<DateTime>(type: "datetime2", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "datetime2", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_Morabbi_ref_books", x => x.Id);
                });

            migrationBuilder.CreateIndex(
                name: "IX_Morabbi_ref_books_ExternalRef",
                schema: "morabbi",
                table: "Morabbi_ref_books",
                column: "ExternalRef",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_Morabbi_ref_books_Title",
                schema: "morabbi",
                table: "Morabbi_ref_books",
                column: "Title");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "Morabbi_ref_books",
                schema: "morabbi");
        }
    }
}
