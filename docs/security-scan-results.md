# Security Scan Results

Scan date: 2026-11-30

## Initial dependency scan

Command: `npm audit --json`

| Severity | Count |
| -------- | ----: |
| Critical |     0 |
| High     |     3 |
| Moderate |     3 |
| Low      |     0 |
| Total    |     6 |

The high-severity findings affected `@playwright/test`/`playwright` and the
Express transitive dependency `body-parser`. Moderate findings affected ESLint
through `minimatch`. The dependency manifests were updated to resolved versions
and `npm audit fix` refreshed the remaining safe transitive dependency.

## Final dependency scan

Command: `npm audit --json`

```text
critical: 0
high:     0
moderate: 0
low:      0
total:    0
```

The final scan covered 495 dependencies: 79 production, 416 development, and
3 optional packages (npm's categories overlap in its metadata total).

Relevant resolved direct versions:

- `express@5.3.0`
- `@playwright/test@1.65.1`
- `eslint@10.16.0`
- `eslint-plugin-security@4.2.1`

## Static source scan

Command: `npm run lint`

Result: passed with zero errors and zero warnings. The lint command loads
`eslint-plugin-security` and checks unsafe regular expressions, dynamic code
execution, child processes, dynamic module/file access, object injection,
timing attacks, and bidirectional control characters. Reviewed dynamic file
access in the guarded CI auto-heal utility is documented with narrow inline
exceptions because its paths come from tracked Git files or trusted CI CLI
arguments.

Additional verification:

```text
npm run typecheck  PASS
npm run build      PASS
npm test           PASS (2 suites, 35 tests)
```

The main CI job also runs `npm audit --audit-level=high` after `npm ci`, so a
future high or critical dependency finding blocks the workflow.
