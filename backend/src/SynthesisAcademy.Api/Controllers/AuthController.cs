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
            PhoneNumber = User.FindFirstValue("phone_number"),
            Role = User.FindFirstValue("role")
        });
    }

    [Authorize]
    [HttpPut("profile")]
    public async Task<IActionResult> UpdateProfile([FromBody] UpdateProfileRequest request)
    {
        var sub = User.FindFirstValue(JwtRegisteredClaimNames.Sub);
        if (!Guid.TryParse(sub, out var userId))
            return Unauthorized();

        try
        {
            var result = await _authService.UpdateProfileAsync(userId, request);
            return Ok(result);
        }
        catch (InvalidOperationException ex)
        {
            return BadRequest(new { message = ex.Message });
        }
    }

    [Authorize]
    [HttpPut("profile/name")]
    public async Task<IActionResult> UpdateName([FromBody] UpdateNameRequest request)
    {
        var sub = User.FindFirstValue(JwtRegisteredClaimNames.Sub);
        if (!Guid.TryParse(sub, out var userId)) return Unauthorized();
        try { return Ok(await _authService.UpdateNameAsync(userId, request)); }
        catch (InvalidOperationException ex) { return BadRequest(new { message = ex.Message }); }
    }

    [Authorize]
    [HttpPut("profile/phone")]
    public async Task<IActionResult> UpdatePhone([FromBody] UpdatePhoneRequest request)
    {
        var sub = User.FindFirstValue(JwtRegisteredClaimNames.Sub);
        if (!Guid.TryParse(sub, out var userId)) return Unauthorized();
        try { return Ok(await _authService.UpdatePhoneAsync(userId, request)); }
        catch (InvalidOperationException ex) { return BadRequest(new { message = ex.Message }); }
    }

    [Authorize]
    [HttpPost("profile/email/send-otp")]
    public async Task<IActionResult> SendEmailChangeOtp([FromBody] SendEmailChangeOtpRequest request)
    {
        var sub = User.FindFirstValue(JwtRegisteredClaimNames.Sub);
        if (!Guid.TryParse(sub, out var userId)) return Unauthorized();
        try
        {
            await _authService.SendEmailChangeOtpAsync(userId, request);
            return Ok(new { message = "Verification OTP sent to your new email." });
        }
        catch (InvalidOperationException ex) { return BadRequest(new { message = ex.Message }); }
    }

    [Authorize]
    [HttpPut("profile/email/verify")]
    public async Task<IActionResult> VerifyEmailChangeOtp([FromBody] VerifyEmailChangeOtpRequest request)
    {
        var sub = User.FindFirstValue(JwtRegisteredClaimNames.Sub);
        if (!Guid.TryParse(sub, out var userId)) return Unauthorized();
        try { return Ok(await _authService.VerifyEmailChangeOtpAsync(userId, request)); }
        catch (InvalidOperationException ex) { return BadRequest(new { message = ex.Message }); }
    }

    [Authorize]
    [HttpPut("profile/password")]
    public async Task<IActionResult> UpdatePassword([FromBody] UpdatePasswordRequest request)
    {
        var sub = User.FindFirstValue(JwtRegisteredClaimNames.Sub);
        if (!Guid.TryParse(sub, out var userId)) return Unauthorized();
        try { return Ok(await _authService.UpdatePasswordAsync(userId, request)); }
        catch (InvalidOperationException ex) { return BadRequest(new { message = ex.Message }); }
    }
}
