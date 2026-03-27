import fs from 'node:fs/promises';
import path from 'node:path';

import { DEFAULT_CONFIDENCE_THRESHOLD, DEFAULT_OPENAI_MODEL } from './constants.js';
import type { CodeResidueConfig, ResolvedScanOptions } from './types.js';
import { fileExists, normalizePath } from './utils.js';

export const DEFAULT_CONFIG: Required<CodeResidueConfig> = {
  ignore: [],
  entrypoints: [],
  thresholds: {
    confidence: DEFAULT_CONFIDENCE_THRESHOLD,
  },
  llm: {
    enabled: false,
    provider: 'openai',
    model: DEFAULT_OPENAI_MODEL,
  },
};

export async function loadConfig(
  rootDir: string,
  explicitConfigPath?: string,
): Promise<Required<CodeResidueConfig>> {
  const configPath = explicitConfigPath
    ? normalizePath(path.resolve(explicitConfigPath))
    : normalizePath(path.join(rootDir, 'code-residue.config.json'));

  if (!(await fileExists(configPath))) {
    return structuredClone(DEFAULT_CONFIG);
  }

  const content = await fs.readFile(configPath, 'utf8');
  const parsed = JSON.parse(content) as CodeResidueConfig;

  return {
    ignore: parsed.ignore ?? DEFAULT_CONFIG.ignore,
    entrypoints: parsed.entrypoints ?? DEFAULT_CONFIG.entrypoints,
    thresholds: {
      confidence:
        parsed.thresholds?.confidence ?? DEFAULT_CONFIG.thresholds.confidence,
    },
    llm: {
      enabled: parsed.llm?.enabled ?? DEFAULT_CONFIG.llm.enabled,
      provider: parsed.llm?.provider ?? DEFAULT_CONFIG.llm.provider,
      model: parsed.llm?.model ?? DEFAULT_CONFIG.llm.model,
    },
  };
}

export function resolveOptions(options: {
  rootDir?: string;
  coveragePath?: string;
  configPath?: string;
  threshold?: number;
  json?: boolean;
}): ResolvedScanOptions {
  const rootDir = normalizePath(path.resolve(options.rootDir ?? process.cwd()));

  return {
    rootDir,
    coveragePath: options.coveragePath
      ? normalizePath(path.resolve(options.coveragePath))
      : undefined,
    configPath: options.configPath
      ? normalizePath(path.resolve(options.configPath))
      : undefined,
    threshold: options.threshold ?? DEFAULT_CONFIDENCE_THRESHOLD,
    json: options.json ?? false,
  };
}
