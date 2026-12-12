namespace SynthesisAcademy.Application.Interfaces;

public record CourseReceiptEmailPayload(
    string ToEmail,
    string StudentName,
    string CourseTitle,
    decimal AmountPaid,
    string Currency,
    string OrderId,
    string PaymentId,
    DateTime PaidAtUtc
);

public interface IEmailSender
{
    Task SendOtpEmailAsync(string toEmail, string otp);
    Task SendCourseReceiptEmailAsync(CourseReceiptEmailPayload receipt, CancellationToken cancellationToken = default);
}
