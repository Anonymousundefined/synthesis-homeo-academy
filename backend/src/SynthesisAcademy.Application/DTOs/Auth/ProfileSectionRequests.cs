namespace SynthesisAcademy.Application.DTOs.Auth;

public record UpdateNameRequest(string FullName);
public record UpdatePhoneRequest(string PhoneNumber);
public record SendEmailChangeOtpRequest(string NewEmail);
public record VerifyEmailChangeOtpRequest(string NewEmail, string Otp);
public record UpdatePasswordRequest(string CurrentPassword, string NewPassword);
