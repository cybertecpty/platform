import { createWorkspaceTreeFixture } from '@cybertecpty/nx-testing';
import type { Tree } from '@nx/devkit';
import { addProjectConfiguration } from '@nx/devkit';
import { hostProgramSteps } from './host-program-steps';

describe('hostProgramSteps', () => {
  let tree: Tree;

  beforeEach(() => {
    tree = createWorkspaceTreeFixture();
    addProjectConfiguration(tree, 'shop-api', { root: 'apps/shop/api' });
    addProjectConfiguration(tree, 'billing-api', { root: 'libs/billing/api' });
    tree.write(
      'libs/billing/api/Endpoints/InvoiceEndpoints.cs',
      `namespace BillingApi;
/// <summary>The wire class for invoices.</summary>
public static class InvoiceEndpoints
{
    public const string DocumentName = "billing";
    public static IEndpointRouteBuilder MapInvoices(this IEndpointRouteBuilder routes) => routes;
}`
    );
    tree.write('apps/shop/api/ShopApi.csproj', '<Project />');
  });

  const steps = (registerDocument: boolean) =>
    hostProgramSteps(tree, { host: 'shop-api', apiLibs: ['billing-api'], registerDocument });

  it("names the lib's own document constant and map method", () => {
    const text = steps(true);

    expect(text).toContain('apps/shop/api/Program.cs');
    expect(text).toContain('using BillingApi;');
    expect(text).toContain('builder.Services.AddOpenApi(InvoiceEndpoints.DocumentName);');
    expect(text).toContain('app.MapInvoices();');
  });

  it('leaves out registration for a document that is already registered', () => {
    expect(steps(false)).not.toContain('AddOpenApi');
  });

  it('mentions the document package only when the host lacks it', () => {
    expect(steps(true)).toContain('Microsoft.Extensions.ApiDescription.Server');

    tree.write('apps/shop/api/ShopApi.csproj', 'Microsoft.Extensions.ApiDescription.Server');

    expect(steps(true)).not.toContain('Microsoft.Extensions.ApiDescription.Server');
  });

  it('falls back to a description for a lib with no endpoints class to read', () => {
    tree.delete('libs/billing/api/Endpoints/InvoiceEndpoints.cs');

    expect(steps(true)).toContain("map billing-api's endpoints");
  });
});
