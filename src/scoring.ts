import type { Finding } from './types.js';
import { clamp } from './utils.js';

function roundConfidence(value: number): number {
  return Math.round(value * 100) / 100;
}

export function scoreFinding(finding: Finding): Finding {
  const signalScore = finding.signals.reduce((total, signal) => total + signal.weight, 0);
  const confidence = roundConfidence(clamp(signalScore));

  return {
    ...finding,
    confidence,
    risk: confidence >= 0.85 ? 'low' : 'medium',
  };
}

export function sortFindings(findings: Finding[]): Finding[] {
  return [...findings].sort((left, right) => {
    if (right.confidence !== left.confidence) {
      return right.confidence - left.confidence;
    }

    return left.type.localeCompare(right.type);
  });
}
