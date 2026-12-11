using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace SynthesisAcademy.Infrastructure.Migrations;

/// <inheritdoc />
public partial class _20261211100047_AddCoursesAndMultiTeacher : Migration
{
    /// <inheritdoc />
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.CreateTable(
            name: "Courses",
            columns: table => new
            {
                Id = table.Column<Guid>(type: "uuid", nullable: false),
                Title = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: false),
                Description = table.Column<string>(type: "character varying(2000)", maxLength: 2000, nullable: false),
                Price = table.Column<decimal>(type: "numeric(10,2)", nullable: false),
                IsPublished = table.Column<bool>(type: "boolean", nullable: false),
                CreatedByAdminId = table.Column<Guid>(type: "uuid", nullable: false),
                CreatedAtUtc = table.Column<DateTime>(type: "timestamp with time zone", nullable: false)
            },
            constraints: table =>
            {
                table.PrimaryKey("PK_Courses", x => x.Id);
            });

        migrationBuilder.CreateTable(
            name: "CourseTeachers",
            columns: table => new
            {
                CourseId = table.Column<Guid>(type: "uuid", nullable: false),
                TeacherId = table.Column<Guid>(type: "uuid", nullable: false),
                AssignedAtUtc = table.Column<DateTime>(type: "timestamp with time zone", nullable: false)
            },
            constraints: table =>
            {
                table.PrimaryKey("PK_CourseTeachers", x => new { x.CourseId, x.TeacherId });
                table.ForeignKey(
                    name: "FK_CourseTeachers_Courses_CourseId",
                    column: x => x.CourseId,
                    principalTable: "Courses",
                    principalColumn: "Id",
                    onDelete: ReferentialAction.Cascade);
                table.ForeignKey(
                    name: "FK_CourseTeachers_Users_TeacherId",
                    column: x => x.TeacherId,
                    principalTable: "Users",
                    principalColumn: "Id",
                    onDelete: ReferentialAction.Restrict);
            });

        migrationBuilder.CreateIndex(
            name: "IX_CourseTeachers_TeacherId",
            table: "CourseTeachers",
            column: "TeacherId");
    }

    /// <inheritdoc />
    protected override void Down(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.DropTable(
            name: "CourseTeachers");

        migrationBuilder.DropTable(
            name: "Courses");
    }
}
