import path from 'node:path';

import { describe, expect, it } from 'vitest';

import { resolveOptions } from '../src/config.js';
import { getGitSignals } from '../src/git.js';
import { buildScanContext } from '../src/project.js';
import { copyFixture, initFixtureGitRepo } from './helpers.js';

describe('git signals', () => {
  it('collects first-add and unchanged-since-add metadata', async () => {
    const repoDir = await copyFixture('mixed-repo-template');
    await initFixtureGitRepo(repoDir);
    const context = await buildScanContext(resolveOptions({ rootDir: repoDir }));
    const recentPath = path.join(repoDir, 'src/recent-unused.ts').replaceAll(path.sep, '/');
    const signals = await getGitSignals(context, recentPath);

    expect(signals?.firstAddedAt).toBeTypeOf('number');
    expect(signals?.unchangedSinceAdd).toBe(true);
  });
});
