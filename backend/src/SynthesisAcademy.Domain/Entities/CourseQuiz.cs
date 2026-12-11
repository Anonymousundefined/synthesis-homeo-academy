namespace SynthesisAcademy.Domain.Entities;

public class CourseQuiz
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public Guid FolderId { get; set; }
    public CourseFolder Folder { get; set; } = null!;

    public string Title { get; set; } = string.Empty;
    public int PassingScorePercent { get; set; } = 60;
    public Guid CreatedByTeacherId { get; set; }
    public DateTime CreatedAtUtc { get; set; } = DateTime.UtcNow;

    public ICollection<QuizQuestion> Questions { get; set; } = new List<QuizQuestion>();
}

public class QuizQuestion
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public Guid QuizId { get; set; }
    public CourseQuiz Quiz { get; set; } = null!;

    public string Prompt { get; set; } = string.Empty;
    public string OptionsJson { get; set; } = "[]";
    public int CorrectOptionIndex { get; set; }
}
