import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

import { describe, expect, it } from 'vitest';

import { loadConfig, resolveOptions } from '../src/config.js';

describe('config', () => {
  it('loads defaults when no config exists', async () => {
    const rootDir = await fs.mkdtemp(path.join(os.tmpdir(), 'code-residue-config-'));
    const config = await loadConfig(rootDir);

    expect(config.thresholds.confidence).toBe(0.7);
    expect(config.ignore).toEqual([]);
    expect(config.entrypoints).toEqual([]);
    expect(config.llm.enabled).toBe(false);
  });

  it('loads custom config values', async () => {
    const rootDir = await fs.mkdtemp(path.join(os.tmpdir(), 'code-residue-config-'));
    await fs.writeFile(
      path.join(rootDir, 'code-residue.config.json'),
      JSON.stringify({
        ignore: ['src/generated/**'],
        entrypoints: ['src/index.ts'],
        thresholds: { confidence: 0.9 },
        llm: { enabled: true, provider: 'openai', model: 'test-model' },
      }),
    );

    const config = await loadConfig(rootDir);

    expect(config.ignore).toEqual(['src/generated/**']);
    expect(config.entrypoints).toEqual(['src/index.ts']);
    expect(config.thresholds.confidence).toBe(0.9);
    expect(config.llm.model).toBe('test-model');
  });

  it('resolves scan options', () => {
    const options = resolveOptions({
      rootDir: './tests/fixtures/basic-repo',
      coveragePath: './tests/fixtures/mixed-repo-template/coverage/lcov.info',
      threshold: 0.8,
      json: true,
    });

    expect(options.rootDir).toContain('tests/fixtures/basic-repo');
    expect(options.coveragePath).toContain('tests/fixtures/mixed-repo-template/coverage/lcov.info');
    expect(options.threshold).toBe(0.8);
    expect(options.json).toBe(true);
  });
});
