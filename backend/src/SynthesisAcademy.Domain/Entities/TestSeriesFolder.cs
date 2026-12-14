namespace SynthesisAcademy.Domain.Entities;

public class TestSeriesFolder
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public Guid TestSeriesId { get; set; }
    public TestSeries? TestSeries { get; set; }

    public string Title { get; set; } = string.Empty;
    public int SortOrder { get; set; }
    public DateTime CreatedAtUtc { get; set; } = DateTime.UtcNow;

    public ICollection<TestSeriesSubfolder> Subfolders { get; set; } = new List<TestSeriesSubfolder>();
}
