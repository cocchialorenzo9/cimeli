import { resolveAppVersion } from './appVersion';

describe('resolveAppVersion', () => {
  it('uses APP_VERSION when set and valid', () => {
    expect(resolveAppVersion({ APP_VERSION: '2.0.1' }, () => 'v1.0.0')).toBe('2.0.1');
  });
  it('throws when APP_VERSION is invalid', () => {
    expect(() => resolveAppVersion({ APP_VERSION: 'v2.0' }, () => null)).toThrow(/X\.Y\.Z/);
    expect(() => resolveAppVersion({ APP_VERSION: '' }, () => null)).toThrow(/X\.Y\.Z/);
  });
  it('falls back to the nearest tag', () => {
    expect(resolveAppVersion({}, () => 'v1.4.2\n')).toBe('1.4.2');
  });
  it('maps tag v0.0.0 to 0.0.1', () => {
    expect(resolveAppVersion({}, () => 'v0.0.0')).toBe('0.0.1');
  });
  it('uses 0.0.1 when there is no tag or git fails', () => {
    expect(resolveAppVersion({}, () => null)).toBe('0.0.1');
    expect(resolveAppVersion({}, () => '')).toBe('0.0.1');
    expect(
      resolveAppVersion({}, () => {
        throw new Error('not a git repository');
      }),
    ).toBe('0.0.1');
  });
  it('uses 0.0.1 for a malformed tag', () => {
    expect(resolveAppVersion({}, () => 'v1.2.3-rc1')).toBe('0.0.1');
    expect(resolveAppVersion({}, () => 'v1.2')).toBe('0.0.1');
  });
});
