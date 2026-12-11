namespace SynthesisAcademy.Application.Interfaces;

public interface IEmailSender
{
    Task SendOtpEmailAsync(string toEmail, string otp);
}
