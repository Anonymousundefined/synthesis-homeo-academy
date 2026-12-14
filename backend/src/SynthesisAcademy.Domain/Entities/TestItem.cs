namespace SynthesisAcademy.Domain.Entities;

public class TestItem
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public Guid SubfolderId { get; set; }
    public TestSeriesSubfolder? Subfolder { get; set; }

    public string Title { get; set; } = string.Empty;
    public string Description { get; set; } = string.Empty;
    public int DurationMinutes { get; set; } = 60;
    public decimal PositiveMarks { get; set; } = 4m;
    public decimal NegativeMarks { get; set; } = 1m;
    public int SortOrder { get; set; }
    public bool IsPublished { get; set; } = true;
    public DateTime CreatedAtUtc { get; set; } = DateTime.UtcNow;

    public ICollection<TestQuestion> Questions { get; set; } = new List<TestQuestion>();
    public ICollection<TestAttempt> Attempts { get; set; } = new List<TestAttempt>();
}
