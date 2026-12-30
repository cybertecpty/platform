import type { DependencyConstraint, SingleSourceTagConstraint } from '@cybertecpty/nx-types';
import { logger, type Tree } from '@nx/devkit';
import { ensureTypescript } from '@nx/js/internal';
import type { ArrayLiteralExpression, CallExpression, Expression, Node } from 'typescript';
import { isSingleSrcTagConstraint } from './dep-constraints';
import { domainFamilyRows } from './dep-constraints-const.mjs';
import { domainTag, splitDomainPath } from './project-domains';

export const DEP_CONSTRAINTS_PATH = 'tools/nx/utils/src/lib/dep-constraints-const.mts';

/** A `...domainFamilyRows(...)` element of the `DEP_CONSTRAINTS` array. */
interface FamilyCall {
  args: string[];
  /** Where the element ends in the source. */
  elementEnd: number;
  /** Where the last argument ends in the source. */
  lastArgEnd: number;
}

interface ParsedConstraints {
  calls: FamilyCall[];
  /** The `domain:` rows, both written by hand and built by the calls. */
  rows: DependencyConstraint[];
  /** Where a new element goes when there are no calls. */
  arrayEnd: number;
  isArrayEmpty: boolean;
}

/** The TypeScript module, loaded on first use the way `@nx/*` generators load it. */
let tsModule: ReturnType<typeof ensureTypescript> | undefined;

/**
 * Makes sure `domain` has a boundary row in `DEP_CONSTRAINTS`, adding it if it is missing. A tag
 * with no row has no limits, and nothing reports that.
 *
 * A new domain gets a `domainFamilyRows` call. A new subdomain is added to its domain's call, with
 * every level above it that has no row yet. The rows are read from, and written to, `tree`.
 *
 * @example
 * addMissingDomainRow(tree, 'billing'); // adds `...domainFamilyRows('billing')`
 * addMissingDomainRow(tree, 'billing/checkout'); // that call becomes ('billing', 'checkout')
 *
 * @param domain - The domain path, with `/` between levels.
 * @throws when the rows cannot be read, for a subdomain of `shared` or of a domain with a
 * hand-written row at or above the missing level, or when an existing row does not allow a domain
 * above `domain`.
 */
export function addMissingDomainRow(tree: Tree, domain: string): void {
  const levels = listDomainLevels(domain);
  const [root] = levels;
  const source = tree.read(DEP_CONSTRAINTS_PATH, 'utf-8');

  if (source === null) {
    throw new Error(`${DEP_CONSTRAINTS_PATH} was not found.`);
  }

  const { arrayEnd, calls, isArrayEmpty, rows } = parseConstraints(source);
  const row = findDomainRow(rows, domain);

  if (row) {
    assertRowAllowsAncestors(row, levels);
    return;
  }

  // A subdomain's path below the top domain: `billing/checkout/express` gives `checkout/express`.
  const belowRoot = (level: string) => level.slice(root.length + 1);

  // `shared` is divided with groups, not subdomains.
  if (root === 'shared' && levels.length > 1) {
    throw new Error(
      `The \`shared\` domain has no subdomains. Use \`--domain=shared --group=${belowRoot(domain)}\` instead.`
    );
  }

  const call = calls.find(({ args }) => args[0] === root);
  // The levels the call already lists, the top domain among them.
  const listed = call ? [root, ...call.args.slice(1).map(sub => `${root}/${sub}`)] : [];
  const handWritten = levels.find(level => !listed.includes(level) && findDomainRow(rows, level));

  // A call cannot list a level below one it leaves out, and listing it would double its row.
  if (handWritten) {
    throw new Error(
      `Replace the hand-written \`${domainTag(handWritten)}\` row in ${DEP_CONSTRAINTS_PATH} with \`domainFamilyRows('${root}', ...)\`, then run this again.`
    );
  }

  // `domainFamilyRows` needs every level listed, so add each one it does not have yet.
  const missing = levels
    .slice(1)
    .filter(level => !listed.includes(level))
    .map(level => quote(belowRoot(level)));

  if (call) {
    writeInserted(tree, source, call.lastArgEnd, `, ${missing.join(', ')}`);
    logger.info(
      `Added ${missing.join(', ')} to \`domainFamilyRows('${root}', ...)\` in ${DEP_CONSTRAINTS_PATH}.`
    );
    return;
  }

  const element = `...domainFamilyRows(${[quote(root), ...missing].join(', ')})`;
  // After the last call, so the domain rows stay together.
  const position = calls.at(-1)?.elementEnd ?? arrayEnd;

  writeInserted(tree, source, position, `${isArrayEmpty ? '' : ','}\n  ${element}`);
  logger.info(`Added \`${element}\` to ${DEP_CONSTRAINTS_PATH}.`);
}

/**
 * Throws when a domain's row does not allow one of the domains above it.
 *
 * @param row - The domain's row.
 * @param levels - The domain's levels, from `listDomainLevels`.
 */
function assertRowAllowsAncestors(row: SingleSourceTagConstraint, levels: string[]): void {
  const domain = levels[levels.length - 1];
  // Every level except the last one, which is the domain itself.
  const refused = levels
    .slice(0, -1)
    .map(domainTag)
    .find(tag => !row.onlyDependOnLibsWithTags?.includes(tag));

  if (refused) {
    throw new Error(
      `The \`${row.sourceTag}\` row does not allow \`${refused}\`. If it is for \`${domain}\`, list that with \`domainFamilyRows\`, using \`/\` between levels.`
    );
  }
}

/** The row that limits what a domain's libraries may depend on, if there is one. */
function findDomainRow(
  constraints: ReadonlyArray<DependencyConstraint>,
  domain: string
): SingleSourceTagConstraint | undefined {
  const tag = domainTag(domain);

  return constraints.filter(isSingleSrcTagConstraint).find(row => row.sourceTag === tag);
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
 * Reads the `domain:` rows out of the source of the constraints file, without running it: the
 * hand-written rows with literal tags, and the `domainFamilyRows` calls.
 */
function parseConstraints(source: string): ParsedConstraints {
  const ts = (tsModule ??= ensureTypescript());
  const sourceFile = ts.createSourceFile(
    DEP_CONSTRAINTS_PATH,
    source,
    ts.ScriptTarget.Latest,
    true
  );

  const array = sourceFile.statements
    .filter(node => ts.isVariableStatement(node))
    .flatMap(statement => [...statement.declarationList.declarations])
    .find(declaration => declaration.name.getText() === 'DEP_CONSTRAINTS')?.initializer;

  if (!array || !ts.isArrayLiteralExpression(array)) {
    throw new Error(`No \`DEP_CONSTRAINTS\` array was found in ${DEP_CONSTRAINTS_PATH}.`);
  }

  const calls = findFamilyCalls(array);

  return {
    arrayEnd: array.elements.at(-1)?.end ?? array.elements.pos,
    calls,
    isArrayEmpty: array.elements.length === 0,
    rows: [
      ...findLiteralRows(array),
      ...calls.flatMap(({ args: [domain, ...subdomains] }) =>
        domainFamilyRows(domain, ...subdomains)
      )
    ]
  };

  function findFamilyCalls({ elements }: ArrayLiteralExpression): FamilyCall[] {
    return elements.flatMap(element => {
      if (!ts.isSpreadElement(element) || !isFamilyCall(element.expression)) {
        return [];
      }

      const callArgs = [...element.expression.arguments];
      const args = callArgs.map(readString).filter(arg => arg !== undefined);

      if (args.length === 0 || args.length !== callArgs.length) {
        throw new Error(
          `\`${element.getText()}\` in ${DEP_CONSTRAINTS_PATH} must list only string literals.`
        );
      }

      return [{ args, elementEnd: element.end, lastArgEnd: callArgs[callArgs.length - 1].end }];
    });
  }

  /** The rows written as object literals with a literal `sourceTag`. */
  function findLiteralRows({ elements }: ArrayLiteralExpression): DependencyConstraint[] {
    return elements.flatMap(element => {
      if (!ts.isObjectLiteralExpression(element)) {
        return [];
      }

      const properties = new Map(
        element.properties
          .filter(property => ts.isPropertyAssignment(property))
          .map(property => [property.name.getText(), property.initializer])
      );
      const sourceTag = readString(properties.get('sourceTag'));
      const allowed = properties.get('onlyDependOnLibsWithTags');

      if (sourceTag === undefined) {
        return [];
      }

      return [
        {
          sourceTag,
          onlyDependOnLibsWithTags:
            allowed && ts.isArrayLiteralExpression(allowed)
              ? allowed.elements.map(readString).filter(tag => tag !== undefined)
              : []
        }
      ];
    });
  }

  function isFamilyCall(expression: Expression): expression is CallExpression {
    return (
      ts.isCallExpression(expression) && expression.expression.getText() === 'domainFamilyRows'
    );
  }

  function readString(node: Node | undefined): string | undefined {
    return node && ts.isStringLiteralLike(node) ? node.text : undefined;
  }
}

function quote(value: string): string {
  return `'${value}'`;
}

/** Writes the constraints file with `text` inserted at `position` of `source`. */
function writeInserted(tree: Tree, source: string, position: number, text: string): void {
  tree.write(DEP_CONSTRAINTS_PATH, source.slice(0, position) + text + source.slice(position));
}
