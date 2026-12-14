using SynthesisAcademy.Application.DTOs.TestSeries;

namespace SynthesisAcademy.Application.Interfaces;

public interface ITestSeriesService
{
    Task<List<TestSeriesSummaryDto>> GetAllForUserAsync(Guid? userId, string? role, CancellationToken ct = default);
    Task<TestSeriesDetailDto?> GetDetailAsync(Guid testSeriesId, Guid? userId, string? role, CancellationToken ct = default);
    Task<TestSeriesSummaryDto> CreateSeriesAsync(Guid adminId, CreateTestSeriesRequest request, CancellationToken ct = default);
    Task<TestSeriesSummaryDto?> UpdateSeriesAsync(Guid testSeriesId, UpdateTestSeriesRequest request, CancellationToken ct = default);
    Task<bool> DeleteSeriesAsync(Guid testSeriesId, CancellationToken ct = default);
    Task<bool> AssignTeachersAsync(Guid testSeriesId, List<Guid> teacherIds, CancellationToken ct = default);

    Task<(bool Ok, string Message, bool AlreadyUnlocked)> UnlockFreeAsync(Guid testSeriesId, Guid studentId, CancellationToken ct = default);
    Task<bool> EnrollStudentAsync(Guid testSeriesId, Guid studentId, CancellationToken ct = default);

    Task<TestFolderDto?> CreateFolderAsync(Guid testSeriesId, Guid actorId, string role, CreateFolderRequest request, CancellationToken ct = default);
    Task<bool> UpdateFolderAsync(Guid folderId, Guid actorId, string role, UpdateFolderRequest request, CancellationToken ct = default);
    Task<bool> DeleteFolderAsync(Guid folderId, Guid actorId, string role, CancellationToken ct = default);

    Task<TestSubfolderDto?> CreateSubfolderAsync(Guid folderId, Guid actorId, string role, CreateSubfolderRequest request, CancellationToken ct = default);
    Task<bool> UpdateSubfolderAsync(Guid subfolderId, Guid actorId, string role, UpdateSubfolderRequest request, CancellationToken ct = default);
    Task<bool> DeleteSubfolderAsync(Guid subfolderId, Guid actorId, string role, CancellationToken ct = default);

    Task<TestItemDto?> CreateTestAsync(Guid subfolderId, Guid actorId, string role, CreateTestItemRequest request, CancellationToken ct = default);
    Task<bool> UpdateTestAsync(Guid testId, Guid actorId, string role, UpdateTestItemRequest request, CancellationToken ct = default);
    Task<bool> DeleteTestAsync(Guid testId, Guid actorId, string role, CancellationToken ct = default);

    Task<TestQuestionDto?> AddQuestionAsync(Guid testId, Guid actorId, string role, UpsertQuestionRequest request, CancellationToken ct = default);
    Task<bool> UpdateQuestionAsync(Guid questionId, Guid actorId, string role, UpsertQuestionRequest request, CancellationToken ct = default);
    Task<bool> DeleteQuestionAsync(Guid questionId, Guid actorId, string role, CancellationToken ct = default);

    Task<TestAttemptResultDto?> StartAttemptAsync(Guid testId, Guid studentId, CancellationToken ct = default);
    Task<TestAttemptResultDto?> SaveAnswersAsync(Guid attemptId, Guid studentId, SaveAttemptAnswersRequest request, CancellationToken ct = default);
    Task<TestAttemptResultDto?> SubmitAttemptAsync(Guid attemptId, Guid studentId, SubmitAttemptRequest request, CancellationToken ct = default);
    Task<List<TestAttemptResultDto>> GetStudentAttemptsAsync(Guid testId, Guid studentId, CancellationToken ct = default);
}
