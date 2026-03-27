# CodeResidue

Detect and safely remove dead, redundant, and AI-generated residue from modern codebases.

## Install

```bash
pnpm add -D code-residue
```

## Usage

```bash
code-residue scan .
code-residue scan . --coverage coverage/lcov.info
code-residue scan . --json
```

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

## Scope

- TypeScript and JavaScript only
- Five deterministic rules in v0.1
- Optional lcov coverage input
- Optional git metadata augmentation
- Optional OpenAI-backed explanation enrichment
