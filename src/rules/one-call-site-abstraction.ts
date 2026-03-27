import type { Rule } from '../types.js';

import { createFinding, createSignal, isHelperSized } from './utils.js';

export const oneCallSiteAbstractionRule: Rule = {
  id: 'one_call_site_abstraction',
  run(context) {
    const findings = [];

    for (const fn of context.functionsById.values()) {
      if (fn.exported || fn.isDefaultExport) {
        continue;
      }

      if (fn.localReferenceCount !== 1) {
        continue;
      }

      if (!isHelperSized(fn.bodyLineCount, fn.complexity) || fn.complexity > 3 || fn.bodyLineCount > 12) {
        continue;
      }

      findings.push(
        createFinding({
          type: 'one_call_site_abstraction',
          recommendation: 'inline',
          fingerprintSeed: `${fn.filePath}:${fn.name}:inline`,
          locations: [
            {
              filePath: fn.filePath,
              line: fn.line,
              column: fn.column,
              endLine: fn.endLine,
              endColumn: fn.endColumn,
              symbol: fn.name,
            },
            ...fn.callSites.slice(0, 1),
          ],
          signals: [
            createSignal('rule_match', 'matches the one-call-site abstraction rule', 0.24),
            createSignal('single_call_site', 'has exactly one resolved call site', 0.34),
            createSignal('low_complexity', 'has low cyclomatic complexity', 0.14),
            createSignal('small_body', 'has a small function body', 0.12),
            createSignal('internal_helper', 'is not part of the public API surface', 0.11),
          ],
        }),
      );
    }

    return findings;
  },
};
