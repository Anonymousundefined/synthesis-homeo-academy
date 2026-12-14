namespace SynthesisAcademy.Domain.Entities;

public class TestSeriesEnrollment
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public Guid TestSeriesId { get; set; }
    public TestSeries? TestSeries { get; set; }

    public Guid StudentId { get; set; }
    public User? Student { get; set; }

    public DateTime EnrolledAtUtc { get; set; } = DateTime.UtcNow;
}
