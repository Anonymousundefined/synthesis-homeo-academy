namespace SynthesisAcademy.Domain.Entities;

public class TestSeriesTeacher
{
    public Guid TestSeriesId { get; set; }
    public TestSeries TestSeries { get; set; } = null!;

    public Guid TeacherId { get; set; }
    public User Teacher { get; set; } = null!;

    public DateTime AssignedAtUtc { get; set; } = DateTime.UtcNow;
}
