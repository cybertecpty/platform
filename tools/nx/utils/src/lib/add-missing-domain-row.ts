import { logger, readJson, writeJson, type Tree } from '@nx/devkit';
import { domainTag, listDomainLevels } from './project-domains';

/** The product domains, each with its subdomains. `DEP_CONSTRAINTS` builds their rows from it. */
export const DOMAIN_FAMILIES_PATH = 'tools/nx/utils/src/lib/domain-families.json';

/**
 * Makes sure `domain` has a boundary row, by listing it in `domain-families.json` if it is
 * missing. A tag with no row has no limits, and nothing reports that.
 *
 * A new subdomain is listed with every level above it that is not there yet. `shared` has its row
 * in `DEP_CONSTRAINTS` itself. The file is read from, and written to, `tree`.
 *
 * @example
 * addMissingDomainRow(tree, 'billing'); // adds `"billing": []` to `domains`
 * addMissingDomainRow(tree, 'billing/checkout'); // that entry becomes `["checkout"]`
 *
 * @param domain - The domain path, with `/` between levels.
 * @throws when the file is not found, or for a subdomain of `shared`.
 */
export function addMissingDomainRow(tree: Tree, domain: string): void {
  const levels = listDomainLevels(domain);
  const [root] = levels;
  // A subdomain's path below the top domain: `billing/checkout/express` gives `checkout/express`.
  const belowRoot = (level: string) => level.slice(root.length + 1);

  // `shared` is divided with groups, not subdomains.
  if (root === 'shared') {
    if (levels.length > 1) {
      throw new Error(
        `The \`shared\` domain has no subdomains. Use \`--domain=shared --group=${belowRoot(domain)}\` instead.`
      );
    }

    return;
  }

  if (!tree.exists(DOMAIN_FAMILIES_PATH)) {
    throw new Error(`${DOMAIN_FAMILIES_PATH} was not found.`);
  }

  const file = readJson<{ domains: Record<string, string[]> }>(tree, DOMAIN_FAMILIES_PATH);
  const listed = Object.hasOwn(file.domains, root) ? file.domains[root] : undefined;
  const missing = levels.slice(1).filter(level => !listed?.includes(belowRoot(level)));

  if (listed && missing.length === 0) {
    return;
  }

  writeJson(tree, DOMAIN_FAMILIES_PATH, {
    ...file,
    domains: { ...file.domains, [root]: [...(listed ?? []), ...missing.map(belowRoot)] }
  });

  const added = (listed ? missing : levels).map(level => `\`${domainTag(level)}\``);
  logger.info(`Added ${added.join(', ')} to ${DOMAIN_FAMILIES_PATH}.`);
}
