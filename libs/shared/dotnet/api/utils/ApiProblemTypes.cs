namespace DotnetApiUtils;

/// <summary>
/// The <c>type</c> URIs of application-specific problem details (ADR 0024). Every one sits under
/// <see cref="Prefix"/>, so a client can tell them from the RFC 9110 URIs ASP.NET Core emits for a
/// bare status.
/// </summary>
public static class ApiProblemTypes
{
    /// <summary>The prefix of every application-specific problem <c>type</c>.</summary>
    public const string Prefix = "urn:platform:problem:";
}
