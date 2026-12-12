using SynthesisAcademy.Application.DTOs.Auth;

namespace SynthesisAcademy.Application.Interfaces;

public interface IAuthService
{
    Task SendStudentRegistrationOtpAsync(SendEmailOtpRequest request);
    Task<AuthResponse> VerifyOtpAndRegisterStudentAsync(VerifyOtpAndRegisterStudentRequest request);
    Task<AuthResponse> LoginAsync(LoginRequest request);
    Task<AuthResponse> CreateTeacherAsync(CreateTeacherRequest request);
    Task LogoutAsync(Guid userId);
    Task<bool> IsStudentSessionValidAsync(Guid userId, string sessionId);
    Task<AuthResponse> UpdateProfileAsync(Guid userId, UpdateProfileRequest request);

    Task<AuthResponse> UpdateNameAsync(Guid userId, UpdateNameRequest request);
    Task<AuthResponse> UpdatePhoneAsync(Guid userId, UpdatePhoneRequest request);
    Task SendEmailChangeOtpAsync(Guid userId, SendEmailChangeOtpRequest request);
    Task<AuthResponse> VerifyEmailChangeOtpAsync(Guid userId, VerifyEmailChangeOtpRequest request);
    Task<AuthResponse> UpdatePasswordAsync(Guid userId, UpdatePasswordRequest request);
    Task<object?> GetUserProfileAsync(Guid userId);
}
