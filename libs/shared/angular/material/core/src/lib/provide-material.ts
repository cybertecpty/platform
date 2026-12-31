import type { EnvironmentProviders } from '@angular/core';
import { makeEnvironmentProviders } from '@angular/core';
import { mapFeaturesToProviders } from '@cybertecpty/angular-utils';
import type { MaterialFeature } from './material-feature';

export function provideMaterial(...features: MaterialFeature[]): EnvironmentProviders {
  return makeEnvironmentProviders([...mapFeaturesToProviders(...features)]);
}
