# CodeResidue

CodeResidue detects dead, redundant, and AI-generated residue in TypeScript and JavaScript codebases.

The v0.1 goal is narrow on purpose:

- run locally with no required infrastructure
- combine deterministic signals before suggesting cleanup
- keep the output readable for humans and structured for agents

## What It Does

`code-residue scan` looks for five residue patterns:

- unused exports
- orphaned files
- uncovered functions when lcov coverage is supplied
- one-call-site abstractions
- duplicate helpers

Each finding includes:

- a finding type
- a confidence score
- the underlying signals
- a suggested action
- a short explanation

## Getting Started

Today, the fastest way to try the project is from a local checkout.

### Prerequisites

- Node.js 20+
- `pnpm` 10+

### 1. Install Dependencies

```bash
pnpm install
```

### 2. Build the CLI

```bash
pnpm build
```

### 3. Run a Scan

Scan the current project:

```bash
node dist/cli.js scan .
```

Scan another repo:

```bash
node dist/cli.js scan /path/to/repo
```

Scan with coverage:

```bash
node dist/cli.js scan /path/to/repo --coverage /path/to/repo/coverage/lcov.info
```

Get JSON output for agents or scripts:

```bash
node dist/cli.js scan /path/to/repo --json
```

Self-scan this repository:

```bash
pnpm scan:self
```

## Output Modes

CodeResidue intentionally supports two output modes in v0.1:

- default CLI output for human review
- `--json` for agents, scripts, and future CI integrations

That means a typical workflow is:

1. run a scan locally
2. inspect the top high-confidence findings
3. hand the JSON output to Cursor, Codex, or another agent
4. apply fixes in small batches
5. rerun the scan

## Config

Create `code-residue.config.json` in the scan root:

```json
{
  "ignore": ["**/*.spec.ts"],
  "entrypoints": ["src/index.ts"],
  "thresholds": {
    "confidence": 0.7
  },
  "llm": {
    "enabled": false,
    "provider": "openai",
    "model": "gpt-5-mini"
  }
}
```

### Config Fields

- `ignore`: additional globs excluded from the scan
- `entrypoints`: files that should be treated as valid roots
- `thresholds.confidence`: minimum confidence to include in output
- `llm`: optional explanation enrichment only; findings stay deterministic

## Development

Useful commands:

```bash
pnpm install
pnpm typecheck
pnpm build
pnpm test
pnpm vitest run -u
pnpm scan:self
```

The main source layout is:

- `src/cli.ts`: command-line entrypoint
- `src/project.ts`: source discovery, AST parsing, and graph construction
- `src/rules/`: the five deterministic detection rules
- `src/scan.ts`: rule execution, scoring, explanation generation, and result assembly
- `tests/fixtures/`: bundled repos used to validate the rules

## Contributing

See [CONTRIBUTING.md](./CONTRIBUTING.md) for setup, workflow, validation expectations, and scope guardrails.

## Current Scope

CodeResidue v0.1 is intentionally limited:

- TypeScript and JavaScript only
- single-package or single-path scans
- deterministic detection first
- optional lcov coverage input
- optional git signal augmentation
- optional OpenAI-backed explanation enrichment

Not in scope for v0.1:

- auto-fixes
- multi-language support
- dashboards or UI
- IDE-specific features
- extra cleanup rules beyond the core five
