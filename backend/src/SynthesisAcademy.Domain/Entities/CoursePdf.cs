namespace SynthesisAcademy.Domain.Entities;

public class CoursePdf
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public Guid FolderId { get; set; }
    public CourseFolder Folder { get; set; } = null!;

    public Guid? VideoId { get; set; }
    public CourseVideo? Video { get; set; }

    public string Title { get; set; } = string.Empty;
    public string Bucket { get; set; } = string.Empty;
    public string ObjectKey { get; set; } = string.Empty;
    public long SizeBytes { get; set; }
    public Guid UploadedByTeacherId { get; set; }
    public DateTime CreatedAtUtc { get; set; } = DateTime.UtcNow;
}
