namespace SynthesisAcademy.Domain.Entities;

public class TestSeriesSubfolder
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public Guid FolderId { get; set; }
    public TestSeriesFolder? Folder { get; set; }

    public string Title { get; set; } = string.Empty;
    public int SortOrder { get; set; }
    public DateTime CreatedAtUtc { get; set; } = DateTime.UtcNow;

    public ICollection<TestItem> Tests { get; set; } = new List<TestItem>();
}
