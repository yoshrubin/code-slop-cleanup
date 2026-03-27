import type ts from 'typescript';

export type FindingType =
  | 'unused_export'
  | 'orphaned_file'
  | 'uncovered_function'
  | 'one_call_site_abstraction'
  | 'duplicate_helper';

export type Recommendation = 'delete' | 'inline' | 'consolidate' | 'review';

export type RiskLevel = 'low' | 'medium';

export interface CodeResidueConfig {
  ignore?: string[];
  entrypoints?: string[];
  thresholds?: {
    confidence?: number;
  };
  llm?: {
    enabled?: boolean;
    provider?: 'openai';
    model?: string;
  };
}

export interface ScanOptions {
  rootDir: string;
  coveragePath?: string;
  configPath?: string;
  threshold?: number;
  json?: boolean;
}

export interface ResolvedScanOptions extends ScanOptions {
  rootDir: string;
  threshold: number;
}

export interface Location {
  filePath: string;
  line: number;
  column: number;
  endLine?: number;
  endColumn?: number;
  symbol?: string;
}

export interface Signal {
  kind: string;
  label: string;
  weight: number;
  metadata?: Record<string, number | string | boolean | null>;
}

export interface Finding {
  id: string;
  type: FindingType;
  confidence: number;
  signals: Signal[];
  recommendation: Recommendation;
  locations: Location[];
  explanation: string;
  risk: RiskLevel;
  fingerprint: string;
}

export interface ScanMetadata {
  rootDir: string;
  scannedFiles: number;
  entrypoints: string[];
  coverageEnabled: boolean;
  gitEnabled: boolean;
  durationMs: number;
}

export interface ScanSummary {
  totalFindings: number;
  byType: Record<FindingType, number>;
}

export interface ScanResult {
  metadata: ScanMetadata;
  summary: ScanSummary;
  findings: Finding[];
}

export interface ImportReference {
  importedName: string;
  localName: string;
  source: string;
  resolvedPath?: string;
  isTypeOnly: boolean;
  line: number;
  column: number;
}

export interface ExportInfo {
  name: string;
  filePath: string;
  line: number;
  column: number;
  endLine: number;
  endColumn: number;
  kind: 'function' | 'variable' | 'class';
  isDefault: boolean;
  isTypeOnly: boolean;
  isBarrelReExport: boolean;
}

export interface FunctionInfo {
  id: string;
  name: string;
  filePath: string;
  line: number;
  column: number;
  endLine: number;
  endColumn: number;
  exported: boolean;
  isDefaultExport: boolean;
  complexity: number;
  bodyLineCount: number;
  normalizedBody: string;
  callSites: Location[];
  localReferenceCount: number;
}

export interface SourceFileInfo {
  path: string;
  relativePath: string;
  imports: ImportReference[];
  exports: ExportInfo[];
  functions: FunctionInfo[];
  localCallTargets: Array<{
    targetName: string;
    line: number;
    column: number;
  }>;
  isBarrel: boolean;
  lineCount: number;
}

export interface CoverageEntry {
  filePath: string;
  lines: Map<number, number>;
}

export interface GitSignals {
  firstAddedAt?: number;
  lastModifiedAt?: number;
  unchangedSinceAdd?: boolean;
}

export interface ScanContext {
  rootDir: string;
  config: Required<CodeResidueConfig>;
  compilerOptions: ts.CompilerOptions;
  sourceFiles: SourceFileInfo[];
  sourceFileMap: Map<string, SourceFileInfo>;
  entrypoints: Set<string>;
  importGraph: Map<string, Set<string>>;
  reverseImportGraph: Map<string, Set<string>>;
  exportsByFile: Map<string, ExportInfo[]>;
  exportsBySymbol: Map<string, ExportInfo>;
  exportReferenceCounts: Map<string, number>;
  functionsById: Map<string, FunctionInfo>;
  functionsByQualifiedName: Map<string, FunctionInfo>;
  functionCallCounts: Map<string, number>;
  coverage: Map<string, CoverageEntry>;
  git: {
    enabled: boolean;
    repoRoot?: string;
    cache: Map<string, GitSignals>;
  };
}

export interface Rule {
  id: FindingType;
  run(context: ScanContext): Finding[];
}

export interface ExplanationProvider {
  explainFinding(finding: Finding): Promise<string>;
}
