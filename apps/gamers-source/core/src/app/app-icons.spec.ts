import { appIcons } from './app-icons';

describe('appIcons', () => {
  it('holds the markup of each icon', () => {
    expect(appIcons.home).toMatch(/^<svg/);
  });
});
