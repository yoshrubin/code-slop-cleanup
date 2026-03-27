# Contributing

This project is intentionally narrow. Before changing behavior, keep the v0.1 goals in mind:

- TypeScript and JavaScript only
- exactly five detection rules
- deterministic detection first
- local CLI workflow first
- low false-positive pressure over feature count

## Prerequisites

- Node.js 20+
- `pnpm` 10+
- `git`
- optional: `gh` if you are publishing branches or PRs through GitHub CLI

## Local Setup

```bash
pnpm install
pnpm typecheck
pnpm build
pnpm test
```

If you want to inspect the tool against itself:

```bash
pnpm scan:self
```

## Project Layout

- `src/cli.ts`: CLI argument parsing and command execution
- `src/config.ts`: config loading and option resolution
- `src/project.ts`: repo discovery, file parsing, import/export graph, and function metadata
- `src/coverage.ts`: lcov parsing
- `src/git.ts`: optional git-based supporting signals
- `src/rules/`: the five rule implementations
- `src/explanations/`: deterministic explanations and optional OpenAI provider
- `tests/fixtures/`: fixture repos used to validate findings
- `tests/__snapshots__/`: output snapshots for CLI and JSON contracts

## Making Changes

### Rule changes

If you touch rule behavior:

- update or add fixture repos under `tests/fixtures/`
- add or update rule expectations in `tests/scan.test.ts`
- update snapshots with `pnpm vitest run -u` if output changes
- keep the rule deterministic; the LLM layer must not create findings

### Output changes

If you touch CLI or JSON output:

- treat JSON as a machine contract for agents
- keep the default CLI output easy to scan in a terminal
- update snapshot tests in `tests/output.test.ts`

### Scoring changes

If you tune confidence scoring:

- prefer reducing false positives over surfacing more findings
- keep scores explainable from the underlying signals
- make sure the clean fixture still stays quiet at the default threshold

## Validation Before Opening a PR

Run:

```bash
pnpm typecheck
pnpm build
pnpm test
```

Run this as well if you changed output formatting:

```bash
pnpm vitest run -u
```

Run this if you changed default ignores, graph logic, or scoring and want a real-project sanity check:

```bash
pnpm scan:self
```

## Scope Guardrails

Please avoid expanding v0.1 casually.

Do not add:

- more detection rules
- UI or dashboard work
- multi-language parsing
- auto-fix behavior
- agent orchestration layers exposed to end users

If a change expands the product surface, it should be justified against the v0.1 goal: high-confidence cleanup recommendations with minimal false positives.

## Pull Requests

A good PR for this repo should make it obvious:

- what changed
- why it changed
- how it was validated
- whether any fixture or snapshot output changed

Small, focused PRs are preferred over broad refactors.
