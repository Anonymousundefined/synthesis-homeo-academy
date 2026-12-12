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


    [HttpPut("folders/{folderId:guid}")]
    [Authorize(Roles = "Teacher")]
    public async Task<ActionResult<FolderDetailDto>> UpdateFolder(Guid folderId, [FromBody] UpdateFolderRequest request)
    {
        try
        {
            var teacherId = GetCurrentUserId();
            var updated = await _courseService.UpdateFolderAsync(folderId, teacherId, request);
            return Ok(updated);
        }
        catch (UnauthorizedAccessException ex) { return Forbid(ex.Message); }
        catch (KeyNotFoundException ex) { return NotFound(new { message = ex.Message }); }
        catch (InvalidOperationException ex) { return BadRequest(new { message = ex.Message }); }
    }

    [HttpDelete("folders/{folderId:guid}")]
    [Authorize(Roles = "Teacher")]
    public async Task<IActionResult> DeleteFolder(Guid folderId)
    {
        try
        {
            var teacherId = GetCurrentUserId();
            await _courseService.DeleteFolderAsync(folderId, teacherId);
            return Ok(new { folderId, deleted = true });
        }
        catch (UnauthorizedAccessException ex) { return Forbid(ex.Message); }
        catch (KeyNotFoundException ex) { return NotFound(new { message = ex.Message }); }
    }

    [HttpPut("{courseId:guid}/folders/reorder")]
    [Authorize(Roles = "Teacher")]
    public async Task<IActionResult> ReorderFolders(Guid courseId, [FromBody] ReorderFoldersRequest request)
    {
        try
        {
            var teacherId = GetCurrentUserId();
            await _courseService.ReorderFoldersAsync(courseId, teacherId, request.OrderedFolderIds);
            return Ok(new { message = "Folder sequence updated." });
        }
        catch (UnauthorizedAccessException ex) { return Forbid(ex.Message); }
    }

    // Combined Lecture Upload: Video (required) + Optional Attached PDF Notes
    [HttpPost("folders/{folderId:guid}/lectures")]
    [Authorize(Roles = "Teacher")]
    [RequestSizeLimit(5_368_709_120)]
    [RequestFormLimits(MultipartBodyLengthLimit = 5_368_709_120)]
    public async Task<ActionResult<VideoItemDto>> UploadLecture(
        Guid folderId,
        [FromForm] string title,
        IFormFile videoFile,
        IFormFile? pdfFile,
        [FromForm] string? pdfTitle,
        CancellationToken cancellationToken)
    {
        if (videoFile is null || videoFile.Length == 0)
            return BadRequest(new { message = "A valid lecture video file is required." });

        try
        {
            var teacherId = GetCurrentUserId();
            var ext = Path.GetExtension(videoFile.FileName);
            if (string.IsNullOrWhiteSpace(ext)) ext = ".mp4";
            var videoKey = $"folders/{folderId}/videos/{Guid.NewGuid()}{ext}";
            var contentType = string.IsNullOrWhiteSpace(videoFile.ContentType) ? "video/mp4" : videoFile.ContentType;

            await using (var vStream = videoFile.OpenReadStream())
            {
                await _storage.UploadStreamAsync(DefaultBucket, videoKey, vStream, videoFile.Length, contentType, cancellationToken);
            }

            var resolvedVideoTitle = string.IsNullOrWhiteSpace(title)
                ? Path.GetFileNameWithoutExtension(videoFile.FileName)
                : title;

            var createdVideo = await _courseService.AddVideoMetadataAsync(
                folderId, teacherId, resolvedVideoTitle, DefaultBucket, videoKey, contentType, videoFile.Length);

            PdfItemDto? attachedPdf = null;
            if (pdfFile is not null && pdfFile.Length > 0)
            {
                var pdfKey = $"folders/{folderId}/pdfs/{Guid.NewGuid()}.pdf";
                await using (var pStream = pdfFile.OpenReadStream())
                {
                    await _storage.UploadStreamAsync(DefaultBucket, pdfKey, pStream, pdfFile.Length, "application/pdf", cancellationToken);
                }

                var resolvedPdfTitle = string.IsNullOrWhiteSpace(pdfTitle)
                    ? $"{resolvedVideoTitle} - Notes"
                    : pdfTitle;

                attachedPdf = await _courseService.AddPdfMetadataAsync(
                    folderId, teacherId, resolvedPdfTitle, DefaultBucket, pdfKey, pdfFile.Length, createdVideo.Id);
            }

            return Ok(createdVideo with { AttachedPdf = attachedPdf });
        }
        catch (UnauthorizedAccessException ex) { return Forbid(ex.Message); }
        catch (KeyNotFoundException ex) { return NotFound(new { message = ex.Message }); }
    }

    [HttpDelete("videos/{videoId:guid}")]
    [Authorize(Roles = "Teacher")]
    public async Task<IActionResult> DeleteVideo(Guid videoId)
    {
        try
        {
            var teacherId = GetCurrentUserId();
            await _courseService.DeleteVideoAsync(videoId, teacherId);
            return Ok(new { videoId, deleted = true });
        }
        catch (UnauthorizedAccessException ex) { return Forbid(ex.Message); }
        catch (KeyNotFoundException ex) { return NotFound(new { message = ex.Message }); }
    }

    [HttpDelete("pdfs/{pdfId:guid}")]
    [Authorize(Roles = "Teacher")]
    public async Task<IActionResult> DeletePdf(Guid pdfId)
    {
        try
        {
            var teacherId = GetCurrentUserId();
            await _courseService.DeletePdfAsync(pdfId, teacherId);
            return Ok(new { pdfId, deleted = true });
        }
        catch (UnauthorizedAccessException ex) { return Forbid(ex.Message); }
        catch (KeyNotFoundException ex) { return NotFound(new { message = ex.Message }); }
    }

    [HttpDelete("quizzes/{quizId:guid}")]
    [Authorize(Roles = "Teacher")]
    public async Task<IActionResult> DeleteQuiz(Guid quizId)
    {
        try
        {
            var teacherId = GetCurrentUserId();
            await _courseService.DeleteQuizAsync(quizId, teacherId);
            return Ok(new { quizId, deleted = true });
        }
        catch (UnauthorizedAccessException ex) { return Forbid(ex.Message); }
        catch (KeyNotFoundException ex) { return NotFound(new { message = ex.Message }); }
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
        var catalog = await _courseService.GetPublishedCatalogAsync();
        var course = catalog.FirstOrDefault(c => c.Id == courseId);
        if (course is null)
            return NotFound(new { message = "Course not found." });

        if (course.Price > 0)
            return BadRequest(new { message = "This is a paid course. Complete Razorpay checkout via /api/payments/create-order to unlock it." });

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
        var cd = new Microsoft.Net.Http.Headers.ContentDispositionHeaderValue("inline");
        cd.SetHttpFileName($"{pdf.Value.Title}.pdf");
        Response.Headers.ContentDisposition = cd.ToString();
        Response.Headers.Remove("X-Frame-Options");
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
