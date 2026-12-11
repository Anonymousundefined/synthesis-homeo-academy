using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using SynthesisAcademy.Domain.Entities;
using SynthesisAcademy.Domain.Enums;

namespace SynthesisAcademy.Infrastructure.Persistence;

public static class DbInitializer
{
    public static async Task SeedAdminAsync(AppDbContext db, IConfiguration config)
    {
        await db.Database.MigrateAsync();

        var adminEmail = (config["AdminSeed:Email"] ?? "admin@synthesishomeo.com").Trim().ToLowerInvariant();
        var adminPassword = config["AdminSeed:Password"] ?? "Admin@12345";

        if (!await db.Users.AnyAsync(u => u.Role == UserRole.Admin))
        {
            db.Users.Add(new User
            {
                FullName = "Synthesis Admin",
                Email = adminEmail,
                PhoneNumber = "9999999999",
                PasswordHash = BCrypt.Net.BCrypt.HashPassword(adminPassword),
                Role = UserRole.Admin
            });
            await db.SaveChangesAsync();
        }
    }
}
