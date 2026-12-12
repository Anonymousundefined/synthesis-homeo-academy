namespace SynthesisAcademy.Application.DTOs.Auth;

public record UpdateProfileRequest(
    string FullName,
    string Email,
    string PhoneNumber,
    string? CurrentPassword,
    string? NewPassword
);
