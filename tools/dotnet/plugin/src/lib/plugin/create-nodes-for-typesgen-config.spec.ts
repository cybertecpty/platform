import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import {
  createNodesForTypesgenConfig,
  TYPESGEN_CONFIG_FILE,
  TYPESGEN_TARGET_NAME
} from './create-nodes-for-typesgen-config';

const APP_CSPROJ = 'apps/shop/api/ShopApi.csproj';
const BILLING_CSPROJ = 'libs/billing/api/BillingApi.csproj';
const ORDERS_CSPROJ = 'libs/orders/api/OrdersApi.csproj';
const SHARED_CSPROJ = 'libs/shared/api/utils/ApiUtils.csproj';
const TESTS_CSPROJ = 'libs/billing/api/tests/BillingApi.Tests.csproj';
const PROJECT_FILES = [APP_CSPROJ, BILLING_CSPROJ, ORDERS_CSPROJ, SHARED_CSPROJ, TESTS_CSPROJ];
const TYPES_ROOT = 'libs/billing/types';
const CONFIG_FILE = `${TYPES_ROOT}/typesgen.json`;

describe('createNodesForTypesgenConfig', () => {
  let workspaceRoot: string;

  beforeEach(() => {
    workspaceRoot = mkdtempSync(join(tmpdir(), 'typesgen-'));
    write(`${TYPES_ROOT}/project.json`, { tags: ['domain:billing', 'type:types'] });
    writeDotnetProject(
      APP_CSPROJ,
      'shop-api',
      ['domain:shop', 'type:app'],
      [
        '..\\..\\..\\libs\\billing\\api\\BillingApi.csproj',
        '../../../libs/orders/api/OrdersApi.csproj',
        '../../../libs/shared/api/utils/ApiUtils.csproj'
      ]
    );
    writeDotnetProject(BILLING_CSPROJ, 'billing-api', ['domain:billing', 'type:api']);
    writeDotnetProject(ORDERS_CSPROJ, 'orders-api', ['domain:orders', 'type:api']);
    writeDotnetProject(SHARED_CSPROJ, 'api-utils', ['domain:shared', 'type:utils']);
    writeDotnetProject(
      TESTS_CSPROJ,
      'billing-api-tests',
      ['domain:billing', 'type:testing'],
      ['../BillingApi.csproj']
    );
  });

  afterEach(() => {
    rmSync(workspaceRoot, { recursive: true, force: true });
  });

  function write(path: string, content: object | string) {
    mkdirSync(dirname(join(workspaceRoot, path)), { recursive: true });
    writeFileSync(
      join(workspaceRoot, path),
      typeof content === 'string' ? content : JSON.stringify(content)
    );
  }

  function writeDotnetProject(
    projectFile: string,
    name: string,
    tags: string[],
    references: string[] = []
  ) {
    write(`${dirname(projectFile)}/project.json`, { name, tags });
    write(
      projectFile,
      `<Project>${references.map(path => `<ProjectReference Include="${path}" />`).join('')}</Project>`
    );
  }

  function project(projectFiles = PROJECT_FILES) {
    return createNodesForTypesgenConfig(CONFIG_FILE, projectFiles, workspaceRoot).projects?.[
      TYPES_ROOT
    ];
  }

  it('names the config file and the target', () => {
    expect(TYPESGEN_CONFIG_FILE).toBe('typesgen.json');
    expect(TYPESGEN_TARGET_NAME).toBe('typesgen');
  });

  it("depends on the host app's references in the lib's domain or the shared one", () => {
    expect(project()?.implicitDependencies).toEqual(['billing-api', 'api-utils']);
  });

  it('generates the types from the document of the domain that the host app writes', () => {
    expect(project()?.targets?.[TYPESGEN_TARGET_NAME]).toMatchObject({
      executor: 'nx:run-commands',
      cache: true,
      dependsOn: ['shop-api:build'],
      outputs: ['{projectRoot}/src/lib/generated'],
      options: {
        command:
          'openapi-typescript apps/shop/api/obj/ShopApi_billing.json --output {projectRoot}/src/lib/generated/billing.ts --redocly redocly.yaml'
      }
    });
  });

  it("lists the document and the host app's C# files as inputs", () => {
    expect(project()?.targets?.[TYPESGEN_TARGET_NAME]?.inputs).toEqual(
      expect.arrayContaining([
        { dependentTasksOutputFiles: '**/ShopApi_billing.json' },
        '{workspaceRoot}/apps/shop/api/**/*.cs',
        '{workspaceRoot}/apps/shop/api/*.csproj',
        '{workspaceRoot}/redocly.yaml',
        { externalDependencies: ['openapi-typescript'] }
      ])
    );
  });

  it('reads a reference in single quotes or with another attribute first', () => {
    write(
      APP_CSPROJ,
      `<Project><ProjectReference Condition="'$(A)' != 'b'" Include="../../../libs/billing/api/BillingApi.csproj" /><ProjectReference Include='../../../libs/shared/api/utils/ApiUtils.csproj' /></Project>`
    );

    expect(project()?.implicitDependencies).toEqual(['billing-api', 'api-utils']);
  });

  it('ignores a project reference that is commented out', () => {
    write(
      APP_CSPROJ,
      '<Project><!-- <ProjectReference Include="../../../libs/billing/api/BillingApi.csproj" /> --></Project>'
    );

    expect(project()?.implicitDependencies).toBeUndefined();
  });

  it('gives a target that fails, and no dependencies, when no app hosts the domain', () => {
    const result = project(PROJECT_FILES.filter(file => file !== APP_CSPROJ));

    expect(result?.implicitDependencies).toBeUndefined();
    expect(result?.targets?.[TYPESGEN_TARGET_NAME]).toMatchObject({
      cache: false,
      options: {
        command:
          'echo typesgen needs one app that references a billing API library, found none && exit 1'
      }
    });
  });

  it('gives a target that fails when several apps host the domain', () => {
    writeDotnetProject(
      'apps/admin/api/AdminApi.csproj',
      'admin-api',
      ['type:app'],
      ['../../../libs/billing/api/BillingApi.csproj']
    );

    expect(
      project([...PROJECT_FILES, 'apps/admin/api/AdminApi.csproj'])?.targets?.[TYPESGEN_TARGET_NAME]
        ?.options.command
    ).toBe(
      'echo typesgen needs one app that references a billing API library, found shop-api admin-api && exit 1'
    );
  });

  it('does not count an app that references only a non-API library of the domain', () => {
    writeDotnetProject('libs/billing/services/BillingServices.csproj', 'billing-services', [
      'domain:billing',
      'type:services'
    ]);
    writeDotnetProject(
      'apps/worker/BillingWorker.csproj',
      'billing-worker',
      ['type:app'],
      ['../../libs/billing/services/BillingServices.csproj']
    );

    expect(
      project([
        ...PROJECT_FILES,
        'libs/billing/services/BillingServices.csproj',
        'apps/worker/BillingWorker.csproj'
      ])?.implicitDependencies
    ).toEqual(['billing-api', 'api-utils']);
  });

  it('marks the lib affected by any project change while the target fails', () => {
    expect(
      project(PROJECT_FILES.filter(file => file !== APP_CSPROJ))?.targets?.[TYPESGEN_TARGET_NAME]
        ?.inputs
    ).toEqual(['{workspaceRoot}/**/*.{csproj,fsproj,vbproj}', '{workspaceRoot}/**/project.json']);
  });

  it('reads a list of projects in one reference, after a condition holding >', () => {
    write(
      APP_CSPROJ,
      '<Project><ProjectReference Condition="$(A) > 1" Include="../../../libs/billing/api/BillingApi.csproj; ../../../libs/shared/api/utils/ApiUtils.csproj" /></Project>'
    );

    expect(project()?.implicitDependencies).toEqual(['billing-api', 'api-utils']);
  });

  it('takes the source and project file inputs from the language of the host app', () => {
    writeDotnetProject(
      'apps/fs/FsApi.fsproj',
      'fs-api',
      ['type:app'],
      ['../../libs/billing/api/BillingApi.csproj']
    );

    expect(
      project([BILLING_CSPROJ, 'apps/fs/FsApi.fsproj'])?.targets?.[TYPESGEN_TARGET_NAME]?.inputs
    ).toEqual(
      expect.arrayContaining([
        '{workspaceRoot}/apps/fs/**/*.fs',
        '{workspaceRoot}/apps/fs/*.fsproj'
      ])
    );
  });

  it('fails for a lib without a domain tag', () => {
    write(`${TYPES_ROOT}/project.json`, { tags: ['type:types'] });

    expect(() => project()).toThrow(
      `${CONFIG_FILE}: the project needs a domain: tag in its project.json`
    );
  });
});
