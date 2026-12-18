# RampWise – Assignment 3: Full-stack MERN application

**Accessible Campus Route Planner**, rebuilt with React, Express and MongoDB.

| Item | Details |
| --- | --- |
| Student | Nida Shah (CMS 507819) |
| Assigned idea | #18 Accessible Campus Route Planner |
| Assigned rule / data variant | Route segments with accessibility attributes, temporary closures and user-selected mobility constraints |
| Submitted to | Dr. Muhammad Khuram Shahzad |
| Stage 1 (HTML/CSS/JS) | https://nidashah612.github.io/rampwise-campus-route-planner/ |
| Stage 2 (PHP + Fetch) | https://github.com/nidashah612/rampwise-php-app |
| Stage 3 | https://github.com/nidashah612/rampwise-mern/
| Live demo |Local demonstration, see **Setup** below: run `npm run dev` in `server/` and in `client/`, then open http://localhost:5173 |

## What is new in Assignment 3

| Area | Assignment 2 (PHP) | Assignment 3 (MERN) |
| --- | --- | --- |
| Interface | One `index.php` + `app.js` | React SPA with reusable components (`Field`, `Status`, `RouteCard`, `RouteForm`, `NeedsFields`, `Badges`) and client-side routing |
| API | `api/*.php` endpoints | Documented Express REST API (below) |
| Database | SQLite via PDO | MongoDB via Mongoose (schema validation + server validation) |
| Identity | Anonymous session id | Real accounts: register / login, bcrypt-hashed passwords, JWT in an HttpOnly cookie |
| Authorisation | Session owner only | Role-aware: **user** and **admin** (admin edits sample routes, reopens any closure, adds buildings, reads report log) |
| **New feature** | Direct routes only (A2 limit) | **Trip planner**: chains open segments with Dijkstra, optional stop on the way, respects every mobility need |
| Summary view | – | Campus summary: totals, % step-free, buildings with no step-free connection (filter), current closures |
| Tests | 15 PHP HTTP checks | 33 Jest + Supertest tests against an in-memory MongoDB |

## Tech stack

React 18 + Vite · React Router · Express 4 · Mongoose 8 / MongoDB · bcryptjs · jsonwebtoken · helmet · express-rate-limit · Jest · Supertest · mongodb-memory-server

## Setup and run (local)

Requirements: **Node.js 20+** and **MongoDB** (local Community Server, Docker, or a free MongoDB Atlas cluster).

```bash
# 1. API
cd server
npm install
cp .env.example .env        # then edit .env: MONGODB_URI and a long random JWT_SECRET
npm run seed                # wipes + loads demo data, prints the demo logins
npm run dev                 # http://localhost:5000

# 2. Client (second terminal)
cd client
npm install
npm run dev                 # open http://localhost:5173
```

Quick MongoDB with Docker: `docker run -d -p 27017:27017 --name rampwise-mongo mongo:7`

Generate a JWT secret: `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"`

**Demo accounts** (created by `npm run seed`; passwords come from `SEED_ADMIN_PASSWORD` / `SEED_DEMO_PASSWORD` in `.env`, or are generated and printed once):

- `admin@rampwise.test` – admin
- `student@rampwise.test` – normal user (owns one route)

### Tests

```bash
cd server
npm test          # first run downloads a MongoDB binary for mongodb-memory-server
```

### Production build (single server, same origin)

```bash
cd client && npm run build          # creates client/dist
cd ../server && NODE_ENV=production npm start   # serves the API and the React build on :5000
```

### Deployment (if hosting is available)

1. MongoDB Atlas free cluster → copy the connection string.
2. Render / Railway web service, root `server`, build command `npm install && cd ../client && npm install && npm run build`, start command `npm start`.
3. Set environment variables in the host dashboard: `NODE_ENV=production`, `MONGODB_URI`, `JWT_SECRET`. Never commit them.
4. Run `npm run seed` once from the host shell (or locally against the Atlas URI).

Because Express serves the React build, client and API share one origin, so the `SameSite=Strict` cookie works without CORS.

## REST API

All responses are JSON. Errors keep the Assignment 2 shape:

```json
{ "ok": false, "error": { "message": "Please fix the highlighted fields.",
  "fields": { "distanceM": "Distance must be a whole number from 10 to 2000 metres." } } }
```

Every `POST`, `PUT` and `DELETE` must send the header `X-Requested-With: RampWise` (CSRF defence; missing → 403).

| Method | Endpoint | Access | Purpose | Success | Errors |
| --- | --- | --- | --- | --- | --- |
| POST | `/api/auth/register` | public | Create account (role is always `user`) | 201 | 409, 422, 429 |
| POST | `/api/auth/login` | public | Log in, sets HttpOnly cookie | 200 | 401, 422, 429 |
| POST | `/api/auth/logout` | public | Clear cookie | 200 | |
| GET | `/api/auth/me` | public | Current user or `null` | 200 | |
| GET | `/api/buildings` | public | List buildings | 200 | |
| POST | `/api/buildings` | admin | Add building | 201 | 401, 403, 409, 422 |
| GET | `/api/routes?from&to&pace&stepFree&covered&avoidSteep&maxDistance&sort` | public | Search (both directions, closed last) | 200 | 422 |
| GET | `/api/routes/mine` | user | My routes | 200 | 401 |
| GET | `/api/routes/:id` | public | One route | 200 | 400, 404 |
| POST | `/api/routes` | user | Create route (owner = me) | 201 | 401, 403, 422 |
| PUT | `/api/routes/:id` | owner or admin | Update route | 200 | 400, 401, 403, 404, 422 |
| DELETE | `/api/routes/:id` | owner or admin | Delete route and its reports | 200 | 400, 401, 403, 404 |
| POST | `/api/routes/:id/closure` | user | Report closed `{ reason }` (10–200 chars) | 201 | 401, 404, 409, 422 |
| DELETE | `/api/routes/:id/closure` | reporter, owner or admin | Reopen | 200 | 401, 403, 404, 409 |
| GET | `/api/trips?from&to&via&pace&stepFree&covered&avoidSteep&maxDistance` | public | **Trip planner** (`trip: null` when no path) | 200 | 404, 422 |
| GET | `/api/stats` | public | Summary view data | 200 | |
| GET | `/api/reports?action=close\|reopen` | admin | Closure audit log | 200 | 401, 403, 422 |

Other codes: 400 malformed JSON or id, 405 unsupported method, 500 unexpected error (logged on the server; the browser only sees a generic message).

Walking time: `distance / pace + slope penalty + 0.05 min per step without a lift`, where pace is slow 40, normal 60, fast 80 m/min and the slope penalty is flat 0, gentle 0.5, steep 2 minutes.

## Data model: PHP/SQLite → MongoDB

| A2 table | A3 collection | Mapping decisions |
| --- | --- | --- |
| `buildings (id, name)` | `buildings { _id, name }` | `name` unique index, 2–60 chars |
| `routes (id, from_id, to_id, distance_m, steps, slope, has_lift, covered, status, closed_reason, closed_by, owner_uid, created_at)` | `routes { _id, from, to, distanceM, steps, slope, hasLift, covered, status, closure: { reason, closedBy, closedAt } \| null, owner, createdAt, updatedAt }` | Foreign keys → `ObjectId` refs to `buildings`/`users`. `closed_reason` + `closed_by` → one embedded `closure` sub-document (only exists while closed). `0/1` flags → booleans. CHECK constraints → Mongoose `min/max/enum` validators + a "from ≠ to" validator. Indexes on `{from, to}`, `status`, `{owner, createdAt}` |
| `reports (id, route_id, reason, reporter_uid, created_at)` | `reports { _id, route, action, reason, user, createdAt }` | Kept as a separate collection because it is an unbounded history. New `action` field records reopenings too. `ON DELETE CASCADE` → done in the DELETE handler |
| anonymous session id (`owner_uid`, `closed_by`, `reporter_uid`) | `users { _id, name, email, passwordHash, role }` | Real accounts replace session ids. `email` unique + lower-case; `passwordHash` is bcrypt and `select: false`; `role` is `user` or `admin` |

## Security and configuration

| Risk | Defence |
| --- | --- |
| Password theft | bcrypt hashes (cost 12), hash never returned (`select: false`), generic login error, rate limit 20 attempts / 15 min |
| Session theft | JWT in `HttpOnly`, `SameSite=Strict`, `Secure` (production) cookie; 2-hour expiry; role re-read from DB each request |
| CSRF | SameSite=Strict cookie + required custom header on state-changing requests |
| NoSQL injection | Every input is type-checked (24-hex ids, whitelisted enums, integers) before any query, so operator objects such as `{"$ne": ""}` are rejected with 422 |
| XSS | React escapes all text; no `dangerouslySetInnerHTML`; helmet sets CSP and other headers |
| Privilege escalation | `role` is never read from requests; ownership/role checked on the server for every write; UI hides buttons using `canEdit`/`canReopen` from the server |
| Secrets | `.env` is git-ignored; only `.env.example` is committed |

## Tests (normal and unauthorized operations)

`server/tests/api.test.js` – 33 tests:

| # | Case | Expected |
| --- | --- | --- |
| 1–6 | Search: missing input, valid search, `from[$ne]` injection, bad sort, step-free filter, bad/unknown id | 422 / 200 / 422 / 422 / 200 / 400 + 404 |
| 7–10 | Auth: role escalation ignored, duplicate email, weak password, wrong password, HttpOnly cookie + logout | 201 role=user / 409 / 422 / 401 / cookie cleared |
| 11–13 | Create logged-out, without CSRF header, invalid data | 401 / 403 / 422 |
| 14 | Create and update own route | 201, 200 |
| 15–16 | Other user edits/deletes my route; user deletes sample route | 403 |
| 17–18 | Admin edits sample route; `/routes/mine` | 200 |
| 19–23 | Closure: short reason, close (with `<script>` stored as text), close twice, stranger reopens, admin reopens sample closure | 422 / 201 / 409 / 403 / 200 |
| 24–25 | Report log and building creation are admin-only | 401, 403, 200 / 403, 201, 409 |
| 26–27 | Owner deletes route, then 404; unsupported method | 200, 404 / 405 |
| 28–32 | Trip planner: multi-segment, step-free, via stop, impossible needs, invalid stop | 200 / 200 / 200 / `trip: null` / 422 |
| 33 | Summary stats | 200 |


## Screenshots and report

Screenshots are real captures of the running app, saved in `docs/screenshots/`.

```bash
# from the repo root, with the API and client running and the DB seeded
npm install
npx playwright install chromium
SEED_ADMIN_PASSWORD=<admin password from npm run seed> npm run screenshots
```

This creates `validation.png`, `find-desktop.png`, `find-mobile.png`, `trip-planner.png`, `summary.png` and `admin.png`. Add `tests.png` yourself (a screenshot of the `npm test` terminal output), then build the report with the images inside:

```bash
npm run report      # writes docs/Assignment3_Report.docx
```

## GitHub stages

The three stages are kept in this repository as folders and tags:

```
assignment1/   static HTML/CSS/JS        tag a1
assignment2/   PHP + SQLite + Fetch       tag a2
assignment3/   this MERN app              tag a3
```

```bash
git tag -a a3 -m "Assignment 3 – MERN"
git push origin a3
```

## AI assistance and sources

The app only has direct routes, so it cannot plan a trip with a stop in the middle, and reports are lost on reload.
Built from scratch without third-party libraries, images, or templates. Anthropic's Claude was used only to generate the initial draft, which I have fully reviewed, tested, and understood. Contains fictional sample data only—no real credentials or private data included.

