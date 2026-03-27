import type { Rule } from '../types.js';

import { createFinding, createSignal, collectReachableFiles } from './utils.js';

export const orphanedFileRule: Rule = {
  id: 'orphaned_file',
  run(context) {
    if (context.entrypoints.size === 0) {
      return [];
    }

    const findings = [];
    const reachable = collectReachableFiles(context);

    for (const sourceFile of context.sourceFiles) {
      if (reachable.has(sourceFile.path) || context.entrypoints.has(sourceFile.path)) {
        continue;
      }

      const inboundReferences = context.reverseImportGraph.get(sourceFile.path)?.size ?? 0;

      if (inboundReferences > 0) {
        continue;
      }

      findings.push(
        createFinding({
          type: 'orphaned_file',
          recommendation: 'delete',
          fingerprintSeed: sourceFile.path,
          locations: [
            {
              filePath: sourceFile.path,
              line: 1,
              column: 1,
            },
          ],
          signals: [
            createSignal('rule_match', 'matches the orphaned file rule', 0.26),
            createSignal('unreachable_from_roots', 'is unreachable from known entrypoints', 0.34),
            createSignal('no_inbound_imports', 'has no inbound project imports', 0.28),
            createSignal(
              'small_surface_area',
              sourceFile.lineCount <= 120
                ? 'has a small surface area, which lowers removal risk'
                : 'is isolated despite substantial file size',
              sourceFile.lineCount <= 120 ? 0.08 : 0.03,
            ),
          ],
        }),
      );
    }

    return findings;
  },
};
