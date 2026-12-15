# CampusHub Prompt Trajectory Report

- Audit date: December 14, 2026
- Repository: `linonion/cs5500lab1`
- Audited range: `42a1a68` (Lab 1) through `37b162a` (pre-capstone baseline)

## Method and evidence

This report was reconstructed from tracked context files, focused steering
notes, source changes, and commit history. It distinguishes documented facts
from retrospective conclusions; it does not invent prompt transcripts that are
not present in the repository.

Evidence reviewed:

- Lab 1 `AGENTS.md` at commit `42a1a68`
- PostgreSQL context update at `518cb91`
- frontend rules at `d38d3f2`
- `CLAUDE.md` and `.cursorignore` introduced at `5eed2f9`
- reservation steering record in `docs/lab4-steering-log.md`
- Playwright implementation at `67a078c`
- security remediation at `37b162a`

## Context rules evolution

The initial Lab 1 guide already established the most important control plane:
small behavior-preserving changes, strict TypeScript, no `any`, boundary
validation, explicit error handling, and route → controller → service → model
isolation. It also limited dependencies and prohibited secrets and generated
output. Its persistence language, however, assumed Mongoose, and it had no
frontend-specific rules or guidance for limiting an agent's context window.

The final rules evolved in three material stages:

| Stage                            | Rule added or corrected                                                                                                                                                        | Failure mode prevented                                                                                                |
| -------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------- |
| PostgreSQL migration (`518cb91`) | Replaced Mongoose rules with PostgreSQL/`pg` and persisted-data interfaces.                                                                                                    | Agents generating schemas or queries for the wrong database.                                                          |
| React client (`d38d3f2`)         | Required functional components, explicit props, typed API modules/hooks, explicit async states, CSS Modules, and OpenAPI as source of truth.                                   | Inline fetch calls, duplicated contracts, hidden loading/error states, and style leakage.                             |
| Context refinement (`5eed2f9`)   | Added `CLAUDE.md` plus `.cursorignore`, emphasized the layer chain and smallest safe change, and excluded dependencies, builds, maps, logs, secrets, and historical artifacts. | Context pollution, edits to generated files, contract drift, and broad refactors that obscure the requested behavior. |

The key improvement was not adding more prose; it was turning architectural
decisions into short, testable constraints and removing irrelevant context.
The current `CLAUDE.md` delegates detailed policy to `AGENTS.md`, which avoids
two competing copies of the rules.

## Steering efficiency analysis

### Feature 1: reservation conflicts and cancellation (Lab 4)

The initial prompt was effective for the central booking path. The resulting
service used the correct half-open overlap predicate—existing start before the
requested end and existing end after the requested start—and excluded
cancelled records. It also placed database work in the service rather than the
route or controller. The prompt was less effective as a complete workflow
specification: the agent omitted cancellation because the prompt emphasized
creation and conflict detection.

This is a documented omission, not a syntax hallucination. The correction was
an outcome-oriented constraint: add `PATCH /api/v1/reservations/:id/cancel`,
keep the update in the service, HTTP translation in the controller, and prove
that a cancelled booking no longer blocks the slot. That prompt supplied the
missing route and a behavioral acceptance test without dictating implementation
syntax. The human verification then exercised create → cancel → rebook and ran
typecheck/build. Later security work tightened cancellation with authenticated
ownership in the same atomic SQL update.

Efficiency lesson: prompts for stateful features should name the complete
state-transition matrix and acceptance outcomes up front. A short list of
create, conflict, cancel, confirm, not-found, and invalid-transition scenarios
would have avoided the second pass.

### Feature 2: Playwright E2E setup (Lab 9)

The Lab 9 implementation prompt produced strong feature-level output: two
user-visible journeys, three browser projects, isolated future time windows,
API-assisted setup and cleanup, and a Gherkin scenario record. It reused the
real API, database, and React UI rather than mocking the behavior under test.
After authentication was added, the suite was correctly steered to generate
short-lived test JWTs and set browser session storage instead of weakening
production authorization.

The final audit exposed an orchestration failure loop rather than a fabricated
Playwright API: `npm test` still ran Jest only, and GitHub Actions did not run
Playwright. Thus a developer could report a green default test command while
the E2E suite had never executed. The corrective prompt was framed around the
auditable outcome: make `npm test` run unit/integration and E2E suites, preserve
the Jest-only boundary used by the guarded auto-healer, and provision
PostgreSQL and browser binaries in a separate CI job. The package scripts and
workflow now encode those constraints explicitly.

Efficiency lesson: a test-generation prompt must include invocation and CI
acceptance criteria, not only scenario content. “Add E2E tests” is incomplete;
“make the documented default command and CI execute them on a clean clone” is
verifiable.

## Agentic SDLC reflection

At the beginning of CampusHub, I treated the agent mainly as a faster syntax
generator. My attention stayed close to individual files: whether a route
compiled, whether a controller returned the expected status, and whether a SQL
statement looked plausible. Over the semester, the harder problems moved above
that level. A locally correct function could still violate a layer boundary,
drift from the OpenAPI contract, expose another user's reservation, fail under
concurrent bookings, or never run in CI. My role therefore shifted from
producing lines of code to designing the constraints within which code could be
trusted.

Context files became architectural controls. `AGENTS.md` fixed the authorized
stack, ownership of each layer, TypeScript safety rules, and verification
expectations. `CLAUDE.md` and `.cursorignore` reduced distracting context and
made the smallest behavior-preserving change the default. I learned that useful
steering is specific about outcomes and boundaries but does not dictate every
token. The cancellation correction, for example, named the endpoint, layer
responsibilities, and rebooking behavior; the agent could supply syntax while I
retained responsibility for the system decision.

Verification also became a design activity rather than a final checkbox. The
conflict predicate needed boundary and concurrency tests. Authentication needed
negative IDOR, expiry, and tampering cases. Playwright needed deterministic
setup, cleanup, real browser execution, and a CI environment with PostgreSQL.
Coverage percentages mattered only after confirming that the right risks were
represented. Git history, security reports, workflow logs, and deployment
configuration became part of the product's evidence, not administrative
artifacts.

The most important change is that I no longer equate agent output with a
finished feature. I define acceptance criteria, constrain context, inspect the
diff at architectural boundaries, run independent checks, and record residual
risks. The agent accelerates implementation and can propose repairs, but I own
scope, threat decisions, production readiness, and the truthfulness of the
handoff. That is closer to an architect and verification auditor than a syntax
writer, and it is the role required to hand CampusHub to another engineer with
confidence.

## Final steering principles

1. State the user-visible outcome and all state transitions before requesting
   implementation.
2. Name layer and contract boundaries explicitly; do not prescribe syntax when
   a testable constraint is sufficient.
3. Require the default local command and CI to execute new tests on a clean
   environment.
4. Treat generated output as a proposal until type, behavior, security, and
   deployment evidence agree.
5. Record omissions and residual risks honestly instead of reconstructing a
   cleaner history than the repository supports.
