/**
 * A minimal `dep-constraints-const.mts` for generator specs that add a library to a domain: the
 * `domain:shared` row and nothing else, so any other domain is new.
 */
export const DEP_CONSTRAINTS_SOURCE_FIXTURE = `export const DEP_CONSTRAINTS = [
  { sourceTag: 'domain:shared', onlyDependOnLibsWithTags: ['domain:shared'] }
];
`;
