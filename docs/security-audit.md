# CampusHub Security Audit and Threat Model

Audit date: 2026-11-30

## Scope and method

The audit covered the Express reservation routes, controllers, services,
request middleware, PostgreSQL queries, and direct/transitive npm dependencies.
The code review was mapped to the OWASP Top 10 and was supplemented by
`npm audit`, `eslint-plugin-security`, TypeScript strict type checking, and the
Jest/Supertest regression suite.

CampusHub uses PostgreSQL and `pg`; it does not use MongoDB, Mongoose, or a
NoSQL ORM. The lab's NoSQL-injection prompt was therefore interpreted as an
injection audit of the actual persistence layer plus defenses against common
operator-key payloads at the HTTP boundary.

## Prioritized findings

| Priority      | OWASP category                                     | Finding                                                                                                                                             | Evidence and risk                                                                                                                                                             | Remediation                                                                                                                                                                                                                                            |
| ------------- | -------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| High          | A01 Broken Access Control                          | Reservation endpoints trusted path/body IDs and cancellation updated by reservation ID alone.                                                       | Any caller who learned an ID could list another user's reservations or cancel/confirm the reservation (IDOR). A caller could also create a reservation under another user ID. | All reservation routes now require an HS256 Bearer JWT. The verified `sub` is compared with the requested user. Cancel and confirm include both reservation ID and owner ID in the atomic SQL update. Cross-owner access is covered by negative tests. |
| High          | A06 Vulnerable and Outdated Components             | Initial `npm audit` reported three high and three moderate findings, including vulnerable Playwright, `body-parser`, and ESLint/minimatch versions. | Known dependency vulnerabilities included denial of service and insecure browser-download verification advisories.                                                            | Upgraded Express, Playwright, ESLint, and the resolved transitive dependencies. The final audit reports zero vulnerabilities.                                                                                                                          |
| Medium        | A03 Injection                                      | Requests had field-level checks, but no common defense against operator-like keys, prototype keys, deep payloads, or very large JSON bodies.        | Malformed nested input could reach future handlers and increase injection or resource-exhaustion risk.                                                                        | Added `sanitizeRequest`, which rejects `$`/dot operator keys, prototype-pollution keys, excessive nesting, and excessive value counts. JSON parsing is limited to 100 KB. PostgreSQL access continues to use `$1`, `$2`, etc. parameters exclusively.  |
| Medium        | A07 Identification and Authentication Failures     | There was no authentication layer for reservation operations.                                                                                       | User-controlled IDs were treated as identity.                                                                                                                                 | Added strict HS256 signature verification with algorithm pinning, constant-time signature comparison, `exp`/`nbf` validation, and a startup requirement for a 32-character secret. Invalid and expired token tests were added.                         |
| Low           | A04 Insecure Design / parameter pollution          | Duplicate query parameters can be represented as arrays by Express.                                                                                 | A handler that coerces them could select an unintended value.                                                                                                                 | Existing controllers require scalar strings/booleans and reject arrays. Supertest coverage verifies duplicate resource filters return 400.                                                                                                             |
| Low           | A05 Security Misconfiguration / exception handling | Unexpected async/database failures must not leak implementation details.                                                                            | Raw errors could reveal internal state if sent directly.                                                                                                                      | Controllers use async handlers and the centralized error middleware returns a generic 500 body while logging server-side details. No unhandled promises were found in the audited request paths.                                                       |
| Informational | A08 Software and Data Integrity Failures           | JWT validation can be vulnerable to algorithm confusion or unsigned-token acceptance.                                                               | Accepting a header-selected algorithm could bypass authentication.                                                                                                            | The middleware accepts only three-part HS256 JWTs and always computes the HMAC with the server-side secret. `none` and alternate algorithms are rejected.                                                                                              |

## Endpoint threat model

| Endpoint                          | Assets and trust boundary                                                | Principal threats                                                               | Controls after remediation                                                                                                                                                        |
| --------------------------------- | ------------------------------------------------------------------------ | ------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `POST /reservations`              | Authenticated identity crosses into reservation creation and PostgreSQL. | Identity spoofing, malformed dates, injection, mass assignment, oversized JSON. | Bearer authentication; token `sub` must equal body `userId`; explicit field selection and validation; sanitizer; size limit; parameterized SQL. Extra fields are never persisted. |
| `GET /reservations/user/:userId`  | Private booking history leaves the API.                                  | IDOR, parameter pollution, user enumeration.                                    | Bearer authentication and exact path-user authorization. Invalid or duplicate-shaped inputs are rejected.                                                                         |
| `PATCH /reservations/:id/cancel`  | Reservation ownership and status are modified.                           | IDOR, guessed IDs, time-of-check/time-of-use races.                             | Authenticated user ID is included in the single atomic `UPDATE` ownership predicate. A missing or foreign reservation returns the same 404 response.                              |
| `PATCH /reservations/:id/confirm` | Reservation state is modified.                                           | IDOR and invalid state transition.                                              | Authenticated ownership is enforced in the update; only pending/confirmed states can be confirmed.                                                                                |

## Residual risks and assumptions

- Token issuance, revocation, key rotation, and campus roles belong to the
  external identity provider and are outside this repository. Production
  deployments should use short-lived tokens and rotate the HMAC secret.
- The current model provides owner authorization, not administrator RBAC. If a
  future admin endpoint is added, roles must come from trusted claims and be
  checked separately from ownership.
- Rate limiting and security response headers are recommended future controls,
  but adding libraries for them was outside this lab's authorized dependency
  scope.
- The sanitizer is defense in depth. It does not replace endpoint schemas or
  parameterized SQL, both of which remain mandatory.

## Verification

- `npm audit --omit=dev`: 0 production vulnerabilities. The December 14
  capstone rescan records 19 moderate, development-only Jest/glob findings in
  `docs/security-scan-results.md`.
- `npm run lint`: passed with `eslint-plugin-security` rules enabled.
- `npm run typecheck`: passed under strict TypeScript settings.
- `npm run build`: passed.
- `npm test`: 35 Jest tests and 6 Playwright browser tests passed, including
  authentication, IDOR, token tampering, expiration, unsafe keys, excessive
  nesting, successful booking, and double-booking UI cases.
