import { createExplanationProvider } from './explanations/index.js';
import { getGitSignals } from './git.js';
import { buildScanContext } from './project.js';
import { RULES } from './rules/index.js';
import { scoreFinding, sortFindings } from './scoring.js';
import type { Finding, FindingType, ResolvedScanOptions, ScanResult } from './types.js';
import { createEmptyFindingSummary, hashText } from './utils.js';

const FINDING_TYPES: FindingType[] = [
  'unused_export',
  'orphaned_file',
  'uncovered_function',
  'one_call_site_abstraction',
  'duplicate_helper',
];

async function enrichWithGitSignals(findings: Finding[], context: Awaited<ReturnType<typeof buildScanContext>>): Promise<void> {
  const nowSeconds = Math.floor(Date.now() / 1000);

  for (const finding of findings) {
    const primaryLocation = finding.locations[0];

    if (!primaryLocation) {
      continue;
    }

    const sourceFile = context.sourceFileMap.get(primaryLocation.filePath);
    const gitSignals = await getGitSignals(context, primaryLocation.filePath);

    if (!sourceFile || !gitSignals?.firstAddedAt) {
      continue;
    }

    const ageInDays = Math.floor((nowSeconds - gitSignals.firstAddedAt) / 86_400);

    if (ageInDays <= 30) {
      finding.signals.push({
        kind: 'recently_added_unused_code',
        label: 'was added recently and still looks unused',
        weight: 0.06,
        metadata: { ageInDays },
      });
    }

    if (gitSignals.unchangedSinceAdd && sourceFile.lineCount >= 40) {
      finding.signals.push({
        kind: 'untouched_since_add',
        label: 'has not changed since it was initially added',
        weight: 0.04,
        metadata: { lineCount: sourceFile.lineCount },
      });
    }
  }
}

function stabilizeFindingIdentifiers(
  finding: Finding,
  rootDir: string,
): Finding {
  const seed = [
    finding.type,
    finding.recommendation,
    ...finding.locations.map((location) => {
      const relativePath = location.filePath
        .replace(`${rootDir}/`, '')
        .replace(`${rootDir}\\`, '');
      return `${relativePath}:${location.line}:${location.column}:${location.symbol ?? ''}`;
    }),
  ].join('|');

  return {
    ...finding,
    id: hashText(`id:${seed}`),
    fingerprint: hashText(`fingerprint:${seed}`),
  };
}

export async function scanProject(options: ResolvedScanOptions): Promise<ScanResult> {
  const startedAt = Date.now();
  const context = await buildScanContext(options);
  const rawFindings = RULES.flatMap((rule) => rule.run(context));

  await enrichWithGitSignals(rawFindings, context);

  const provider = createExplanationProvider(context.config.llm);
  const scoredFindings = sortFindings(
    await Promise.all(
      rawFindings.map(async (finding) => {
        const scored = stabilizeFindingIdentifiers(scoreFinding(finding), context.rootDir);
        return {
          ...scored,
          explanation: await provider.explainFinding(scored),
        };
      }),
    ),
  ).filter((finding) => finding.confidence >= options.threshold);

  const summary = createEmptyFindingSummary(FINDING_TYPES);

  for (const finding of scoredFindings) {
    summary[finding.type] += 1;
  }

  return {
    metadata: {
      rootDir: context.rootDir,
      scannedFiles: context.sourceFiles.length,
      entrypoints: [...context.entrypoints].sort(),
      coverageEnabled: context.coverage.size > 0,
      gitEnabled: context.git.enabled,
      durationMs: Date.now() - startedAt,
    },
    summary: {
      totalFindings: scoredFindings.length,
      byType: summary,
    },
    findings: scoredFindings,
  };
}
