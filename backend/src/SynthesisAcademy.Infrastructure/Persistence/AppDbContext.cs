using Microsoft.EntityFrameworkCore;
using SynthesisAcademy.Domain.Entities;

namespace SynthesisAcademy.Infrastructure.Persistence;

public class AppDbContext : DbContext
{
    public AppDbContext(DbContextOptions<AppDbContext> options) : base(options) { }

    public DbSet<User> Users => Set<User>();
    public DbSet<Course> Courses => Set<Course>();
    public DbSet<CourseEnrollment> CourseEnrollments => Set<CourseEnrollment>();
    public DbSet<PaymentReceipt> PaymentReceipts => Set<PaymentReceipt>();
    public DbSet<TestSeries> TestSeries => Set<TestSeries>();
    public DbSet<TestSeriesTeacher> TestSeriesTeachers => Set<TestSeriesTeacher>();
    public DbSet<TestSeriesEnrollment> TestSeriesEnrollments => Set<TestSeriesEnrollment>();
    public DbSet<TestSeriesFolder> TestSeriesFolders => Set<TestSeriesFolder>();
    public DbSet<TestSeriesSubfolder> TestSeriesSubfolders => Set<TestSeriesSubfolder>();
    public DbSet<TestItem> TestItems => Set<TestItem>();
    public DbSet<TestQuestion> TestQuestions => Set<TestQuestion>();
    public DbSet<TestAttempt> TestAttempts => Set<TestAttempt>();
    public DbSet<TestAttemptAnswer> TestAttemptAnswers => Set<TestAttemptAnswer>();
    public DbSet<CourseTeacher> CourseTeachers => Set<CourseTeacher>();
    public DbSet<CourseFolder> CourseFolders => Set<CourseFolder>();
    public DbSet<CourseVideo> CourseVideos => Set<CourseVideo>();
    public DbSet<CoursePdf> CoursePdfs => Set<CoursePdf>();
    public DbSet<CourseQuiz> CourseQuizzes => Set<CourseQuiz>();
    public DbSet<QuizQuestion> QuizQuestions => Set<QuizQuestion>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        base.OnModelCreating(modelBuilder);

        modelBuilder.Entity<User>(entity =>
        {
            entity.HasKey(u => u.Id);
            entity.HasIndex(u => u.Email).IsUnique();
            entity.HasIndex(u => u.PhoneNumber).IsUnique();
            entity.Property(u => u.FullName).IsRequired().HasMaxLength(150);
            entity.Property(u => u.Email).IsRequired().HasMaxLength(200);
            entity.Property(u => u.PhoneNumber).IsRequired().HasMaxLength(20);
            entity.Property(u => u.Role).HasConversion<string>().HasMaxLength(20);
        });

        modelBuilder.Entity<Course>(entity =>
        {
            entity.HasKey(c => c.Id);
            entity.Property(c => c.Title).IsRequired().HasMaxLength(200);
            entity.Property(c => c.Description).HasMaxLength(2000);
            entity.Property(c => c.Price).HasColumnType("decimal(10,2)");
            entity.HasMany(c => c.Folders)
                .WithOne(f => f.Course)
                .HasForeignKey(f => f.CourseId)
                .OnDelete(DeleteBehavior.Cascade);
        });

        modelBuilder.Entity<CourseTeacher>(entity =>
        {
            entity.HasKey(ct => new { ct.CourseId, ct.TeacherId });

            entity.HasOne(ct => ct.Course)
                .WithMany(c => c.CourseTeachers)
                .HasForeignKey(ct => ct.CourseId)
                .OnDelete(DeleteBehavior.Cascade);

            entity.HasOne(ct => ct.Teacher)
                .WithMany()
                .HasForeignKey(ct => ct.TeacherId)
                .OnDelete(DeleteBehavior.Restrict);
        });

        modelBuilder.Entity<CourseFolder>(entity =>
        {
            entity.HasKey(f => f.Id);
            entity.Property(f => f.Title).IsRequired().HasMaxLength(200);
            entity.HasMany(f => f.Videos).WithOne(v => v.Folder).HasForeignKey(v => v.FolderId).OnDelete(DeleteBehavior.Cascade);
            entity.HasMany(f => f.Pdfs).WithOne(p => p.Folder).HasForeignKey(p => p.FolderId).OnDelete(DeleteBehavior.Cascade);
            entity.HasMany(f => f.Quizzes).WithOne(q => q.Folder).HasForeignKey(q => q.FolderId).OnDelete(DeleteBehavior.Cascade);
        });

        modelBuilder.Entity<CourseVideo>(entity =>
        {
            entity.HasKey(v => v.Id);
            entity.Property(v => v.Title).IsRequired().HasMaxLength(200);
            entity.Property(v => v.ObjectKey).IsRequired().HasMaxLength(500);
        });

        modelBuilder.Entity<CoursePdf>(entity =>
        {
            entity.HasKey(p => p.Id);
            entity.Property(p => p.Title).IsRequired().HasMaxLength(200);
            entity.Property(p => p.ObjectKey).IsRequired().HasMaxLength(500);
            entity.HasOne(p => p.Video).WithMany().HasForeignKey(p => p.VideoId).OnDelete(DeleteBehavior.SetNull);
        });

        modelBuilder.Entity<CourseQuiz>(entity =>
        {
            entity.HasKey(q => q.Id);
            entity.Property(q => q.Title).IsRequired().HasMaxLength(200);
            entity.HasMany(q => q.Questions).WithOne(qq => qq.Quiz).HasForeignKey(qq => qq.QuizId).OnDelete(DeleteBehavior.Cascade);
        });

        modelBuilder.Entity<QuizQuestion>(entity =>
        {
            entity.HasKey(qq => qq.Id);
            entity.Property(qq => qq.Prompt).IsRequired().HasMaxLength(1000);
        });

        modelBuilder.Entity<CourseEnrollment>(e =>
        {
            e.HasKey(x => x.Id);
            e.HasIndex(x => new { x.CourseId, x.StudentId }).IsUnique();
            e.HasOne(x => x.Course).WithMany().HasForeignKey(x => x.CourseId).OnDelete(DeleteBehavior.Cascade);
            e.HasOne(x => x.Student).WithMany().HasForeignKey(x => x.StudentId).OnDelete(DeleteBehavior.Cascade);
        });

        modelBuilder.Entity<PaymentReceipt>(r =>
        {
            r.HasKey(x => x.Id);
            r.HasIndex(x => new { x.StudentId, x.RazorpayPaymentId }).IsUnique();
            r.Property(x => x.ReceiptNumber).IsRequired().HasMaxLength(64);
            r.Property(x => x.CourseTitle).IsRequired().HasMaxLength(250);
            r.Property(x => x.AmountPaid).HasColumnType("decimal(10,2)");
            r.Property(x => x.Currency).IsRequired().HasMaxLength(10);
            r.Property(x => x.RazorpayOrderId).IsRequired().HasMaxLength(100);
            r.Property(x => x.RazorpayPaymentId).IsRequired().HasMaxLength(100);
            r.HasOne(x => x.Student).WithMany().HasForeignKey(x => x.StudentId).OnDelete(DeleteBehavior.Cascade);
            r.HasOne(x => x.Course).WithMany().HasForeignKey(x => x.CourseId).OnDelete(DeleteBehavior.Cascade);
        });
    
        modelBuilder.Entity<TestSeries>(entity =>
        {
            entity.HasKey(ts => ts.Id);
            entity.Property(ts => ts.Title).IsRequired().HasMaxLength(200);
            entity.Property(ts => ts.Description).HasMaxLength(2000);
            entity.Property(ts => ts.Price).HasColumnType("decimal(10,2)");
            entity.HasMany(ts => ts.Folders).WithOne(f => f.TestSeries).HasForeignKey(f => f.TestSeriesId).OnDelete(DeleteBehavior.Cascade);
            entity.HasMany(ts => ts.Enrollments).WithOne(e => e.TestSeries).HasForeignKey(e => e.TestSeriesId).OnDelete(DeleteBehavior.Cascade);
        });

        modelBuilder.Entity<TestSeriesTeacher>(entity =>
        {
            entity.HasKey(tst => new { tst.TestSeriesId, tst.TeacherId });
            entity.HasOne(tst => tst.TestSeries).WithMany(ts => ts.AssignedTeachers).HasForeignKey(tst => tst.TestSeriesId).OnDelete(DeleteBehavior.Cascade);
            entity.HasOne(tst => tst.Teacher).WithMany().HasForeignKey(tst => tst.TeacherId).OnDelete(DeleteBehavior.Restrict);
        });

        modelBuilder.Entity<TestSeriesEnrollment>(entity =>
        {
            entity.HasKey(e => e.Id);
            entity.HasIndex(e => new { e.TestSeriesId, e.StudentId }).IsUnique();
            entity.HasOne(e => e.Student).WithMany().HasForeignKey(e => e.StudentId).OnDelete(DeleteBehavior.Cascade);
        });

        modelBuilder.Entity<TestSeriesFolder>(entity =>
        {
            entity.HasKey(f => f.Id);
            entity.Property(f => f.Title).IsRequired().HasMaxLength(200);
            entity.HasMany(f => f.Subfolders).WithOne(sf => sf.Folder).HasForeignKey(sf => sf.FolderId).OnDelete(DeleteBehavior.Cascade);
        });

        modelBuilder.Entity<TestSeriesSubfolder>(entity =>
        {
            entity.HasKey(sf => sf.Id);
            entity.Property(sf => sf.Title).IsRequired().HasMaxLength(200);
            entity.HasMany(sf => sf.Tests).WithOne(t => t.Subfolder).HasForeignKey(t => t.SubfolderId).OnDelete(DeleteBehavior.Cascade);
        });

        modelBuilder.Entity<TestItem>(entity =>
        {
            entity.HasKey(t => t.Id);
            entity.Property(t => t.Title).IsRequired().HasMaxLength(200);
            entity.Property(t => t.Description).HasMaxLength(1500);
            entity.Property(t => t.PositiveMarks).HasColumnType("decimal(8,2)");
            entity.Property(t => t.NegativeMarks).HasColumnType("decimal(8,2)");
            entity.HasMany(t => t.Questions).WithOne(q => q.TestItem).HasForeignKey(q => q.TestItemId).OnDelete(DeleteBehavior.Cascade);
            entity.HasMany(t => t.Attempts).WithOne(a => a.TestItem).HasForeignKey(a => a.TestItemId).OnDelete(DeleteBehavior.Cascade);
        });

        modelBuilder.Entity<TestQuestion>(entity =>
        {
            entity.HasKey(q => q.Id);
            entity.Property(q => q.QuestionType).IsRequired().HasMaxLength(40);
            entity.Property(q => q.Prompt).IsRequired().HasMaxLength(2000);
            entity.Property(q => q.CorrectAnswer).IsRequired().HasMaxLength(2000);
            entity.Property(q => q.Explanation).HasMaxLength(2000);
            entity.Property(q => q.CustomMarks).HasColumnType("decimal(8,2)");
            entity.Property(q => q.CustomNegativeMarks).HasColumnType("decimal(8,2)");
        });

        modelBuilder.Entity<TestAttempt>(entity =>
        {
            entity.HasKey(a => a.Id);
            entity.HasIndex(a => new { a.TestItemId, a.StudentId, a.AttemptNumber });
            entity.Property(a => a.Score).HasColumnType("decimal(10,2)");
            entity.Property(a => a.MaxScore).HasColumnType("decimal(10,2)");
            entity.HasOne(a => a.Student).WithMany().HasForeignKey(a => a.StudentId).OnDelete(DeleteBehavior.Cascade);
            entity.HasMany(a => a.Answers).WithOne(ans => ans.Attempt).HasForeignKey(ans => ans.AttemptId).OnDelete(DeleteBehavior.Cascade);
        });

        modelBuilder.Entity<TestAttemptAnswer>(entity =>
        {
            entity.HasKey(ans => ans.Id);
            entity.HasIndex(ans => new { ans.AttemptId, ans.QuestionId }).IsUnique();
            entity.Property(ans => ans.MarksAwarded).HasColumnType("decimal(8,2)");
            entity.HasOne(ans => ans.Question).WithMany().HasForeignKey(ans => ans.QuestionId).OnDelete(DeleteBehavior.Restrict);
        });
}
}
