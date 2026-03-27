# Self-Scan

Run a self-scan before cutting the first release:

```bash
pnpm build
pnpm scan:self
```

Latest run: March 27, 2026

Command:

```bash
pnpm scan:self
```

Observed findings:

- 4 `one_call_site_abstraction` candidates in internal helpers
- 5 `unused_export` candidates in internal utility exports

Notes:

- Root-level tool config files were initially showing up as orphaned files; built-in ignores now exclude `*.config.*`.
- The current self-scan output is useful as a tuning target, but the fixture suite remains the primary correctness gate for v0.1.
