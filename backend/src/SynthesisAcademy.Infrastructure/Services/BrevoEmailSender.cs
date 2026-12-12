using System.Net;
using System.Net.Http.Json;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging;
using SynthesisAcademy.Application.Interfaces;

namespace SynthesisAcademy.Infrastructure.Services;

public class BrevoEmailSender : IEmailSender
{
    private readonly HttpClient _httpClient;
    private readonly IConfiguration _config;
    private readonly ILogger<BrevoEmailSender> _logger;

    public BrevoEmailSender(
        HttpClient httpClient,
        IConfiguration config,
        ILogger<BrevoEmailSender> logger)
    {
        _httpClient = httpClient;
        _config = config;
        _logger = logger;
    }

    public async Task SendOtpEmailAsync(string toEmail, string otp)
    {
        var (apiKey, senderEmail, senderName) = GetBrevoConfig();

        using var request = new HttpRequestMessage(HttpMethod.Post, "https://api.brevo.com/v3/smtp/email");
        request.Headers.Add("api-key", apiKey);
        request.Content = JsonContent.Create(new
        {
            sender = new { name = senderName, email = senderEmail },
            to = new[] { new { email = toEmail } },
            subject = "Your Synthesis Homeo Academy Verification OTP",
            htmlContent = "<div style=\"font-family: sans-serif; line-height: 1.5;\">"
                + "<h2>Synthesis Homeo Academy</h2>"
                + "<p>Your verification code is:</p>"
                + $"<p style=\"font-size: 24px; font-weight: bold; letter-spacing: 4px;\">{WebUtility.HtmlEncode(otp)}</p>"
                + "<p>This OTP expires in 5 minutes. Do not share it with anyone.</p>"
                + "</div>",
            textContent = $"Your Synthesis Homeo Academy OTP is {otp}. It expires in 5 minutes."
        });

        using var response = await _httpClient.SendAsync(request);
        if (!response.IsSuccessStatusCode)
        {
            var errorBody = await response.Content.ReadAsStringAsync();
            _logger.LogError("Brevo email send failed ({StatusCode}): {Body}", response.StatusCode, errorBody);
            throw new InvalidOperationException("Failed to send verification email via Brevo.");
        }

        _logger.LogInformation("Brevo OTP email sent to {Email}", toEmail);
    }

    public async Task SendCourseReceiptEmailAsync(CourseReceiptEmailPayload receipt, CancellationToken cancellationToken = default)
    {
        var (apiKey, senderEmail, senderName) = GetBrevoConfig();
        var formattedDate = receipt.PaidAtUtc.ToString("dd MMM yyyy, HH:mm 'UTC'");
        var amountText = receipt.AmountPaid > 0
            ? $"{receipt.Currency} {receipt.AmountPaid:N2}"
            : "FREE (INR 0.00)";

        var receiptNo = $"SHA-{receipt.PaidAtUtc:yyyyMMdd}-{receipt.OrderId.Replace("order_", "").ToUpperInvariant()}";
        var pdfBytes = PdfReceiptGenerator.GenerateReceiptPdf(receipt, receiptNo);
        var pdfBase64 = Convert.ToBase64String(pdfBytes);

        var safeName = WebUtility.HtmlEncode(receipt.StudentName);
        var safeCourse = WebUtility.HtmlEncode(receipt.CourseTitle);
        var safeAmount = WebUtility.HtmlEncode(amountText);
        var safeOrder = WebUtility.HtmlEncode(receipt.OrderId);
        var safePayment = WebUtility.HtmlEncode(receipt.PaymentId);
        var safeDate = WebUtility.HtmlEncode(formattedDate);
        var safeReceiptNo = WebUtility.HtmlEncode(receiptNo);

        var htmlBody = "<div style=\"font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 560px; margin: 0 auto; color: #0f172a; line-height: 1.6;\">"
            + "<div style=\"background: #0f766e; color: #ffffff; padding: 18px 24px; border-radius: 10px 10px 0 0;\">"
            + "<h2 style=\"margin: 0; font-size: 20px;\">Synthesis Homeo Academy</h2>"
            + "<p style=\"margin: 4px 0 0; font-size: 13px; opacity: 0.9;\">Course Unlocked &amp; PDF Payment Receipt</p>"
            + "</div>"
            + "<div style=\"border: 1px solid #e2e8f0; border-top: none; padding: 24px; border-radius: 0 0 10px 10px;\">"
            + $"<p>Hi <strong>{safeName}</strong>,</p>"
            + $"<p>Your payment is confirmed and <strong>{safeCourse}</strong> is now unlocked. Your official PDF receipt is attached.</p>"
            + "<table style=\"width: 100%; border-collapse: collapse; margin: 16px 0; font-size: 14px;\">"
            + $"<tr><td style=\"padding: 8px 0; color: #64748b; border-bottom: 1px solid #f1f5f9;\">Receipt No.</td><td style=\"padding: 8px 0; font-weight: 600; text-align: right; border-bottom: 1px solid #f1f5f9;\">{safeReceiptNo}</td></tr>"
            + $"<tr><td style=\"padding: 8px 0; color: #64748b; border-bottom: 1px solid #f1f5f9;\">Course</td><td style=\"padding: 8px 0; font-weight: 600; text-align: right; border-bottom: 1px solid #f1f5f9;\">{safeCourse}</td></tr>"
            + $"<tr><td style=\"padding: 8px 0; color: #64748b; border-bottom: 1px solid #f1f5f9;\">Amount Paid</td><td style=\"padding: 8px 0; font-weight: 600; text-align: right; border-bottom: 1px solid #f1f5f9;\">{safeAmount}</td></tr>"
            + $"<tr><td style=\"padding: 8px 0; color: #64748b; border-bottom: 1px solid #f1f5f9;\">Order ID</td><td style=\"padding: 8px 0; text-align: right; border-bottom: 1px solid #f1f5f9;\">{safeOrder}</td></tr>"
            + $"<tr><td style=\"padding: 8px 0; color: #64748b; border-bottom: 1px solid #f1f5f9;\">Payment ID</td><td style=\"padding: 8px 0; text-align: right; border-bottom: 1px solid #f1f5f9;\">{safePayment}</td></tr>"
            + $"<tr><td style=\"padding: 8px 0; color: #64748b;\">Date</td><td style=\"padding: 8px 0; text-align: right;\">{safeDate}</td></tr>"
            + "</table>"
            + "<p style=\"margin-bottom: 0; font-size: 13px; color: #475569;\">You can also download your PDF receipt anytime from your Profile section.</p>"
            + "</div></div>";

        using var request = new HttpRequestMessage(HttpMethod.Post, "https://api.brevo.com/v3/smtp/email");
        request.Headers.Add("api-key", apiKey);
        request.Content = JsonContent.Create(new
        {
            sender = new { name = senderName, email = senderEmail },
            to = new[] { new { email = receipt.ToEmail, name = receipt.StudentName } },
            subject = $"Course Unlocked & Payment Receipt ({receiptNo}) - {receipt.CourseTitle}",
            htmlContent = htmlBody,
            textContent = $"Synthesis Homeo Academy - Course Unlocked & Payment Receipt ({receiptNo})\n\n"
                + $"Hi {receipt.StudentName},\n"
                + $"Your course \"{receipt.CourseTitle}\" is now unlocked!\n\n"
                + $"Amount Paid: {amountText}\n"
                + $"Order ID: {receipt.OrderId}\n"
                + $"Payment ID: {receipt.PaymentId}\n"
                + $"Date: {formattedDate}\n",
            attachment = new[]
            {
                new
                {
                    name = PdfReceiptGenerator.BuildProfessionalFileName(receipt.CourseTitle, receiptNo),
                    content = pdfBase64
                }
            }
        });

        using var response = await _httpClient.SendAsync(request, cancellationToken);
        if (!response.IsSuccessStatusCode)
        {
            var errorBody = await response.Content.ReadAsStringAsync(cancellationToken);
            _logger.LogError("Brevo receipt email failed ({StatusCode}): {Body}", response.StatusCode, errorBody);
            throw new InvalidOperationException("Failed to send payment receipt email via Brevo.");
        }

        _logger.LogInformation("Brevo PDF receipt email ({ReceiptNo}) sent to {Email}", receiptNo, receipt.ToEmail);
    }

    private (string ApiKey, string SenderEmail, string SenderName) GetBrevoConfig()
    {
        var apiKey = _config["Brevo:ApiKey"];
        var senderEmail = _config["Brevo:SenderEmail"];
        var senderName = _config["Brevo:SenderName"] ?? "Synthesis Homeo Academy";

        if (string.IsNullOrWhiteSpace(apiKey) || string.IsNullOrWhiteSpace(senderEmail))
            throw new InvalidOperationException("Brevo:ApiKey or Brevo:SenderEmail is not configured.");

        return (apiKey, senderEmail, senderName);
    }
}
