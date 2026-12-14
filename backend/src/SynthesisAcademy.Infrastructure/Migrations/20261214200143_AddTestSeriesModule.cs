using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace SynthesisAcademy.Infrastructure.Migrations;

/// <inheritdoc />
public partial class _20261214200143_AddTestSeriesModule : Migration
{
    /// <inheritdoc />
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.CreateTable(
            name: "TestSeries",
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
                table.PrimaryKey("PK_TestSeries", x => x.Id);
            });

        migrationBuilder.CreateTable(
            name: "TestSeriesEnrollments",
            columns: table => new
            {
                Id = table.Column<Guid>(type: "uuid", nullable: false),
                TestSeriesId = table.Column<Guid>(type: "uuid", nullable: false),
                StudentId = table.Column<Guid>(type: "uuid", nullable: false),
                EnrolledAtUtc = table.Column<DateTime>(type: "timestamp with time zone", nullable: false)
            },
            constraints: table =>
            {
                table.PrimaryKey("PK_TestSeriesEnrollments", x => x.Id);
                table.ForeignKey(
                    name: "FK_TestSeriesEnrollments_TestSeries_TestSeriesId",
                    column: x => x.TestSeriesId,
                    principalTable: "TestSeries",
                    principalColumn: "Id",
                    onDelete: ReferentialAction.Cascade);
                table.ForeignKey(
                    name: "FK_TestSeriesEnrollments_Users_StudentId",
                    column: x => x.StudentId,
                    principalTable: "Users",
                    principalColumn: "Id",
                    onDelete: ReferentialAction.Cascade);
            });

        migrationBuilder.CreateTable(
            name: "TestSeriesFolders",
            columns: table => new
            {
                Id = table.Column<Guid>(type: "uuid", nullable: false),
                TestSeriesId = table.Column<Guid>(type: "uuid", nullable: false),
                Title = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: false),
                SortOrder = table.Column<int>(type: "integer", nullable: false),
                CreatedAtUtc = table.Column<DateTime>(type: "timestamp with time zone", nullable: false)
            },
            constraints: table =>
            {
                table.PrimaryKey("PK_TestSeriesFolders", x => x.Id);
                table.ForeignKey(
                    name: "FK_TestSeriesFolders_TestSeries_TestSeriesId",
                    column: x => x.TestSeriesId,
                    principalTable: "TestSeries",
                    principalColumn: "Id",
                    onDelete: ReferentialAction.Cascade);
            });

        migrationBuilder.CreateTable(
            name: "TestSeriesTeachers",
            columns: table => new
            {
                TestSeriesId = table.Column<Guid>(type: "uuid", nullable: false),
                TeacherId = table.Column<Guid>(type: "uuid", nullable: false),
                AssignedAtUtc = table.Column<DateTime>(type: "timestamp with time zone", nullable: false)
            },
            constraints: table =>
            {
                table.PrimaryKey("PK_TestSeriesTeachers", x => new { x.TestSeriesId, x.TeacherId });
                table.ForeignKey(
                    name: "FK_TestSeriesTeachers_TestSeries_TestSeriesId",
                    column: x => x.TestSeriesId,
                    principalTable: "TestSeries",
                    principalColumn: "Id",
                    onDelete: ReferentialAction.Cascade);
                table.ForeignKey(
                    name: "FK_TestSeriesTeachers_Users_TeacherId",
                    column: x => x.TeacherId,
                    principalTable: "Users",
                    principalColumn: "Id",
                    onDelete: ReferentialAction.Restrict);
            });

        migrationBuilder.CreateTable(
            name: "TestSeriesSubfolders",
            columns: table => new
            {
                Id = table.Column<Guid>(type: "uuid", nullable: false),
                FolderId = table.Column<Guid>(type: "uuid", nullable: false),
                Title = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: false),
                SortOrder = table.Column<int>(type: "integer", nullable: false),
                CreatedAtUtc = table.Column<DateTime>(type: "timestamp with time zone", nullable: false)
            },
            constraints: table =>
            {
                table.PrimaryKey("PK_TestSeriesSubfolders", x => x.Id);
                table.ForeignKey(
                    name: "FK_TestSeriesSubfolders_TestSeriesFolders_FolderId",
                    column: x => x.FolderId,
                    principalTable: "TestSeriesFolders",
                    principalColumn: "Id",
                    onDelete: ReferentialAction.Cascade);
            });

        migrationBuilder.CreateTable(
            name: "TestItems",
            columns: table => new
            {
                Id = table.Column<Guid>(type: "uuid", nullable: false),
                SubfolderId = table.Column<Guid>(type: "uuid", nullable: false),
                Title = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: false),
                Description = table.Column<string>(type: "character varying(1500)", maxLength: 1500, nullable: false),
                DurationMinutes = table.Column<int>(type: "integer", nullable: false),
                PositiveMarks = table.Column<decimal>(type: "numeric(8,2)", nullable: false),
                NegativeMarks = table.Column<decimal>(type: "numeric(8,2)", nullable: false),
                SortOrder = table.Column<int>(type: "integer", nullable: false),
                IsPublished = table.Column<bool>(type: "boolean", nullable: false),
                CreatedAtUtc = table.Column<DateTime>(type: "timestamp with time zone", nullable: false)
            },
            constraints: table =>
            {
                table.PrimaryKey("PK_TestItems", x => x.Id);
                table.ForeignKey(
                    name: "FK_TestItems_TestSeriesSubfolders_SubfolderId",
                    column: x => x.SubfolderId,
                    principalTable: "TestSeriesSubfolders",
                    principalColumn: "Id",
                    onDelete: ReferentialAction.Cascade);
            });

        migrationBuilder.CreateTable(
            name: "TestAttempts",
            columns: table => new
            {
                Id = table.Column<Guid>(type: "uuid", nullable: false),
                TestItemId = table.Column<Guid>(type: "uuid", nullable: false),
                StudentId = table.Column<Guid>(type: "uuid", nullable: false),
                AttemptNumber = table.Column<int>(type: "integer", nullable: false),
                StartedAtUtc = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                ExpiresAtUtc = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                SubmittedAtUtc = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                AutoSubmitted = table.Column<bool>(type: "boolean", nullable: false),
                Score = table.Column<decimal>(type: "numeric(10,2)", nullable: false),
                MaxScore = table.Column<decimal>(type: "numeric(10,2)", nullable: false),
                CorrectCount = table.Column<int>(type: "integer", nullable: false),
                IncorrectCount = table.Column<int>(type: "integer", nullable: false),
                UnansweredCount = table.Column<int>(type: "integer", nullable: false)
            },
            constraints: table =>
            {
                table.PrimaryKey("PK_TestAttempts", x => x.Id);
                table.ForeignKey(
                    name: "FK_TestAttempts_TestItems_TestItemId",
                    column: x => x.TestItemId,
                    principalTable: "TestItems",
                    principalColumn: "Id",
                    onDelete: ReferentialAction.Cascade);
                table.ForeignKey(
                    name: "FK_TestAttempts_Users_StudentId",
                    column: x => x.StudentId,
                    principalTable: "Users",
                    principalColumn: "Id",
                    onDelete: ReferentialAction.Cascade);
            });

        migrationBuilder.CreateTable(
            name: "TestQuestions",
            columns: table => new
            {
                Id = table.Column<Guid>(type: "uuid", nullable: false),
                TestItemId = table.Column<Guid>(type: "uuid", nullable: false),
                QuestionType = table.Column<string>(type: "character varying(40)", maxLength: 40, nullable: false),
                Prompt = table.Column<string>(type: "character varying(2000)", maxLength: 2000, nullable: false),
                OptionsJson = table.Column<string>(type: "text", nullable: true),
                CorrectAnswer = table.Column<string>(type: "character varying(2000)", maxLength: 2000, nullable: false),
                Explanation = table.Column<string>(type: "character varying(2000)", maxLength: 2000, nullable: true),
                CustomMarks = table.Column<decimal>(type: "numeric(8,2)", nullable: true),
                CustomNegativeMarks = table.Column<decimal>(type: "numeric(8,2)", nullable: true),
                SortOrder = table.Column<int>(type: "integer", nullable: false)
            },
            constraints: table =>
            {
                table.PrimaryKey("PK_TestQuestions", x => x.Id);
                table.ForeignKey(
                    name: "FK_TestQuestions_TestItems_TestItemId",
                    column: x => x.TestItemId,
                    principalTable: "TestItems",
                    principalColumn: "Id",
                    onDelete: ReferentialAction.Cascade);
            });

        migrationBuilder.CreateTable(
            name: "TestAttemptAnswers",
            columns: table => new
            {
                Id = table.Column<Guid>(type: "uuid", nullable: false),
                AttemptId = table.Column<Guid>(type: "uuid", nullable: false),
                QuestionId = table.Column<Guid>(type: "uuid", nullable: false),
                SubmittedAnswer = table.Column<string>(type: "text", nullable: true),
                IsCorrect = table.Column<bool>(type: "boolean", nullable: true),
                MarksAwarded = table.Column<decimal>(type: "numeric(8,2)", nullable: false)
            },
            constraints: table =>
            {
                table.PrimaryKey("PK_TestAttemptAnswers", x => x.Id);
                table.ForeignKey(
                    name: "FK_TestAttemptAnswers_TestAttempts_AttemptId",
                    column: x => x.AttemptId,
                    principalTable: "TestAttempts",
                    principalColumn: "Id",
                    onDelete: ReferentialAction.Cascade);
                table.ForeignKey(
                    name: "FK_TestAttemptAnswers_TestQuestions_QuestionId",
                    column: x => x.QuestionId,
                    principalTable: "TestQuestions",
                    principalColumn: "Id",
                    onDelete: ReferentialAction.Restrict);
            });

        migrationBuilder.CreateIndex(
            name: "IX_TestAttemptAnswers_AttemptId_QuestionId",
            table: "TestAttemptAnswers",
            columns: new[] { "AttemptId", "QuestionId" },
            unique: true);

        migrationBuilder.CreateIndex(
            name: "IX_TestAttemptAnswers_QuestionId",
            table: "TestAttemptAnswers",
            column: "QuestionId");

        migrationBuilder.CreateIndex(
            name: "IX_TestAttempts_StudentId",
            table: "TestAttempts",
            column: "StudentId");

        migrationBuilder.CreateIndex(
            name: "IX_TestAttempts_TestItemId_StudentId_AttemptNumber",
            table: "TestAttempts",
            columns: new[] { "TestItemId", "StudentId", "AttemptNumber" });

        migrationBuilder.CreateIndex(
            name: "IX_TestItems_SubfolderId",
            table: "TestItems",
            column: "SubfolderId");

        migrationBuilder.CreateIndex(
            name: "IX_TestQuestions_TestItemId",
            table: "TestQuestions",
            column: "TestItemId");

        migrationBuilder.CreateIndex(
            name: "IX_TestSeriesEnrollments_StudentId",
            table: "TestSeriesEnrollments",
            column: "StudentId");

        migrationBuilder.CreateIndex(
            name: "IX_TestSeriesEnrollments_TestSeriesId_StudentId",
            table: "TestSeriesEnrollments",
            columns: new[] { "TestSeriesId", "StudentId" },
            unique: true);

        migrationBuilder.CreateIndex(
            name: "IX_TestSeriesFolders_TestSeriesId",
            table: "TestSeriesFolders",
            column: "TestSeriesId");

        migrationBuilder.CreateIndex(
            name: "IX_TestSeriesSubfolders_FolderId",
            table: "TestSeriesSubfolders",
            column: "FolderId");

        migrationBuilder.CreateIndex(
            name: "IX_TestSeriesTeachers_TeacherId",
            table: "TestSeriesTeachers",
            column: "TeacherId");
    }

    /// <inheritdoc />
    protected override void Down(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.DropTable(
            name: "TestAttemptAnswers");

        migrationBuilder.DropTable(
            name: "TestSeriesEnrollments");

        migrationBuilder.DropTable(
            name: "TestSeriesTeachers");

        migrationBuilder.DropTable(
            name: "TestAttempts");

        migrationBuilder.DropTable(
            name: "TestQuestions");

        migrationBuilder.DropTable(
            name: "TestItems");

        migrationBuilder.DropTable(
            name: "TestSeriesSubfolders");

        migrationBuilder.DropTable(
            name: "TestSeriesFolders");

        migrationBuilder.DropTable(
            name: "TestSeries");
    }
}
