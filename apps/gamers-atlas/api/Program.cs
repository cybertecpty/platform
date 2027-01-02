using System.Text.Json.Serialization;
using DotnetApiUtils;

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddGamersAtlasDocuments();
// Numbers are only numbers, so the document and the generated types don't allow strings for them.
builder.Services.ConfigureHttpJsonOptions(options =>
    options.SerializerOptions.NumberHandling = JsonNumberHandling.Strict);
builder.Services.AddApiErrors();

var app = builder.Build();

app.UseApiErrors();

// Every endpoint library maps onto this group, so the problem responses are declared once.
var api = app.MapGroup(string.Empty).ProducesApiProblems();

api.MapGamersAtlasEndpoints();

app.Run();
