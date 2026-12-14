namespace SynthesisAcademy.Domain.Entities;

public class TestAttemptAnswer
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public Guid AttemptId { get; set; }
    public TestAttempt? Attempt { get; set; }

    public Guid QuestionId { get; set; }
    public TestQuestion? Question { get; set; }

    public string? SubmittedAnswer { get; set; }
    public bool? IsCorrect { get; set; }
    public decimal MarksAwarded { get; set; }
}
