# CampusHub Final Capstone Audit

Audit date: December 14, 2026

## Executive result

The repository is structurally ready for deployment and handoff. Architecture,
strict typing, builds, lint, Jest/Supertest behavior, coverage, all three
Playwright browser projects, and the Docker Compose smoke test pass locally. A
production deployment, public screencast, final green remote CI run, and
`v1.0.0` release remain human-controlled release gates and must not be marked
complete until their URLs and remote evidence exist.

## Audit matrix

| Area                   | Result                  | Evidence                                                                                                                                           |
| ---------------------- | ----------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| Backend isolation      | Pass                    | Route files map URLs/middleware; controllers validate and map HTTP; services own business/SQL logic; models own schema and persistence interfaces. |
| Typed frontend API     | Pass                    | `client/src/api/campushubApi.ts` imports shared contracts; hooks own loading, success, and error state; JSX contains no inline fetch calls.        |
| Strict TypeScript      | Pass                    | Backend and frontend typechecks and builds passed on December 14, 2026.                                                                            |
| Unit/integration tests | Pass                    | 2 suites and 35 Jest/Supertest tests passed.                                                                                                       |
| Coverage               | Pass                    | Statements 96.16%, branches 95%, functions 100%, lines 96.16%; all enforced thresholds are 80%.                                                    |
| E2E suite              | Pass                    | All 6 reservation success/double-booking tests passed across Chromium, Firefox, and WebKit. `npm test` now invokes Jest then Playwright.           |
| CI                     | Configured              | Main job runs audit/lint/typecheck/build/coverage. Separate PostgreSQL-backed job runs Playwright. Remote run must be verified after push.         |
| Secrets                | Pass in git             | `.env` and local frontend env files are ignored; only placeholders are tracked. Production values belong in the platform secret manager.           |
| Containerization       | Pass locally            | Multi-stage image built; Compose started healthy PostgreSQL, seeded 3 resources, served React, and returned healthy API/resource responses.        |
| Live system            | Blocked on deployment   | README contains an explicit URL release gate; no production URL is represented as verified.                                                        |
| Release and screencast | Blocked on owner action | Public video upload, final commit/push, annotated tag, GitHub release, and Canvas submission require repository-owner accounts.                    |

## Architecture review

No direct database calls were found in routes or controllers. PostgreSQL calls
are confined to services and database initialization/scripts. Reservation
creation locks the resource row inside a transaction, checks active overlaps,
and commits the insert as one critical section. The frontend consumes shared
request/response interfaces through a typed API module and isolates asynchronous
state in custom hooks.

The assignment brief refers to MongoDB, while this repository intentionally
uses PostgreSQL. Git history shows the context was changed from Mongoose to
PostgreSQL in commit `518cb91`; current `AGENTS.md`, application code, tests,
OpenAPI contract, and security report all agree on PostgreSQL. Replacing the
database for wording conformity would introduce unjustified risk and violate
the repository's authorized stack.

## Security and deployment review

- All SQL values use positional parameters.
- Reservation endpoints require HS256 bearer tokens; owner identity is checked
  against body/path data and mutation predicates.
- JSON bodies are size-limited and sanitized; centralized error handling avoids
  leaking internal error detail.
- The Docker build excludes `.env`, dependencies, coverage, reports, and source
  control metadata. Runtime dependencies are installed without dev packages and
  the container runs as the unprivileged `node` user.
- The production image serves React and `/api/v1` from one origin, avoiding a
  permissive CORS policy.
- The capstone rescan remediated a new critical `cross-spawn` advisory by
  updating the locked transitive version to 7.1.2. Production dependencies
  report zero vulnerabilities. Nineteen moderate findings remain inside Jest's
  development-only `glob@7.2.3` chain because npm's proposed fix downgrades
  Jest from 29 to 25; that breaking `--force` remediation was rejected.
- Remaining production risks include external identity-provider integration,
  secret rotation, rate limiting, and security headers, as documented in the
  security audit.

## Verification record

Commands observed passing during this audit:

```text
npm run lint
npm run typecheck
npm run build
npm run typecheck --prefix client
npm run build --prefix client
npm run test:coverage
npm test
docker compose build
docker compose up
```

Coverage execution required ordinary local loopback permission because
Supertest binds an ephemeral port; the restricted audit sandbox initially
returned `EPERM`, and the same suite passed unchanged outside that restriction.
The full test command then passed 35 Jest tests plus 6 Playwright tests. The
Compose smoke test returned the React HTML, a healthy API response, and all
three seeded resources before the containers were stopped cleanly.

## Release gates

- [ ] Push the capstone changes and confirm both Actions jobs are green.
- [ ] Deploy the Docker image with managed PostgreSQL and secret variables.
- [ ] Seed resources and verify the public UI plus `/api/v1/health`.
- [ ] Add verified frontend, health-check, and public video URLs to `README.md`.
- [ ] Record the unedited five-minute demo using the runbook.
- [ ] Create and push annotated tag `v1.0.0`, then publish the GitHub release.
- [ ] Open every submission link in a logged-out/private browser before Canvas submission.
