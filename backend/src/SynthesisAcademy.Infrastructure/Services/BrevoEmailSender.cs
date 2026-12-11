using System.Net.Http.Json;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging;
using SynthesisAcademy.Application.Interfaces;

namespace SynthesisAcademy.Infrastructure.Services;

public class BrevoEmailSender : IEmailSender
{
    private readonly HttpClient _httpClient;
    private readonly IConfiguration _config;
    private readonly ILogger<BrevoEmailSender> _logger;

    public BrevoEmailSender(
        HttpClient httpClient,
        IConfiguration config,
        ILogger<BrevoEmailSender> logger)
    {
        _httpClient = httpClient;
        _config = config;
        _logger = logger;
    }

    public async Task SendOtpEmailAsync(string toEmail, string otp)
    {
        var apiKey = _config["Brevo:ApiKey"];
        var senderEmail = _config["Brevo:SenderEmail"];
        var senderName = _config["Brevo:SenderName"] ?? "Synthesis Homeo Academy";

        if (string.IsNullOrWhiteSpace(apiKey) || string.IsNullOrWhiteSpace(senderEmail))
            throw new InvalidOperationException("Brevo:ApiKey or Brevo:SenderEmail is not configured.");

        using var request = new HttpRequestMessage(HttpMethod.Post, "https://api.brevo.com/v3/smtp/email");
        request.Headers.Add("api-key", apiKey);
        request.Content = JsonContent.Create(new
        {
            sender = new { name = senderName, email = senderEmail },
            to = new[] { new { email = toEmail } },
            subject = "Your Synthesis Homeo Academy Verification OTP",
            htmlContent = $"""
                <div style="font-family: sans-serif; line-height: 1.5;">
                  <h2>Synthesis Homeo Academy</h2>
                  <p>Your verification code is:</p>
                  <p style="font-size: 24px; font-weight: bold; letter-spacing: 4px;">{otp}</p>
                  <p>This OTP expires in 5 minutes. Do not share it with anyone.</p>
                </div>
                """,
            textContent = $"Your Synthesis Homeo Academy OTP is {otp}. It expires in 5 minutes."
        });

        using var response = await _httpClient.SendAsync(request);
        if (!response.IsSuccessStatusCode)
        {
            var errorBody = await response.Content.ReadAsStringAsync();
            _logger.LogError("Brevo email send failed ({StatusCode}): {Body}", response.StatusCode, errorBody);
            throw new InvalidOperationException("Failed to send verification email via Brevo.");
        }

        _logger.LogInformation("Brevo OTP email sent to {Email}", toEmail);
    }
}
