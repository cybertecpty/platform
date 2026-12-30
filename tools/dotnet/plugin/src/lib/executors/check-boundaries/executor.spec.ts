import {
  createDependencyGraphFixture,
  createExecutorContextFixture,
  createProjectNodeFixture
} from '@cybertecpty/nx-testing';
import {
  DependencyType,
  logger,
  type ProjectGraph,
  type ProjectGraphProjectNode
} from '@nx/devkit';
import checkBoundariesExecutor from './executor';
import type { CheckBoundariesExecutorOptions } from './schema';

const DOTNET_METADATA = { technologies: ['dotnet', 'C#'] };

const NO_MATCHING_CONSTRAINT_MESSAGE =
  'A project without tags matching at least one constraint cannot depend on any libraries';

const createDotnetNodeFixture = (name: string, tags: string[]): ProjectGraphProjectNode =>
  createProjectNodeFixture({ name, tags, metadata: DOTNET_METADATA });

describe('checkBoundariesExecutor', () => {
  const options: CheckBoundariesExecutorOptions = {};

  const api = createDotnetNodeFixture('checkout-api', ['platform:backend', 'type:api']);
  const services = createDotnetNodeFixture('checkout-services', [
    'platform:backend',
    'type:services'
  ]);
  const infra = createDotnetNodeFixture('checkout-infra', ['platform:backend', 'type:infra']);
  const infraTwo = createDotnetNodeFixture('billing-infra', ['platform:backend', 'type:infra']);

  /** Runs the executor for `projectName` against a graph built from the nodes and references. */
  const runExecutor = (
    projectName: string,
    nodes: ProjectGraphProjectNode[],
    dependencies: [source: string, target: string][] = []
  ) =>
    checkBoundariesExecutor(
      options,
      createExecutorContextFixture(
        { projectName, projectRoot: `libs/${projectName}` },
        { projectGraph: createDependencyGraphFixture(nodes, dependencies) }
      )
    );

  const loggedErrors = (): string[] =>
    vi.mocked(logger.error).mock.calls.map(([message]) => String(message));

  beforeEach(() => {
    vi.spyOn(logger, 'error').mockImplementation(() => undefined);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('when it cannot check', () => {
    it('fails and logs an error when it runs without a project name', async () => {
      const context = createExecutorContextFixture(
        { projectName: 'checkout-api', projectRoot: 'libs/checkout-api' },
        { projectName: undefined }
      );

      await expect(checkBoundariesExecutor(options, context)).resolves.toEqual({ success: false });

      expect(loggedErrors()).toEqual(['Cannot check module boundaries without a project name.']);
    });

    it('fails and logs an error when the project is not in the graph', async () => {
      await expect(runExecutor('checkout-api', [])).resolves.toEqual({ success: false });

      expect(loggedErrors()).toEqual([
        'Project checkout-api is not a .NET project. The check-boundaries executor can only be run on .NET projects.'
      ]);
    });

    it('fails and logs an error when the project is not a .NET project', async () => {
      const typescriptProject = createProjectNodeFixture({
        name: 'checkout-ui',
        tags: ['platform:frontend', 'type:ui']
      });

      await expect(runExecutor('checkout-ui', [typescriptProject])).resolves.toEqual({
        success: false
      });

      expect(loggedErrors()).toEqual([
        'Project checkout-ui is not a .NET project. The check-boundaries executor can only be run on .NET projects.'
      ]);
    });
  });

  describe('when every reference is allowed', () => {
    it('succeeds for a project with no dependencies', async () => {
      await expect(runExecutor('checkout-api', [api])).resolves.toEqual({ success: true });

      expect(logger.error).not.toHaveBeenCalled();
    });

    it('succeeds, without logging, for a reference the matrix permits', async () => {
      await expect(
        runExecutor('checkout-api', [api, services], [['checkout-api', 'checkout-services']])
      ).resolves.toEqual({ success: true });

      expect(logger.error).not.toHaveBeenCalled();
    });
  });

  describe('when a reference is forbidden', () => {
    it('fails and logs the violation with the source and target', async () => {
      await expect(
        runExecutor('checkout-api', [api, infra], [['checkout-api', 'checkout-infra']])
      ).resolves.toEqual({ success: false });

      // The message lists the real matrix's allowed tags, so only its start is pinned here.
      expect(loggedErrors()).toEqual([
        expect.stringMatching(
          /^checkout-api -> checkout-infra: A project tagged with "type:api" can only depend on libs tagged with /
        )
      ]);
    });

    it.each([
      ['billing/checkout', 'billing', true],
      ['billing', 'billing/checkout', false]
    ])('applies the row of its own `domain:` tag: %s on %s', async (from, to, success) => {
      const createLib = (name: string, domain: string) =>
        createDotnetNodeFixture(name, [`domain:${domain}`, 'platform:backend', 'type:utils']);

      await expect(
        runExecutor(
          'source',
          [createLib('source', from), createLib('target', to)],
          [['source', 'target']]
        )
      ).resolves.toEqual({ success });
    });

    it('reports a banned tag', async () => {
      const testing = createDotnetNodeFixture('checkout-tests', [
        'platform:backend',
        'type:testing'
      ]);
      const app = createDotnetNodeFixture('checkout-host', ['platform:backend', 'type:app']);

      await expect(
        runExecutor('checkout-tests', [testing, app], [['checkout-tests', 'checkout-host']])
      ).resolves.toEqual({ success: false });

      expect(loggedErrors()).toEqual([
        'checkout-tests -> checkout-host: A project tagged with "type:testing" can not depend on libs tagged with "type:app"'
      ]);
    });

    it('fails when no constraint applies to the project', async () => {
      const untagged = createDotnetNodeFixture('checkout-api', ['npm:private']);

      await expect(
        runExecutor('checkout-api', [untagged, services], [['checkout-api', 'checkout-services']])
      ).resolves.toEqual({ success: false });

      expect(loggedErrors()).toEqual([
        `checkout-api -> checkout-services: ${NO_MATCHING_CONSTRAINT_MESSAGE}`
      ]);
    });

    it('reports the violations of every bad reference before failing', async () => {
      await expect(
        runExecutor(
          'checkout-api',
          [api, infra, services, infraTwo],
          [
            ['checkout-api', 'checkout-infra'],
            ['checkout-api', 'checkout-services'],
            ['checkout-api', 'billing-infra']
          ]
        )
      ).resolves.toEqual({ success: false });

      const errors = loggedErrors();

      expect(errors).toHaveLength(2);
      expect(errors[0]).toMatch(/^checkout-api -> checkout-infra: /);
      expect(errors[1]).toMatch(/^checkout-api -> billing-infra: /);
    });

    it('ignores the references of other projects', async () => {
      await expect(
        runExecutor(
          'checkout-api',
          [api, services, infra],
          [
            ['checkout-api', 'checkout-services'],
            ['checkout-services', 'checkout-infra']
          ]
        )
      ).resolves.toEqual({ success: true });
    });
  });

  describe('what it skips', () => {
    it('skips a dependency on an external package that has no node', async () => {
      await expect(
        runExecutor(
          'checkout-api',
          [api, services],
          [
            ['checkout-api', 'npm:zod'],
            ['checkout-api', 'checkout-services']
          ]
        )
      ).resolves.toEqual({ success: true });

      expect(logger.error).not.toHaveBeenCalled();
    });

    it('skips a dependency on a project that is not a .NET project', async () => {
      const typescriptProject = createProjectNodeFixture({
        name: 'checkout-client',
        tags: ['platform:frontend', 'type:types']
      });

      await expect(
        runExecutor('checkout-api', [api, typescriptProject], [['checkout-api', 'checkout-client']])
      ).resolves.toEqual({ success: true });

      expect(logger.error).not.toHaveBeenCalled();
    });

    it('skips an implicit dependency, which is not a ProjectReference', async () => {
      const graph: ProjectGraph = {
        ...createDependencyGraphFixture([api, infra]),
        dependencies: {
          'checkout-api': [
            { source: 'checkout-api', target: 'checkout-infra', type: DependencyType.implicit }
          ],
          'checkout-infra': []
        }
      };
      const context = createExecutorContextFixture(
        { projectName: 'checkout-api', projectRoot: 'libs/checkout-api' },
        { projectGraph: graph }
      );

      await expect(checkBoundariesExecutor(options, context)).resolves.toEqual({ success: true });

      expect(logger.error).not.toHaveBeenCalled();
    });
  });
});
