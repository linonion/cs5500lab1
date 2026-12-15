# CampusHub

CampusHub is a full-stack campus resource reservation system. Students can
browse rooms, labs, and equipment, create time-bound reservations, see their
active bookings, and receive a clear conflict response when a resource is
already booked. The system uses React and TypeScript in the browser, Express
and TypeScript for the API, and PostgreSQL for durable storage.

## Production and demonstration

- Source repository: [github.com/linonion/cs5500lab1](https://github.com/linonion/cs5500lab1)
- Frontend application: [campushub-byrl.onrender.com](https://campushub-byrl.onrender.com)
- API health check: [campushub-byrl.onrender.com/api/v1/health](https://campushub-byrl.onrender.com/api/v1/health)
- Five-minute screencast: [CampusHub final demonstration](https://drive.google.com/file/d/1iWR8bmK3IeZzzrRlhnn2h0DdLdQMBAjk/view?usp=sharing)
- OpenAPI contract: [`docs/openapi.yaml`](docs/openapi.yaml)
- Final audit: [`docs/final-audit.md`](docs/final-audit.md)
- Prompt trajectory: [`docs/prompt-trajectory-report.md`](docs/prompt-trajectory-report.md)

The production application, API health check, and public screencast links were
verified before the v1.0.0 handoff.

## Architecture

```mermaid
flowchart LR
    U[Student browser] --> R[React UI]
    R -->|typed fetch /api/v1| RT[Express routes]
    RT --> C[Controllers]
    C --> S[Services]
    S -->|parameterized SQL| P[(PostgreSQL)]
    O[OpenAPI contract] -.-> R
    O -.-> RT
    I[Campus identity provider] -.->|HS256 bearer token| RT
```

The backend enforces route → controller → service → model separation. Routes
only map HTTP methods and middleware; controllers validate request data and
translate service results into status codes; services contain reservation and
transaction logic; models define persisted PostgreSQL records and schema SQL.
The React client imports shared contracts and keeps requests in a typed API
module and asynchronous state in hooks. In the production image, Express also
serves the compiled React assets so the UI and API share one origin.

## Prerequisites

- Node.js 22 (Node.js 20 or newer is supported by the client)
- npm
- PostgreSQL 17 for standard local development, or Docker with Compose
- Playwright browser binaries for E2E testing

## Environment variables

Copy `.env-example` to an ignored `.env` file and change all placeholder
values. Never commit `.env` or a real token.

| Variable            | Required                | Purpose                                                                                                  |
| ------------------- | ----------------------- | -------------------------------------------------------------------------------------------------------- |
| `PORT`              | No                      | API/listener port; defaults to `3000`.                                                                   |
| `DATABASE_URL`      | Yes                     | PostgreSQL connection string.                                                                            |
| `AUTH_TOKEN_SECRET` | Yes                     | HS256 verification secret, at least 32 characters. Store it in the deployment platform's secret manager. |
| `VITE_API_BASE_URL` | Frontend-only, optional | Complete API base URL when the API is not served at the same origin.                                     |
| `VITE_AUTH_TOKEN`   | Local-only, optional    | Short-lived development token. Do not bake a production token into frontend assets.                      |

Production authentication assumes a campus identity provider issues
short-lived HS256 tokens whose `sub` matches the student ID. Token issuance,
revocation, and rotation are outside this repository.

## Run with Docker Compose

Create `.env` with a random local secret, then build and start the application
and PostgreSQL:

```sh
cp .env-example .env
# Edit .env and replace AUTH_TOKEN_SECRET before continuing.
docker compose up --build
```

Open `http://localhost:3000`. Compose waits for PostgreSQL, creates the schema,
seeds the three demonstration resources idempotently, and starts the combined
UI/API container. Data is retained in the named `campushub-data` volume.

To stop the containers without deleting data:

```sh
docker compose down
```

## Run with Node and local PostgreSQL

Install and start PostgreSQL 17, then create a local role and database. These
commands match the default Homebrew installation on macOS:

```sh
brew install postgresql@17
brew services start postgresql@17
/opt/homebrew/opt/postgresql@17/bin/createuser --createdb campushub
/opt/homebrew/opt/postgresql@17/bin/createdb --owner=campushub campushub
```

Configure `.env`, install locked dependencies, seed resources, and start the
API:

```sh
cp .env-example .env
# Edit .env before continuing.
npm ci
npm run seed
npm run dev
```

In another terminal, start the Vite client:

```sh
cd client
npm ci
npm run dev
```

Open `http://localhost:5173`. Vite proxies `/api/v1` to the API on port 3000.

## Local demonstration authentication

Generate a one-hour development token after setting `AUTH_TOKEN_SECRET` in
`.env`. Its subject must match the Student ID shown in the UI:

```sh
npm run token:dev -- student-1
```

For the Vite workflow, put the output in ignored `client/.env.local` as
`VITE_AUTH_TOKEN`. For the Docker workflow, open the browser console at
`http://localhost:3000`, run the following with the generated token, and reload:

```js
sessionStorage.setItem("campushub.authToken", "PASTE_TOKEN_HERE");
```

This is a local demonstration convenience, not a production login flow.

## Verification

Install both dependency trees and the Playwright browsers once:

```sh
npm ci
npm ci --prefix client
npx playwright install
```

Run the full quality gate:

```sh
npm run lint
npm run typecheck
npm run build
npm run typecheck --prefix client
npm run build --prefix client
npm run test:coverage
npm test
docker compose build
```

`npm test` runs both the 35 Jest/Supertest unit/integration tests and the
Playwright reservation journeys in Chromium, Firefox, and WebKit. E2E requires
PostgreSQL and the environment variables above. Coverage is enforced at 80%
for statements, branches, functions, and lines; the final local audit measured
96.16%, 95%, 100%, and 96.16%, respectively.

GitHub Actions independently runs lint, typecheck, build, coverage, and E2E
against a PostgreSQL service. A guarded auto-healing job may propose a
production-source-only patch when Jest fails; every generated patch is
revalidated and still requires human review.

## API endpoints

All paths are under `/api/v1`.

| Method  | Path                         | Authentication | Purpose                                |
| ------- | ---------------------------- | -------------- | -------------------------------------- |
| `GET`   | `/health`                    | No             | Service health check                   |
| `GET`   | `/resources`                 | No             | List/filter campus resources           |
| `POST`  | `/reservations`              | Bearer         | Create a reservation                   |
| `GET`   | `/reservations/user/:userId` | Bearer         | List the authenticated user's bookings |
| `PATCH` | `/reservations/:id/confirm`  | Bearer         | Confirm a pending reservation          |
| `PATCH` | `/reservations/:id/cancel`   | Bearer         | Cancel an owned reservation            |

## Production release checklist

1. Create managed PostgreSQL and a Docker-based web service from this repo.
2. Set `DATABASE_URL` and `AUTH_TOKEN_SECRET` in the platform secret manager.
   The container creates the schema and seeds demonstration resources
   idempotently before starting the server.
3. Verify the frontend, `/api/v1/health`, reservation creation, conflict
   handling, and booking list from a logged-out browser session with a valid
   demonstration identity.
4. Replace the three URL placeholders at the top of this README.
5. Confirm both GitHub Actions jobs are green, commit the final documentation,
   and create the annotated `v1.0.0` tag and GitHub release.
6. Publish the unedited five-minute recording and verify its sharing
   permissions in a logged-out/private browser.

For the course demonstration only, a platform shell can generate a one-hour
token without displaying the signing secret:

```sh
node dist/scripts/generate-dev-token.js student-1
```

Paste that token into `campushub.authToken` in session storage for the deployed
origin, reload, and remove it after recording. A real public rollout must
replace this demonstration step with campus identity-provider login.

## Security notes

Reservation operations require signed bearer tokens and enforce ownership.
The API uses parameterized SQL, transaction-level resource locking for booking
conflicts, bounded JSON parsing, input sanitization, and generic server errors.
See [`docs/security-audit.md`](docs/security-audit.md) for the threat model and
residual risks.
