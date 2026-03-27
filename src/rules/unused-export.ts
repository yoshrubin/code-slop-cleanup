import type { Rule } from '../types.js';

import { createFinding, createSignal } from './utils.js';

export const unusedExportRule: Rule = {
  id: 'unused_export',
  run(context) {
    const findings = [];

    for (const sourceFile of context.sourceFiles) {
      const inboundFileReferences = context.reverseImportGraph.get(sourceFile.path)?.size ?? 0;

      if (sourceFile.isBarrel && inboundFileReferences > 0) {
        continue;
      }

      for (const exportInfo of sourceFile.exports) {
        if (exportInfo.isDefault || exportInfo.isTypeOnly || exportInfo.isBarrelReExport) {
          continue;
        }

        if (context.entrypoints.has(exportInfo.filePath)) {
          continue;
        }

        const referenceCount = context.exportReferenceCounts.get(
          `${exportInfo.filePath}::${exportInfo.name}`,
        ) ?? 0;

        if (referenceCount > 0) {
          continue;
        }

        findings.push(
          createFinding({
            type: 'unused_export',
            recommendation: 'delete',
            fingerprintSeed: `${exportInfo.filePath}:${exportInfo.name}`,
            locations: [
              {
                filePath: exportInfo.filePath,
                line: exportInfo.line,
                column: exportInfo.column,
                endLine: exportInfo.endLine,
                endColumn: exportInfo.endColumn,
                symbol: exportInfo.name,
              },
            ],
            signals: [
              createSignal('rule_match', 'matches the unused export rule', 0.24),
              createSignal('no_inbound_imports', 'has no inbound project imports', 0.36),
              createSignal('non_entrypoint', 'is not part of the configured entrypoints', 0.14),
              createSignal(
                'isolated_file',
                inboundFileReferences === 0
                  ? 'lives in a file with no inbound imports'
                  : 'lives outside the public entrypoint set',
                inboundFileReferences === 0 ? 0.12 : 0.05,
              ),
            ],
          }),
        );
      }
    }

    return findings;
  },
};
