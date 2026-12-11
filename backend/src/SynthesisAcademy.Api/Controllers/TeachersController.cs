using System.Reflection;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace SynthesisAcademy.Api.Controllers;

[ApiController]
[Route("api/teachers")]
[Authorize(Roles = "Admin")]
public sealed class TeachersController : ControllerBase
{
    private readonly IServiceProvider _services;

    public TeachersController(IServiceProvider services)
    {
        _services = services;
    }

    private DbContext? ResolveDbContext()
    {
        var db = _services.GetService<DbContext>();
        if (db is not null) return db;

        var candidates = AppDomain.CurrentDomain.GetAssemblies()
            .SelectMany(a =>
            {
                try { return a.GetTypes(); }
                catch { return Array.Empty<Type>(); }
            })
            .Where(t => typeof(DbContext).IsAssignableFrom(t) && !t.IsAbstract);

        foreach (var ctxType in candidates)
        {
            var resolved = _services.GetService(ctxType) as DbContext;
            if (resolved is not null) return resolved;
        }
        return null;
    }

    [HttpGet]
    public async Task<IActionResult> GetTeachers(CancellationToken ct)
    {
        var db = ResolveDbContext();
        if (db is null)
            return Ok(Array.Empty<object>());

        var userEntity = db.Model.GetEntityTypes()
            .FirstOrDefault(e => e.ClrType.Name == "User" || e.ClrType.Name == "ApplicationUser");

        if (userEntity is null)
            return Ok(Array.Empty<object>());

        var clrType = userEntity.ClrType;
        var setMethod = typeof(DbContext)
            .GetMethods(BindingFlags.Public | BindingFlags.Instance)
            .First(m => m.Name == "Set" && m.IsGenericMethod && m.GetParameters().Length == 0)
            .MakeGenericMethod(clrType);

        var queryable = (IQueryable<object>)setMethod.Invoke(db, null)!;
        var allUsers = await queryable.ToListAsync(ct);

        var result = new List<object>();
        foreach (var u in allUsers)
        {
            var roleVal = clrType.GetProperty("Role")?.GetValue(u)?.ToString() ?? "";
            var rolesObj = clrType.GetProperty("Roles")?.GetValue(u) as System.Collections.IEnumerable;
            var hasTeacherRole = string.Equals(roleVal, "Teacher", StringComparison.OrdinalIgnoreCase);

            if (!hasTeacherRole && rolesObj is not null)
            {
                foreach (var r in rolesObj)
                {
                    if (r?.ToString()?.Contains("Teacher", StringComparison.OrdinalIgnoreCase) == true)
                    {
                        hasTeacherRole = true;
                        break;
                    }
                }
            }

            if (!hasTeacherRole) continue;

            var idVal = clrType.GetProperty("Id")?.GetValue(u);
            var fullName = clrType.GetProperty("FullName")?.GetValue(u)?.ToString()
                ?? clrType.GetProperty("Name")?.GetValue(u)?.ToString()
                ?? clrType.GetProperty("Email")?.GetValue(u)?.ToString()
                ?? "Teacher";
            var email = clrType.GetProperty("Email")?.GetValue(u)?.ToString() ?? "";

            result.Add(new
            {
                id = idVal,
                fullName,
                email
            });
        }

        return Ok(result);
    }
}
