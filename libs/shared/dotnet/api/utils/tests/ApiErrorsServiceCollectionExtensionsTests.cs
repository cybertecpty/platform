using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Diagnostics;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Options;

namespace DotnetApiUtils.Tests;

public class ApiErrorsServiceCollectionExtensionsTests
{
    [Fact]
    public void AddApiErrors_RejectsNull()
    {
        Assert.Throws<ArgumentNullException>(() => ApiErrorsServiceCollectionExtensions.AddApiErrors(null!));
    }

    [Fact]
    public void AddApiErrors_MakesABadRequestThrowInEveryEnvironment()
    {
        using var provider = new ServiceCollection().AddApiErrors().BuildServiceProvider();

        Assert.True(provider.GetRequiredService<IOptions<RouteHandlerOptions>>().Value.ThrowOnBadRequest);
    }

    [Fact]
    public void AddApiErrors_RegistersTheProblemDetailsService()
    {
        using var provider = new ServiceCollection().AddApiErrors().BuildServiceProvider();

        Assert.NotNull(provider.GetService<IProblemDetailsService>());
    }

    [Fact]
    public void AddApiErrors_SelectsTheStatusOfABadHttpRequest()
    {
        using var provider = new ServiceCollection().AddApiErrors().BuildServiceProvider();
        var select = provider.GetRequiredService<IOptions<ExceptionHandlerOptions>>().Value.StatusCodeSelector!;

        Assert.Equal(StatusCodes.Status415UnsupportedMediaType, select(new BadHttpRequestException("x", StatusCodes.Status415UnsupportedMediaType)));
    }

    [Fact]
    public void AddApiErrors_SelectsInternalServerErrorForAnyOtherException()
    {
        using var provider = new ServiceCollection().AddApiErrors().BuildServiceProvider();
        var select = provider.GetRequiredService<IOptions<ExceptionHandlerOptions>>().Value.StatusCodeSelector!;

        Assert.Equal(StatusCodes.Status500InternalServerError, select(new InvalidOperationException()));
    }
}
