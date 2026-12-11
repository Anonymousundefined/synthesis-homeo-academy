namespace SynthesisAcademy.Domain.Entities;

public class CourseEnrollment
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public Guid CourseId { get; set; }
    public Course? Course { get; set; }
    public Guid StudentId { get; set; }
    public User? Student { get; set; }
    public DateTime EnrolledAtUtc { get; set; } = DateTime.UtcNow;
}
