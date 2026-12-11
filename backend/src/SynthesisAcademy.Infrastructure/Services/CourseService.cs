using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using SynthesisAcademy.Application.DTOs.Courses;
using SynthesisAcademy.Application.Interfaces;
using SynthesisAcademy.Domain.Entities;
using SynthesisAcademy.Domain.Enums;
using SynthesisAcademy.Infrastructure.Persistence;

namespace SynthesisAcademy.Infrastructure.Services;

public class CourseService : ICourseService
{
    private readonly AppDbContext _db;

    public CourseService(AppDbContext db)
    {
        _db = db;
    }

    public async Task<CourseResponse> CreateCourseAsync(Guid adminId, CreateCourseRequest request)
    {
        var course = new Course
        {
            Title = request.Title.Trim(),
            Description = request.Description?.Trim() ?? string.Empty,
            Price = request.Price,
            IsPublished = request.IsPublished,
            CreatedByAdminId = adminId
        };

        var distinctTeacherIds = (request.TeacherIds ?? [])
            .Where(id => id != Guid.Empty)
            .Distinct()
            .ToList();

        if (distinctTeacherIds.Count > 0)
        {
            var validTeachers = await _db.Users
                .Where(u => distinctTeacherIds.Contains(u.Id) && u.Role == UserRole.Teacher && u.IsActive)
                .Select(u => u.Id)
                .ToListAsync();

            if (validTeachers.Count != distinctTeacherIds.Count)
                throw new InvalidOperationException("One or more specified Teacher IDs are invalid or not active teachers.");

            foreach (var teacherId in validTeachers)
            {
                course.CourseTeachers.Add(new CourseTeacher
                {
                    CourseId = course.Id,
                    TeacherId = teacherId
                });
            }
        }

        _db.Courses.Add(course);
        await _db.SaveChangesAsync();

        return await GetCourseByIdAsync(course.Id);
    }

    public async Task AssignTeacherAsync(Guid courseId, Guid teacherId)
    {
        var courseExists = await _db.Courses.AnyAsync(c => c.Id == courseId);
        if (!courseExists)
            throw new KeyNotFoundException("Course not found.");

        var teacherExists = await _db.Users.AnyAsync(u => u.Id == teacherId && u.Role == UserRole.Teacher && u.IsActive);
        if (!teacherExists)
            throw new InvalidOperationException("Teacher not found or user is not an active Teacher.");

        var alreadyAssigned = await _db.CourseTeachers.AnyAsync(ct => ct.CourseId == courseId && ct.TeacherId == teacherId);
        if (alreadyAssigned)
            return;

        _db.CourseTeachers.Add(new CourseTeacher
        {
            CourseId = courseId,
            TeacherId = teacherId
        });

        await _db.SaveChangesAsync();
    }

    public async Task<List<CourseResponse>> GetAllCoursesAsync() => await QueryCoursesAsync(null, onlyPublished: false);

    public async Task<List<CourseResponse>> GetTeacherCoursesAsync(Guid teacherId) => await QueryCoursesAsync(teacherId, onlyPublished: false);

    public async Task<List<CourseResponse>> GetPublishedCatalogAsync() => await QueryCoursesAsync(null, onlyPublished: true);

    public async Task<FolderDetailDto> CreateFolderAsync(Guid courseId, Guid teacherId, CreateFolderRequest request)
    {
        await EnsureTeacherAssignedAsync(courseId, teacherId);

        var folder = new CourseFolder
        {
            CourseId = courseId,
            Title = request.Title.Trim(),
            SortOrder = request.SortOrder,
            CreatedByTeacherId = teacherId
        };

        _db.CourseFolders.Add(folder);
        await _db.SaveChangesAsync();

        return new FolderDetailDto(folder.Id, folder.Title, folder.SortOrder, folder.CreatedAtUtc, [], [], []);
    }

    public async Task<VideoItemDto> AddVideoMetadataAsync(Guid folderId, Guid teacherId, string title, string bucket, string objectKey, string contentType, long sizeBytes)
    {
        var folder = await _db.CourseFolders.FirstOrDefaultAsync(f => f.Id == folderId)
            ?? throw new KeyNotFoundException("Topic folder not found.");
        await EnsureTeacherAssignedAsync(folder.CourseId, teacherId);

        var video = new CourseVideo
        {
            FolderId = folderId,
            Title = title.Trim(),
            Bucket = bucket,
            ObjectKey = objectKey,
            ContentType = contentType,
            SizeBytes = sizeBytes,
            UploadedByTeacherId = teacherId
        };

        _db.CourseVideos.Add(video);
        await _db.SaveChangesAsync();
        return new VideoItemDto(video.Id, video.Title, video.ObjectKey, video.ContentType, video.SizeBytes, video.CreatedAtUtc);
    }

    public async Task<PdfItemDto> AddPdfMetadataAsync(Guid folderId, Guid teacherId, string title, string bucket, string objectKey, long sizeBytes)
    {
        var folder = await _db.CourseFolders.FirstOrDefaultAsync(f => f.Id == folderId)
            ?? throw new KeyNotFoundException("Topic folder not found.");
        await EnsureTeacherAssignedAsync(folder.CourseId, teacherId);

        var pdf = new CoursePdf
        {
            FolderId = folderId,
            Title = title.Trim(),
            Bucket = bucket,
            ObjectKey = objectKey,
            SizeBytes = sizeBytes,
            UploadedByTeacherId = teacherId
        };

        _db.CoursePdfs.Add(pdf);
        await _db.SaveChangesAsync();
        return new PdfItemDto(pdf.Id, pdf.Title, pdf.ObjectKey, pdf.SizeBytes, pdf.CreatedAtUtc);
    }

    public async Task<QuizItemDto> CreateQuizAsync(Guid folderId, Guid teacherId, CreateQuizRequest request)
    {
        var folder = await _db.CourseFolders.FirstOrDefaultAsync(f => f.Id == folderId)
            ?? throw new KeyNotFoundException("Topic folder not found.");
        await EnsureTeacherAssignedAsync(folder.CourseId, teacherId);

        var quiz = new CourseQuiz
        {
            FolderId = folderId,
            Title = request.Title.Trim(),
            PassingScorePercent = request.PassingScorePercent,
            CreatedByTeacherId = teacherId
        };

        foreach (var q in request.Questions)
        {
            quiz.Questions.Add(new QuizQuestion
            {
                Prompt = q.Prompt.Trim(),
                OptionsJson = JsonSerializer.Serialize(q.Options),
                CorrectOptionIndex = q.CorrectOptionIndex
            });
        }

        _db.CourseQuizzes.Add(quiz);
        await _db.SaveChangesAsync();

        return new QuizItemDto(
            quiz.Id,
            quiz.Title,
            quiz.PassingScorePercent,
            quiz.CreatedAtUtc,
            quiz.Questions.Select(qq => new QuizQuestionDto(
                qq.Id,
                qq.Prompt,
                JsonSerializer.Deserialize<List<string>>(qq.OptionsJson) ?? [],
                qq.CorrectOptionIndex
            )).ToList()
        );
    }

    private async Task EnsureTeacherAssignedAsync(Guid courseId, Guid teacherId)
    {
        var assigned = await _db.CourseTeachers.AnyAsync(ct => ct.CourseId == courseId && ct.TeacherId == teacherId);
        if (!assigned)
            throw new UnauthorizedAccessException("You are not assigned as a collaborating teacher on this course.");
    }

    private async Task<List<CourseResponse>> QueryCoursesAsync(Guid? teacherId, bool onlyPublished)
    {
        var query = _db.Courses
            .Include(c => c.CourseTeachers).ThenInclude(ct => ct.Teacher)
            .Include(c => c.Folders).ThenInclude(f => f.Videos)
            .Include(c => c.Folders).ThenInclude(f => f.Pdfs)
            .Include(c => c.Folders).ThenInclude(f => f.Quizzes).ThenInclude(q => q.Questions)
            .AsQueryable();

        if (teacherId.HasValue)
            query = query.Where(c => c.CourseTeachers.Any(ct => ct.TeacherId == teacherId.Value));

        if (onlyPublished)
            query = query.Where(c => c.IsPublished);

        var courses = await query.OrderByDescending(c => c.CreatedAtUtc).ToListAsync();
        return courses.Select(MapCourse).ToList();
    }

    private async Task<CourseResponse> GetCourseByIdAsync(Guid courseId)
    {
        var course = await _db.Courses
            .Include(c => c.CourseTeachers).ThenInclude(ct => ct.Teacher)
            .Include(c => c.Folders).ThenInclude(f => f.Videos)
            .Include(c => c.Folders).ThenInclude(f => f.Pdfs)
            .Include(c => c.Folders).ThenInclude(f => f.Quizzes).ThenInclude(q => q.Questions)
            .FirstAsync(c => c.Id == courseId);

        return MapCourse(course);
    }

    private static CourseResponse MapCourse(Course c) => new(
        c.Id,
        c.Title,
        c.Description,
        c.Price,
        c.IsPublished,
        c.CreatedAtUtc,
        c.CourseTeachers.Select(ct => new AssignedTeacherDto(ct.TeacherId, ct.Teacher.FullName, ct.Teacher.Email)).ToList(),
        c.Folders
            .OrderBy(f => f.SortOrder)
            .ThenBy(f => f.CreatedAtUtc)
            .Select(f => new FolderDetailDto(
                f.Id,
                f.Title,
                f.SortOrder,
                f.CreatedAtUtc,
                f.Videos.OrderBy(v => v.CreatedAtUtc).Select(v => new VideoItemDto(v.Id, v.Title, v.ObjectKey, v.ContentType, v.SizeBytes, v.CreatedAtUtc)).ToList(),
                f.Pdfs.OrderBy(p => p.CreatedAtUtc).Select(p => new PdfItemDto(p.Id, p.Title, p.ObjectKey, p.SizeBytes, p.CreatedAtUtc)).ToList(),
                f.Quizzes.OrderBy(q => q.CreatedAtUtc).Select(q => new QuizItemDto(
                    q.Id,
                    q.Title,
                    q.PassingScorePercent,
                    q.CreatedAtUtc,
                    q.Questions.Select(qq => new QuizQuestionDto(
                        qq.Id,
                        qq.Prompt,
                        JsonSerializer.Deserialize<List<string>>(qq.OptionsJson) ?? [],
                        qq.CorrectOptionIndex
                    )).ToList()
                )).ToList()
            )).ToList()
    );

    public async Task<List<Guid>> GetStudentEnrolledCourseIdsAsync(Guid studentId, CancellationToken ct = default)
    {
        return await _db.CourseEnrollments
            .Where(e => e.StudentId == studentId)
            .Select(e => e.CourseId)
            .ToListAsync(ct);
    }

    public async Task<bool> EnrollStudentAsync(Guid courseId, Guid studentId, CancellationToken ct = default)
    {
        var courseExists = await _db.Courses.AnyAsync(c => c.Id == courseId, ct);
        if (!courseExists)
            return false;

        var already = await _db.CourseEnrollments
            .AnyAsync(e => e.CourseId == courseId && e.StudentId == studentId, ct);

        if (!already)
        {
            _db.CourseEnrollments.Add(new CourseEnrollment
            {
                CourseId = courseId,
                StudentId = studentId
            });
            await _db.SaveChangesAsync(ct);
        }

        return true;
    }

    public async Task<(Guid CourseId, string Bucket, string ObjectKey, string ContentType, string Title)?> GetVideoForPlaybackAsync(Guid videoId, CancellationToken ct = default)
    {
        var item = await _db.CourseVideos
            .Include(v => v.Folder)
            .Where(v => v.Id == videoId && v.Folder != null)
            .Select(v => new
            {
                v.Folder!.CourseId,
                v.Bucket,
                v.ObjectKey,
                v.ContentType,
                v.Title
            })
            .FirstOrDefaultAsync(ct);

        if (item == null) return null;
        return (item.CourseId, item.Bucket, item.ObjectKey, item.ContentType, item.Title);
    }

    public async Task<(Guid CourseId, string Bucket, string ObjectKey, string Title)?> GetPdfForViewingAsync(Guid pdfId, CancellationToken ct = default)
    {
        var item = await _db.CoursePdfs
            .Include(p => p.Folder)
            .Where(p => p.Id == pdfId && p.Folder != null)
            .Select(p => new
            {
                p.Folder!.CourseId,
                p.Bucket,
                p.ObjectKey,
                p.Title
            })
            .FirstOrDefaultAsync(ct);

        if (item == null) return null;
        return (item.CourseId, item.Bucket, item.ObjectKey, item.Title);
    }

    public async Task<bool> CanUserAccessCourseAsync(Guid courseId, Guid userId, string? role, CancellationToken ct = default)
    {
        if (string.Equals(role, "Admin", StringComparison.OrdinalIgnoreCase))
            return true;

        if (string.Equals(role, "Teacher", StringComparison.OrdinalIgnoreCase))
            return await _db.CourseTeachers.AnyAsync(t => t.CourseId == courseId && t.TeacherId == userId, ct);

        if (string.Equals(role, "Student", StringComparison.OrdinalIgnoreCase))
            return await _db.CourseEnrollments.AnyAsync(e => e.CourseId == courseId && e.StudentId == userId, ct);

        return false;
    }

    public async Task<bool> DeleteCourseAsync(Guid courseId, CancellationToken ct = default)
    {
        var course = await _db.Courses
            .Include(c => c.CourseTeachers)
            .FirstOrDefaultAsync(c => c.Id == courseId, ct);

        if (course == null)
            return false;

        var enrollments = await _db.CourseEnrollments
            .Where(e => e.CourseId == courseId)
            .ToListAsync(ct);

        if (enrollments.Count > 0)
            _db.CourseEnrollments.RemoveRange(enrollments);

        if (course.CourseTeachers.Count > 0)
            _db.CourseTeachers.RemoveRange(course.CourseTeachers);

        _db.Courses.Remove(course);
        await _db.SaveChangesAsync(ct);
        return true;
    }
}
