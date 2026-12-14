namespace SynthesisAcademy.Application.DTOs.TestSeries;

public record CreateTestSeriesRequest(
    string Title,
    string Description,
    decimal Price,
    bool IsPublished = true,
    List<Guid>? TeacherIds = null
);

public record UpdateTestSeriesRequest(
    string Title,
    string Description,
    decimal Price,
    bool IsPublished
);

public record AssignTestSeriesTeachersRequest(List<Guid> TeacherIds);

public record AssignedTeacherDto(Guid TeacherId, string FullName, string Email);

public record TestSeriesSummaryDto(
    Guid Id,
    string Title,
    string Description,
    decimal Price,
    bool IsPublished,
    bool IsUnlocked,
    int FolderCount,
    int TestCount,
    List<AssignedTeacherDto> AssignedTeachers
);

public record CreateFolderRequest(string Title, int SortOrder = 0);
public record UpdateFolderRequest(string Title, int SortOrder = 0);

public record CreateSubfolderRequest(string Title, int SortOrder = 0);
public record UpdateSubfolderRequest(string Title, int SortOrder = 0);

public record CreateTestItemRequest(
    string Title,
    string Description,
    int DurationMinutes,
    decimal PositiveMarks,
    decimal NegativeMarks,
    int SortOrder = 0,
    bool IsPublished = true
);

public record UpdateTestItemRequest(
    string Title,
    string Description,
    int DurationMinutes,
    decimal PositiveMarks,
    decimal NegativeMarks,
    int SortOrder = 0,
    bool IsPublished = true
);

public record UpsertQuestionRequest(
    string QuestionType,
    string Prompt,
    string? OptionsJson,
    string CorrectAnswer,
    string? Explanation,
    decimal? CustomMarks,
    decimal? CustomNegativeMarks,
    int SortOrder = 0
);

public record TestQuestionDto(
    Guid Id,
    string QuestionType,
    string Prompt,
    string? OptionsJson,
    string? CorrectAnswer,
    string? Explanation,
    decimal PositiveMarks,
    decimal NegativeMarks,
    int SortOrder
);

public record TestItemDto(
    Guid Id,
    Guid SubfolderId,
    string Title,
    string Description,
    int DurationMinutes,
    decimal PositiveMarks,
    decimal NegativeMarks,
    int SortOrder,
    bool IsPublished,
    int QuestionCount,
    int AttemptCount,
    decimal? BestScore,
    List<TestQuestionDto> Questions
);

public record TestSubfolderDto(
    Guid Id,
    Guid FolderId,
    string Title,
    int SortOrder,
    List<TestItemDto> Tests
);

public record TestFolderDto(
    Guid Id,
    Guid TestSeriesId,
    string Title,
    int SortOrder,
    List<TestSubfolderDto> Subfolders
);

public record TestSeriesDetailDto(
    Guid Id,
    string Title,
    string Description,
    decimal Price,
    bool IsPublished,
    bool IsUnlocked,
    List<AssignedTeacherDto> AssignedTeachers,
    List<TestFolderDto> Folders
);

public record SaveAnswerItem(Guid QuestionId, string? SubmittedAnswer);
public record SaveAttemptAnswersRequest(List<SaveAnswerItem> Answers);
public record SubmitAttemptRequest(List<SaveAnswerItem>? Answers = null);

public record AttemptQuestionReviewDto(
    Guid QuestionId,
    string QuestionType,
    string Prompt,
    string? OptionsJson,
    string? SubmittedAnswer,
    string CorrectAnswer,
    bool? IsCorrect,
    decimal MarksAwarded,
    string? Explanation
);

public record TestAttemptResultDto(
    Guid AttemptId,
    Guid TestItemId,
    string TestTitle,
    int AttemptNumber,
    DateTime StartedAtUtc,
    DateTime ExpiresAtUtc,
    DateTime? SubmittedAtUtc,
    bool AutoSubmitted,
    decimal Score,
    decimal MaxScore,
    int CorrectCount,
    int IncorrectCount,
    int UnansweredCount,
    List<AttemptQuestionReviewDto> Review
);
