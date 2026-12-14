namespace SynthesisAcademy.Domain.Entities;

public class TestAttempt
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public Guid TestItemId { get; set; }
    public TestItem? TestItem { get; set; }

    public Guid StudentId { get; set; }
    public User? Student { get; set; }

    public int AttemptNumber { get; set; } = 1;
    public DateTime StartedAtUtc { get; set; } = DateTime.UtcNow;
    public DateTime ExpiresAtUtc { get; set; }
    public DateTime? SubmittedAtUtc { get; set; }
    public bool AutoSubmitted { get; set; }

    public decimal Score { get; set; }
    public decimal MaxScore { get; set; }
    public int CorrectCount { get; set; }
    public int IncorrectCount { get; set; }
    public int UnansweredCount { get; set; }

    public ICollection<TestAttemptAnswer> Answers { get; set; } = new List<TestAttemptAnswer>();
}
