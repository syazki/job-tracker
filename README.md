# Job Application Tracker

Track internship applications, import job postings with LLM-based extraction, and see how well each resume version matches a posting's required skills.

> **Status:** Week 1 complete. API health check: https://YOUR-URL.onrender.com/health/ready
> (free hosting: the first request after inactivity can take ~1 minute)

## Architecture

```mermaid
flowchart LR
  subgraph Client
    W[React web app]
  end
  subgraph Server["Node.js / Express API"]
    A[REST routes] --> D[(PostgreSQL)]
    J[Background worker<br/><i>planned</i>] --> D
  end
  W -->|HTTPS / JSON| A
  J -->|extract role, deadline, skills| L[LLM API<br/><i>planned</i>]
  CI[GitHub Actions] -->|lint · typecheck · test · docker build| Server
```

- **API**: TypeScript, Express 5, `pg` (raw SQL, no ORM), Zod for validation, Pino for structured JSON logs.
- **Database**: PostgreSQL 17. Schema changes are plain SQL migrations in `apps/api/migrations/`, applied by a small runner (`src/db/migrate.ts`).
- **Tests**: Vitest + Supertest against a real Postgres, both locally and in CI.
- **CI**: GitHub Actions on every push and PR (see `.github/workflows/ci.yml`).

## Running locally

Requirements: Node 24 (`nvm use`), Docker.

```bash
npm install
docker compose up -d db          # Postgres on :5432 (also creates jobtracker_test)
cp .env.example apps/api/.env
npm run migrate
npm run dev                      # http://localhost:3000/health/ready
npm test                         # wipes and re-migrates jobtracker_test
```

Or run everything in containers: `docker compose up --build`.

> **Docker Desktop must be running** for any `docker` command. If you see
> "failed to connect to the docker API", open Docker Desktop and try again.

### Local ports

| Port | Service | Started by |
|------|---------|------------|
| 5432 | PostgreSQL (in Docker) | `docker compose up -d db` |
| 3000 | API (backend) | `npm run dev` |
| 5173 | Web app (frontend, Week 2) | — |

## Repository layout

```
apps/
  api/
    migrations/        SQL migrations, applied in filename order
    src/
      app.ts           builds the Express app (imported by tests)
      server.ts        starts the HTTP server, graceful shutdown
      config.ts        env var validation (fails fast on startup)
      db/              connection pool + migration runner
      routes/          route modules
    test/              integration tests against real Postgres
  web/                 React app (Week 2)
docs/
  BUILD_LOG.md         what broke and how it was fixed
  DECISIONS.md         why the main choices were made
.github/workflows/     CI
```

## Data model

`users` 1─* `resume_versions` 1─* `applications` (and `users` 1─* `applications`). A composite foreign key ensures an application can only reference a resume owned by the same user. See [`001_init.sql`](apps/api/migrations/001_init.sql).

## API

All endpoints return JSON. Until auth is added, the user is identified by a
temporary `x-user-id` header (development only, on a feature branch).

| Method | Path | Description | Success | Errors |
|--------|------|-------------|---------|--------|
| GET | `/api/applications` | List my applications | `200` list | `401` |
| POST | `/api/applications` | Create an application | `201` created item | `400`, `401` |
| GET | `/api/applications/:id` | Get one application | `200` item | `401`, `404` |
| PATCH | `/api/applications/:id` | Update some fields | `200` updated item | `400`, `401`, `404` |
| DELETE | `/api/applications/:id` | Delete an application | `204` | `401`, `404` |

Another user's application returns `404`, not `403`, so the API never reveals
that an ID exists. Dates are returned as `YYYY-MM-DD` strings.

## Roadmap

- [x] Week 1: API skeleton, schema, Docker Compose, CI
- [ ] First deploy (hello version)
- [ ] Auth, CRUD for applications, React UI
- [ ] Posting import: background job, LLM extraction, schema validation, retries
- [ ] Extraction accuracy evaluation on ~30 hand-labelled postings
- [ ] Playwright E2E tests in CI
- [ ] Deadline reminders
