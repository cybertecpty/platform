using System.ComponentModel.DataAnnotations;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.TestHost;
using Microsoft.Extensions.DependencyInjection;

namespace DotnetApiUtils.Tests;

/// <summary>
/// A host built from the error setup alone, with one test-only endpoint per error class, so the
/// contract test needs no reference to an app project (ADR 0004).
/// </summary>
internal static class ContractHost
{
    public const string ThrownMessage = "secret-detail-xyz";

    public static async Task<WebApplication> StartAsync(string environmentName)
    {
        var builder = WebApplication.CreateBuilder(new WebApplicationOptions { EnvironmentName = environmentName });

        builder.WebHost.UseTestServer();
        builder.Services.AddApiErrors();
        builder.Services.AddValidation();

        var app = builder.Build();

        app.UseApiErrors();

        var group = app.MapGroup("/test").ProducesApiProblems();

        group.MapGet("/bare-not-found", () => Results.NotFound());
        group.MapGet("/unauthorized", () => Results.Unauthorized());
        group.MapGet("/throw", () => Throw());
        group.MapPost("/validate", (ValidatedRequest request) => Results.Ok(request));
        group.MapPost("/json", (JsonRequest request) => Results.Ok(request));

        await app.StartAsync();

        return app;
    }

    private static IResult Throw() => throw new InvalidOperationException(ThrownMessage);
}

public sealed record JsonRequest(string Name);

public sealed class ValidatedRequest : IValidatableObject
{
    [Required]
    public string? Name { get; init; }

    [Range(1, 10)]
    public int Count { get; init; }

    public IEnumerable<ValidationResult> Validate(ValidationContext validationContext)
    {
        if (Count == 3)
        {
            yield return new ValidationResult("Three is not allowed.");
        }
    }
}
