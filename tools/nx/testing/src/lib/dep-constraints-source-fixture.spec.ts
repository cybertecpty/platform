import { DEP_CONSTRAINTS_SOURCE_FIXTURE } from './dep-constraints-source-fixture';

describe('DEP_CONSTRAINTS_SOURCE_FIXTURE', () => {
  it('declares the `DEP_CONSTRAINTS` array with only the `domain:shared` row', () => {
    expect(DEP_CONSTRAINTS_SOURCE_FIXTURE).toContain('export const DEP_CONSTRAINTS = [');
    expect(DEP_CONSTRAINTS_SOURCE_FIXTURE.match(/sourceTag/g)).toHaveLength(1);
    expect(DEP_CONSTRAINTS_SOURCE_FIXTURE).toContain("sourceTag: 'domain:shared'");
  });
});
