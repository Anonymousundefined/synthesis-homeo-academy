using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Text;
using Microsoft.Extensions.Configuration;
using Microsoft.IdentityModel.Tokens;
using SynthesisAcademy.Domain.Entities;

namespace SynthesisAcademy.Infrastructure.Services;

public class JwtTokenGenerator
{
    private readonly IConfiguration _config;

    public JwtTokenGenerator(IConfiguration config)
    {
        _config = config;
    }

    public (string Token, string SessionId) GenerateToken(User user)
    {
        var secret = _config["Jwt:Secret"] ?? throw new InvalidOperationException("Jwt:Secret is missing");
        var issuer = _config["Jwt:Issuer"] ?? "SynthesisHomeoAcademy";
        var audience = _config["Jwt:Audience"] ?? "SynthesisHomeoAcademyUsers";
        var sessionId = Guid.NewGuid().ToString("N");

        var key = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(secret));
        var creds = new SigningCredentials(key, SecurityAlgorithms.HmacSha256);

        var claims = new[]
        {
            new Claim(JwtRegisteredClaimNames.Sub, user.Id.ToString()),
            new Claim(JwtRegisteredClaimNames.Email, user.Email),
            new Claim("name", user.FullName),
            new Claim("role", user.Role.ToString()),
            new Claim("sid", sessionId)
        };

        var handler = new JwtSecurityTokenHandler
        {
            MapInboundClaims = false
        };

        var descriptor = new SecurityTokenDescriptor
        {
            Subject = new ClaimsIdentity(claims),
            Expires = DateTime.UtcNow.AddDays(7),
            Issuer = issuer,
            Audience = audience,
            SigningCredentials = creds
        };

        var token = handler.CreateToken(descriptor);
        return (handler.WriteToken(token), sessionId);
    }
}
