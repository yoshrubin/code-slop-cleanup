import path from 'node:path';

import { describe, expect, it } from 'vitest';

import { resolveOptions } from '../src/config.js';
import { formatHuman, formatJson } from '../src/format.js';
import { scanProject } from '../src/scan.js';
import { copyFixture } from './helpers.js';

function normalizeJsonOutput(rawJson: string, repoDir: string): string {
  return rawJson
    .replaceAll(repoDir.replaceAll(path.sep, '/'), '<repo>')
    .replace(/"durationMs":\s*\d+/u, '"durationMs": <duration>');
}

function normalizeHumanOutput(rawOutput: string): string {
  return rawOutput.replace(/Scanned \d+ files in \d+ms\./u, 'Scanned 5 files in <duration>ms.');
}

describe('output formatters', () => {
  it('matches the human output snapshot', async () => {
    const repoDir = await copyFixture('basic-repo');
    const result = await scanProject(resolveOptions({ rootDir: repoDir }));

    expect(normalizeHumanOutput(formatHuman(result))).toMatchSnapshot();
  });

  it('matches the json output snapshot', async () => {
    const repoDir = await copyFixture('basic-repo');
    const result = await scanProject(resolveOptions({ rootDir: repoDir }));

    expect(normalizeJsonOutput(formatJson(result), repoDir)).toMatchSnapshot();
  });
});
