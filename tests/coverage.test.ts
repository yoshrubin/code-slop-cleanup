import path from 'node:path';

import { describe, expect, it } from 'vitest';

import { loadCoverage } from '../src/coverage.js';
import { copyFixture } from './helpers.js';

describe('coverage parsing', () => {
  it('reads lcov line hits', async () => {
    const repoDir = await copyFixture('mixed-repo-template');
    const coverage = await loadCoverage(path.join(repoDir, 'coverage/lcov.info'), repoDir);
    const coldPath = path.join(repoDir, 'src/coverage-cold.ts').replaceAll(path.sep, '/');

    expect(coverage.get(coldPath)?.lines.get(2)).toBe(0);
    expect(coverage.get(coldPath)?.lines.size).toBe(3);
  });
});
