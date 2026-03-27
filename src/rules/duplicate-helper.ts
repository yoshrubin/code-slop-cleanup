import type { Rule } from '../types.js';

import { createFinding, createSignal, diceCoefficient, isHelperSized } from './utils.js';

export const duplicateHelperRule: Rule = {
  id: 'duplicate_helper',
  run(context) {
    const findings = [];
    const seenPairs = new Set<string>();
    const candidates = [...context.functionsById.values()].filter(
      (fn) =>
        !fn.exported &&
        !fn.isDefaultExport &&
        !context.entrypoints.has(fn.filePath) &&
        isHelperSized(fn.bodyLineCount, fn.complexity) &&
        fn.normalizedBody.length >= 24,
    );

    for (let leftIndex = 0; leftIndex < candidates.length; leftIndex += 1) {
      const left = candidates[leftIndex]!;

      for (let rightIndex = leftIndex + 1; rightIndex < candidates.length; rightIndex += 1) {
        const right = candidates[rightIndex]!;

        if (left.filePath === right.filePath && left.name === right.name) {
          continue;
        }

        const pairKey = [left.id, right.id].sort().join(':');

        if (seenPairs.has(pairKey)) {
          continue;
        }

        const similarity = diceCoefficient(left.normalizedBody, right.normalizedBody);

        if (similarity < 0.88) {
          continue;
        }

        seenPairs.add(pairKey);

        findings.push(
          createFinding({
            type: 'duplicate_helper',
            recommendation: 'consolidate',
            fingerprintSeed: `${left.filePath}:${left.name}:${right.filePath}:${right.name}`,
            locations: [
              {
                filePath: left.filePath,
                line: left.line,
                column: left.column,
                endLine: left.endLine,
                endColumn: left.endColumn,
                symbol: left.name,
              },
              {
                filePath: right.filePath,
                line: right.line,
                column: right.column,
                endLine: right.endLine,
                endColumn: right.endColumn,
                symbol: right.name,
              },
            ],
            signals: [
              createSignal('rule_match', 'matches the duplicate helper rule', 0.22),
              createSignal(
                'high_similarity',
                `has ${(similarity * 100).toFixed(0)}% normalized body similarity`,
                0.30,
                { similarity: Number(similarity.toFixed(2)) },
              ),
              createSignal('helper_sized', 'both implementations are helper-sized', 0.10),
              createSignal('low_complexity', 'both implementations are low complexity', 0.10),
              createSignal(
                'cross_file_duplication',
                left.filePath === right.filePath
                  ? 'duplicates logic within the same file'
                  : 'duplicates logic across files',
                0.14,
              ),
            ],
          }),
        );
      }
    }

    return findings;
  },
};
