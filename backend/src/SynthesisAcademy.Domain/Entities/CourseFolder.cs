namespace SynthesisAcademy.Domain.Entities;

public class CourseFolder
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public Guid CourseId { get; set; }
    public Course Course { get; set; } = null!;

    public string Title { get; set; } = string.Empty;
    public int SortOrder { get; set; }
    public Guid CreatedByTeacherId { get; set; }
    public DateTime CreatedAtUtc { get; set; } = DateTime.UtcNow;

    public ICollection<CourseVideo> Videos { get; set; } = new List<CourseVideo>();
    public ICollection<CoursePdf> Pdfs { get; set; } = new List<CoursePdf>();
    public ICollection<CourseQuiz> Quizzes { get; set; } = new List<CourseQuiz>();
}
