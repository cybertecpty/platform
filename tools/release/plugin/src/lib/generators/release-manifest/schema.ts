export interface ReleaseManifestGeneratorOptions {
  /**
   * Release author. Defaults to `<git user name> (<git user email>)` (the email
   * is dropped when it is not configured) or 'Unknown' when no name could be
   * resolved and none was supplied.
   */
  author?: string;
  /**
   * Output directory for the manifest, relative to the project root. Defaults to
   * the project root itself.
   */
  dirPath?: string;
  /** The workspace project to generate the manifest for. */
  project: string;
  /**
   * Release timestamp. Any value `Date` can parse is accepted and normalized to
   * an ISO 8601 UTC string. Defaults to the current date and time.
   */
  releaseDate?: string;
  /** Skip formatting files. */
  skipFormat?: boolean;
  /**
   * The commit the released code was built from. Written to the manifest
   * verbatim; a short hash is recommended.
   */
  sourceCommit: string;
  /** Semantic version written to the manifest as `version`. */
  version: string;
}
