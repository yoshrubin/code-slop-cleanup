import path from 'node:path';

import type { Finding, Location, ScanResult } from './types.js';

function relative(rootDir: string, filePath: string): string {
  return path.relative(rootDir, filePath).replaceAll(path.sep, '/');
}

function formatLocation(rootDir: string, location: Location): string {
  return `${relative(rootDir, location.filePath)}:${location.line}:${location.column}`;
}

function formatFindingTitle(finding: Finding): string {
  switch (finding.type) {
    case 'unused_export':
      return 'Unused export';
    case 'orphaned_file':
      return 'Orphaned file';
    case 'uncovered_function':
      return 'Uncovered function';
    case 'one_call_site_abstraction':
      return 'One-call-site abstraction';
    case 'duplicate_helper':
      return 'Duplicate helper';
  }
}

export function formatHuman(result: ScanResult): string {
  if (result.findings.length === 0) {
    return `No findings at or above the confidence threshold.\nScanned ${result.metadata.scannedFiles} files in ${result.metadata.durationMs}ms.`;
  }

  const lines = [
    'High confidence issues',
    '',
  ];

  result.findings.forEach((finding, index) => {
    lines.push(`${index + 1}. ${formatFindingTitle(finding)} (confidence: ${finding.confidence.toFixed(2)})`);

    if (finding.locations.length === 1) {
      lines.push(`   file: ${formatLocation(result.metadata.rootDir, finding.locations[0]!)}`);
    } else {
      lines.push('   files:');
      for (const location of finding.locations) {
        lines.push(`     - ${formatLocation(result.metadata.rootDir, location)}`);
      }
    }

    lines.push('   reason:');
    for (const signal of finding.signals.filter((entry) => entry.kind !== 'rule_match')) {
      lines.push(`     - ${signal.label}`);
    }
    lines.push(`   suggestion: ${finding.recommendation}`);
    lines.push(`   explanation: ${finding.explanation}`);
    lines.push('');
  });

  lines.push(
    `Scanned ${result.metadata.scannedFiles} files in ${result.metadata.durationMs}ms. Coverage: ${
      result.metadata.coverageEnabled ? 'on' : 'off'
    }. Git signals: ${result.metadata.gitEnabled ? 'on' : 'off'}.`,
  );

  return lines.join('\n');
}

export function formatJson(result: ScanResult): string {
  return JSON.stringify(result, null, 2);
}
