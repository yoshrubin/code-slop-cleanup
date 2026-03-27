import path from 'node:path';

import { describe, expect, it } from 'vitest';

import { resolveOptions } from '../src/config.js';
import { buildScanContext } from '../src/project.js';
import { copyFixture } from './helpers.js';

describe('project graph', () => {
  it('builds source graphs and entrypoints from a fixture repo', async () => {
    const repoDir = await copyFixture('basic-repo');
    const context = await buildScanContext(
      resolveOptions({
        rootDir: repoDir,
      }),
    );

    expect(context.sourceFiles.length).toBe(5);
    expect([...context.entrypoints]).toEqual([path.join(repoDir, 'src/index.ts').replaceAll(path.sep, '/')]);
    expect(context.importGraph.get(path.join(repoDir, 'src/index.ts').replaceAll(path.sep, '/'))?.size).toBe(1);
    expect(
      context.exportReferenceCounts.get(
        `${path.join(repoDir, 'src/used.ts').replaceAll(path.sep, '/')}::usedHelper`,
      ),
    ).toBe(1);
  });
});
