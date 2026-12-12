using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace SynthesisAcademy.Infrastructure.Migrations;

/// <inheritdoc />
public partial class _20261212193932_AddPaymentReceipts : Migration
{
    /// <inheritdoc />
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.CreateTable(
            name: "PaymentReceipts",
            columns: table => new
            {
                Id = table.Column<Guid>(type: "uuid", nullable: false),
                StudentId = table.Column<Guid>(type: "uuid", nullable: false),
                CourseId = table.Column<Guid>(type: "uuid", nullable: false),
                ReceiptNumber = table.Column<string>(type: "character varying(64)", maxLength: 64, nullable: false),
                CourseTitle = table.Column<string>(type: "character varying(250)", maxLength: 250, nullable: false),
                AmountPaid = table.Column<decimal>(type: "numeric(10,2)", nullable: false),
                Currency = table.Column<string>(type: "character varying(10)", maxLength: 10, nullable: false),
                RazorpayOrderId = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: false),
                RazorpayPaymentId = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: false),
                PaidAtUtc = table.Column<DateTime>(type: "timestamp with time zone", nullable: false)
            },
            constraints: table =>
            {
                table.PrimaryKey("PK_PaymentReceipts", x => x.Id);
                table.ForeignKey(
                    name: "FK_PaymentReceipts_Courses_CourseId",
                    column: x => x.CourseId,
                    principalTable: "Courses",
                    principalColumn: "Id",
                    onDelete: ReferentialAction.Cascade);
                table.ForeignKey(
                    name: "FK_PaymentReceipts_Users_StudentId",
                    column: x => x.StudentId,
                    principalTable: "Users",
                    principalColumn: "Id",
                    onDelete: ReferentialAction.Cascade);
            });

        migrationBuilder.CreateIndex(
            name: "IX_PaymentReceipts_CourseId",
            table: "PaymentReceipts",
            column: "CourseId");

        migrationBuilder.CreateIndex(
            name: "IX_PaymentReceipts_StudentId_RazorpayPaymentId",
            table: "PaymentReceipts",
            columns: new[] { "StudentId", "RazorpayPaymentId" },
            unique: true);
    }

    /// <inheritdoc />
    protected override void Down(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.DropTable(
            name: "PaymentReceipts");
    }
}
