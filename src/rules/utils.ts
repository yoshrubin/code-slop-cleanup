import type { Finding, FindingType, Location, Recommendation, ScanContext, Signal } from '../types.js';
import { hashText } from '../utils.js';

export function createSignal(
  kind: string,
  label: string,
  weight: number,
  metadata?: Signal['metadata'],
): Signal {
  return {
    kind,
    label,
    weight,
    metadata,
  };
}

export function createFinding(options: {
  type: FindingType;
  recommendation: Recommendation;
  locations: Location[];
  signals: Signal[];
  fingerprintSeed: string;
}): Finding {
  return {
    id: hashText(`${options.type}:${options.fingerprintSeed}`),
    type: options.type,
    confidence: 0,
    signals: options.signals,
    recommendation: options.recommendation,
    locations: options.locations,
    explanation: '',
    risk: 'medium',
    fingerprint: hashText(options.fingerprintSeed),
  };
}

export function collectReachableFiles(context: ScanContext): Set<string> {
  const visited = new Set<string>();
  const queue = [...context.entrypoints];

  while (queue.length > 0) {
    const next = queue.shift();

    if (!next || visited.has(next)) {
      continue;
    }

    visited.add(next);

    for (const dependency of context.importGraph.get(next) ?? []) {
      if (!visited.has(dependency)) {
        queue.push(dependency);
      }
    }
  }

  return visited;
}

export function isHelperSized(bodyLineCount: number, complexity: number): boolean {
  return bodyLineCount <= 20 && complexity <= 4;
}

export function diceCoefficient(left: string, right: string): number {
  if (left === right) {
    return 1;
  }

  if (left.length < 2 || right.length < 2) {
    return 0;
  }

  const leftBigrams = new Map<string, number>();
  const buildBigrams = (value: string): void => {
    for (let index = 0; index < value.length - 1; index += 1) {
      const bigram = value.slice(index, index + 2);
      leftBigrams.set(bigram, (leftBigrams.get(bigram) ?? 0) + 1);
    }
  };

  buildBigrams(left);

  let intersections = 0;

  for (let index = 0; index < right.length - 1; index += 1) {
    const bigram = right.slice(index, index + 2);
    const count = leftBigrams.get(bigram) ?? 0;

    if (count > 0) {
      intersections += 1;
      leftBigrams.set(bigram, count - 1);
    }
  }

  return (2 * intersections) / (left.length + right.length - 2);
}
