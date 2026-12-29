import type {
  ComboSourceTagConstraint,
  DependencyConstraint,
  SingleSourceTagConstraint
} from '@cybertecpty/nx-types';
import type { ProjectGraphProjectNode } from '@nx/devkit';
import { DEP_CONSTRAINTS } from './dep-constraints-const.mjs';
import { domainPathToName, domainTag, splitDomainPath } from './project-domains';
import { hasProjectTag } from './project-tags';

/**
 * Makes sure a subdomain has boundary rules before a library is generated in it.
 *
 * Each row in the constraints says which tags a library with `sourceTag` may depend on. A tag with
 * no row has no limits, and nothing reports that. A subdomain passes when:
 *
 * 1. it has a row for its own tag, and
 * 2. that row allows every domain above it (dependencies run from child to parent).
 *
 * A domain without subdomains is not checked.
 *
 * @example
 * // With the rows of `domainFamilyRows('billing', 'checkout')`:
 * assertSubdomainHasConstraint('billing'); // passes: not a subdomain
 * assertSubdomainHasConstraint('billing/checkout'); // passes: has a row that allows `billing`
 * assertSubdomainHasConstraint('billing/invoices'); // throws: no row
 *
 * @param domain - The domain path, with `/` between levels.
 * @param constraints - The rows to check against.
 * @throws when `domain` is a subdomain with no row, or its row does not allow a domain above it.
 */
export function assertSubdomainHasConstraint(
  domain: string,
  constraints: ReadonlyArray<DependencyConstraint> = DEP_CONSTRAINTS
): void {
  const levels = listDomainLevels(domain);

  // One level means there is no subdomain.
  if (levels.length === 1) {
    return;
  }

  const row = findDomainRow(constraints, domain);

  if (!row) {
    throw new Error(missingRowMessage(levels, constraints));
  }

  // A row exists, but it may be too strict, or belong to another domain with the same tag.
  assertRowAllowsAncestors(row, levels);
}

/**
 * Reports each pattern in `bannedTags` that matches one of the target's tags.
 *
 * @param sourceTagLabel - The broken constraint's source tag, as it appears in the message.
 * @param targetTags - The tags of the project being depended on.
 * @param bannedTags - Tag patterns the source must not depend on.
 * @returns One message per banned pattern that the target matches.
 */
export function checkBannedTagsViolations(
  sourceTagLabel: string,
  targetTags: readonly string[],
  bannedTags: readonly string[]
): string[] {
  const violations: string[] = [];

  for (const bannedTag of bannedTags) {
    if (hasProjectTag(targetTags, bannedTag)) {
      violations.push(
        `A project tagged with "${sourceTagLabel}" can not depend on libs tagged with "${bannedTag}"`
      );
    }
  }

  return violations;
}

/**
 * Checks one dependency, from `source` to `target`, against the dependency constraints.
 *
 * Every constraint whose source tags the source project has applies. The target must have at
 * least one of the constraint's `onlyDependOnLibsWithTags` and none of its
 * `notDependOnLibsWithTags`. A source that no constraint applies to is itself a violation, as it
 * is for `@nx/enforce-module-boundaries`.
 *
 * @returns One message per broken rule, each starting with `source -> target:` so it names the
 * dependency it is about, or an empty array if the dependency is allowed.
 */
export function checkDepConstraints(
  source: ProjectGraphProjectNode,
  target: ProjectGraphProjectNode,
  constraints: ReadonlyArray<DependencyConstraint>
): string[] {
  const srcTags = source.data.tags ?? [];
  const targetTags = target.data.tags ?? [];

  const violations: string[] = [];
  let sourceMatchedAConstraint = false;

  for (const constraint of constraints) {
    if (!srcTagsMatchConstraint(srcTags, constraint)) {
      continue;
    }

    sourceMatchedAConstraint = true;

    const sourceTagLabel = getSourceTagLabel(constraint);

    if (constraint.onlyDependOnLibsWithTags) {
      violations.push(
        ...checkExpectedTagsViolations(
          sourceTagLabel,
          targetTags,
          constraint.onlyDependOnLibsWithTags
        )
      );
    }

    if (constraint.notDependOnLibsWithTags) {
      violations.push(
        ...checkBannedTagsViolations(sourceTagLabel, targetTags, constraint.notDependOnLibsWithTags)
      );
    }
  }

  if (!sourceMatchedAConstraint) {
    violations.push(
      'A project without tags matching at least one constraint cannot depend on any libraries'
    );
  }

  return violations.map(violation => `${source.name} -> ${target.name}: ${violation}`);
}

/**
 * Checks that the target has at least one of the expected tag patterns.
 *
 * An empty `expectedTags` means the source may depend on no tagged project at all, so a target
 * that has any tags is a violation.
 *
 * @param sourceTagLabel - The broken constraint's source tag, as it appears in the message.
 * @param targetTags - The tags of the project being depended on.
 * @param expectedTags - Tag patterns of which the target must match at least one.
 * @returns A single message if the target matches none of them, otherwise an empty array.
 */
export function checkExpectedTagsViolations(
  sourceTagLabel: string,
  targetTags: readonly string[],
  expectedTags: readonly string[]
): string[] {
  if (expectedTags.length === 0) {
    return targetTags.length > 0
      ? [`A project tagged with "${sourceTagLabel}" cannot depend on any libs with tags`]
      : [];
  }

  if (expectedTags.some(expectedTag => hasProjectTag(targetTags, expectedTag))) {
    return [];
  }

  return [
    `A project tagged with "${sourceTagLabel}" can only depend on libs tagged with ${stringifyTags(expectedTags)}`
  ];
}

/**
 * Whether `constraint` applies to projects that have all of several source tags (`allSourceTags`),
 * as opposed to one source tag.
 */
export function isComboSrcTagConstraint(
  constraint: DependencyConstraint
): constraint is ComboSourceTagConstraint {
  return 'allSourceTags' in constraint;
}

/**
 * Whether `constraint` applies to projects that have one source tag (`sourceTag`), as opposed to
 * several (`allSourceTags`).
 */
export function isSingleSrcTagConstraint(
  constraint: DependencyConstraint
): constraint is SingleSourceTagConstraint {
  return 'sourceTag' in constraint;
}

/**
 * Throws when a subdomain's row does not allow one of the domains above it.
 *
 * @param row - The subdomain's row.
 * @param levels - The subdomain's levels, from `listDomainLevels`.
 */
function assertRowAllowsAncestors(row: SingleSourceTagConstraint, levels: string[]): void {
  const domain = levels[levels.length - 1];
  // Every level except the last one, which is the subdomain itself.
  const refused = levels
    .slice(0, -1)
    .map(toDomainTag)
    .find(tag => !row.onlyDependOnLibsWithTags?.includes(tag));

  if (refused) {
    throw new Error(
      `The \`${row.sourceTag}\` row does not allow \`${refused}\`. If it is for \`${domain}\`, list that with \`domainFamilyRows\`, using \`/\` between levels. If it belongs to another domain, choose another subdomain name.`
    );
  }
}

/** The row that limits what a domain's libraries may depend on, if there is one. */
function findDomainRow(
  constraints: ReadonlyArray<DependencyConstraint>,
  domain: string
): SingleSourceTagConstraint | undefined {
  const tag = toDomainTag(domain);

  return constraints.filter(isSingleSrcTagConstraint).find(row => row.sourceTag === tag);
}

/**
 * The source tag(s) of a constraint as they appear in a message. A combo constraint lists all of
 * its tags, joined so that they read `"a" and "b"` once the caller wraps the label in quotes.
 */
function getSourceTagLabel(constraint: DependencyConstraint): string {
  return isComboSrcTagConstraint(constraint)
    ? constraint.allSourceTags.join('" and "')
    : constraint.sourceTag;
}

/**
 * Lists a domain path level by level, from the top domain down to the domain itself.
 *
 * @example
 * listDomainLevels('billing/checkout/express');
 * // ['billing', 'billing/checkout', 'billing/checkout/express']
 */
function listDomainLevels(domain: string): string[] {
  const segments = splitDomainPath(domain);

  return segments.map((_, level) => segments.slice(0, level + 1).join('/'));
}

/**
 * What to tell someone whose subdomain has no row.
 *
 * @param levels - The subdomain's levels, from `listDomainLevels`.
 * @param constraints - The existing rows.
 */
function missingRowMessage(
  levels: string[],
  constraints: ReadonlyArray<DependencyConstraint>
): string {
  const [root, ...subdomainLevels] = levels;
  const domain = levels[levels.length - 1];
  // A subdomain's path below the top domain: `billing/checkout/express` gives `checkout/express`.
  const belowRoot = (level: string) => level.slice(root.length + 1);

  // `shared` is divided with groups, not subdomains.
  if (root === 'shared') {
    return `The \`shared\` domain has no subdomains. Use \`--domain=shared --group=${belowRoot(domain)}\` instead.`;
  }

  // `domainFamilyRows` needs every level listed, so name each one that has no row yet.
  const missing = subdomainLevels
    .filter(level => !findDomainRow(constraints, level))
    .map(level => `'${belowRoot(level)}'`)
    .join(', ');

  // Extend the top domain's rows if it has any, or else add a new call.
  const fix = findDomainRow(constraints, root)
    ? `Add ${missing} to the \`domainFamilyRows('${root}', ...)\` call in DEP_CONSTRAINTS, replacing a hand-written \`${toDomainTag(root)}\` row with that call,`
    : `Add \`...domainFamilyRows('${root}', ${missing})\` to DEP_CONSTRAINTS`;

  return `The subdomain \`${domain}\` has no \`${toDomainTag(domain)}\` boundary row. ${fix} in tools/nx/utils/src/lib/dep-constraints-const.mts.`;
}

/**
 * Whether the source project's tags satisfy a constraint's source tags: the single source tag for
 * a plain constraint, or every one of `allSourceTags` for a combo constraint. Tag patterns follow
 * `hasProjectTag`, so wildcards are allowed.
 */
function srcTagsMatchConstraint(
  srcTags: readonly string[],
  constraint: DependencyConstraint
): boolean {
  return isComboSrcTagConstraint(constraint)
    ? constraint.allSourceTags.every(tag => hasProjectTag(srcTags, tag))
    : hasProjectTag(srcTags, constraint.sourceTag);
}

/**
 * Quotes each tag and joins them with commas, such as `"type:api", "type:utils"`, for use in a
 * violation message.
 */
function stringifyTags(tags: readonly string[]): string {
  return tags.map(tag => `"${tag}"`).join(', ');
}

/**
 * The tag of a domain path. The `/` becomes a hyphen, so `billing/checkout` and a domain named
 * `billing-checkout` both give `domain:billing-checkout`.
 */
function toDomainTag(domain: string): string {
  return domainTag(domainPathToName(domain));
}
