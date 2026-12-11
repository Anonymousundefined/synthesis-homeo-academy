using Microsoft.Extensions.Logging;
using SynthesisAcademy.Application.Interfaces;

namespace SynthesisAcademy.Infrastructure.Services;

public class DevConsoleEmailSender : IEmailSender
{
    private readonly ILogger<DevConsoleEmailSender> _logger;

    public DevConsoleEmailSender(ILogger<DevConsoleEmailSender> logger)
    {
        _logger = logger;
    }

    public Task SendOtpEmailAsync(string toEmail, string otp)
    {
        _logger.LogInformation("[EMAIL OTP] To: {Email} | OTP: {Otp} | TTL: 5m", toEmail, otp);
        return Task.CompletedTask;
    }
}
