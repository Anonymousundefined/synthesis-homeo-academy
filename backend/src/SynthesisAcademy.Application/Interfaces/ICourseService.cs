using SynthesisAcademy.Application.DTOs.Courses;

namespace SynthesisAcademy.Application.Interfaces;

public interface ICourseService
{
    Task<CourseResponse> CreateCourseAsync(Guid adminId, CreateCourseRequest request);
    Task AssignTeacherAsync(Guid courseId, Guid teacherId);
    Task<List<CourseResponse>> GetAllCoursesAsync();
    Task<List<CourseResponse>> GetTeacherCoursesAsync(Guid teacherId);
    Task<List<CourseResponse>> GetPublishedCatalogAsync();

    Task<FolderDetailDto> CreateFolderAsync(Guid courseId, Guid teacherId, CreateFolderRequest request);
    Task<FolderDetailDto> UpdateFolderAsync(Guid folderId, Guid teacherId, UpdateFolderRequest request);
    Task DeleteFolderAsync(Guid folderId, Guid teacherId);
    Task ReorderFoldersAsync(Guid courseId, Guid teacherId, List<Guid> orderedFolderIds);

    Task<VideoItemDto> AddVideoMetadataAsync(Guid folderId, Guid teacherId, string title, string bucket, string objectKey, string contentType, long sizeBytes);
    Task<PdfItemDto> AddPdfMetadataAsync(Guid folderId, Guid teacherId, string title, string bucket, string objectKey, long sizeBytes, Guid? videoId = null);
    Task<QuizItemDto> CreateQuizAsync(Guid folderId, Guid teacherId, CreateQuizRequest request);

    Task DeleteVideoAsync(Guid videoId, Guid teacherId);
    Task DeletePdfAsync(Guid pdfId, Guid teacherId);
    Task DeleteQuizAsync(Guid quizId, Guid teacherId);

    Task<List<Guid>> GetStudentEnrolledCourseIdsAsync(Guid studentId, CancellationToken ct = default);
    Task<bool> EnrollStudentAsync(Guid courseId, Guid studentId, CancellationToken ct = default);
    Task<(Guid CourseId, string Bucket, string ObjectKey, string ContentType, string Title)?> GetVideoForPlaybackAsync(Guid videoId, CancellationToken ct = default);
    Task<(Guid CourseId, string Bucket, string ObjectKey, string Title)?> GetPdfForViewingAsync(Guid pdfId, CancellationToken ct = default);
    Task<bool> CanUserAccessCourseAsync(Guid courseId, Guid userId, string? role, CancellationToken ct = default);
    Task<bool> DeleteCourseAsync(Guid courseId, CancellationToken ct = default);
}
