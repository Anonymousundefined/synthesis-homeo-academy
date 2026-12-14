namespace SynthesisAcademy.Domain.Entities;

public class TestSeries
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public string Title { get; set; } = string.Empty;
    public string Description { get; set; } = string.Empty;
    public decimal Price { get; set; }
    public bool IsPublished { get; set; } = true;
    public Guid CreatedByAdminId { get; set; }
    public DateTime CreatedAtUtc { get; set; } = DateTime.UtcNow;

    public ICollection<TestSeriesTeacher> AssignedTeachers { get; set; } = new List<TestSeriesTeacher>();
    public ICollection<TestSeriesEnrollment> Enrollments { get; set; } = new List<TestSeriesEnrollment>();
    public ICollection<TestSeriesFolder> Folders { get; set; } = new List<TestSeriesFolder>();
}
