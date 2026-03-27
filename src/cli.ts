#!/usr/bin/env node

import { formatHuman, formatJson } from './format.js';
import { resolveOptions } from './config.js';
import { scanProject } from './scan.js';

interface ParsedArgs {
  rootDir?: string;
  coveragePath?: string;
  configPath?: string;
  threshold?: number;
  json?: boolean;
}

function printHelp(): void {
  console.log(`code-residue scan [path]

Options:
  --coverage <lcov-path>
  --config <path>
  --threshold <0-1>
  --json
  --help`);
}

function parseArgs(argv: string[]): { command?: string; options: ParsedArgs } {
  const [command, ...rest] = argv;
  const options: ParsedArgs = {};

  for (let index = 0; index < rest.length; index += 1) {
    const arg = rest[index]!;

    if (arg === '--json') {
      options.json = true;
      continue;
    }

    if (arg === '--coverage' || arg.startsWith('--coverage=')) {
      const value = arg.includes('=') ? arg.split('=').slice(1).join('=') : rest[++index];
      options.coveragePath = value;
      continue;
    }

    if (arg === '--config' || arg.startsWith('--config=')) {
      const value = arg.includes('=') ? arg.split('=').slice(1).join('=') : rest[++index];
      options.configPath = value;
      continue;
    }

    if (arg === '--threshold' || arg.startsWith('--threshold=')) {
      const value = arg.includes('=') ? arg.split('=').slice(1).join('=') : rest[++index];
      options.threshold = Number(value);
      continue;
    }

    if (arg === '--help' || arg === '-h') {
      printHelp();
      process.exit(0);
    }

    if (!arg.startsWith('-') && !options.rootDir) {
      options.rootDir = arg;
      continue;
    }

    throw new Error(`Unknown argument: ${arg}`);
  }

  return { command, options };
}

async function main(): Promise<void> {
  const { command, options } = parseArgs(process.argv.slice(2));

  if (!command || command === '--help' || command === '-h') {
    printHelp();
    return;
  }

  if (command !== 'scan') {
    throw new Error(`Unknown command: ${command}`);
  }

  const resolvedOptions = resolveOptions(options);
  const result = await scanProject(resolvedOptions);
  console.log(resolvedOptions.json ? formatJson(result) : formatHuman(result));
}

main().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : 'Unknown error';
  console.error(message);
  process.exitCode = 1;
});
