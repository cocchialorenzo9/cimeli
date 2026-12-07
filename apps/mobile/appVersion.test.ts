import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { listTags, pickNearestRelease, resolveAppVersion } from './appVersion';

const tags = (...lines: string[]) => lines.join('\n') + '\n';

describe('resolveAppVersion', () => {
  const warn = jest.fn();
  beforeEach(() => warn.mockClear());

  it('uses APP_VERSION when set and valid, without warning', () => {
    expect(resolveAppVersion({ APP_VERSION: '2.0.1' }, () => tags('tag v1.0.0'), warn)).toBe('2.0.1');
    expect(warn).not.toHaveBeenCalled();
  });
  it('throws when APP_VERSION is invalid', () => {
    expect(() => resolveAppVersion({ APP_VERSION: 'v2.0' }, () => null, warn)).toThrow(/X\.Y\.Z/);
    expect(() => resolveAppVersion({ APP_VERSION: '' }, () => null, warn)).toThrow(/X\.Y\.Z/);
  });
  it('picks the highest annotated release tag numerically', () => {
    expect(resolveAppVersion({}, () => tags('tag v1.4.2', 'tag v1.10.0', 'tag v1.9.9'), warn)).toBe('1.10.0');
    expect(warn).not.toHaveBeenCalled();
  });
  it('ignores pre-release, lightweight and malformed tags', () => {
    const raw = tags('tag v1.4.0', 'tag v1.5.0-rc1', 'commit v9.9.9', 'tag v1.2', 'tag foo');
    expect(resolveAppVersion({}, () => raw, warn)).toBe('1.4.0');
  });
  it('maps v0.0.0 to 0.0.1 with a warning', () => {
    expect(resolveAppVersion({}, () => tags('tag v0.0.0'), warn)).toBe('0.0.1');
    expect(warn).toHaveBeenCalledTimes(1);
  });
  it('uses 0.0.1 with one warning when there is no tag', () => {
    expect(resolveAppVersion({}, () => '', warn)).toBe('0.0.1');
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn.mock.calls[0][0]).toMatch(/no release tag/);
  });
  it('uses 0.0.1 with one warning when git fails', () => {
    expect(resolveAppVersion({}, () => null, warn)).toBe('0.0.1');
    expect(resolveAppVersion({}, () => { throw new Error('x'); }, warn)).toBe('0.0.1');
    expect(warn).toHaveBeenCalledTimes(2);
    expect(warn.mock.calls[0][0]).toMatch(/git unavailable/);
  });
});

describe('pickNearestRelease', () => {
  it('returns null for empty output', () => {
    expect(pickNearestRelease('')).toBeNull();
  });
});

let hasGit = true;
try {
  execFileSync('git', ['--version'], { stdio: 'ignore' });
} catch {
  hasGit = false;
}

(hasGit ? describe : describe.skip)('listTags with real git', () => {
  let dir: string;
  const git = (...args: string[]) =>
    execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', '-c', 'commit.gpgsign=false', '-c', 'tag.gpgsign=false', ...args], {
      cwd: dir,
      stdio: 'ignore',
    });
  beforeEach(() => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), 'appversion-'));
    git('init', '-q');
  });
  afterEach(() => fs.rmSync(dir, { recursive: true, force: true }));

  it('resolves the closest annotated release, ignoring rc and lightweight tags', () => {
    git('commit', '-q', '--allow-empty', '-m', 'one');
    git('tag', '-a', 'v1.4.0', '-m', 'v1.4.0');
    git('commit', '-q', '--allow-empty', '-m', 'two');
    git('tag', '-a', 'v1.5.0-rc1', '-m', 'rc');
    git('tag', 'v9.9.9');
    expect(resolveAppVersion({}, () => listTags(dir), jest.fn())).toBe('1.4.0');
  });
  it('gives 0.0.1 in a repo without tags', () => {
    git('commit', '-q', '--allow-empty', '-m', 'one');
    const warn = jest.fn();
    expect(resolveAppVersion({}, () => listTags(dir), warn)).toBe('0.0.1');
    expect(warn).toHaveBeenCalledTimes(1);
  });
});
