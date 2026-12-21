using System.Diagnostics;
using System.Net;
using System.Text;
using System.Text.Json;
using System.Text.RegularExpressions;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.TestHost;
using Microsoft.Extensions.Hosting;

namespace DotnetApiUtils.Tests;

public sealed partial class ApiErrorContractTests
{
    public static TheoryData<string, string, string, string?, string?, HttpStatusCode> Cases => new()
    {
        { "bare 404", "GET", "/test/bare-not-found", null, null, HttpStatusCode.NotFound },
        { "unmapped path", "GET", "/test/does-not-exist", null, null, HttpStatusCode.NotFound },
        { "wrong method", "POST", "/test/bare-not-found", null, null, HttpStatusCode.MethodNotAllowed },
        { "unauthorized", "GET", "/test/unauthorized", null, null, HttpStatusCode.Unauthorized },
        { "unhandled exception", "GET", "/test/throw", null, null, HttpStatusCode.InternalServerError },
        { "validation failure", "POST", "/test/validate", "{}", "application/json", HttpStatusCode.BadRequest },
        { "malformed JSON", "POST", "/test/json", "{", "application/json", HttpStatusCode.BadRequest },
        { "wrong content type", "POST", "/test/json", "name", "text/plain", HttpStatusCode.UnsupportedMediaType },
    };

    [Theory]
    [MemberData(nameof(Cases))]
    public async Task EveryErrorIsProblemDetailsInProduction(
      string name, string method, string path, string? body, string? contentType, HttpStatusCode expected)
    {
        _ = name;
        await AssertProblemAsync("Production", method, path, body, contentType, expected);
    }

    [Theory]
    [InlineData("POST", "/test/json", "{", "application/json", HttpStatusCode.BadRequest)]
    [InlineData("POST", "/test/json", "name", "text/plain", HttpStatusCode.UnsupportedMediaType)]
    [InlineData("GET", "/test/throw", null, null, HttpStatusCode.InternalServerError)]
    public async Task BindingFailuresAndExceptionsReturnTheSameStatusInDevelopment(
      string method, string path, string? body, string? contentType, HttpStatusCode expected)
    {
        await AssertProblemAsync("Development", method, path, body, contentType, expected);
    }

    [Fact]
    public async Task ValidationErrorsAreKeyedByTheMemberNameAsDeclared()
    {
        await using var app = await ContractHost.StartAsync("Production");

        using var response = await SendAsync(app, "POST", "/test/validate", """{"count":99}""", "application/json");
        using var document = await ReadProblemAsync(response);

        var errors = document.RootElement.GetProperty("errors");

        Assert.True(errors.TryGetProperty("Name", out _), "Missing the key 'Name'. Got: " + errors.GetRawText());
        Assert.True(errors.TryGetProperty("Count", out _), "Missing the key 'Count'. Got: " + errors.GetRawText());
    }

    [Fact]
    public async Task TraceIdIsTheActivityTraceIdWhenOneIsCurrent()
    {
        using var listener = new ActivityListener
        {
            ShouldListenTo = source => source.Name == "Microsoft.AspNetCore",
            Sample = (ref ActivityCreationOptions<ActivityContext> _) => ActivitySamplingResult.AllData
        };
        ActivitySource.AddActivityListener(listener);

        await using var app = await ContractHost.StartAsync("Production");

        using var response = await SendAsync(app, "GET", "/test/bare-not-found", null, null);
        using var document = JsonDocument.Parse(await response.Content.ReadAsStringAsync());

        Assert.Matches("^[0-9a-f]{32}$", document.RootElement.GetProperty("traceId").GetString());
    }

    [Fact]
    public async Task AnErrorAboutTheWholeObjectUsesAnEmptyKey()
    {
        await using var app = await ContractHost.StartAsync("Production");

        using var response = await SendAsync(app, "POST", "/test/validate", """{"name":"a","count":3}""", "application/json");
        using var document = await ReadProblemAsync(response);

        Assert.True(
          document.RootElement.GetProperty("errors").TryGetProperty(string.Empty, out _),
          "Expected the object-level error under the empty key.");
    }

    private static async Task AssertProblemAsync(
      string environment, string method, string path, string? body, string? contentType, HttpStatusCode expected)
    {
        await using var app = await ContractHost.StartAsync(environment);

        using var response = await SendAsync(app, method, path, body, contentType);

        Assert.Equal(expected, response.StatusCode);
        Assert.Equal("application/problem+json", response.Content.Headers.ContentType?.MediaType);

        var raw = await response.Content.ReadAsStringAsync();
        using var document = JsonDocument.Parse(raw);
        var root = document.RootElement;

        Assert.Equal((int)expected, root.GetProperty("status").GetInt32());
        Assert.False(string.IsNullOrWhiteSpace(root.GetProperty("type").GetString()));
        Assert.False(string.IsNullOrWhiteSpace(root.GetProperty("title").GetString()));
        Assert.Equal(path, root.GetProperty("instance").GetString());
        Assert.False(string.IsNullOrWhiteSpace(root.GetProperty("traceId").GetString()));

        Assert.DoesNotContain(ContractHost.ThrownMessage, raw, StringComparison.Ordinal);
        Assert.DoesNotContain("Exception", raw, StringComparison.Ordinal);
        Assert.DoesNotMatch(StackFrame(), raw);
    }

    private static async Task<JsonDocument> ReadProblemAsync(HttpResponseMessage response)
    {
        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);

        return JsonDocument.Parse(await response.Content.ReadAsStringAsync());
    }

    private static async Task<HttpResponseMessage> SendAsync(
      WebApplication app, string method, string path, string? body, string? contentType)
    {
        using var request = new HttpRequestMessage(new HttpMethod(method), path);

        if (body is not null)
        {
            request.Content = new StringContent(body, Encoding.UTF8, contentType ?? "application/json");
        }

        return await app.GetTestClient().SendAsync(request);
    }

    [GeneratedRegex(@"\sat\s\S+\(.*\)")]
    private static partial Regex StackFrame();
}
