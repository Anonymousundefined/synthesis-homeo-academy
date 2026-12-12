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

    public async Task<AuthResponse> UpdateProfileAsync(Guid userId, UpdateProfileRequest request)
    {
        var user = await _db.Users.FirstOrDefaultAsync(u => u.Id == userId)
            ?? throw new InvalidOperationException("User account not found.");

        var newName = request.FullName?.Trim() ?? "";
        var newEmail = request.Email?.Trim().ToLowerInvariant() ?? "";
        var newPhone = request.PhoneNumber?.Trim() ?? "";

        if (string.IsNullOrWhiteSpace(newName))
            throw new InvalidOperationException("Full name is required.");
        if (string.IsNullOrWhiteSpace(newEmail) || !newEmail.Contains("@"))
            throw new InvalidOperationException("A valid email address is required.");
        if (string.IsNullOrWhiteSpace(newPhone))
            throw new InvalidOperationException("Phone number is required.");

        var emailChanged = !string.Equals(user.Email, newEmail, StringComparison.OrdinalIgnoreCase);
        var passwordChanged = !string.IsNullOrWhiteSpace(request.NewPassword);

        if (emailChanged || passwordChanged)
        {
            if (string.IsNullOrWhiteSpace(request.CurrentPassword) ||
                !BCrypt.Net.BCrypt.Verify(request.CurrentPassword, user.PasswordHash))
            {
                throw new InvalidOperationException("Current password is required and must be correct to change email or password.");
            }
        }

        if (emailChanged && await _db.Users.AnyAsync(u => u.Email == newEmail && u.Id != userId))
            throw new InvalidOperationException("That email address is already in use.");

        if (!string.Equals(user.PhoneNumber, newPhone, StringComparison.Ordinal) &&
            await _db.Users.AnyAsync(u => u.PhoneNumber == newPhone && u.Id != userId))
            throw new InvalidOperationException("That phone number is already in use.");

        if (passwordChanged)
        {
            if (request.NewPassword!.Trim().Length < 6)
                throw new InvalidOperationException("New password must be at least 6 characters.");
            user.PasswordHash = BCrypt.Net.BCrypt.HashPassword(request.NewPassword.Trim());
        }

        user.FullName = newName;
        user.Email = newEmail;
        user.PhoneNumber = newPhone;

        await _db.SaveChangesAsync();
        return await IssueAuthAsync(user);
    }

    private static string EmailChangeOtpKey(Guid userId, string newEmail) => $"otp:user:email-change:{userId}:{newEmail}";

    public async Task<object?> GetUserProfileAsync(Guid userId)
    {
        var user = await _db.Users.AsNoTracking().FirstOrDefaultAsync(u => u.Id == userId);
        if (user is null) return null;
        return new
        {
            UserId = user.Id,
            user.FullName,
            user.Email,
            user.PhoneNumber,
            Role = user.Role.ToString()
        };
    }

    public async Task<AuthResponse> UpdateNameAsync(Guid userId, UpdateNameRequest request)
    {
        var user = await _db.Users.FirstOrDefaultAsync(u => u.Id == userId)
            ?? throw new InvalidOperationException("User not found.");

        var name = request.FullName?.Trim() ?? "";
        if (string.IsNullOrWhiteSpace(name))
            throw new InvalidOperationException("Full name is required.");

        user.FullName = name;
        await _db.SaveChangesAsync();
        return await IssueAuthAsync(user);
    }

    public async Task<AuthResponse> UpdatePhoneAsync(Guid userId, UpdatePhoneRequest request)
    {
        var user = await _db.Users.FirstOrDefaultAsync(u => u.Id == userId)
            ?? throw new InvalidOperationException("User not found.");

        var phone = request.PhoneNumber?.Trim() ?? "";
        if (string.IsNullOrWhiteSpace(phone))
            throw new InvalidOperationException("Phone number is required.");

        if (!string.Equals(user.PhoneNumber, phone, StringComparison.Ordinal) &&
            await _db.Users.AnyAsync(u => u.PhoneNumber == phone && u.Id != userId))
            throw new InvalidOperationException("That phone number is already registered to another account.");

        user.PhoneNumber = phone;
        await _db.SaveChangesAsync();
        return await IssueAuthAsync(user);
    }

    public async Task SendEmailChangeOtpAsync(Guid userId, SendEmailChangeOtpRequest request)
    {
        var user = await _db.Users.FirstOrDefaultAsync(u => u.Id == userId)
            ?? throw new InvalidOperationException("User not found.");

        var newEmail = request.NewEmail?.Trim().ToLowerInvariant() ?? "";
        if (string.IsNullOrWhiteSpace(newEmail) || !newEmail.Contains("@"))
            throw new InvalidOperationException("Enter a valid new email address.");

        if (string.Equals(user.Email, newEmail, StringComparison.OrdinalIgnoreCase))
            throw new InvalidOperationException("New email must be different from your current email.");

        if (await _db.Users.AnyAsync(u => u.Email == newEmail && u.Id != userId))
            throw new InvalidOperationException("That email address is already registered.");

        var otp = RandomNumberGenerator.GetInt32(100000, 1000000).ToString();
        await _redis.StringSetAsync(EmailChangeOtpKey(userId, newEmail), otp, TimeSpan.FromMinutes(5));
        await _emailSender.SendOtpEmailAsync(newEmail, otp);
    }

    public async Task<AuthResponse> VerifyEmailChangeOtpAsync(Guid userId, VerifyEmailChangeOtpRequest request)
    {
        var user = await _db.Users.FirstOrDefaultAsync(u => u.Id == userId)
            ?? throw new InvalidOperationException("User not found.");

        var newEmail = request.NewEmail?.Trim().ToLowerInvariant() ?? "";
        var key = EmailChangeOtpKey(userId, newEmail);

        var storedOtp = await _redis.StringGetAsync(key);
        if (!storedOtp.HasValue || storedOtp.ToString() != request.Otp.Trim())
            throw new InvalidOperationException("Invalid or expired OTP.");

        if (await _db.Users.AnyAsync(u => u.Email == newEmail && u.Id != userId))
            throw new InvalidOperationException("That email address is already registered.");

        user.Email = newEmail;
        await _db.SaveChangesAsync();
        await _redis.KeyDeleteAsync(key);

        return await IssueAuthAsync(user);
    }

    public async Task<AuthResponse> UpdatePasswordAsync(Guid userId, UpdatePasswordRequest request)
    {
        var user = await _db.Users.FirstOrDefaultAsync(u => u.Id == userId)
            ?? throw new InvalidOperationException("User not found.");

        if (string.IsNullOrWhiteSpace(request.CurrentPassword) ||
            !BCrypt.Net.BCrypt.Verify(request.CurrentPassword, user.PasswordHash))
            throw new InvalidOperationException("Current password is incorrect.");

        var nextPass = request.NewPassword?.Trim() ?? "";
        if (nextPass.Length < 6)
            throw new InvalidOperationException("New password must be at least 6 characters.");

        user.PasswordHash = BCrypt.Net.BCrypt.HashPassword(nextPass);
        await _db.SaveChangesAsync();
        return await IssueAuthAsync(user);
    }
}
