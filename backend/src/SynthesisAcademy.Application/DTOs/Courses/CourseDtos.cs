using System.ComponentModel.DataAnnotations;

namespace SynthesisAcademy.Application.DTOs.Courses;

public record CreateCourseRequest(
    [Required] string Title,
    string Description,
    [Range(0, 1000000)] decimal Price,
    bool IsPublished = true,
    List<Guid>? TeacherIds = null
);

public record AssignTeacherRequest(
    [Required] Guid TeacherId
);

public record AssignedTeacherDto(
    Guid TeacherId,
    string FullName,
    string Email
);

public record CreateFolderRequest(
    [Required] string Title,
    int SortOrder = 0
);

public record UpdateFolderRequest(
    [Required] string Title
);

public record ReorderFoldersRequest(
    [Required] List<Guid> OrderedFolderIds
);

public record QuizQuestionInput(
    [Required] string Prompt,
    [Required] List<string> Options,
    [Range(0, 10)] int CorrectOptionIndex
);

public record CreateQuizRequest(
    [Required] string Title,
    [Range(1, 100)] int PassingScorePercent,
    [Required] List<QuizQuestionInput> Questions
);

public record PdfItemDto(
    Guid Id,
    string Title,
    string ObjectKey,
    long SizeBytes,
    DateTime CreatedAtUtc,
    Guid? VideoId = null
);

public record VideoItemDto(
    Guid Id,
    string Title,
    string ObjectKey,
    string ContentType,
    long SizeBytes,
    DateTime CreatedAtUtc,
    PdfItemDto? AttachedPdf = null
);

public record QuizQuestionDto(
    Guid Id,
    string Prompt,
    List<string> Options,
    int CorrectOptionIndex
);

public record QuizItemDto(
    Guid Id,
    string Title,
    int PassingScorePercent,
    DateTime CreatedAtUtc,
    List<QuizQuestionDto> Questions
);

public record FolderDetailDto(
    Guid Id,
    string Title,
    int SortOrder,
    DateTime CreatedAtUtc,
    List<VideoItemDto> Videos,
    List<PdfItemDto> Pdfs,
    List<QuizItemDto> Quizzes
);

public record CourseResponse(
    Guid Id,
    string Title,
    string Description,
    decimal Price,
    bool IsPublished,
    DateTime CreatedAtUtc,
    List<AssignedTeacherDto> AssignedTeachers,
    List<FolderDetailDto> Folders
);
