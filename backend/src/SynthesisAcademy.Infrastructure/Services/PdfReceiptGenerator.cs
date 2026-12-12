using System.Globalization;
using System.Text;
using System.Text.RegularExpressions;
using SynthesisAcademy.Application.Interfaces;

namespace SynthesisAcademy.Infrastructure.Services;

public static class PdfReceiptGenerator
{
    public static string BuildProfessionalFileName(string courseTitle, string receiptNumber)
    {
        var cleanCourse = Regex.Replace(courseTitle ?? "Course", @"[^A-Za-z0-9]+", "_").Trim('_');
        if (cleanCourse.Length > 36)
            cleanCourse = cleanCourse[..36].TrimEnd('_');
        if (string.IsNullOrWhiteSpace(cleanCourse))
            cleanCourse = "Course";

        var cleanReceipt = Regex.Replace(receiptNumber ?? "INV", @"[^A-Za-z0-9\-]+", "");
        return $"Synthesis_Homeo_Academy_Invoice_{cleanCourse}_{cleanReceipt}.pdf";
    }

    public static byte[] GenerateReceiptPdf(CourseReceiptEmailPayload receipt, string receiptNumber)
    {
        var amountFormatted = receipt.AmountPaid > 0
            ? $"INR {receipt.AmountPaid.ToString("N2", CultureInfo.InvariantCulture)}"
            : "INR 0.00 (FREE)";
        var dateFormatted = receipt.PaidAtUtc.ToString("dd MMM yyyy, HH:mm 'UTC'", CultureInfo.InvariantCulture);

        var sb = new StringBuilder();

        // 1. Top Brand Header Banner (Teal #0F766E -> RGB 0.059 0.463 0.431)
        sb.Append("q\n");
        sb.Append("0.059 0.463 0.431 rg\n");
        sb.Append("40 732 515 70 re f\n");
        sb.Append("Q\n");

        // Header Text (White)
        AppendText(sb, "SYNTHESIS HOMEO ACADEMY", "/F2", 17, 56, 774, "1 1 1");
        AppendText(sb, "Official Course Payment Invoice & Enrollment Receipt", "/F1", 10, 56, 754, "0.88 0.96 0.95");
        AppendText(sb, "INVOICE", "/F2", 15, 472, 774, "1 1 1");
        AppendText(sb, "PAID", "/F2", 10, 502, 754, "0.82 0.98 0.90");

        // 2. Invoice Metadata & Billed-To Two-Column Box
        sb.Append("q\n");
        sb.Append("0.97 0.98 0.99 rg\n");
        sb.Append("0.85 0.89 0.92 RG\n");
        sb.Append("0.8 w\n");
        sb.Append("40 618 515 98 re B\n");
        sb.Append("310 618 m 310 716 l S\n");
        sb.Append("Q\n");

        // Left Column: BILLED TO
        AppendText(sb, "BILLED TO", "/F2", 9, 54, 698, "0.39 0.45 0.55");
        AppendText(sb, Truncate(receipt.StudentName, 36), "/F2", 11, 54, 680, "0.06 0.09 0.16");
        AppendText(sb, Truncate(receipt.ToEmail, 40), "/F1", 10, 54, 663, "0.20 0.25 0.33");
        AppendText(sb, "Student Portal Account (Verified)", "/F1", 9, 54, 645, "0.39 0.45 0.55");

        // Right Column: INVOICE DETAILS
        AppendText(sb, "INVOICE DETAILS", "/F2", 9, 324, 698, "0.39 0.45 0.55");
        AppendText(sb, $"Invoice No: {Truncate(receiptNumber, 26)}", "/F2", 10, 324, 680, "0.06 0.09 0.16");
        AppendText(sb, $"Issued On:  {dateFormatted}", "/F1", 9.5, 324, 663, "0.20 0.25 0.33");
        AppendText(sb, "Gateway:    Razorpay Online Checkout", "/F1", 9.5, 324, 646, "0.20 0.25 0.33");
        AppendText(sb, "Currency:   INR (Indian Rupee)", "/F1", 9.5, 324, 630, "0.20 0.25 0.33");

        // 3. Itemized Billing Table Header
        sb.Append("q\n");
        sb.Append("0.93 0.95 0.97 rg\n");
        sb.Append("40 572 515 26 re f\n");
        sb.Append("0.82 0.86 0.90 RG\n");
        sb.Append("0.8 w\n");
        sb.Append("40 572 515 26 re S\n");
        sb.Append("Q\n");

        AppendText(sb, "COURSE DESCRIPTION", "/F2", 9.5, 54, 581, "0.12 0.16 0.23");
        AppendText(sb, "ACCESS", "/F2", 9.5, 355, 581, "0.12 0.16 0.23");
        AppendText(sb, "AMOUNT", "/F2", 9.5, 472, 581, "0.12 0.16 0.23");

        // Item Row
        sb.Append("q\n");
        sb.Append("0.85 0.89 0.92 RG\n");
        sb.Append("0.8 w\n");
        sb.Append("40 516 515 56 re S\n");
        sb.Append("Q\n");

        AppendText(sb, Truncate(receipt.CourseTitle, 44), "/F2", 11, 54, 550, "0.06 0.09 0.16");
        AppendText(sb, "Full Batch Access (Lectures, PDFs & Quizzes)", "/F1", 9, 54, 533, "0.39 0.45 0.55");
        AppendText(sb, "Instant Unlock", "/F1", 9.5, 355, 544, "0.06 0.46 0.43");
        AppendText(sb, amountFormatted, "/F2", 10.5, 462, 544, "0.06 0.09 0.16");

        // 4. Totals Summary Box (Right Aligned)
        sb.Append("q\n");
        sb.Append("0.97 0.98 0.99 rg\n");
        sb.Append("0.82 0.86 0.90 RG\n");
        sb.Append("0.8 w\n");
        sb.Append("310 432 245 72 re B\n");
        sb.Append("310 462 m 555 462 l S\n");
        sb.Append("Q\n");

        AppendText(sb, "Subtotal:", "/F1", 10, 324, 484, "0.28 0.33 0.41");
        AppendText(sb, amountFormatted, "/F1", 10, 462, 484, "0.06 0.09 0.16");
        AppendText(sb, "Platform Tax / Fee:", "/F1", 9.5, 324, 469, "0.39 0.45 0.55");
        AppendText(sb, "INR 0.00", "/F1", 9.5, 488, 469, "0.39 0.45 0.55");
        AppendText(sb, "TOTAL PAID:", "/F2", 11, 324, 443, "0.059 0.463 0.431");
        AppendText(sb, amountFormatted, "/F2", 11, 456, 443, "0.059 0.463 0.431");

        // 5. Transaction Verification Box
        sb.Append("q\n");
        sb.Append("0.98 0.99 0.99 rg\n");
        sb.Append("0.85 0.89 0.92 RG\n");
        sb.Append("0.8 w\n");
        sb.Append("40 340 515 74 re B\n");
        sb.Append("Q\n");

        AppendText(sb, "PAYMENT VERIFICATION & TRANSACTION REFERENCE", "/F2", 9.5, 54, 396, "0.12 0.16 0.23");
        AppendText(sb, $"Razorpay Order ID:   {Truncate(receipt.OrderId, 48)}", "/F1", 9.5, 54, 378, "0.20 0.25 0.33");
        AppendText(sb, $"Razorpay Payment ID: {Truncate(receipt.PaymentId, 48)}", "/F1", 9.5, 54, 362, "0.20 0.25 0.33");
        AppendText(sb, "Signature Status:    HMAC-SHA256 Verified & Settled", "/F2", 9.5, 54, 346, "0.059 0.463 0.431");

        // 6. Footer Note
        sb.Append("q\n");
        sb.Append("0.85 0.89 0.92 RG\n");
        sb.Append("0.6 w\n");
        sb.Append("40 110 m 555 110 l S\n");
        sb.Append("Q\n");

        AppendText(sb, "This is a computer-generated official payment invoice from Synthesis Homeo Academy.", "/F1", 9, 54, 92, "0.39 0.45 0.55");
        AppendText(sb, "No physical signature is required. Keep this invoice for your academic and billing records.", "/F1", 9, 54, 78, "0.39 0.45 0.55");

        var contentBytes = Encoding.ASCII.GetBytes(sb.ToString());

        var objects = new List<byte[]>
        {
            Encoding.ASCII.GetBytes("1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n"),
            Encoding.ASCII.GetBytes("2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n"),
            Encoding.ASCII.GetBytes(
                "3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] " +
                "/Resources << /Font << /F1 4 0 R /F2 5 0 R >> >> /Contents 6 0 R >>\nendobj\n"),
            Encoding.ASCII.GetBytes(
                "4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n"),
            Encoding.ASCII.GetBytes(
                "5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>\nendobj\n")
        };

        var header = Encoding.ASCII.GetBytes($"6 0 obj\n<< /Length {contentBytes.Length} >>\nstream\n");
        var footer = Encoding.ASCII.GetBytes("\nendstream\nendobj\n");
        var obj6 = new byte[header.Length + contentBytes.Length + footer.Length];
        Buffer.BlockCopy(header, 0, obj6, 0, header.Length);
        Buffer.BlockCopy(contentBytes, 0, obj6, header.Length, contentBytes.Length);
        Buffer.BlockCopy(footer, 0, obj6, header.Length + contentBytes.Length, footer.Length);
        objects.Add(obj6);

        using var ms = new MemoryStream();
        var pdfHeader = Encoding.ASCII.GetBytes("%PDF-1.4\n");
        ms.Write(pdfHeader, 0, pdfHeader.Length);

        var offsets = new List<long> { 0 };
        foreach (var obj in objects)
        {
            offsets.Add(ms.Position);
            ms.Write(obj, 0, obj.Length);
        }

        var xrefStart = ms.Position;
        var xrefBuilder = new StringBuilder();
        xrefBuilder.Append($"xref\n0 {objects.Count + 1}\n");
        xrefBuilder.Append("0000000000 65535 f \n");
        for (int i = 1; i < offsets.Count; i++)
        {
            xrefBuilder.Append($"{offsets[i].ToString("D10", CultureInfo.InvariantCulture)} 00000 n \n");
        }
        xrefBuilder.Append("trailer\n");
        xrefBuilder.Append($"<< /Size {objects.Count + 1} /Root 1 0 R >>\n");
        xrefBuilder.Append("startxref\n");
        xrefBuilder.Append($"{xrefStart.ToString(CultureInfo.InvariantCulture)}\n");
        xrefBuilder.Append("%%EOF");

        var xrefBytes = Encoding.ASCII.GetBytes(xrefBuilder.ToString());
        ms.Write(xrefBytes, 0, xrefBytes.Length);
        return ms.ToArray();
    }

    private static void AppendText(StringBuilder sb, string text, string fontKey, double size, double x, double y, string rgb)
    {
        sb.Append("BT\n");
        sb.Append($"{rgb} rg\n");
        sb.Append($"{fontKey} {size.ToString(CultureInfo.InvariantCulture)} Tf\n");
        sb.Append($"1 0 0 1 {x.ToString(CultureInfo.InvariantCulture)} {y.ToString(CultureInfo.InvariantCulture)} Tm\n");
        sb.Append($"({EscapePdf(ToAsciiSafe(text))}) Tj\n");
        sb.Append("ET\n");
    }

    private static string Truncate(string value, int maxLen)
    {
        if (string.IsNullOrWhiteSpace(value)) return "-";
        return value.Length <= maxLen ? value : value[..(maxLen - 3)] + "...";
    }

    private static string ToAsciiSafe(string value)
    {
        if (string.IsNullOrEmpty(value)) return string.Empty;
        var normalized = value.Replace("₹", "INR ");
        var chars = normalized.Select(c => c >= 32 && c <= 126 ? c : ' ').ToArray();
        return new string(chars);
    }

    private static string EscapePdf(string value)
    {
        return (value ?? string.Empty)
            .Replace("\\", "\\\\")
            .Replace("(", "\\(") .Replace(")", "\\)");
    }
}
