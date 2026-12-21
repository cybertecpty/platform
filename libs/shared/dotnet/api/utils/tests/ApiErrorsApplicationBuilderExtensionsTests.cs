using Microsoft.AspNetCore.Builder;

namespace DotnetApiUtils.Tests;

public class ApiErrorsApplicationBuilderExtensionsTests
{
    [Fact]
    public void UseApiErrors_RejectsNull()
    {
        Assert.Throws<ArgumentNullException>(() => ApiErrorsApplicationBuilderExtensions.UseApiErrors(null!));
    }
}
