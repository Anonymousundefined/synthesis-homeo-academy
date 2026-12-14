using System.Globalization;
using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using SynthesisAcademy.Application.DTOs.TestSeries;
using SynthesisAcademy.Application.Interfaces;
using SynthesisAcademy.Domain.Entities;
using SynthesisAcademy.Infrastructure.Persistence;

namespace SynthesisAcademy.Infrastructure.Services;

public class TestSeriesService : ITestSeriesService
{
    private readonly AppDbContext _db;

    public TestSeriesService(AppDbContext db)
    {
        _db = db;
    }

    private async Task<bool> CanManageSeriesAsync(Guid testSeriesId, Guid actorId, string role, CancellationToken ct)
    {
        if (string.Equals(role, "Admin", StringComparison.OrdinalIgnoreCase))
            return await _db.TestSeries.AnyAsync(ts => ts.Id == testSeriesId, ct);

        if (string.Equals(role, "Teacher", StringComparison.OrdinalIgnoreCase))
            return await _db.TestSeriesTeachers.AnyAsync(t => t.TestSeriesId == testSeriesId && t.TeacherId == actorId, ct);

        return false;
    }

    public async Task<List<TestSeriesSummaryDto>> GetAllForUserAsync(Guid? userId, string? role, CancellationToken ct = default)
    {
        var isAdmin = string.Equals(role, "Admin", StringComparison.OrdinalIgnoreCase);
        var isTeacher = string.Equals(role, "Teacher", StringComparison.OrdinalIgnoreCase);
        var isStudent = string.Equals(role, "Student", StringComparison.OrdinalIgnoreCase);

        var query = _db.TestSeries
            .Include(ts => ts.AssignedTeachers).ThenInclude(t => t.Teacher)
            .Include(ts => ts.Folders).ThenInclude(f => f.Subfolders).ThenInclude(sf => sf.Tests)
            .AsQueryable();

        if (!isAdmin && !isTeacher)
            query = query.Where(ts => ts.IsPublished);

        if (isTeacher && userId.HasValue)
            query = query.Where(ts => ts.AssignedTeachers.Any(t => t.TeacherId == userId.Value));

        var list = await query.OrderByDescending(ts => ts.CreatedAtUtc).ToListAsync(ct);

        HashSet<Guid> unlockedIds = new();
        if (isStudent && userId.HasValue)
        {
            var enrolled = await _db.TestSeriesEnrollments
                .Where(e => e.StudentId == userId.Value)
                .Select(e => e.TestSeriesId)
                .ToListAsync(ct);
            unlockedIds = enrolled.ToHashSet();
        }

        return list.Select(ts =>
        {
            var testCount = ts.Folders.Sum(f => f.Subfolders.Sum(sf => sf.Tests.Count));
            var unlocked = isAdmin || (isTeacher && userId.HasValue && ts.AssignedTeachers.Any(t => t.TeacherId == userId.Value)) || (isStudent && unlockedIds.Contains(ts.Id));
            return new TestSeriesSummaryDto(
                ts.Id,
                ts.Title,
                ts.Description,
                ts.Price,
                ts.IsPublished,
                unlocked,
                ts.Folders.Count,
                testCount,
                ts.AssignedTeachers.Select(t => new AssignedTeacherDto(
                    t.TeacherId,
                    t.Teacher?.FullName ?? "Teacher",
                    t.Teacher?.Email ?? string.Empty
                )).ToList()
            );
        }).ToList();
    }

    public async Task<TestSeriesDetailDto?> GetDetailAsync(Guid testSeriesId, Guid? userId, string? role, CancellationToken ct = default)
    {
        var ts = await _db.TestSeries
            .Include(x => x.AssignedTeachers).ThenInclude(t => t.Teacher)
            .Include(x => x.Folders.OrderBy(f => f.SortOrder))
                .ThenInclude(f => f.Subfolders.OrderBy(sf => sf.SortOrder))
                    .ThenInclude(sf => sf.Tests.OrderBy(t => t.SortOrder))
                        .ThenInclude(t => t.Questions.OrderBy(q => q.SortOrder))
            .FirstOrDefaultAsync(x => x.Id == testSeriesId, ct);

        if (ts == null) return null;

        var isAdmin = string.Equals(role, "Admin", StringComparison.OrdinalIgnoreCase);
        var isAssignedTeacher = isTeacherRole(role) && userId.HasValue && ts.AssignedTeachers.Any(t => t.TeacherId == userId.Value);
        var isEnrolledStudent = isStudentRole(role) && userId.HasValue &&
            await _db.TestSeriesEnrollments.AnyAsync(e => e.TestSeriesId == testSeriesId && e.StudentId == userId.Value, ct);

        var hasFullAccess = isAdmin || isAssignedTeacher || isEnrolledStudent;
        if (!ts.IsPublished && !isAdmin && !isAssignedTeacher) return null;

        Dictionary<Guid, List<TestAttempt>> attemptsByTest = new();
        if (isStudentRole(role) && userId.HasValue)
        {
            var testIds = ts.Folders.SelectMany(f => f.Subfolders).SelectMany(sf => sf.Tests).Select(t => t.Id).ToList();
            var attempts = await _db.TestAttempts
                .Where(a => a.StudentId == userId.Value && testIds.Contains(a.TestItemId))
                .ToListAsync(ct);
            attemptsByTest = attempts.GroupBy(a => a.TestItemId).ToDictionary(g => g.Key, g => g.ToList());
        }

        var foldersDto = ts.Folders.Select(f => new TestFolderDto(
            f.Id,
            f.TestSeriesId,
            f.Title,
            f.SortOrder,
            f.Subfolders.Select(sf => new TestSubfolderDto(
                sf.Id,
                sf.FolderId,
                sf.Title,
                sf.SortOrder,
                sf.Tests
                    .Where(t => t.IsPublished || isAdmin || isAssignedTeacher)
                    .Select(t =>
                    {
                        var testAttempts = attemptsByTest.TryGetValue(t.Id, out var atts) ? atts : new List<TestAttempt>();
                        var submittedAttempts = testAttempts.Where(a => a.SubmittedAtUtc.HasValue).ToList();
                        decimal? bestScore = submittedAttempts.Count > 0 ? submittedAttempts.Max(a => a.Score) : null;

                        var questionsDto = hasFullAccess
                            ? t.Questions.Select(q => new TestQuestionDto(
                                q.Id,
                                q.QuestionType,
                                q.Prompt,
                                q.OptionsJson,
                                (isAdmin || isAssignedTeacher) ? q.CorrectAnswer : null,
                                (isAdmin || isAssignedTeacher) ? q.Explanation : null,
                                q.CustomMarks ?? t.PositiveMarks,
                                q.CustomNegativeMarks ?? t.NegativeMarks,
                                q.SortOrder
                            )).ToList()
                            : new List<TestQuestionDto>();

                        return new TestItemDto(
                            t.Id,
                            t.SubfolderId,
                            t.Title,
                            t.Description,
                            t.DurationMinutes,
                            t.PositiveMarks,
                            t.NegativeMarks,
                            t.SortOrder,
                            t.IsPublished,
                            t.Questions.Count,
                            submittedAttempts.Count,
                            bestScore,
                            questionsDto
                        );
                    }).ToList()
            )).ToList()
        )).ToList();

        return new TestSeriesDetailDto(
            ts.Id,
            ts.Title,
            ts.Description,
            ts.Price,
            ts.IsPublished,
            hasFullAccess,
            ts.AssignedTeachers.Select(t => new AssignedTeacherDto(
                t.TeacherId,
                t.Teacher?.FullName ?? "Teacher",
                t.Teacher?.Email ?? string.Empty
            )).ToList(),
            foldersDto
        );
    }

    private static bool isTeacherRole(string? role) => string.Equals(role, "Teacher", StringComparison.OrdinalIgnoreCase);
    private static bool isStudentRole(string? role) => string.Equals(role, "Student", StringComparison.OrdinalIgnoreCase);

    public async Task<TestSeriesSummaryDto> CreateSeriesAsync(Guid adminId, CreateTestSeriesRequest request, CancellationToken ct = default)
    {
        var series = new TestSeries
        {
            Title = request.Title.Trim(),
            Description = request.Description.Trim(),
            Price = Math.Max(0m, request.Price),
            IsPublished = request.IsPublished,
            CreatedByAdminId = adminId
        };

        _db.TestSeries.Add(series);
        await _db.SaveChangesAsync(ct);

        if (request.TeacherIds is { Count: > 0 })
            await AssignTeachersAsync(series.Id, request.TeacherIds, ct);

        var updated = await GetAllForUserAsync(adminId, "Admin", ct);
        return updated.First(x => x.Id == series.Id);
    }

    public async Task<TestSeriesSummaryDto?> UpdateSeriesAsync(Guid testSeriesId, UpdateTestSeriesRequest request, CancellationToken ct = default)
    {
        var series = await _db.TestSeries.FirstOrDefaultAsync(x => x.Id == testSeriesId, ct);
        if (series == null) return null;

        series.Title = request.Title.Trim();
        series.Description = request.Description.Trim();
        series.Price = Math.Max(0m, request.Price);
        series.IsPublished = request.IsPublished;
        await _db.SaveChangesAsync(ct);

        var list = await GetAllForUserAsync(null, "Admin", ct);
        return list.FirstOrDefault(x => x.Id == testSeriesId);
    }

    public async Task<bool> DeleteSeriesAsync(Guid testSeriesId, CancellationToken ct = default)
    {
        var series = await _db.TestSeries.FirstOrDefaultAsync(x => x.Id == testSeriesId, ct);
        if (series == null) return false;

        _db.TestSeries.Remove(series);
        await _db.SaveChangesAsync(ct);
        return true;
    }

    public async Task<bool> AssignTeachersAsync(Guid testSeriesId, List<Guid> teacherIds, CancellationToken ct = default)
    {
        var exists = await _db.TestSeries.AnyAsync(x => x.Id == testSeriesId, ct);
        if (!exists) return false;

        var existing = await _db.TestSeriesTeachers.Where(x => x.TestSeriesId == testSeriesId).ToListAsync(ct);
        _db.TestSeriesTeachers.RemoveRange(existing);

        var distinctIds = teacherIds.Distinct().ToList();
        foreach (var tid in distinctIds)
        {
            _db.TestSeriesTeachers.Add(new TestSeriesTeacher
            {
                TestSeriesId = testSeriesId,
                TeacherId = tid
            });
        }

        await _db.SaveChangesAsync(ct);
        return true;
    }

    public async Task<(bool Ok, string Message, bool AlreadyUnlocked)> UnlockFreeAsync(Guid testSeriesId, Guid studentId, CancellationToken ct = default)
    {
        var series = await _db.TestSeries.FirstOrDefaultAsync(x => x.Id == testSeriesId, ct);
        if (series == null) return (false, "Test series not found.", false);

        var already = await _db.TestSeriesEnrollments
            .AnyAsync(e => e.TestSeriesId == testSeriesId && e.StudentId == studentId, ct);
        if (already) return (true, "Already unlocked.", true);

        if (series.Price > 0m)
            return (false, "This test series is paid. Complete payment to unlock.", false);

        _db.TestSeriesEnrollments.Add(new TestSeriesEnrollment
        {
            TestSeriesId = testSeriesId,
            StudentId = studentId
        });
        await _db.SaveChangesAsync(ct);
        return (true, "Test series unlocked.", false);
    }

    public async Task<bool> EnrollStudentAsync(Guid testSeriesId, Guid studentId, CancellationToken ct = default)
    {
        var series = await _db.TestSeries.FirstOrDefaultAsync(x => x.Id == testSeriesId, ct);
        if (series == null) return false;

        var already = await _db.TestSeriesEnrollments
            .AnyAsync(e => e.TestSeriesId == testSeriesId && e.StudentId == studentId, ct);
        if (!already)
        {
            _db.TestSeriesEnrollments.Add(new TestSeriesEnrollment
            {
                TestSeriesId = testSeriesId,
                StudentId = studentId
            });
            await _db.SaveChangesAsync(ct);
        }
        return true;
    }

    public async Task<TestFolderDto?> CreateFolderAsync(Guid testSeriesId, Guid actorId, string role, CreateFolderRequest request, CancellationToken ct = default)
    {
        if (!await CanManageSeriesAsync(testSeriesId, actorId, role, ct)) return null;

        var folder = new TestSeriesFolder
        {
            TestSeriesId = testSeriesId,
            Title = request.Title.Trim(),
            SortOrder = request.SortOrder
        };
        _db.TestSeriesFolders.Add(folder);
        await _db.SaveChangesAsync(ct);

        return new TestFolderDto(folder.Id, folder.TestSeriesId, folder.Title, folder.SortOrder, new List<TestSubfolderDto>());
    }

    public async Task<bool> UpdateFolderAsync(Guid folderId, Guid actorId, string role, UpdateFolderRequest request, CancellationToken ct = default)
    {
        var folder = await _db.TestSeriesFolders.FirstOrDefaultAsync(f => f.Id == folderId, ct);
        if (folder == null || !await CanManageSeriesAsync(folder.TestSeriesId, actorId, role, ct)) return false;

        folder.Title = request.Title.Trim();
        folder.SortOrder = request.SortOrder;
        await _db.SaveChangesAsync(ct);
        return true;
    }

    public async Task<bool> DeleteFolderAsync(Guid folderId, Guid actorId, string role, CancellationToken ct = default)
    {
        var folder = await _db.TestSeriesFolders.FirstOrDefaultAsync(f => f.Id == folderId, ct);
        if (folder == null || !await CanManageSeriesAsync(folder.TestSeriesId, actorId, role, ct)) return false;

        _db.TestSeriesFolders.Remove(folder);
        await _db.SaveChangesAsync(ct);
        return true;
    }

    public async Task<TestSubfolderDto?> CreateSubfolderAsync(Guid folderId, Guid actorId, string role, CreateSubfolderRequest request, CancellationToken ct = default)
    {
        var folder = await _db.TestSeriesFolders.FirstOrDefaultAsync(f => f.Id == folderId, ct);
        if (folder == null || !await CanManageSeriesAsync(folder.TestSeriesId, actorId, role, ct)) return null;

        var sf = new TestSeriesSubfolder
        {
            FolderId = folderId,
            Title = request.Title.Trim(),
            SortOrder = request.SortOrder
        };
        _db.TestSeriesSubfolders.Add(sf);
        await _db.SaveChangesAsync(ct);

        return new TestSubfolderDto(sf.Id, sf.FolderId, sf.Title, sf.SortOrder, new List<TestItemDto>());
    }

    public async Task<bool> UpdateSubfolderAsync(Guid subfolderId, Guid actorId, string role, UpdateSubfolderRequest request, CancellationToken ct = default)
    {
        var sf = await _db.TestSeriesSubfolders.Include(x => x.Folder).FirstOrDefaultAsync(x => x.Id == subfolderId, ct);
        if (sf?.Folder == null || !await CanManageSeriesAsync(sf.Folder.TestSeriesId, actorId, role, ct)) return false;

        sf.Title = request.Title.Trim();
        sf.SortOrder = request.SortOrder;
        await _db.SaveChangesAsync(ct);
        return true;
    }

    public async Task<bool> DeleteSubfolderAsync(Guid subfolderId, Guid actorId, string role, CancellationToken ct = default)
    {
        var sf = await _db.TestSeriesSubfolders.Include(x => x.Folder).FirstOrDefaultAsync(x => x.Id == subfolderId, ct);
        if (sf?.Folder == null || !await CanManageSeriesAsync(sf.Folder.TestSeriesId, actorId, role, ct)) return false;

        _db.TestSeriesSubfolders.Remove(sf);
        await _db.SaveChangesAsync(ct);
        return true;
    }

    public async Task<TestItemDto?> CreateTestAsync(Guid subfolderId, Guid actorId, string role, CreateTestItemRequest request, CancellationToken ct = default)
    {
        var sf = await _db.TestSeriesSubfolders.Include(x => x.Folder).FirstOrDefaultAsync(x => x.Id == subfolderId, ct);
        if (sf?.Folder == null || !await CanManageSeriesAsync(sf.Folder.TestSeriesId, actorId, role, ct)) return null;

        var test = new TestItem
        {
            SubfolderId = subfolderId,
            Title = request.Title.Trim(),
            Description = request.Description.Trim(),
            DurationMinutes = Math.Max(1, request.DurationMinutes),
            PositiveMarks = Math.Max(0m, request.PositiveMarks),
            NegativeMarks = Math.Max(0m, request.NegativeMarks),
            SortOrder = request.SortOrder,
            IsPublished = request.IsPublished
        };
        _db.TestItems.Add(test);
        await _db.SaveChangesAsync(ct);

        return new TestItemDto(test.Id, test.SubfolderId, test.Title, test.Description, test.DurationMinutes, test.PositiveMarks, test.NegativeMarks, test.SortOrder, test.IsPublished, 0, 0, null, new List<TestQuestionDto>());
    }

    public async Task<bool> UpdateTestAsync(Guid testId, Guid actorId, string role, UpdateTestItemRequest request, CancellationToken ct = default)
    {
        var test = await _db.TestItems.Include(t => t.Subfolder!).ThenInclude(sf => sf.Folder!).FirstOrDefaultAsync(t => t.Id == testId, ct);
        if (test?.Subfolder?.Folder == null || !await CanManageSeriesAsync(test.Subfolder.Folder.TestSeriesId, actorId, role, ct)) return false;

        test.Title = request.Title.Trim();
        test.Description = request.Description.Trim();
        test.DurationMinutes = Math.Max(1, request.DurationMinutes);
        test.PositiveMarks = Math.Max(0m, request.PositiveMarks);
        test.NegativeMarks = Math.Max(0m, request.NegativeMarks);
        test.SortOrder = request.SortOrder;
        test.IsPublished = request.IsPublished;
        await _db.SaveChangesAsync(ct);
        return true;
    }

    public async Task<bool> DeleteTestAsync(Guid testId, Guid actorId, string role, CancellationToken ct = default)
    {
        var test = await _db.TestItems.Include(t => t.Subfolder!).ThenInclude(sf => sf.Folder!).FirstOrDefaultAsync(t => t.Id == testId, ct);
        if (test?.Subfolder?.Folder == null || !await CanManageSeriesAsync(test.Subfolder.Folder.TestSeriesId, actorId, role, ct)) return false;

        _db.TestItems.Remove(test);
        await _db.SaveChangesAsync(ct);
        return true;
    }

    public async Task<TestQuestionDto?> AddQuestionAsync(Guid testId, Guid actorId, string role, UpsertQuestionRequest request, CancellationToken ct = default)
    {
        var test = await _db.TestItems.Include(t => t.Subfolder!).ThenInclude(sf => sf.Folder!).FirstOrDefaultAsync(t => t.Id == testId, ct);
        if (test?.Subfolder?.Folder == null || !await CanManageSeriesAsync(test.Subfolder.Folder.TestSeriesId, actorId, role, ct)) return null;

        var q = new TestQuestion
        {
            TestItemId = testId,
            QuestionType = string.IsNullOrWhiteSpace(request.QuestionType) ? "SingleChoice" : request.QuestionType.Trim(),
            Prompt = request.Prompt.Trim(),
            OptionsJson = request.OptionsJson,
            CorrectAnswer = request.CorrectAnswer.Trim(),
            Explanation = request.Explanation?.Trim(),
            CustomMarks = request.CustomMarks,
            CustomNegativeMarks = request.CustomNegativeMarks,
            SortOrder = request.SortOrder
        };
        _db.TestQuestions.Add(q);
        await _db.SaveChangesAsync(ct);

        return new TestQuestionDto(q.Id, q.QuestionType, q.Prompt, q.OptionsJson, q.CorrectAnswer, q.Explanation, q.CustomMarks ?? test.PositiveMarks, q.CustomNegativeMarks ?? test.NegativeMarks, q.SortOrder);
    }

    public async Task<bool> UpdateQuestionAsync(Guid questionId, Guid actorId, string role, UpsertQuestionRequest request, CancellationToken ct = default)
    {
        var q = await _db.TestQuestions.Include(x => x.TestItem!).ThenInclude(t => t.Subfolder!).ThenInclude(sf => sf.Folder!).FirstOrDefaultAsync(x => x.Id == questionId, ct);
        if (q?.TestItem?.Subfolder?.Folder == null || !await CanManageSeriesAsync(q.TestItem.Subfolder.Folder.TestSeriesId, actorId, role, ct)) return false;

        q.QuestionType = string.IsNullOrWhiteSpace(request.QuestionType) ? "SingleChoice" : request.QuestionType.Trim();
        q.Prompt = request.Prompt.Trim();
        q.OptionsJson = request.OptionsJson;
        q.CorrectAnswer = request.CorrectAnswer.Trim();
        q.Explanation = request.Explanation?.Trim();
        q.CustomMarks = request.CustomMarks;
        q.CustomNegativeMarks = request.CustomNegativeMarks;
        q.SortOrder = request.SortOrder;
        await _db.SaveChangesAsync(ct);
        return true;
    }

    public async Task<bool> DeleteQuestionAsync(Guid questionId, Guid actorId, string role, CancellationToken ct = default)
    {
        var q = await _db.TestQuestions.Include(x => x.TestItem!).ThenInclude(t => t.Subfolder!).ThenInclude(sf => sf.Folder!).FirstOrDefaultAsync(x => x.Id == questionId, ct);
        if (q?.TestItem?.Subfolder?.Folder == null || !await CanManageSeriesAsync(q.TestItem.Subfolder.Folder.TestSeriesId, actorId, role, ct)) return false;

        _db.TestQuestions.Remove(q);
        await _db.SaveChangesAsync(ct);
        return true;
    }

    public async Task<TestAttemptResultDto?> StartAttemptAsync(Guid testId, Guid studentId, CancellationToken ct = default)
    {
        var test = await _db.TestItems
            .Include(t => t.Subfolder!).ThenInclude(sf => sf.Folder!)
            .Include(t => t.Questions)
            .FirstOrDefaultAsync(t => t.Id == testId && t.IsPublished, ct);
        if (test?.Subfolder?.Folder == null) return null;

        var unlocked = await _db.TestSeriesEnrollments
            .AnyAsync(e => e.TestSeriesId == test.Subfolder.Folder.TestSeriesId && e.StudentId == studentId, ct);
        if (!unlocked) return null;

        var existingCount = await _db.TestAttempts.CountAsync(a => a.TestItemId == testId && a.StudentId == studentId, ct);
        var now = DateTime.UtcNow;

        var attempt = new TestAttempt
        {
            TestItemId = testId,
            StudentId = studentId,
            AttemptNumber = existingCount + 1,
            StartedAtUtc = now,
            ExpiresAtUtc = now.AddMinutes(test.DurationMinutes),
            MaxScore = test.Questions.Sum(q => q.CustomMarks ?? test.PositiveMarks)
        };

        foreach (var q in test.Questions)
        {
            attempt.Answers.Add(new TestAttemptAnswer
            {
                QuestionId = q.Id,
                SubmittedAnswer = null,
                IsCorrect = null,
                MarksAwarded = 0m
            });
        }

        _db.TestAttempts.Add(attempt);
        await _db.SaveChangesAsync(ct);

        return await BuildAttemptResultAsync(attempt.Id, includeKey: false, ct);
    }

    public async Task<TestAttemptResultDto?> SaveAnswersAsync(Guid attemptId, Guid studentId, SaveAttemptAnswersRequest request, CancellationToken ct = default)
    {
        var attempt = await _db.TestAttempts
            .Include(a => a.TestItem!)
            .Include(a => a.Answers)
            .FirstOrDefaultAsync(a => a.Id == attemptId && a.StudentId == studentId, ct);
        if (attempt == null) return null;

        if (attempt.SubmittedAtUtc.HasValue)
            return await BuildAttemptResultAsync(attempt.Id, includeKey: true, ct);

        var now = DateTime.UtcNow;
        var map = request.Answers.GroupBy(x => x.QuestionId).ToDictionary(g => g.Key, g => g.Last().SubmittedAnswer);
        foreach (var ans in attempt.Answers)
        {
            if (map.TryGetValue(ans.QuestionId, out var val))
                ans.SubmittedAnswer = val;
        }

        if (now >= attempt.ExpiresAtUtc)
            return await FinalizeAttemptAsync(attempt, autoSubmitted: true, now, ct);

        await _db.SaveChangesAsync(ct);
        return await BuildAttemptResultAsync(attempt.Id, includeKey: false, ct);
    }

    public async Task<TestAttemptResultDto?> SubmitAttemptAsync(Guid attemptId, Guid studentId, SubmitAttemptRequest request, CancellationToken ct = default)
    {
        var attempt = await _db.TestAttempts
            .Include(a => a.TestItem!)
            .Include(a => a.Answers)
            .FirstOrDefaultAsync(a => a.Id == attemptId && a.StudentId == studentId, ct);
        if (attempt == null) return null;

        if (attempt.SubmittedAtUtc.HasValue)
            return await BuildAttemptResultAsync(attempt.Id, includeKey: true, ct);

        if (request.Answers is { Count: > 0 })
        {
            var map = request.Answers.GroupBy(x => x.QuestionId).ToDictionary(g => g.Key, g => g.Last().SubmittedAnswer);
            foreach (var ans in attempt.Answers)
            {
                if (map.TryGetValue(ans.QuestionId, out var val))
                    ans.SubmittedAnswer = val;
            }
        }

        var now = DateTime.UtcNow;
        var auto = now >= attempt.ExpiresAtUtc;
        return await FinalizeAttemptAsync(attempt, auto, now, ct);
    }

    public async Task<List<TestAttemptResultDto>> GetStudentAttemptsAsync(Guid testId, Guid studentId, CancellationToken ct = default)
    {
        var attempts = await _db.TestAttempts
            .Where(a => a.TestItemId == testId && a.StudentId == studentId)
            .OrderByDescending(a => a.AttemptNumber)
            .ToListAsync(ct);

        var results = new List<TestAttemptResultDto>();
        foreach (var a in attempts)
        {
            var dto = await BuildAttemptResultAsync(a.Id, includeKey: a.SubmittedAtUtc.HasValue, ct);
            if (dto != null) results.Add(dto);
        }
        return results;
    }

    private async Task<TestAttemptResultDto> FinalizeAttemptAsync(TestAttempt attempt, bool autoSubmitted, DateTime now, CancellationToken ct)
    {
        var test = await _db.TestItems.Include(t => t.Questions).FirstAsync(t => t.Id == attempt.TestItemId, ct);
        var qMap = test.Questions.ToDictionary(q => q.Id);

        decimal totalScore = 0m;
        decimal maxScore = 0m;
        int correct = 0, incorrect = 0, unanswered = 0;

        foreach (var q in test.Questions)
            maxScore += q.CustomMarks ?? test.PositiveMarks;

        foreach (var ans in attempt.Answers)
        {
            if (!qMap.TryGetValue(ans.QuestionId, out var q)) continue;
            var pos = q.CustomMarks ?? test.PositiveMarks;
            var neg = q.CustomNegativeMarks ?? test.NegativeMarks;
            var submitted = ans.SubmittedAnswer?.Trim();

            if (string.IsNullOrWhiteSpace(submitted))
            {
                ans.IsCorrect = null;
                ans.MarksAwarded = 0m;
                unanswered++;
                continue;
            }

            if (string.Equals(q.QuestionType, "Subjective", StringComparison.OrdinalIgnoreCase))
            {
                ans.IsCorrect = null;
                ans.MarksAwarded = 0m;
                continue;
            }

            var isRight = EvaluateObjective(q.QuestionType, submitted, q.CorrectAnswer);
            if (isRight)
            {
                ans.IsCorrect = true;
                ans.MarksAwarded = pos;
                totalScore += pos;
                correct++;
            }
            else
            {
                ans.IsCorrect = false;
                ans.MarksAwarded = -neg;
                totalScore -= neg;
                incorrect++;
            }
        }

        attempt.SubmittedAtUtc = now;
        attempt.AutoSubmitted = autoSubmitted;
        attempt.Score = totalScore;
        attempt.MaxScore = maxScore;
        attempt.CorrectCount = correct;
        attempt.IncorrectCount = incorrect;
        attempt.UnansweredCount = unanswered;

        await _db.SaveChangesAsync(ct);
        return (await BuildAttemptResultAsync(attempt.Id, includeKey: true, ct))!;
    }

    private static bool EvaluateObjective(string questionType, string submitted, string correctAnswer)
    {
        if (string.Equals(questionType, "MultipleChoice", StringComparison.OrdinalIgnoreCase))
        {
            try
            {
                var subList = JsonSerializer.Deserialize<List<string>>(submitted)?.Select(s => s.Trim()).OrderBy(s => s).ToList() ?? new();
                var corList = JsonSerializer.Deserialize<List<string>>(correctAnswer)?.Select(s => s.Trim()).OrderBy(s => s).ToList() ?? new();
                return subList.Count > 0 && subList.SequenceEqual(corList, StringComparer.OrdinalIgnoreCase);
            }
            catch
            {
                return false;
            }
        }

        if (string.Equals(questionType, "Numerical", StringComparison.OrdinalIgnoreCase))
        {
            if (decimal.TryParse(submitted, NumberStyles.Any, CultureInfo.InvariantCulture, out var sNum) &&
                decimal.TryParse(correctAnswer, NumberStyles.Any, CultureInfo.InvariantCulture, out var cNum))
            {
                return Math.Abs(sNum - cNum) <= 0.0001m;
            }
        }

        return string.Equals(submitted.Trim(), correctAnswer.Trim(), StringComparison.OrdinalIgnoreCase);
    }

    private async Task<TestAttemptResultDto?> BuildAttemptResultAsync(Guid attemptId, bool includeKey, CancellationToken ct)
    {
        var attempt = await _db.TestAttempts
            .Include(a => a.TestItem!).ThenInclude(t => t.Questions.OrderBy(q => q.SortOrder))
            .Include(a => a.Answers)
            .FirstOrDefaultAsync(a => a.Id == attemptId, ct);
        if (attempt?.TestItem == null) return null;

        var ansMap = attempt.Answers.ToDictionary(x => x.QuestionId);
        var review = attempt.TestItem.Questions.Select(q =>
        {
            ansMap.TryGetValue(q.Id, out var ans);
            return new AttemptQuestionReviewDto(
                q.Id,
                q.QuestionType,
                q.Prompt,
                q.OptionsJson,
                ans?.SubmittedAnswer,
                includeKey ? q.CorrectAnswer : string.Empty,
                includeKey ? ans?.IsCorrect : null,
                includeKey ? (ans?.MarksAwarded ?? 0m) : 0m,
                includeKey ? q.Explanation : null
            );
        }).ToList();

        return new TestAttemptResultDto(
            attempt.Id,
            attempt.TestItemId,
            attempt.TestItem.Title,
            attempt.AttemptNumber,
            attempt.StartedAtUtc,
            attempt.ExpiresAtUtc,
            attempt.SubmittedAtUtc,
            attempt.AutoSubmitted,
            attempt.Score,
            attempt.MaxScore,
            attempt.CorrectCount,
            attempt.IncorrectCount,
            attempt.UnansweredCount,
            review
        );
    }
}
