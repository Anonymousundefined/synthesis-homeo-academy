using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using SynthesisAcademy.Application.DTOs.Auth;
using SynthesisAcademy.Application.Interfaces;

namespace SynthesisAcademy.Api.Controllers;

[ApiController]
[Route("api/[controller]")]
public class AuthController : ControllerBase
{
    private readonly IAuthService _authService;

    public AuthController(IAuthService authService)
    {
        _authService = authService;
    }

    [HttpPost("student/send-otp")]
    public async Task<IActionResult> SendStudentOtp([FromBody] SendEmailOtpRequest request)
    {
        try
        {
            await _authService.SendStudentRegistrationOtpAsync(request);
            return Ok(new { message = "OTP sent to email. Valid for 5 minutes." });
        }
        catch (InvalidOperationException ex)
        {
            return BadRequest(new { message = ex.Message });
        }
    }

    [HttpPost("student/verify-and-register")]
    public async Task<IActionResult> VerifyOtpAndRegisterStudent([FromBody] VerifyOtpAndRegisterStudentRequest request)
    {
        try
        {
            var result = await _authService.VerifyOtpAndRegisterStudentAsync(request);
            return Ok(result);
        }
        catch (InvalidOperationException ex)
        {
            return BadRequest(new { message = ex.Message });
        }
    }

    [HttpPost("login")]
    public async Task<IActionResult> Login([FromBody] LoginRequest request)
    {
        try
        {
            var result = await _authService.LoginAsync(request);
            return Ok(result);
        }
        catch (UnauthorizedAccessException ex)
        {
            return Unauthorized(new { message = ex.Message });
        }
    }

    [Authorize(Roles = "Admin")]
    [HttpPost("admin/create-teacher")]
    public async Task<IActionResult> CreateTeacher([FromBody] CreateTeacherRequest request)
    {
        try
        {
            var result = await _authService.CreateTeacherAsync(request);
            return Ok(result);
        }
        catch (InvalidOperationException ex)
        {
            return BadRequest(new { message = ex.Message });
        }
    }

    [Authorize]
    [HttpPost("logout")]
    public async Task<IActionResult> Logout()
    {
        var sub = User.FindFirstValue(JwtRegisteredClaimNames.Sub);
        if (Guid.TryParse(sub, out var userId))
        {
            await _authService.LogoutAsync(userId);
        }
        return Ok(new { message = "Logged out successfully." });
    }

    [Authorize]
    [HttpGet("me")]
    public IActionResult Me()
    {
        return Ok(new
        {
            UserId = User.FindFirstValue(JwtRegisteredClaimNames.Sub),
            Email = User.FindFirstValue(JwtRegisteredClaimNames.Email),
            FullName = User.FindFirstValue("name"),
            Role = User.FindFirstValue("role")
        });
    }
}
