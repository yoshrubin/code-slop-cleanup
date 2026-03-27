import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

export async function copyFixture(name: string): Promise<string> {
  const fixtureRoot = path.resolve('tests/fixtures', name);
  const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), `code-residue-${name}-`));
  await fs.cp(fixtureRoot, tempDir, { recursive: true });
  return tempDir;
}

export async function runGit(
  repoDir: string,
  args: string[],
  env?: Record<string, string>,
): Promise<void> {
  await execFileAsync('git', args, {
    cwd: repoDir,
    env: {
      ...process.env,
      ...env,
    },
  });
}

export async function initFixtureGitRepo(repoDir: string): Promise<void> {
  await runGit(repoDir, ['init']);
  await runGit(repoDir, ['config', 'user.email', 'fixtures@example.com']);
  await runGit(repoDir, ['config', 'user.name', 'CodeResidue Fixtures']);
  await runGit(repoDir, ['add', '.']);
  await runGit(repoDir, ['commit', '-m', 'fixture']);
}
