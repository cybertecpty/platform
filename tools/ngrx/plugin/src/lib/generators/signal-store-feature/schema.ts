import type { SetRequired } from 'type-fest';

export type NormalizedSignalStoreFeatureGeneratorOptions = SetRequired<
  SignalStoreFeatureGeneratorOptions,
  'directory' | 'export'
>;

export interface SignalStoreFeatureGeneratorOptions {
  /**
   * A directory where the Signal Store Feature is placed, relative to the 'lib' folder of the project's source root. If not provided, the Signal Store Feature will be placed directly in the 'lib' folder.
   */
  readonly directory?: string;
  /**
   * Whether to export the generated file as part of the public API of the project.
   */
  readonly export?: boolean;
  /**
   * Name of the Signal Store Feature.
   */
  readonly name: string;
  /**
   * The name of the project in which to place the Signal Store Feature.  Valid for app, core, data-access, feature, ui and utils projects.
   */
  readonly project: string;
  /**
   * Skip formatting files.
   */
  readonly skipFormat?: boolean;
}
