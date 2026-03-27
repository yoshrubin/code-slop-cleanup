import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { performance } from 'node:perf_hooks';

import { describe, expect, it } from 'vitest';

import { resolveOptions } from '../src/config.js';
import { scanProject } from '../src/scan.js';

describe('performance', () => {
  it('scans a roughly 1k-file repo in under 10 seconds', async () => {
    const repoDir = await fs.mkdtemp(path.join(os.tmpdir(), 'code-residue-bench-'));
    const srcDir = path.join(repoDir, 'src');
    await fs.mkdir(srcDir, { recursive: true });
    await fs.writeFile(
      path.join(repoDir, 'package.json'),
      JSON.stringify({ name: 'bench-fixture', type: 'module', main: 'src/index.ts' }, null, 2),
    );
    await fs.writeFile(
      path.join(repoDir, 'tsconfig.json'),
      JSON.stringify(
        {
          compilerOptions: {
            target: 'ES2022',
            module: 'NodeNext',
            moduleResolution: 'NodeNext',
            allowJs: true,
          },
          include: ['src/**/*.ts'],
        },
        null,
        2,
      ),
    );
    await fs.writeFile(
      path.join(srcDir, 'index.ts'),
      `import { module0000 } from './module-0000';\nexport function start(): string { return module0000(); }\n`,
    );

    for (let index = 0; index < 1000; index += 1) {
      const current = index.toString().padStart(4, '0');
      const next = (index + 1).toString().padStart(4, '0');
      const importLine =
        index < 999
          ? `import { module${next} } from './module-${next}';\n`
          : '';
      const returnLine =
        index < 999
          ? `  return module${next}() + ' ${current}';\n`
          : `  return 'module ${current}';\n`;
      await fs.writeFile(
        path.join(srcDir, `module-${current}.ts`),
        `${importLine}export function module${current}(): string {\n${returnLine}}\n`,
      );
    }

    const startedAt = performance.now();
    await scanProject(resolveOptions({ rootDir: repoDir }));
    const durationMs = performance.now() - startedAt;

    expect(durationMs).toBeLessThan(10_000);
  }, 15_000);
});
