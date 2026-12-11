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
}
