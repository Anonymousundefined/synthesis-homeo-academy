using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace SynthesisAcademy.Infrastructure.Migrations;

/// <inheritdoc />
public partial class _20261211235327_LinkPdfToLectureVideo : Migration
{
    /// <inheritdoc />
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.AddColumn<Guid>(
            name: "VideoId",
            table: "CoursePdfs",
            type: "uuid",
            nullable: true);

        migrationBuilder.CreateIndex(
            name: "IX_CoursePdfs_VideoId",
            table: "CoursePdfs",
            column: "VideoId");

        migrationBuilder.AddForeignKey(
            name: "FK_CoursePdfs_CourseVideos_VideoId",
            table: "CoursePdfs",
            column: "VideoId",
            principalTable: "CourseVideos",
            principalColumn: "Id",
            onDelete: ReferentialAction.SetNull);
    }

    /// <inheritdoc />
    protected override void Down(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.DropForeignKey(
            name: "FK_CoursePdfs_CourseVideos_VideoId",
            table: "CoursePdfs");

        migrationBuilder.DropIndex(
            name: "IX_CoursePdfs_VideoId",
            table: "CoursePdfs");

        migrationBuilder.DropColumn(
            name: "VideoId",
            table: "CoursePdfs");
    }
}
