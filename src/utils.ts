import fs from 'node:fs/promises';
import path from 'node:path';

import { minimatch } from 'minimatch';

import { BUILTIN_IGNORE_PATTERNS, SOURCE_FILE_EXTENSIONS } from './constants.js';

export function normalizePath(filePath: string): string {
  return path.resolve(filePath).replaceAll('\\', '/');
}

export function relativePath(rootDir: string, filePath: string): string {
  return path.posix.normalize(
    path.relative(rootDir, filePath).replaceAll(path.sep, '/'),
  );
}

export function isSourceFile(filePath: string): boolean {
  return SOURCE_FILE_EXTENSIONS.has(path.extname(filePath));
}

export function matchesPattern(filePath: string, patterns: readonly string[]): boolean {
  return patterns.some((pattern) =>
    minimatch(filePath, pattern, {
      dot: true,
      nocase: false,
      matchBase: true,
    }),
  );
}

export function isIgnored(
  rootDir: string,
  filePath: string,
  ignorePatterns: readonly string[],
): boolean {
  const normalized = normalizePath(filePath);
  const relative = relativePath(rootDir, normalized);
  return matchesPattern(relative, ignorePatterns) || matchesPattern(normalized, ignorePatterns);
}

export async function walkDirectory(
  rootDir: string,
  ignorePatterns: readonly string[],
): Promise<string[]> {
  const files: string[] = [];

  async function visit(currentDir: string): Promise<void> {
    const entries = await fs.readdir(currentDir, { withFileTypes: true });

    for (const entry of entries) {
      const absolutePath = normalizePath(path.join(currentDir, entry.name));

      if (isIgnored(rootDir, absolutePath, ignorePatterns)) {
        continue;
      }

      if (entry.isDirectory()) {
        await visit(absolutePath);
        continue;
      }

      if (entry.isFile() && isSourceFile(absolutePath)) {
        files.push(absolutePath);
      }
    }
  }

  await visit(rootDir);

  return files.sort();
}

export async function fileExists(filePath: string): Promise<boolean> {
  try {
    await fs.access(filePath);
    return true;
  } catch {
    return false;
  }
}

export function createEmptyFindingSummary<T extends string>(keys: readonly T[]): Record<T, number> {
  return keys.reduce(
    (summary, key) => {
      summary[key] = 0;
      return summary;
    },
    {} as Record<T, number>,
  );
}

export function clamp(value: number, min = 0, max = 1): number {
  return Math.min(max, Math.max(min, value));
}

export function hashText(input: string): string {
  let hash = 0;

  for (let index = 0; index < input.length; index += 1) {
    hash = (hash * 31 + input.charCodeAt(index)) >>> 0;
  }

  return hash.toString(16);
}

export function dedupe<T>(items: T[]): T[] {
  return [...new Set(items)];
}

export function getDefaultIgnorePatterns(customIgnore: string[]): string[] {
  return [...BUILTIN_IGNORE_PATTERNS, ...customIgnore];
}

export function toPosixPath(input: string): string {
  return input.replaceAll(path.sep, '/');
}

export function getLocationFromIndex(
  text: string,
  index: number,
): {
  line: number;
  column: number;
} {
  const prefix = text.slice(0, index);
  const line = prefix.split('\n').length;
  const lastBreak = prefix.lastIndexOf('\n');
  const column = index - lastBreak;

  return { line, column };
}
