using System.ComponentModel.DataAnnotations;

namespace SynthesisAcademy.Application.DTOs.Auth;

public record SendEmailOtpRequest(
    [Required, EmailAddress] string Email
);

public record VerifyOtpAndRegisterStudentRequest(
    [Required] string FullName,
    [Required, EmailAddress] string Email,
    [Required] string PhoneNumber,
    [Required, MinLength(6)] string Password,
    [Required, StringLength(6, MinimumLength = 6)] string Otp
);

public record LoginRequest(
    [Required, EmailAddress] string Email,
    [Required] string Password
);

public record CreateTeacherRequest(
    [Required] string FullName,
    [Required, EmailAddress] string Email,
    [Required] string PhoneNumber,
    [Required, MinLength(6)] string Password
);

public record AuthResponse(
    Guid UserId,
    string FullName,
    string Email,
    string Role,
    string Token
);
