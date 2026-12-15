import { z } from 'zod/mini';

/** `author` value written to a release manifest when no author could be resolved. */
export const UNKNOWN_RELEASE_AUTHOR = 'Unknown';

const nonEmptyString = z.string().check(z.minLength(1));

/**
 * Contents of a `release-manifest.json` — the release metadata the
 * `@cybertecpty/release-plugin:release-manifest` generator writes for a project.
 * Keys are serialized in alphabetical order.
 */
export const ReleaseManifest = z.readonly(
  z.object({
    /**
     * Release author. Defaults to `<git user name> (<git user email>)` (the email
     * is dropped when it is not configured) or 'Unknown' when no name could be
     * resolved and none was supplied. Parsing a manifest that lacks `author`
     * (written before the key was always present) also yields 'Unknown'.
     */
    author: z._default(nonEmptyString, UNKNOWN_RELEASE_AUTHOR),
    /** Name of the workspace project the release is for. */
    project: nonEmptyString,
    /**
     * The commit the release was built from, verbatim as passed to the generator
     * (usually a short hash). Not the commit this manifest itself is committed
     * in — that commit only adds release metadata, never application code, so
     * this is the meaningful "what commit is this running" value.
     */
    sourceCommit: nonEmptyString,
    /** Release timestamp as an ISO 8601 UTC string, e.g. `2026-04-22T15:30:00.000Z`. */
    releaseDate: z.iso.datetime(),
    /** The released semantic version, verbatim as passed to the generator. */
    version: nonEmptyString
  })
);

export type ReleaseManifest = z.infer<typeof ReleaseManifest>;
