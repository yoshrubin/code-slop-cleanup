import fs from 'node:fs/promises';
import path from 'node:path';

import ts from 'typescript';

import { loadConfig } from './config.js';
import { loadCoverage } from './coverage.js';
import { resolveGitContext } from './git.js';
import type {
  CodeResidueConfig,
  ExportInfo,
  FunctionInfo,
  ImportReference,
  Location,
  ResolvedScanOptions,
  ScanContext,
  SourceFileInfo,
} from './types.js';
import {
  dedupe,
  fileExists,
  getDefaultIgnorePatterns,
  hashText,
  isIgnored,
  isSourceFile,
  normalizePath,
  relativePath,
  walkDirectory,
} from './utils.js';

interface ProjectDiscovery {
  config: Required<CodeResidueConfig>;
  compilerOptions: ts.CompilerOptions;
  configFilePath?: string;
  sourceFiles: string[];
  explicitFileEntrypoints: string[];
}

function getNodeLocation(
  sourceFile: ts.SourceFile,
  start: number,
  end: number,
): Location {
  const startPos = sourceFile.getLineAndCharacterOfPosition(start);
  const endPos = sourceFile.getLineAndCharacterOfPosition(end);

  return {
    filePath: normalizePath(sourceFile.fileName),
    line: startPos.line + 1,
    column: startPos.character + 1,
    endLine: endPos.line + 1,
    endColumn: endPos.character + 1,
  };
}

function hasModifier(node: ts.Node, kind: ts.SyntaxKind): boolean {
  if (!ts.canHaveModifiers(node)) {
    return false;
  }

  return ts.getModifiers(node)?.some((modifier) => modifier.kind === kind) ?? false;
}

function buildNormalizedBody(node: ts.FunctionLikeDeclarationBase): string {
  const bodyText = node.body?.getText() ?? '';
  const scanner = ts.createScanner(ts.ScriptTarget.Latest, false, ts.LanguageVariant.Standard, bodyText);
  const tokens: string[] = [];

  for (let token = scanner.scan(); token !== ts.SyntaxKind.EndOfFileToken; token = scanner.scan()) {
    if (token === ts.SyntaxKind.Identifier) {
      tokens.push('<id>');
      continue;
    }

    if (
      token === ts.SyntaxKind.StringLiteral ||
      token === ts.SyntaxKind.NumericLiteral ||
      token === ts.SyntaxKind.NoSubstitutionTemplateLiteral
    ) {
      tokens.push('<lit>');
      continue;
    }

    tokens.push(scanner.getTokenText());
  }

  return tokens.join(' ');
}

function computeComplexity(node: ts.Node): number {
  let complexity = 1;

  const visit = (current: ts.Node): void => {
    if (
      ts.isIfStatement(current) ||
      ts.isConditionalExpression(current) ||
      ts.isForStatement(current) ||
      ts.isForInStatement(current) ||
      ts.isForOfStatement(current) ||
      ts.isWhileStatement(current) ||
      ts.isDoStatement(current) ||
      ts.isCaseClause(current) ||
      ts.isCatchClause(current)
    ) {
      complexity += 1;
    }

    if (
      ts.isBinaryExpression(current) &&
      [ts.SyntaxKind.AmpersandAmpersandToken, ts.SyntaxKind.BarBarToken, ts.SyntaxKind.QuestionQuestionToken].includes(
        current.operatorToken.kind,
      )
    ) {
      complexity += 1;
    }

    current.forEachChild(visit);
  };

  node.forEachChild(visit);

  return complexity;
}

function getBodyLineCount(sourceFile: ts.SourceFile, node: ts.FunctionLikeDeclarationBase): number {
  const location = getNodeLocation(sourceFile, node.getStart(sourceFile), node.getEnd());
  return (location.endLine ?? location.line) - location.line + 1;
}

function createFunctionInfo(
  sourceFile: ts.SourceFile,
  node: ts.FunctionDeclaration | ts.FunctionExpression | ts.ArrowFunction,
  name: string,
  exported: boolean,
  isDefaultExport: boolean,
): FunctionInfo {
  const location = getNodeLocation(sourceFile, node.getStart(sourceFile), node.getEnd());
  const filePath = normalizePath(sourceFile.fileName);
  const fingerprint = `${filePath}::${name}`;

  return {
    id: hashText(fingerprint),
    name,
    filePath,
    line: location.line,
    column: location.column,
    endLine: location.endLine ?? location.line,
    endColumn: location.endColumn ?? location.column,
    exported,
    isDefaultExport,
    complexity: computeComplexity(node),
    bodyLineCount: getBodyLineCount(sourceFile, node),
    normalizedBody: buildNormalizedBody(node),
    callSites: [],
    localReferenceCount: 0,
  };
}

function collectExportInfo(
  sourceFile: ts.SourceFile,
  node: ts.Node,
  name: string,
  kind: ExportInfo['kind'],
  options: {
    isDefault: boolean;
    isTypeOnly?: boolean;
    isBarrelReExport?: boolean;
  },
): ExportInfo {
  const location = getNodeLocation(sourceFile, node.getStart(sourceFile), node.getEnd());

  return {
    name,
    filePath: normalizePath(sourceFile.fileName),
    line: location.line,
    column: location.column,
    endLine: location.endLine ?? location.line,
    endColumn: location.endColumn ?? location.column,
    kind,
    isDefault: options.isDefault,
    isTypeOnly: options.isTypeOnly ?? false,
    isBarrelReExport: options.isBarrelReExport ?? false,
  };
}

function resolvePackageEntrypoints(rootDir: string): Promise<string[]> {
  return fs
    .readFile(path.join(rootDir, 'package.json'), 'utf8')
    .then((content) => {
      const parsed = JSON.parse(content) as {
        main?: string;
        module?: string;
        bin?: string | Record<string, string>;
        exports?: string | Record<string, unknown>;
      };

      const targets: string[] = [];

      const visit = (value: unknown): void => {
        if (!value) {
          return;
        }

        if (typeof value === 'string') {
          targets.push(normalizePath(path.resolve(rootDir, value)));
          return;
        }

        if (typeof value === 'object') {
          for (const nested of Object.values(value)) {
            visit(nested);
          }
        }
      };

      visit(parsed.main);
      visit(parsed.module);
      visit(parsed.bin);
      visit(parsed.exports);

      return dedupe(targets);
    })
    .catch(() => []);
}

function extractImportReferences(
  sourceFile: ts.SourceFile,
): ImportReference[] {
  const imports: ImportReference[] = [];

  for (const statement of sourceFile.statements) {
    if (!ts.isImportDeclaration(statement) || !statement.importClause || !ts.isStringLiteral(statement.moduleSpecifier)) {
      continue;
    }

    const source = statement.moduleSpecifier.text;
    const location = getNodeLocation(
      sourceFile,
      statement.importClause.getStart(sourceFile),
      statement.importClause.getEnd(),
    );

    if (statement.importClause.name) {
      imports.push({
        importedName: 'default',
        localName: statement.importClause.name.text,
        source,
        isTypeOnly: statement.importClause.isTypeOnly,
        line: location.line,
        column: location.column,
      });
    }

    const namedBindings = statement.importClause.namedBindings;

    if (!namedBindings) {
      continue;
    }

    if (ts.isNamespaceImport(namedBindings)) {
      imports.push({
        importedName: '*',
        localName: namedBindings.name.text,
        source,
        isTypeOnly: statement.importClause.isTypeOnly,
        line: location.line,
        column: location.column,
      });
      continue;
    }

    for (const element of namedBindings.elements) {
      imports.push({
        importedName: element.propertyName?.text ?? element.name.text,
        localName: element.name.text,
        source,
        isTypeOnly: statement.importClause.isTypeOnly || element.isTypeOnly,
        line: location.line,
        column: location.column,
      });
    }
  }

  return imports;
}

function parseSourceFile(sourceFile: ts.SourceFile): SourceFileInfo {
  const functions: FunctionInfo[] = [];
  const exports: ExportInfo[] = [];
  const localCallTargets: SourceFileInfo['localCallTargets'] = [];
  let hasNonExportStatement = false;

  const registerFunction = (
    node: ts.FunctionDeclaration | ts.FunctionExpression | ts.ArrowFunction,
    name: string,
    exported: boolean,
    isDefaultExport: boolean,
  ): void => {
    functions.push(createFunctionInfo(sourceFile, node, name, exported, isDefaultExport));
  };

  const visit = (node: ts.Node): void => {
    if (ts.isFunctionDeclaration(node) && node.name) {
      const exported = hasModifier(node, ts.SyntaxKind.ExportKeyword);
      const isDefaultExport = hasModifier(node, ts.SyntaxKind.DefaultKeyword);
      registerFunction(node, node.name.text, exported, isDefaultExport);

      if (exported) {
        exports.push(
          collectExportInfo(sourceFile, node, node.name.text, 'function', {
            isDefault: isDefaultExport,
          }),
        );
      }
    }

    if (ts.isVariableStatement(node)) {
      const exported = hasModifier(node, ts.SyntaxKind.ExportKeyword);
      const isDefaultExport = hasModifier(node, ts.SyntaxKind.DefaultKeyword);

      for (const declaration of node.declarationList.declarations) {
        if (!ts.isIdentifier(declaration.name)) {
          continue;
        }

        if (
          declaration.initializer &&
          (ts.isArrowFunction(declaration.initializer) || ts.isFunctionExpression(declaration.initializer))
        ) {
          registerFunction(
            declaration.initializer,
            declaration.name.text,
            exported,
            isDefaultExport,
          );
        }

        if (exported) {
          exports.push(
            collectExportInfo(sourceFile, declaration, declaration.name.text, 'variable', {
              isDefault: isDefaultExport,
            }),
          );
        }
      }
    }

    if (ts.isClassDeclaration(node) && node.name && hasModifier(node, ts.SyntaxKind.ExportKeyword)) {
      exports.push(
        collectExportInfo(sourceFile, node, node.name.text, 'class', {
          isDefault: hasModifier(node, ts.SyntaxKind.DefaultKeyword),
        }),
      );
    }

    if (ts.isExportDeclaration(node) && node.moduleSpecifier) {
      const clause = node.exportClause;

      if (clause && ts.isNamedExports(clause)) {
        for (const element of clause.elements) {
          exports.push(
            collectExportInfo(
              sourceFile,
              element,
              element.name.text,
              'variable',
              {
                isDefault: false,
                isTypeOnly: node.isTypeOnly,
                isBarrelReExport: true,
              },
            ),
          );
        }
      }
    }

    if (ts.isCallExpression(node) && ts.isIdentifier(node.expression)) {
      const location = getNodeLocation(sourceFile, node.expression.getStart(sourceFile), node.expression.getEnd());
      localCallTargets.push({
        targetName: node.expression.text,
        line: location.line,
        column: location.column,
      });
    }

    node.forEachChild(visit);
  };

  for (const statement of sourceFile.statements) {
    if (!ts.isExportDeclaration(statement) && !ts.isImportDeclaration(statement)) {
      hasNonExportStatement = true;
    }
  }

  visit(sourceFile);

  const lineCount = sourceFile.getLineAndCharacterOfPosition(sourceFile.end).line + 1;

  return {
    path: normalizePath(sourceFile.fileName),
    relativePath: path.basename(sourceFile.fileName),
    imports: extractImportReferences(sourceFile),
    exports,
    functions,
    localCallTargets,
    isBarrel: !hasNonExportStatement && exports.length > 0,
    lineCount,
  };
}

async function discoverProject(
  options: ResolvedScanOptions,
): Promise<ProjectDiscovery> {
  const config = await loadConfig(options.rootDir, options.configPath);
  const ignorePatterns = getDefaultIgnorePatterns(config.ignore);
  const tsconfigPath = [path.join(options.rootDir, 'tsconfig.json'), path.join(options.rootDir, 'jsconfig.json')].find(
    (candidate) => ts.sys.fileExists(candidate),
  );

  if (!tsconfigPath) {
    return {
      config,
      compilerOptions: {
        allowJs: true,
        target: ts.ScriptTarget.ES2022,
        module: ts.ModuleKind.NodeNext,
        moduleResolution: ts.ModuleResolutionKind.NodeNext,
      },
      sourceFiles: await walkDirectory(options.rootDir, ignorePatterns),
      explicitFileEntrypoints: [],
    };
  }

  const configFile = ts.readConfigFile(tsconfigPath, ts.sys.readFile);
  const parsed = ts.parseJsonConfigFileContent(
    configFile.config,
    ts.sys,
    options.rootDir,
    {
      allowJs: true,
    },
    tsconfigPath,
  );
  const explicitFiles = (configFile.config.files as string[] | undefined) ?? [];
  const sourceFiles = parsed.fileNames
    .map((filePath) => normalizePath(filePath))
    .filter((filePath) => isSourceFile(filePath))
    .filter((filePath) => !isIgnored(options.rootDir, filePath, ignorePatterns))
    .sort();

  return {
    config,
    compilerOptions: parsed.options,
    configFilePath: normalizePath(tsconfigPath),
    sourceFiles,
    explicitFileEntrypoints: explicitFiles.map((filePath) =>
      normalizePath(path.resolve(options.rootDir, filePath)),
    ),
  };
}

function resolveModule(
  specifier: string,
  containingFile: string,
  compilerOptions: ts.CompilerOptions,
): string | undefined {
  const resolution = ts.resolveModuleName(specifier, containingFile, compilerOptions, ts.sys);
  const resolved = resolution.resolvedModule?.resolvedFileName;

  if (!resolved || resolved.endsWith('.d.ts')) {
    return undefined;
  }

  return normalizePath(resolved);
}

function resolveConfiguredEntrypoints(
  rootDir: string,
  sourceFiles: string[],
  configuredEntrypoints: string[],
): string[] {
  const resolved = new Set<string>();

  for (const entrypoint of configuredEntrypoints) {
    const absolute = normalizePath(path.resolve(rootDir, entrypoint));
    if (sourceFiles.includes(absolute)) {
      resolved.add(absolute);
      continue;
    }

    for (const candidate of sourceFiles) {
      if (relativePath(rootDir, candidate) === entrypoint.replaceAll('\\', '/')) {
        resolved.add(candidate);
      }
    }
  }

  return [...resolved];
}

export async function buildScanContext(
  options: ResolvedScanOptions,
): Promise<ScanContext> {
  const project = await discoverProject(options);
  const packageEntrypoints = await resolvePackageEntrypoints(options.rootDir);
  const configuredEntrypoints = resolveConfiguredEntrypoints(
    options.rootDir,
    project.sourceFiles,
    project.config.entrypoints,
  );
  const coverage = await loadCoverage(options.coveragePath, options.rootDir);
  const git = await resolveGitContext(options.rootDir);

  const sourceFiles: SourceFileInfo[] = [];
  const sourceFileMap = new Map<string, SourceFileInfo>();
  const exportsByFile = new Map<string, ExportInfo[]>();
  const exportsBySymbol = new Map<string, ExportInfo>();
  const exportReferenceCounts = new Map<string, number>();
  const functionsById = new Map<string, FunctionInfo>();
  const functionsByQualifiedName = new Map<string, FunctionInfo>();
  const functionCallCounts = new Map<string, number>();
  const importGraph = new Map<string, Set<string>>();
  const reverseImportGraph = new Map<string, Set<string>>();

  for (const filePath of project.sourceFiles) {
    const content = await fs.readFile(filePath, 'utf8');
    const sourceFile = ts.createSourceFile(filePath, content, ts.ScriptTarget.Latest, true);
    const parsed = parseSourceFile(sourceFile);
    parsed.relativePath = relativePath(options.rootDir, parsed.path);

    for (const importRef of parsed.imports) {
      importRef.resolvedPath = resolveModule(importRef.source, filePath, project.compilerOptions);
    }

    sourceFiles.push(parsed);
    sourceFileMap.set(parsed.path, parsed);
    exportsByFile.set(parsed.path, parsed.exports);
    importGraph.set(parsed.path, new Set());
    reverseImportGraph.set(parsed.path, new Set());

    for (const exportInfo of parsed.exports) {
      const symbolKey = `${parsed.path}::${exportInfo.name}`;
      exportsBySymbol.set(symbolKey, exportInfo);
      exportReferenceCounts.set(symbolKey, 0);
    }

    for (const fn of parsed.functions) {
      functionsById.set(fn.id, fn);
      functionsByQualifiedName.set(`${parsed.path}::${fn.name}`, fn);
      functionCallCounts.set(fn.id, 0);
    }
  }

  for (const sourceFile of sourceFiles) {
    const localFunctionNames = new Map(
      sourceFile.functions.map((fn) => [fn.name, functionsByQualifiedName.get(`${sourceFile.path}::${fn.name}`)!]),
    );
    const importsByAlias = new Map(sourceFile.imports.map((entry) => [entry.localName, entry]));

    for (const importRef of sourceFile.imports) {
      if (importRef.resolvedPath) {
        importGraph.get(sourceFile.path)?.add(importRef.resolvedPath);
        reverseImportGraph.get(importRef.resolvedPath)?.add(sourceFile.path);
      }

      if (importRef.resolvedPath && !importRef.isTypeOnly && importRef.importedName !== '*') {
        const symbolKey = `${importRef.resolvedPath}::${importRef.importedName}`;
        exportReferenceCounts.set(symbolKey, (exportReferenceCounts.get(symbolKey) ?? 0) + 1);
      }
    }

    for (const callTarget of sourceFile.localCallTargets) {
      const localFunction = localFunctionNames.get(callTarget.targetName);

      if (localFunction) {
        localFunction.localReferenceCount += 1;
        localFunction.callSites.push({
          filePath: sourceFile.path,
          line: callTarget.line,
          column: callTarget.column,
          symbol: callTarget.targetName,
        });
        functionCallCounts.set(localFunction.id, localFunction.localReferenceCount);
        continue;
      }

      const importRef = importsByAlias.get(callTarget.targetName);

      if (!importRef || !importRef.resolvedPath || importRef.importedName === '*') {
        continue;
      }

      const targetFunction = functionsByQualifiedName.get(
        `${importRef.resolvedPath}::${importRef.importedName}`,
      );

      if (!targetFunction) {
        continue;
      }

      targetFunction.localReferenceCount += 1;
      targetFunction.callSites.push({
        filePath: sourceFile.path,
        line: callTarget.line,
        column: callTarget.column,
        symbol: callTarget.targetName,
      });
      functionCallCounts.set(targetFunction.id, targetFunction.localReferenceCount);
    }
  }

  const entrypoints = new Set(
    dedupe([
      ...packageEntrypoints.filter((filePath) => sourceFileMap.has(filePath)),
      ...project.explicitFileEntrypoints.filter((filePath) => sourceFileMap.has(filePath)),
      ...configuredEntrypoints,
    ]),
  );

  return {
    rootDir: options.rootDir,
    config: project.config,
    compilerOptions: project.compilerOptions,
    sourceFiles,
    sourceFileMap,
    entrypoints,
    importGraph,
    reverseImportGraph,
    exportsByFile,
    exportsBySymbol,
    exportReferenceCounts,
    functionsById,
    functionsByQualifiedName,
    functionCallCounts,
    coverage,
    git,
  };
}

export async function detectDefaultConfigPath(rootDir: string): Promise<string | undefined> {
  const defaultPath = path.join(rootDir, 'code-residue.config.json');
  return (await fileExists(defaultPath)) ? normalizePath(defaultPath) : undefined;
}
