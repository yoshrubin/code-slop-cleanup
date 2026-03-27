import path from 'node:path';

import { describe, expect, it } from 'vitest';

import { resolveOptions } from '../src/config.js';
import { scanProject } from '../src/scan.js';
import { copyFixture, initFixtureGitRepo } from './helpers.js';

describe('scanProject', () => {
  it('finds residue in the basic fixture', async () => {
    const repoDir = await copyFixture('basic-repo');
    const result = await scanProject(resolveOptions({ rootDir: repoDir }));
    const types = result.findings.map((finding) => finding.type);

    expect(result.findings.length).toBeGreaterThanOrEqual(5);
    expect(types).toContain('unused_export');
    expect(types).toContain('orphaned_file');
    expect(types).toContain('one_call_site_abstraction');
    expect(types).toContain('duplicate_helper');
  });

  it('uses coverage and git signals in the mixed fixture', async () => {
    const repoDir = await copyFixture('mixed-repo-template');
    await initFixtureGitRepo(repoDir);
    const result = await scanProject(
      resolveOptions({
        rootDir: repoDir,
        coveragePath: path.join(repoDir, 'coverage/lcov.info'),
      }),
    );
    const uncovered = result.findings.find((finding) => finding.type === 'uncovered_function');
    const recentUnused = result.findings.find(
      (finding) =>
        finding.type === 'unused_export' &&
        finding.locations.some((location) => location.filePath.endsWith('recent-unused.ts')),
    );

    expect(uncovered).toBeDefined();
    expect(recentUnused?.signals.some((signal) => signal.kind === 'recently_added_unused_code')).toBe(true);
  });

  it('stays quiet on the clean fixture', async () => {
    const repoDir = await copyFixture('clean-repo');
    const result = await scanProject(resolveOptions({ rootDir: repoDir }));

    expect(result.findings).toEqual([]);
  });
});
