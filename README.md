# CampusHub

CampusHub is a TypeScript, Express, and PostgreSQL API for listing campus
resources and managing reservations. The React and TypeScript client lives in
`client/`.

## Local setup

1. Install and start PostgreSQL 17:

   ```sh
   brew install postgresql@17
   brew services start postgresql@17
   ```

2. Create the local role and database:

   ```sh
   /opt/homebrew/opt/postgresql@17/bin/createuser --createdb campushub
   /opt/homebrew/opt/postgresql@17/bin/createdb --owner=campushub campushub
   ```

3. Create a local `.env` file based on `.env-example`. For a default Homebrew
   installation using local socket authentication, this connection string is
   sufficient:

   ```dotenv
   PORT=3000
   DATABASE_URL=postgresql://campushub@localhost:5432/campushub
   AUTH_TOKEN_SECRET=replace-with-a-random-secret-of-at-least-32-characters
   ```

   `AUTH_TOKEN_SECRET` verifies HS256 Bearer JWTs. In production, store it in
   the deployment secret manager and use tokens issued by the campus identity
   provider; never commit either the secret or a real token.

4. Install dependencies, create the tables, and seed the sample resources:

   ```sh
   npm install
   npm run seed
   ```

5. Start the API:

   ```sh
   npm run dev
   ```

The API is available at `http://localhost:3000/api/v1`. The application creates
its tables and indexes at startup. The OpenAPI contract is in
[`docs/openapi.yaml`](docs/openapi.yaml).

## Frontend setup

The frontend requires Node.js 20 or newer. With the API running on port
3000, start the Vite client in a second terminal:

```sh
TOKEN=$(npm run --silent token:dev -- student-1)
cd client
npm install
printf 'VITE_AUTH_TOKEN=%s\n' "$TOKEN" > .env.local
npm run dev
```

Open `http://localhost:5173`. During development, Vite proxies `/api/v1`
requests to the backend. To use a different API origin, create an ignored
`client/.env.local` file with `VITE_API_BASE_URL` set to the complete API base
URL, such as `http://localhost:3000/api/v1`.
The local token lasts for one hour and its `sub` must match the Student ID used
in the UI. `token:dev` is only a local lab convenience; production clients must
obtain short-lived tokens from the campus identity provider. Do not commit
`client/.env.local`.

## Verification

```sh
npm run typecheck
npm run build
npm test
npm run test:coverage
npm run test:e2e
npm run verify:lab4
cd client && npm run typecheck && npm run build
```

The Playwright E2E suite seeds the standard resources and automatically starts
both the Express API and Vite frontend. It exercises the booking and conflict
journeys in Chromium, Firefox, and WebKit. Install the browser binaries once
with `npx playwright install` before the first run; use `npm run test:e2e:ui`
for Playwright's interactive UI mode.

The Jest suites use an in-memory PostgreSQL query-contract implementation from
`src/test/setup.ts`. This keeps service and Supertest integration tests isolated
from the local database while preserving the application's PostgreSQL behavior
and transaction boundaries. Coverage is collected across `src/services/` and
`src/controllers/`, with an enforced 80% threshold for statements, branches,
functions, and lines.

`verify:lab4` starts the app on an ephemeral port, verifies the Lab 4 resource
and reservation flows against PostgreSQL, and removes its isolated test data.

Useful endpoint checks:

```sh
curl http://localhost:3000/api/v1/health
curl http://localhost:3000/api/v1/resources
curl 'http://localhost:3000/api/v1/resources?type=ROOM'
curl 'http://localhost:3000/api/v1/resources?type=ROOM&isAvailable=true'
curl -X POST http://localhost:3000/api/v1/reservations \
  -H "Authorization: Bearer $CAMPUSHUB_TOKEN" \
  -H 'Content-Type: application/json' \
  -d '{"resourceId":"res-room-302","userId":"student-1","startTime":"2026-10-06T17:00:00Z","endTime":"2026-10-06T18:00:00Z"}'
curl -H "Authorization: Bearer $CAMPUSHUB_TOKEN" \
  http://localhost:3000/api/v1/reservations/user/student-1
curl -X PATCH -H "Authorization: Bearer $CAMPUSHUB_TOKEN" \
  http://localhost:3000/api/v1/reservations/RESERVATION_ID/confirm
curl -X PATCH -H "Authorization: Bearer $CAMPUSHUB_TOKEN" \
  http://localhost:3000/api/v1/reservations/RESERVATION_ID/cancel
```
