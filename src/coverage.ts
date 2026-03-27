import fs from 'node:fs/promises';
import path from 'node:path';

import type { CoverageEntry } from './types.js';
import { fileExists, normalizePath } from './utils.js';

export async function loadCoverage(
  coveragePath: string | undefined,
  rootDir: string,
): Promise<Map<string, CoverageEntry>> {
  const result = new Map<string, CoverageEntry>();

  if (!coveragePath) {
    return result;
  }

  const contents = await fs.readFile(coveragePath, 'utf8');
  const coverageDir = path.dirname(coveragePath);
  let currentPath: string | undefined;
  let currentLines = new Map<number, number>();

  const commitCurrent = (): void => {
    if (!currentPath) {
      return;
    }

    result.set(currentPath, {
      filePath: currentPath,
      lines: currentLines,
    });
  };

  for (const rawLine of contents.split(/\r?\n/u)) {
    if (rawLine.startsWith('SF:')) {
      commitCurrent();
      const reported = rawLine.slice(3).trim();
      const rootRelative = normalizePath(path.resolve(rootDir, reported));
      const coverageRelative = normalizePath(path.resolve(coverageDir, reported));

      if (path.isAbsolute(reported)) {
        currentPath = normalizePath(reported);
      } else if (await fileExists(rootRelative)) {
        currentPath = rootRelative;
      } else {
        currentPath = coverageRelative;
      }

      currentLines = new Map<number, number>();
      continue;
    }

    if (rawLine.startsWith('DA:')) {
      const [lineNumberText, hitsText] = rawLine.slice(3).split(',');
      const lineNumber = Number(lineNumberText);
      const hits = Number(hitsText);

      if (Number.isFinite(lineNumber) && Number.isFinite(hits)) {
        currentLines.set(lineNumber, hits);
      }
      continue;
    }

    if (rawLine === 'end_of_record') {
      commitCurrent();
      currentPath = undefined;
      currentLines = new Map<number, number>();
    }
  }

  commitCurrent();

  return result;
}

export function getCoverageForRange(
  coverage: CoverageEntry | undefined,
  startLine: number,
  endLine: number,
): number {
  if (!coverage) {
    return -1;
  }

  let maxHits = 0;

  for (let line = startLine; line <= endLine; line += 1) {
    maxHits = Math.max(maxHits, coverage.lines.get(line) ?? 0);
  }

  return maxHits;
}
