using System.Security.Cryptography;
using Microsoft.EntityFrameworkCore;
using StackExchange.Redis;
using SynthesisAcademy.Application.DTOs.Auth;
using SynthesisAcademy.Application.Interfaces;
using SynthesisAcademy.Domain.Entities;
using SynthesisAcademy.Domain.Enums;
using SynthesisAcademy.Infrastructure.Persistence;

namespace SynthesisAcademy.Infrastructure.Services;

public class AuthService : IAuthService
{
    private readonly AppDbContext _db;
    private readonly IDatabase _redis;
    private readonly IEmailSender _emailSender;
    private readonly JwtTokenGenerator _jwt;

    public AuthService(
        AppDbContext db,
        IConnectionMultiplexer redisConnection,
        IEmailSender emailSender,
        JwtTokenGenerator jwt)
    {
        _db = db;
        _redis = redisConnection.GetDatabase();
        _emailSender = emailSender;
        _jwt = jwt;
    }

    private static string OtpKey(string email) => $"otp:student:register:{email}";
    private static string SessionKey(Guid userId) => $"session:user:{userId}";

    private async Task<AuthResponse> IssueAuthAsync(User user)
    {
        var (token, sessionId) = _jwt.GenerateToken(user);
        // Overwrites any existing session for this user; enforced strictly for Student role
        await _redis.StringSetAsync(SessionKey(user.Id), sessionId, TimeSpan.FromDays(7));
        return new AuthResponse(user.Id, user.FullName, user.Email, user.Role.ToString(), token);
    }

    public async Task SendStudentRegistrationOtpAsync(SendEmailOtpRequest request)
    {
        var email = request.Email.Trim().ToLowerInvariant();
        if (await _db.Users.AnyAsync(u => u.Email == email))
            throw new InvalidOperationException("Email is already registered.");

        var otp = RandomNumberGenerator.GetInt32(100000, 1000000).ToString();
        await _redis.StringSetAsync(OtpKey(email), otp, TimeSpan.FromMinutes(5));
        await _emailSender.SendOtpEmailAsync(email, otp);
    }

    public async Task<AuthResponse> VerifyOtpAndRegisterStudentAsync(VerifyOtpAndRegisterStudentRequest request)
    {
        var email = request.Email.Trim().ToLowerInvariant();
        var phone = request.PhoneNumber.Trim();
        var key = OtpKey(email);

        var storedOtp = await _redis.StringGetAsync(key);
        if (!storedOtp.HasValue || storedOtp.ToString() != request.Otp.Trim())
            throw new InvalidOperationException("Invalid or expired OTP.");

        if (await _db.Users.AnyAsync(u => u.Email == email))
            throw new InvalidOperationException("Email is already registered.");

        if (await _db.Users.AnyAsync(u => u.PhoneNumber == phone))
            throw new InvalidOperationException("Phone number is already registered.");

        var student = new User
        {
            FullName = request.FullName.Trim(),
            Email = email,
            PhoneNumber = phone,
            PasswordHash = BCrypt.Net.BCrypt.HashPassword(request.Password),
            Role = UserRole.Student
        };

        _db.Users.Add(student);
        await _db.SaveChangesAsync();
        await _redis.KeyDeleteAsync(key);

        return await IssueAuthAsync(student);
    }

    public async Task<AuthResponse> LoginAsync(LoginRequest request)
    {
        var email = request.Email.Trim().ToLowerInvariant();
        var user = await _db.Users.FirstOrDefaultAsync(u => u.Email == email);

        if (user is null || !user.IsActive || !BCrypt.Net.BCrypt.Verify(request.Password, user.PasswordHash))
            throw new UnauthorizedAccessException("Invalid email or password.");

        return await IssueAuthAsync(user);
    }

    public async Task<AuthResponse> CreateTeacherAsync(CreateTeacherRequest request)
    {
        var email = request.Email.Trim().ToLowerInvariant();
        var phone = request.PhoneNumber.Trim();

        if (await _db.Users.AnyAsync(u => u.Email == email))
            throw new InvalidOperationException("Teacher email is already registered.");

        if (await _db.Users.AnyAsync(u => u.PhoneNumber == phone))
            throw new InvalidOperationException("Teacher phone number is already registered.");

        var teacher = new User
        {
            FullName = request.FullName.Trim(),
            Email = email,
            PhoneNumber = phone,
            PasswordHash = BCrypt.Net.BCrypt.HashPassword(request.Password),
            Role = UserRole.Teacher
        };

        _db.Users.Add(teacher);
        await _db.SaveChangesAsync();

        return await IssueAuthAsync(teacher);
    }

    public async Task LogoutAsync(Guid userId)
    {
        await _redis.KeyDeleteAsync(SessionKey(userId));
    }

    public async Task<bool> IsStudentSessionValidAsync(Guid userId, string sessionId)
    {
        if (string.IsNullOrWhiteSpace(sessionId))
            return false;

        var activeSession = await _redis.StringGetAsync(SessionKey(userId));
        return activeSession.HasValue && activeSession.ToString() == sessionId;
    }
}
