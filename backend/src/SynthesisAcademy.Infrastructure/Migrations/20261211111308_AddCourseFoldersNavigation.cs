using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace SynthesisAcademy.Infrastructure.Migrations;

/// <inheritdoc />
public partial class _20261211111308_AddCourseFoldersNavigation : Migration
{
    /// <inheritdoc />
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.CreateTable(
            name: "CourseFolders",
            columns: table => new
            {
                Id = table.Column<Guid>(type: "uuid", nullable: false),
                CourseId = table.Column<Guid>(type: "uuid", nullable: false),
                Title = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: false),
                SortOrder = table.Column<int>(type: "integer", nullable: false),
                CreatedByTeacherId = table.Column<Guid>(type: "uuid", nullable: false),
                CreatedAtUtc = table.Column<DateTime>(type: "timestamp with time zone", nullable: false)
            },
            constraints: table =>
            {
                table.PrimaryKey("PK_CourseFolders", x => x.Id);
                table.ForeignKey(
                    name: "FK_CourseFolders_Courses_CourseId",
                    column: x => x.CourseId,
                    principalTable: "Courses",
                    principalColumn: "Id",
                    onDelete: ReferentialAction.Cascade);
            });

        migrationBuilder.CreateTable(
            name: "CoursePdfs",
            columns: table => new
            {
                Id = table.Column<Guid>(type: "uuid", nullable: false),
                FolderId = table.Column<Guid>(type: "uuid", nullable: false),
                Title = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: false),
                Bucket = table.Column<string>(type: "text", nullable: false),
                ObjectKey = table.Column<string>(type: "character varying(500)", maxLength: 500, nullable: false),
                SizeBytes = table.Column<long>(type: "bigint", nullable: false),
                UploadedByTeacherId = table.Column<Guid>(type: "uuid", nullable: false),
                CreatedAtUtc = table.Column<DateTime>(type: "timestamp with time zone", nullable: false)
            },
            constraints: table =>
            {
                table.PrimaryKey("PK_CoursePdfs", x => x.Id);
                table.ForeignKey(
                    name: "FK_CoursePdfs_CourseFolders_FolderId",
                    column: x => x.FolderId,
                    principalTable: "CourseFolders",
                    principalColumn: "Id",
                    onDelete: ReferentialAction.Cascade);
            });

        migrationBuilder.CreateTable(
            name: "CourseQuizzes",
            columns: table => new
            {
                Id = table.Column<Guid>(type: "uuid", nullable: false),
                FolderId = table.Column<Guid>(type: "uuid", nullable: false),
                Title = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: false),
                PassingScorePercent = table.Column<int>(type: "integer", nullable: false),
                CreatedByTeacherId = table.Column<Guid>(type: "uuid", nullable: false),
                CreatedAtUtc = table.Column<DateTime>(type: "timestamp with time zone", nullable: false)
            },
            constraints: table =>
            {
                table.PrimaryKey("PK_CourseQuizzes", x => x.Id);
                table.ForeignKey(
                    name: "FK_CourseQuizzes_CourseFolders_FolderId",
                    column: x => x.FolderId,
                    principalTable: "CourseFolders",
                    principalColumn: "Id",
                    onDelete: ReferentialAction.Cascade);
            });

        migrationBuilder.CreateTable(
            name: "CourseVideos",
            columns: table => new
            {
                Id = table.Column<Guid>(type: "uuid", nullable: false),
                FolderId = table.Column<Guid>(type: "uuid", nullable: false),
                Title = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: false),
                Bucket = table.Column<string>(type: "text", nullable: false),
                ObjectKey = table.Column<string>(type: "character varying(500)", maxLength: 500, nullable: false),
                ContentType = table.Column<string>(type: "text", nullable: false),
                SizeBytes = table.Column<long>(type: "bigint", nullable: false),
                UploadedByTeacherId = table.Column<Guid>(type: "uuid", nullable: false),
                CreatedAtUtc = table.Column<DateTime>(type: "timestamp with time zone", nullable: false)
            },
            constraints: table =>
            {
                table.PrimaryKey("PK_CourseVideos", x => x.Id);
                table.ForeignKey(
                    name: "FK_CourseVideos_CourseFolders_FolderId",
                    column: x => x.FolderId,
                    principalTable: "CourseFolders",
                    principalColumn: "Id",
                    onDelete: ReferentialAction.Cascade);
            });

        migrationBuilder.CreateTable(
            name: "QuizQuestions",
            columns: table => new
            {
                Id = table.Column<Guid>(type: "uuid", nullable: false),
                QuizId = table.Column<Guid>(type: "uuid", nullable: false),
                Prompt = table.Column<string>(type: "character varying(1000)", maxLength: 1000, nullable: false),
                OptionsJson = table.Column<string>(type: "text", nullable: false),
                CorrectOptionIndex = table.Column<int>(type: "integer", nullable: false)
            },
            constraints: table =>
            {
                table.PrimaryKey("PK_QuizQuestions", x => x.Id);
                table.ForeignKey(
                    name: "FK_QuizQuestions_CourseQuizzes_QuizId",
                    column: x => x.QuizId,
                    principalTable: "CourseQuizzes",
                    principalColumn: "Id",
                    onDelete: ReferentialAction.Cascade);
            });

        migrationBuilder.CreateIndex(
            name: "IX_CourseFolders_CourseId",
            table: "CourseFolders",
            column: "CourseId");

        migrationBuilder.CreateIndex(
            name: "IX_CoursePdfs_FolderId",
            table: "CoursePdfs",
            column: "FolderId");

        migrationBuilder.CreateIndex(
            name: "IX_CourseQuizzes_FolderId",
            table: "CourseQuizzes",
            column: "FolderId");

        migrationBuilder.CreateIndex(
            name: "IX_CourseVideos_FolderId",
            table: "CourseVideos",
            column: "FolderId");

        migrationBuilder.CreateIndex(
            name: "IX_QuizQuestions_QuizId",
            table: "QuizQuestions",
            column: "QuizId");
    }

    /// <inheritdoc />
    protected override void Down(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.DropTable(
            name: "CoursePdfs");

        migrationBuilder.DropTable(
            name: "CourseVideos");

        migrationBuilder.DropTable(
            name: "QuizQuestions");

        migrationBuilder.DropTable(
            name: "CourseQuizzes");

        migrationBuilder.DropTable(
            name: "CourseFolders");
    }
}
