using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using SynthesisAcademy.Application.DTOs.Courses;
using SynthesisAcademy.Application.Interfaces;

namespace SynthesisAcademy.Api.Controllers;

[ApiController]
[Route("api/courses")]
public class CoursesController : ControllerBase
{
    private const string DefaultBucket = "synthesis-homeo-media";
    private readonly ICourseService _courseService;
    private readonly IObjectStorageService _storage;

    public CoursesController(ICourseService courseService, IObjectStorageService storage)
    {
        _courseService = courseService;
        _storage = storage;
    }

    [HttpGet("catalog")]
    [AllowAnonymous]
    public async Task<ActionResult<List<CourseResponse>>> GetCatalog()
    {
        var catalog = await _courseService.GetPublishedCatalogAsync();
        return Ok(catalog);
    }

    [HttpGet]
    [Authorize]
    public async Task<ActionResult<List<CourseResponse>>> GetCourses()
    {
        var role = User.FindFirstValue(ClaimTypes.Role);
        if (string.Equals(role, "Admin", StringComparison.OrdinalIgnoreCase))
        {
            return Ok(await _courseService.GetAllCoursesAsync());
        }

        if (string.Equals(role, "Teacher", StringComparison.OrdinalIgnoreCase))
        {
            var userId = GetCurrentUserId();
            return Ok(await _courseService.GetTeacherCoursesAsync(userId));
        }

        return Ok(await _courseService.GetPublishedCatalogAsync());
    }

    [HttpPost]
    [Authorize(Roles = "Admin")]
    public async Task<ActionResult<CourseResponse>> CreateCourse([FromBody] CreateCourseRequest request)
    {
        try
        {
            var adminId = GetCurrentUserId();
            var created = await _courseService.CreateCourseAsync(adminId, request);
            return CreatedAtAction(nameof(GetCourses), new { id = created.Id }, created);
        }
        catch (InvalidOperationException ex)
        {
            return BadRequest(new { message = ex.Message });
        }
    }

    [HttpPost("{courseId:guid}/teachers")]
    [Authorize(Roles = "Admin")]
    public async Task<IActionResult> AssignTeacher(Guid courseId, [FromBody] AssignTeacherRequest request)
    {
        try
        {
            await _courseService.AssignTeacherAsync(courseId, request.TeacherId);
            return Ok(new { message = "Teacher assigned to course." });
        }
        catch (KeyNotFoundException ex)
        {
            return NotFound(new { message = ex.Message });
        }
        catch (InvalidOperationException ex)
        {
            return BadRequest(new { message = ex.Message });
        }
    }

    [HttpPost("{courseId:guid}/folders")]
    [Authorize(Roles = "Teacher")]
    public async Task<ActionResult<FolderDetailDto>> CreateFolder(Guid courseId, [FromBody] CreateFolderRequest request)
    {
        try
        {
            var teacherId = GetCurrentUserId();
            var folder = await _courseService.CreateFolderAsync(courseId, teacherId, request);
            return Ok(folder);
        }
        catch (UnauthorizedAccessException ex)
        {
            return Forbid(ex.Message);
        }
    }

    // Large video upload: streams directly from multipart request into S3-compatible object storage
    [HttpPost("folders/{folderId:guid}/videos")]
    [Authorize(Roles = "Teacher")]
    [RequestSizeLimit(5_368_709_120)] // 5 GB
    [RequestFormLimits(MultipartBodyLengthLimit = 5_368_709_120)]
    public async Task<ActionResult<VideoItemDto>> UploadVideo(
        Guid folderId,
        [FromForm] string title,
        IFormFile file,
        CancellationToken cancellationToken)
    {
        if (file is null || file.Length == 0)
            return BadRequest(new { message = "A valid video file is required." });

        try
        {
            var teacherId = GetCurrentUserId();
            var ext = Path.GetExtension(file.FileName);
            if (string.IsNullOrWhiteSpace(ext)) ext = ".mp4";
            var objectKey = $"folders/{folderId}/videos/{Guid.NewGuid()}{ext}";
            var contentType = string.IsNullOrWhiteSpace(file.ContentType) ? "video/mp4" : file.ContentType;

            await using var stream = file.OpenReadStream();
            await _storage.UploadStreamAsync(DefaultBucket, objectKey, stream, file.Length, contentType, cancellationToken);

            var videoTitle = string.IsNullOrWhiteSpace(title) ? Path.GetFileNameWithoutExtension(file.FileName) : title;
            var created = await _courseService.AddVideoMetadataAsync(
                folderId, teacherId, videoTitle, DefaultBucket, objectKey, contentType, file.Length);

            return Ok(created);
        }
        catch (UnauthorizedAccessException ex)
        {
            return Forbid(ex.Message);
        }
        catch (KeyNotFoundException ex)
        {
            return NotFound(new { message = ex.Message });
        }
    }

    [HttpPost("folders/{folderId:guid}/pdfs")]
    [Authorize(Roles = "Teacher")]
    [RequestSizeLimit(262_144_000)] // 250 MB
    [RequestFormLimits(MultipartBodyLengthLimit = 262_144_000)]
    public async Task<ActionResult<PdfItemDto>> UploadPdf(
        Guid folderId,
        [FromForm] string title,
        IFormFile file,
        CancellationToken cancellationToken)
    {
        if (file is null || file.Length == 0)
            return BadRequest(new { message = "A valid PDF file is required." });

        try
        {
            var teacherId = GetCurrentUserId();
            var objectKey = $"folders/{folderId}/pdfs/{Guid.NewGuid()}.pdf";

            await using var stream = file.OpenReadStream();
            await _storage.UploadStreamAsync(DefaultBucket, objectKey, stream, file.Length, "application/pdf", cancellationToken);

            var pdfTitle = string.IsNullOrWhiteSpace(title) ? Path.GetFileNameWithoutExtension(file.FileName) : title;
            var created = await _courseService.AddPdfMetadataAsync(folderId, teacherId, pdfTitle, DefaultBucket, objectKey, file.Length);

            return Ok(created);
        }
        catch (UnauthorizedAccessException ex)
        {
            return Forbid(ex.Message);
        }
        catch (KeyNotFoundException ex)
        {
            return NotFound(new { message = ex.Message });
        }
    }

    [HttpPost("folders/{folderId:guid}/quizzes")]
    [Authorize(Roles = "Teacher")]
    public async Task<ActionResult<QuizItemDto>> CreateQuiz(Guid folderId, [FromBody] CreateQuizRequest request)
    {
        try
        {
            var teacherId = GetCurrentUserId();
            var created = await _courseService.CreateQuizAsync(folderId, teacherId, request);
            return Ok(created);
        }
        catch (UnauthorizedAccessException ex)
        {
            return Forbid(ex.Message);
        }
        catch (KeyNotFoundException ex)
        {
            return NotFound(new { message = ex.Message });
        }
    }

    private Guid GetCurrentUserId()
    {
        var raw = User.FindFirstValue(ClaimTypes.NameIdentifier) ?? User.FindFirstValue("sub");
        return Guid.Parse(raw!);
    }


    [HttpDelete("{courseId:guid}")]
    [Authorize(Roles = "Admin")]
    public async Task<IActionResult> DeleteCourse(Guid courseId, CancellationToken ct)
    {
        var deleted = await _courseService.DeleteCourseAsync(courseId, ct);
        if (!deleted)
            return NotFound(new { message = "Course not found." });

        return Ok(new { courseId, deleted = true });
    }

    [HttpGet("my-enrollments")]
    [Authorize(Roles = "Student")]
    public async Task<IActionResult> GetMyEnrollments(CancellationToken ct)
    {
        var userId = GetCurrentUserId();
        var courseIds = await _courseService.GetStudentEnrolledCourseIdsAsync(userId, ct);
        return Ok(courseIds);
    }

    [HttpPost("{courseId:guid}/enroll")]
    [Authorize(Roles = "Student")]
    public async Task<IActionResult> EnrollInCourse(Guid courseId, CancellationToken ct)
    {
        var userId = GetCurrentUserId();
        var enrolled = await _courseService.EnrollStudentAsync(courseId, userId, ct);
        if (!enrolled)
            return NotFound(new { message = "Course not found." });

        return Ok(new { courseId, enrolled = true });
    }

    [HttpGet("videos/{videoId:guid}/stream")]
    [AllowAnonymous]
    public async Task<IActionResult> StreamVideo(Guid videoId, [FromQuery] string? access_token, CancellationToken ct)
    {
        var video = await _courseService.GetVideoForPlaybackAsync(videoId, ct);
        if (video == null)
            return NotFound();

        if (!await CanAccessCourseAsync(video.Value.CourseId, access_token, ct))
            return Forbid();

        var (stream, contentType, _) = await _storage.OpenReadAsync(video.Value.Bucket, video.Value.ObjectKey, ct);
        var mime = !string.IsNullOrWhiteSpace(video.Value.ContentType)
            ? video.Value.ContentType
            : (!string.IsNullOrWhiteSpace(contentType) ? contentType : "video/mp4");
        return File(stream, mime, enableRangeProcessing: true);
    }

    [HttpGet("pdfs/{pdfId:guid}/view")]
    [AllowAnonymous]
    public async Task<IActionResult> ViewPdf(Guid pdfId, [FromQuery] string? access_token, CancellationToken ct)
    {
        var pdf = await _courseService.GetPdfForViewingAsync(pdfId, ct);
        if (pdf == null)
            return NotFound();

        if (!await CanAccessCourseAsync(pdf.Value.CourseId, access_token, ct))
            return Forbid();

        var (stream, _, _) = await _storage.OpenReadAsync(pdf.Value.Bucket, pdf.Value.ObjectKey, ct);
        Response.Headers["Content-Disposition"] = $"inline; filename=\"{pdf.Value.Title}.pdf\"";
        return File(stream, "application/pdf", enableRangeProcessing: true);
    }

    private async Task<bool> CanAccessCourseAsync(Guid courseId, string? queryToken, CancellationToken ct)
    {
        var principal = User;
        if ((principal?.Identity?.IsAuthenticated != true) && !string.IsNullOrWhiteSpace(queryToken))
        {
            try
            {
                var handler = new System.IdentityModel.Tokens.Jwt.JwtSecurityTokenHandler();
                var jwt = handler.ReadJwtToken(queryToken);
                var identity = new System.Security.Claims.ClaimsIdentity(jwt.Claims, "QueryJwt");
                principal = new System.Security.Claims.ClaimsPrincipal(identity);
            }
            catch
            {
                return false;
            }
        }

        var role = principal?.FindFirst(System.Security.Claims.ClaimTypes.Role)?.Value
                   ?? principal?.FindFirst("role")?.Value;
        var userIdStr = principal?.FindFirst(System.Security.Claims.ClaimTypes.NameIdentifier)?.Value
                        ?? principal?.FindFirst("sub")?.Value;

        if (!Guid.TryParse(userIdStr, out var userId))
            return false;

        return await _courseService.CanUserAccessCourseAsync(courseId, userId, role, ct);
    }
}
