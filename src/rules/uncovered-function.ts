import { getCoverageForRange } from '../coverage.js';
import type { Rule } from '../types.js';

import { createFinding, createSignal } from './utils.js';

export const uncoveredFunctionRule: Rule = {
  id: 'uncovered_function',
  run(context) {
    if (context.coverage.size === 0) {
      return [];
    }

    const findings = [];

    for (const fn of context.functionsById.values()) {
      if (context.entrypoints.has(fn.filePath) || fn.isDefaultExport) {
        continue;
      }

      const coverage = context.coverage.get(fn.filePath);

      if (!coverage) {
        continue;
      }

      const hits = getCoverageForRange(coverage, fn.line, fn.endLine);

      if (hits !== 0 || fn.localReferenceCount > 1) {
        continue;
      }

      findings.push(
        createFinding({
          type: 'uncovered_function',
          recommendation: fn.localReferenceCount === 0 ? 'delete' : 'review',
          fingerprintSeed: `${fn.filePath}:${fn.name}:uncovered`,
          locations: [
            {
              filePath: fn.filePath,
              line: fn.line,
              column: fn.column,
              endLine: fn.endLine,
              endColumn: fn.endColumn,
              symbol: fn.name,
            },
          ],
          signals: [
            createSignal('rule_match', 'matches the uncovered function rule', 0.22),
            createSignal('zero_coverage', 'has zero covered lines in the supplied lcov report', 0.38),
            createSignal(
              fn.localReferenceCount === 0 ? 'no_call_sites' : 'single_call_site',
              fn.localReferenceCount === 0
                ? 'has no resolved call sites'
                : 'has only one resolved call site',
              fn.localReferenceCount === 0 ? 0.24 : 0.18,
            ),
            createSignal(
              'internal_helper',
              fn.exported ? 'is exported but still locally cold' : 'is an internal helper',
              fn.exported ? 0.06 : 0.14,
            ),
          ],
        }),
      );
    }

    return findings;
  },
};
