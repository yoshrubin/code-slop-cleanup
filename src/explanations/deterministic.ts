import type { ExplanationProvider, Finding } from '../types.js';

function titleForFinding(finding: Finding): string {
  switch (finding.type) {
    case 'unused_export':
      return 'This export appears to be unused.';
    case 'orphaned_file':
      return 'This file appears to be disconnected from the project graph.';
    case 'uncovered_function':
      return 'This function looks cold in the supplied coverage data.';
    case 'one_call_site_abstraction':
      return 'This helper may be more abstraction than value.';
    case 'duplicate_helper':
      return 'These helpers appear to duplicate the same logic.';
  }
}

export class DeterministicExplanationProvider implements ExplanationProvider {
  async explainFinding(finding: Finding): Promise<string> {
    const reasons = finding.signals
      .filter((signal) => signal.kind !== 'rule_match')
      .map((signal) => signal.label);

    const reasonText = reasons.length > 0 ? ` Signals: ${reasons.join('; ')}.` : '';
    return `${titleForFinding(finding)}${reasonText} Suggested action: ${finding.recommendation}.`;
  }
}
