namespace DotnetApiUtils.Tests;

public class ApiProblemTypesTests
{
    [Fact]
    public void Prefix_IsAnAbsoluteUri()
    {
        Assert.True(Uri.TryCreate(ApiProblemTypes.Prefix, UriKind.Absolute, out _));
    }
}
