import fs from 'node:fs/promises';
import path from 'node:path';

import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

import type { GitSignals, ScanContext } from './types.js';
import { normalizePath } from './utils.js';

const execFileAsync = promisify(execFile);

async function git(
  repoDir: string,
  args: string[],
): Promise<string | undefined> {
  try {
    const { stdout } = await execFileAsync('git', args, {
      cwd: repoDir,
      encoding: 'utf8',
      maxBuffer: 1024 * 1024,
    });
    return stdout.trim();
  } catch {
    return undefined;
  }
}

async function resolveRealPath(filePath: string): Promise<string> {
  try {
    return normalizePath(await fs.realpath(filePath));
  } catch {
    return normalizePath(filePath);
  }
}

export async function resolveGitContext(rootDir: string): Promise<ScanContext['git']> {
  const repoRoot = await git(rootDir, ['rev-parse', '--show-toplevel']);

  if (!repoRoot) {
    return {
      enabled: false,
      cache: new Map(),
    };
  }

  return {
    enabled: true,
    repoRoot: await resolveRealPath(repoRoot),
    cache: new Map(),
  };
}

export async function getGitSignals(
  context: ScanContext,
  filePath: string,
): Promise<GitSignals | undefined> {
  if (!context.git.enabled || !context.git.repoRoot) {
    return undefined;
  }

  const normalized = await resolveRealPath(filePath);
  const cached = context.git.cache.get(normalized);

  if (cached) {
    return cached;
  }

  const relative = path.relative(context.git.repoRoot, normalized).replaceAll(path.sep, '/');
  const history = await git(context.git.repoRoot, [
    'log',
    '--follow',
    '--format=%ct',
    '--',
    relative,
  ]);
  const modifiedAt = await git(context.git.repoRoot, ['log', '-1', '--format=%ct', '--', relative]);

  const timestamps = history
    ?.split('\n')
    .map((entry) => Number(entry))
    .filter((entry) => Number.isFinite(entry))
    ?? [];
  const firstAddedAt = timestamps.length > 0 ? timestamps[timestamps.length - 1] : undefined;
  const lastModifiedAt = modifiedAt ? Number(modifiedAt) : undefined;

  const signals: GitSignals = {
    firstAddedAt,
    lastModifiedAt,
    unchangedSinceAdd:
      firstAddedAt !== undefined &&
      lastModifiedAt !== undefined &&
      firstAddedAt === lastModifiedAt,
  };

  context.git.cache.set(normalized, signals);

  return signals;
}
