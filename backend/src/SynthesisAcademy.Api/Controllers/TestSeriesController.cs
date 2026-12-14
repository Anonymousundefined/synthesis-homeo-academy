using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Security.Claims;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using SynthesisAcademy.Application.DTOs.TestSeries;
using SynthesisAcademy.Application.Interfaces;
using SynthesisAcademy.Infrastructure.Persistence;

namespace SynthesisAcademy.Api.Controllers;

[ApiController]
[Route("api/test-series")]
public class TestSeriesController : ControllerBase
{
    private readonly ITestSeriesService _service;
    private readonly AppDbContext _db;
    private readonly IConfiguration _config;
    private readonly IHttpClientFactory _httpClientFactory;
    private readonly ILogger<TestSeriesController> _logger;

    public TestSeriesController(
        ITestSeriesService service,
        AppDbContext db,
        IConfiguration config,
        IHttpClientFactory httpClientFactory,
        ILogger<TestSeriesController> logger)
    {
        _service = service;
        _db = db;
        _config = config;
        _httpClientFactory = httpClientFactory;
        _logger = logger;
    }

    public record VerifyTestSeriesPaymentRequest(
        string RazorpayOrderId,
        string RazorpayPaymentId,
        string RazorpaySignature
    );

    [HttpGet]
    [AllowAnonymous]
    public async Task<ActionResult<List<TestSeriesSummaryDto>>> GetAll(CancellationToken ct)
    {
        var userId = TryGetUserId();
        var role = User.FindFirstValue(ClaimTypes.Role);
        var items = await _service.GetAllForUserAsync(userId, role, ct);
        return Ok(items);
    }

    [HttpGet("{id:guid}")]
    [AllowAnonymous]
    public async Task<ActionResult<TestSeriesDetailDto>> GetById(Guid id, CancellationToken ct)
    {
        var userId = TryGetUserId();
        var role = User.FindFirstValue(ClaimTypes.Role);
        var detail = await _service.GetDetailAsync(id, userId, role, ct);
        if (detail == null) return NotFound();
        return Ok(detail);
    }

    [HttpPost]
    [Authorize(Roles = "Admin")]
    public async Task<ActionResult<TestSeriesSummaryDto>> Create([FromBody] CreateTestSeriesRequest request, CancellationToken ct)
    {
        var adminId = GetCurrentUserId();
        var created = await _service.CreateSeriesAsync(adminId, request, ct);
        return CreatedAtAction(nameof(GetById), new { id = created.Id }, created);
    }

    [HttpPut("{id:guid}")]
    [Authorize(Roles = "Admin")]
    public async Task<ActionResult<TestSeriesSummaryDto>> Update(Guid id, [FromBody] UpdateTestSeriesRequest request, CancellationToken ct)
    {
        var updated = await _service.UpdateSeriesAsync(id, request, ct);
        if (updated == null) return NotFound();
        return Ok(updated);
    }

    [HttpDelete("{id:guid}")]
    [Authorize(Roles = "Admin")]
    public async Task<IActionResult> Delete(Guid id, CancellationToken ct)
    {
        var ok = await _service.DeleteSeriesAsync(id, ct);
        return ok ? NoContent() : NotFound();
    }

    [HttpPut("{id:guid}/teachers")]
    [Authorize(Roles = "Admin")]
    public async Task<IActionResult> AssignTeachers(Guid id, [FromBody] AssignTestSeriesTeachersRequest request, CancellationToken ct)
    {
        var ok = await _service.AssignTeachersAsync(id, request.TeacherIds ?? new List<Guid>(), ct);
        return ok ? Ok(new { assigned = true }) : NotFound();
    }

    [HttpPost("{id:guid}/unlock-free")]
    [Authorize(Roles = "Student")]
    public async Task<IActionResult> UnlockFree(Guid id, CancellationToken ct)
    {
        var studentId = GetCurrentUserId();
        var (ok, message, alreadyUnlocked) = await _service.UnlockFreeAsync(id, studentId, ct);
        if (!ok) return BadRequest(new { message });
        return Ok(new { unlocked = true, alreadyUnlocked, message });
    }

    [HttpPost("{id:guid}/payment-order")]
    [Authorize(Roles = "Student")]
    public async Task<IActionResult> CreatePaymentOrder(Guid id, CancellationToken ct)
    {
        var userId = GetCurrentUserId();
        var series = await _db.TestSeries.FirstOrDefaultAsync(ts => ts.Id == id, ct);
        if (series == null) return NotFound(new { message = "Test series not found." });

        var already = await _db.TestSeriesEnrollments
            .AnyAsync(e => e.TestSeriesId == id && e.StudentId == userId, ct);
        if (already) return Ok(new { alreadyUnlocked = true, testSeriesId = id });

        var amountPaise = (long)Math.Round(series.Price * 100m, MidpointRounding.AwayFromZero);
        if (amountPaise <= 0)
            return BadRequest(new { message = "Test series is free; use unlock-free endpoint." });

        var keyId = _config["Razorpay:KeyId"];
        var keySecret = _config["Razorpay:KeySecret"];
        if (string.IsNullOrWhiteSpace(keyId) || string.IsNullOrWhiteSpace(keySecret))
            return BadRequest(new { message = "Razorpay KeyId or KeySecret is not configured on server." });

        var student = await _db.Users.FirstOrDefaultAsync(u => u.Id == userId, ct);
        var client = _httpClientFactory.CreateClient();
        var authBytes = Encoding.ASCII.GetBytes($"{keyId}:{keySecret}");
        client.DefaultRequestHeaders.Authorization =
            new AuthenticationHeaderValue("Basic", Convert.ToBase64String(authBytes));

        var payload = new
        {
            amount = amountPaise,
            currency = "INR",
            receipt = $"ts_{series.Id.ToString("N")[..8]}_{userId.ToString("N")[..8]}_{DateTimeOffset.UtcNow.ToUnixTimeSeconds()}",
            notes = new
            {
                testSeriesId = series.Id.ToString(),
                studentId = userId.ToString()
            }
        };

        using var response = await client.PostAsJsonAsync("https://api.razorpay.com/v1/orders", payload, ct);
        var rawBody = await response.Content.ReadAsStringAsync(ct);
        if (!response.IsSuccessStatusCode)
        {
            _logger.LogError("Razorpay test-series order failed ({StatusCode}): {Body}", response.StatusCode, rawBody);
            return BadRequest(new { message = "Unable to create Razorpay order." });
        }

        using var doc = JsonDocument.Parse(rawBody);
        var orderId = doc.RootElement.GetProperty("id").GetString() ?? string.Empty;

        return Ok(new
        {
            keyId,
            orderId,
            amountPaise,
            currency = "INR",
            testSeriesId = series.Id,
            testSeriesTitle = series.Title,
            studentName = student?.FullName ?? "Student",
            studentEmail = student?.Email ?? string.Empty,
            studentPhone = student?.PhoneNumber ?? string.Empty
        });
    }

    [HttpPost("{id:guid}/verify-payment")]
    [Authorize(Roles = "Student")]
    public async Task<IActionResult> VerifyPayment(Guid id, [FromBody] VerifyTestSeriesPaymentRequest request, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(request.RazorpayOrderId) ||
            string.IsNullOrWhiteSpace(request.RazorpayPaymentId) ||
            string.IsNullOrWhiteSpace(request.RazorpaySignature))
        {
            return BadRequest(new { message = "Incomplete Razorpay payment verification payload." });
        }

        var keySecret = _config["Razorpay:KeySecret"];
        if (string.IsNullOrWhiteSpace(keySecret))
            return BadRequest(new { message = "Razorpay KeySecret is not configured on server." });

        var payload = $"{request.RazorpayOrderId}|{request.RazorpayPaymentId}";
        using var hmac = new HMACSHA256(Encoding.UTF8.GetBytes(keySecret));
        var computedHex = Convert.ToHexString(hmac.ComputeHash(Encoding.UTF8.GetBytes(payload))).ToLowerInvariant();
        var providedHex = request.RazorpaySignature.Trim().ToLowerInvariant();

        var isValid = CryptographicOperations.FixedTimeEquals(
            Encoding.UTF8.GetBytes(computedHex),
            Encoding.UTF8.GetBytes(providedHex));

        if (!isValid)
            return BadRequest(new { message = "Invalid Razorpay payment signature." });

        var userId = GetCurrentUserId();
        var enrolled = await _service.EnrollStudentAsync(id, userId, ct);
        if (!enrolled) return NotFound(new { message = "Test series not found." });

        return Ok(new
        {
            unlocked = true,
            testSeriesId = id,
            orderId = request.RazorpayOrderId,
            paymentId = request.RazorpayPaymentId
        });
    }

    [HttpPost("{testSeriesId:guid}/folders")]
    [Authorize(Roles = "Admin,Teacher")]
    public async Task<ActionResult<TestFolderDto>> CreateFolder(Guid testSeriesId, [FromBody] CreateFolderRequest request, CancellationToken ct)
    {
        var folder = await _service.CreateFolderAsync(testSeriesId, GetCurrentUserId(), Role(), request, ct);
        return folder == null ? Forbid() : Ok(folder);
    }

    [HttpPut("folders/{folderId:guid}")]
    [Authorize(Roles = "Admin,Teacher")]
    public async Task<IActionResult> UpdateFolder(Guid folderId, [FromBody] UpdateFolderRequest request, CancellationToken ct)
    {
        var ok = await _service.UpdateFolderAsync(folderId, GetCurrentUserId(), Role(), request, ct);
        return ok ? NoContent() : Forbid();
    }

    [HttpDelete("folders/{folderId:guid}")]
    [Authorize(Roles = "Admin,Teacher")]
    public async Task<IActionResult> DeleteFolder(Guid folderId, CancellationToken ct)
    {
        var ok = await _service.DeleteFolderAsync(folderId, GetCurrentUserId(), Role(), ct);
        return ok ? NoContent() : Forbid();
    }

    [HttpPost("folders/{folderId:guid}/subfolders")]
    [Authorize(Roles = "Admin,Teacher")]
    public async Task<ActionResult<TestSubfolderDto>> CreateSubfolder(Guid folderId, [FromBody] CreateSubfolderRequest request, CancellationToken ct)
    {
        var sf = await _service.CreateSubfolderAsync(folderId, GetCurrentUserId(), Role(), request, ct);
        return sf == null ? Forbid() : Ok(sf);
    }

    [HttpPut("subfolders/{subfolderId:guid}")]
    [Authorize(Roles = "Admin,Teacher")]
    public async Task<IActionResult> UpdateSubfolder(Guid subfolderId, [FromBody] UpdateSubfolderRequest request, CancellationToken ct)
    {
        var ok = await _service.UpdateSubfolderAsync(subfolderId, GetCurrentUserId(), Role(), request, ct);
        return ok ? NoContent() : Forbid();
    }

    [HttpDelete("subfolders/{subfolderId:guid}")]
    [Authorize(Roles = "Admin,Teacher")]
    public async Task<IActionResult> DeleteSubfolder(Guid subfolderId, CancellationToken ct)
    {
        var ok = await _service.DeleteSubfolderAsync(subfolderId, GetCurrentUserId(), Role(), ct);
        return ok ? NoContent() : Forbid();
    }

    [HttpPost("subfolders/{subfolderId:guid}/tests")]
    [Authorize(Roles = "Admin,Teacher")]
    public async Task<ActionResult<TestItemDto>> CreateTest(Guid subfolderId, [FromBody] CreateTestItemRequest request, CancellationToken ct)
    {
        var test = await _service.CreateTestAsync(subfolderId, GetCurrentUserId(), Role(), request, ct);
        return test == null ? Forbid() : Ok(test);
    }

    [HttpPut("tests/{testId:guid}")]
    [Authorize(Roles = "Admin,Teacher")]
    public async Task<IActionResult> UpdateTest(Guid testId, [FromBody] UpdateTestItemRequest request, CancellationToken ct)
    {
        var ok = await _service.UpdateTestAsync(testId, GetCurrentUserId(), Role(), request, ct);
        return ok ? NoContent() : Forbid();
    }

    [HttpDelete("tests/{testId:guid}")]
    [Authorize(Roles = "Admin,Teacher")]
    public async Task<IActionResult> DeleteTest(Guid testId, CancellationToken ct)
    {
        var ok = await _service.DeleteTestAsync(testId, GetCurrentUserId(), Role(), ct);
        return ok ? NoContent() : Forbid();
    }

    [HttpPost("tests/{testId:guid}/questions")]
    [Authorize(Roles = "Admin,Teacher")]
    public async Task<ActionResult<TestQuestionDto>> AddQuestion(Guid testId, [FromBody] UpsertQuestionRequest request, CancellationToken ct)
    {
        var q = await _service.AddQuestionAsync(testId, GetCurrentUserId(), Role(), request, ct);
        return q == null ? Forbid() : Ok(q);
    }

    [HttpPut("questions/{questionId:guid}")]
    [Authorize(Roles = "Admin,Teacher")]
    public async Task<IActionResult> UpdateQuestion(Guid questionId, [FromBody] UpsertQuestionRequest request, CancellationToken ct)
    {
        var ok = await _service.UpdateQuestionAsync(questionId, GetCurrentUserId(), Role(), request, ct);
        return ok ? NoContent() : Forbid();
    }

    [HttpDelete("questions/{questionId:guid}")]
    [Authorize(Roles = "Admin,Teacher")]
    public async Task<IActionResult> DeleteQuestion(Guid questionId, CancellationToken ct)
    {
        var ok = await _service.DeleteQuestionAsync(questionId, GetCurrentUserId(), Role(), ct);
        return ok ? NoContent() : Forbid();
    }

    [HttpPost("tests/{testId:guid}/attempts/start")]
    [Authorize(Roles = "Student")]
    public async Task<ActionResult<TestAttemptResultDto>> StartAttempt(Guid testId, CancellationToken ct)
    {
        var res = await _service.StartAttemptAsync(testId, GetCurrentUserId(), ct);
        return res == null ? BadRequest(new { message = "Test not available or test series is locked." }) : Ok(res);
    }

    [HttpPut("attempts/{attemptId:guid}/answers")]
    [Authorize(Roles = "Student")]
    public async Task<ActionResult<TestAttemptResultDto>> SaveAnswers(Guid attemptId, [FromBody] SaveAttemptAnswersRequest request, CancellationToken ct)
    {
        var res = await _service.SaveAnswersAsync(attemptId, GetCurrentUserId(), request, ct);
        return res == null ? NotFound() : Ok(res);
    }

    [HttpPost("attempts/{attemptId:guid}/submit")]
    [Authorize(Roles = "Student")]
    public async Task<ActionResult<TestAttemptResultDto>> SubmitAttempt(Guid attemptId, [FromBody] SubmitAttemptRequest request, CancellationToken ct)
    {
        var res = await _service.SubmitAttemptAsync(attemptId, GetCurrentUserId(), request ?? new SubmitAttemptRequest(null), ct);
        return res == null ? NotFound() : Ok(res);
    }

    [HttpGet("tests/{testId:guid}/attempts")]
    [Authorize(Roles = "Student")]
    public async Task<ActionResult<List<TestAttemptResultDto>>> GetMyAttempts(Guid testId, CancellationToken ct)
    {
        var list = await _service.GetStudentAttemptsAsync(testId, GetCurrentUserId(), ct);
        return Ok(list);
    }

    private string Role() =>
        User.FindFirstValue("role")
        ?? User.FindFirstValue(ClaimTypes.Role)
        ?? string.Empty;

    private Guid GetCurrentUserId()
    {
        var id = TryGetUserId();
        if (!id.HasValue) throw new UnauthorizedAccessException("Missing user identifier.");
        return id.Value;
    }

    private Guid? TryGetUserId()
    {
        var raw = User.FindFirstValue("sub")
            ?? User.FindFirstValue(System.IdentityModel.Tokens.Jwt.JwtRegisteredClaimNames.Sub)
            ?? User.FindFirstValue(ClaimTypes.NameIdentifier);
        return Guid.TryParse(raw, out var guid) ? guid : null;
    }
}
