using System.Text.Json.Serialization;
using DotnetApiUtils;
using GamingCollectionApi;

var builder = WebApplication.CreateBuilder(args);

// Add services to the container.
// Learn more about configuring OpenAPI at https://aka.ms/aspnet/openapi
builder.Services.AddOpenApi(CollectionEndpoints.DocumentName);
// Numbers are only numbers, so the document and the generated types don't allow strings for them.
builder.Services.ConfigureHttpJsonOptions(options =>
    options.SerializerOptions.NumberHandling = JsonNumberHandling.Strict);
builder.Services.AddApiErrors();

var app = builder.Build();

app.UseApiErrors();

// Configure the HTTP request pipeline.
if (app.Environment.IsDevelopment())
{
    app.MapOpenApi();
}

app.UseHttpsRedirection();

// Every endpoint library maps onto this group, so the problem responses are declared once.
var api = app.MapGroup(string.Empty).ProducesApiProblems();

api.MapGamingCollectionEndpoints();

app.Run();
