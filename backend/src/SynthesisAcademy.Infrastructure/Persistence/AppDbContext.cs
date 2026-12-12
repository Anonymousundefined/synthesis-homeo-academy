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
    }
}
