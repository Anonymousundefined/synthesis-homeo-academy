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
        _logger.LogInformation("[DEV EMAIL] OTP for {Email}: {Otp}", toEmail, otp);
        return Task.CompletedTask;
    }

    public Task SendCourseReceiptEmailAsync(CourseReceiptEmailPayload receipt, CancellationToken cancellationToken = default)
    {
        _logger.LogInformation(
            "[DEV EMAIL] Receipt for {Email} | Course: {CourseTitle} | Amount: {Currency} {Amount} | Order: {OrderId} | Payment: {PaymentId}",
            receipt.ToEmail,
            receipt.CourseTitle,
            receipt.Currency,
            receipt.AmountPaid,
            receipt.OrderId,
            receipt.PaymentId
        );
        return Task.CompletedTask;
    }
}
