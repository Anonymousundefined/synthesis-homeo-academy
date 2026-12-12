using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Security.Claims;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using SynthesisAcademy.Application.Interfaces;
using SynthesisAcademy.Domain.Entities;
using SynthesisAcademy.Infrastructure.Persistence;
using SynthesisAcademy.Infrastructure.Services;

namespace SynthesisAcademy.Api.Controllers;

[ApiController]
[Route("api/payments")]
[Authorize(Roles = "Student")]
public class PaymentsController : ControllerBase
{
    private readonly AppDbContext _db;
    private readonly ICourseService _courseService;
    private readonly IEmailSender _emailSender;
    private readonly IConfiguration _config;
    private readonly IHttpClientFactory _httpClientFactory;
    private readonly ILogger<PaymentsController> _logger;

    public PaymentsController(
        AppDbContext db,
        ICourseService courseService,
        IEmailSender emailSender,
        IConfiguration config,
        IHttpClientFactory httpClientFactory,
        ILogger<PaymentsController> logger)
    {
        _db = db;
        _courseService = courseService;
        _emailSender = emailSender;
        _config = config;
        _httpClientFactory = httpClientFactory;
        _logger = logger;
    }

    public record CreateOrderRequest(Guid CourseId);

    public record VerifyPaymentRequest(
        Guid CourseId,
        string RazorpayOrderId,
        string RazorpayPaymentId,
        string RazorpaySignature
    );

    [HttpGet("config")]
    public IActionResult GetConfig()
    {
        var keyId = _config["Razorpay:KeyId"] ?? string.Empty;
        return Ok(new { keyId });
    }

    [HttpPost("create-order")]
    public async Task<IActionResult> CreateOrder([FromBody] CreateOrderRequest request, CancellationToken ct)
    {
        var course = await _db.Courses.FirstOrDefaultAsync(c => c.Id == request.CourseId, ct);
        if (course == null)
            return NotFound(new { message = "Course not found." });

        var userId = GetCurrentUserId();
        var alreadyEnrolled = await _db.CourseEnrollments
            .AnyAsync(e => e.CourseId == course.Id && e.StudentId == userId, ct);
        if (alreadyEnrolled)
            return Ok(new { alreadyEnrolled = true, courseId = course.Id });

        var amountPaise = (long)Math.Round(course.Price * 100m, MidpointRounding.AwayFromZero);
        if (amountPaise <= 0)
            return BadRequest(new { message = "Course price must be greater than zero for Razorpay checkout." });

        var keyId = _config["Razorpay:KeyId"];
        var keySecret = _config["Razorpay:KeySecret"];
        if (string.IsNullOrWhiteSpace(keyId) || string.IsNullOrWhiteSpace(keySecret))
            return BadRequest(new { message = "Razorpay KeyId or KeySecret is not configured in server secrets." });

        var student = await _db.Users.FirstOrDefaultAsync(u => u.Id == userId, ct);
        var client = _httpClientFactory.CreateClient();
        var authBytes = Encoding.ASCII.GetBytes($"{keyId}:{keySecret}");
        client.DefaultRequestHeaders.Authorization =
            new AuthenticationHeaderValue("Basic", Convert.ToBase64String(authBytes));

        var shortCourse = course.Id.ToString("N")[..8];
        var shortUser = userId.ToString("N")[..8];
        var payload = new
        {
            amount = amountPaise,
            currency = "INR",
            receipt = $"rcpt_{shortCourse}_{shortUser}_{DateTimeOffset.UtcNow.ToUnixTimeSeconds()}",
            notes = new
            {
                courseId = course.Id.ToString(),
                studentId = userId.ToString()
            }
        };

        using var response = await client.PostAsJsonAsync("https://api.razorpay.com/v1/orders", payload, ct);
        var rawBody = await response.Content.ReadAsStringAsync(ct);
        if (!response.IsSuccessStatusCode)
        {
            _logger.LogError("Razorpay order creation failed ({StatusCode}): {Body}", response.StatusCode, rawBody);
            return BadRequest(new { message = "Unable to create Razorpay order. Check Razorpay API keys." });
        }

        using var doc = JsonDocument.Parse(rawBody);
        var root = doc.RootElement;
        var orderId = root.GetProperty("id").GetString() ?? string.Empty;

        return Ok(new
        {
            keyId,
            orderId,
            amountPaise,
            currency = "INR",
            courseId = course.Id,
            courseTitle = course.Title,
            studentName = student?.FullName ?? "Student",
            studentEmail = student?.Email ?? string.Empty,
            studentPhone = student?.PhoneNumber ?? string.Empty
        });
    }

    [HttpPost("verify")]
    public async Task<IActionResult> VerifyPayment([FromBody] VerifyPaymentRequest request, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(request.RazorpayOrderId) ||
            string.IsNullOrWhiteSpace(request.RazorpayPaymentId) ||
            string.IsNullOrWhiteSpace(request.RazorpaySignature))
        {
            return BadRequest(new { message = "Incomplete Razorpay payment verification payload." });
        }

        var keySecret = _config["Razorpay:KeySecret"];
        if (string.IsNullOrWhiteSpace(keySecret))
            return BadRequest(new { message = "Razorpay KeySecret is not configured on the server." });

        var payload = $"{request.RazorpayOrderId}|{request.RazorpayPaymentId}";
        using var hmac = new HMACSHA256(Encoding.UTF8.GetBytes(keySecret));
        var computedBytes = hmac.ComputeHash(Encoding.UTF8.GetBytes(payload));
        var computedHex = Convert.ToHexString(computedBytes).ToLowerInvariant();

        var providedHex = request.RazorpaySignature.Trim().ToLowerInvariant();
        var isValid = CryptographicOperations.FixedTimeEquals(
            Encoding.UTF8.GetBytes(computedHex),
            Encoding.UTF8.GetBytes(providedHex));

        if (!isValid)
            return BadRequest(new { message = "Invalid Razorpay payment signature." });

        var course = await _db.Courses.FirstOrDefaultAsync(c => c.Id == request.CourseId, ct);
        if (course == null)
            return NotFound(new { message = "Course not found." });

        var userId = GetCurrentUserId();
        var unlocked = await _courseService.EnrollStudentAsync(course.Id, userId, ct);
        if (!unlocked)
            return NotFound(new { message = "Course not found." });

        var student = await _db.Users.FirstOrDefaultAsync(u => u.Id == userId, ct);
        var paidAtUtc = DateTime.UtcNow;
        var cleanOrder = request.RazorpayOrderId.Replace("order_", "").ToUpperInvariant();
        var receiptNumber = $"SHA-{paidAtUtc:yyyyMMdd}-{cleanOrder}";

        var receipt = await _db.PaymentReceipts
            .FirstOrDefaultAsync(r => r.StudentId == userId && r.RazorpayPaymentId == request.RazorpayPaymentId, ct);

        if (receipt is null)
        {
            receipt = new PaymentReceipt
            {
                StudentId = userId,
                CourseId = course.Id,
                ReceiptNumber = receiptNumber,
                CourseTitle = course.Title,
                AmountPaid = course.Price,
                Currency = "INR",
                RazorpayOrderId = request.RazorpayOrderId,
                RazorpayPaymentId = request.RazorpayPaymentId,
                PaidAtUtc = paidAtUtc
            };
            _db.PaymentReceipts.Add(receipt);
            await _db.SaveChangesAsync(ct);
        }

        var emailSent = false;
        if (student is not null && !string.IsNullOrWhiteSpace(student.Email))
        {
            try
            {
                await _emailSender.SendCourseReceiptEmailAsync(
                    new CourseReceiptEmailPayload(
                        ToEmail: student.Email,
                        StudentName: student.FullName,
                        CourseTitle: course.Title,
                        AmountPaid: course.Price,
                        Currency: "INR",
                        OrderId: request.RazorpayOrderId,
                        PaymentId: request.RazorpayPaymentId,
                        PaidAtUtc: receipt.PaidAtUtc
                    ),
                    ct);
                emailSent = true;
            }
            catch (Exception ex)
            {
                _logger.LogWarning(ex, "Course {CourseId} unlocked for {Email}, but Brevo receipt email failed.", course.Id, student.Email);
            }
        }

        return Ok(new
        {
            receiptId = receipt.Id,
            receiptNumber = receipt.ReceiptNumber,
            courseId = course.Id,
            courseTitle = course.Title,
            unlocked = true,
            receiptEmailSent = emailSent,
            orderId = request.RazorpayOrderId,
            paymentId = request.RazorpayPaymentId
        });
    }

    [HttpGet("my-receipts")]
    public async Task<IActionResult> GetMyReceipts(CancellationToken ct)
    {
        var userId = GetCurrentUserId();
        var items = await _db.PaymentReceipts
            .Where(r => r.StudentId == userId)
            .OrderByDescending(r => r.PaidAtUtc)
            .Select(r => new
            {
                r.Id,
                r.ReceiptNumber,
                r.CourseId,
                r.CourseTitle,
                r.AmountPaid,
                r.Currency,
                r.RazorpayOrderId,
                r.RazorpayPaymentId,
                r.PaidAtUtc
            })
            .ToListAsync(ct);

        return Ok(items);
    }

    [HttpGet("receipts/{receiptId:guid}/pdf")]
    public async Task<IActionResult> DownloadReceiptPdf(Guid receiptId, CancellationToken ct)
    {
        var userId = GetCurrentUserId();
        var receipt = await _db.PaymentReceipts
            .FirstOrDefaultAsync(r => r.Id == receiptId && r.StudentId == userId, ct);
        if (receipt == null)
            return NotFound(new { message = "Receipt not found." });

        var student = await _db.Users.FirstOrDefaultAsync(u => u.Id == userId, ct);
        var pdfBytes = PdfReceiptGenerator.GenerateReceiptPdf(
            new CourseReceiptEmailPayload(
                ToEmail: student?.Email ?? string.Empty,
                StudentName: student?.FullName ?? "Student",
                CourseTitle: receipt.CourseTitle,
                AmountPaid: receipt.AmountPaid,
                Currency: receipt.Currency,
                OrderId: receipt.RazorpayOrderId,
                PaymentId: receipt.RazorpayPaymentId,
                PaidAtUtc: receipt.PaidAtUtc
            ),
            receipt.ReceiptNumber);

        var fileName = PdfReceiptGenerator.BuildProfessionalFileName(receipt.CourseTitle, receipt.ReceiptNumber);
        return File(pdfBytes, "application/pdf", fileName);
    }

    private Guid GetCurrentUserId()
    {
        var raw = User.FindFirstValue(ClaimTypes.NameIdentifier) ?? User.FindFirstValue("sub");
        return Guid.Parse(raw!);
    }
}
