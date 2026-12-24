# budget-api

Express.js API for the budget feature. It accepts job requests and stores them durably in PostgreSQL for `budget-worker` (`apps/budget-worker`) to claim and process. Structured like `video-api`.

**Status: early.** Job queue plus raw YNAB ingestion; the modelled budget domain is not built yet.

## Routes

- `GET /healthz` — liveness (from `@abbottland/express`).
- `GET /readyz` — readiness; `200` if Postgres is reachable and the schema is current, `503` otherwise.
- `POST /jobs` — create a job. Body is `{ operation, parameters }`, discriminated on `operation` (`src/schemas/jobs.ts`). Operations: `hello` (`parameters: { name? }`), `ynab_sync` (see [YNAB ingestion](../../docs/budget/ynab-ingestion.md)) `ynab_transform` (see [YNAB typed tables](../../docs/budget/ynab-tables.md)) and `apply_filter_selections` (no parameters).
- `GET /jobs?status=<pending|processing|completed|failed>` — list jobs, newest first (max 100).
- `GET /jobs/runs?limit=&offset=` — one page of sync runs (the `ynab_sync` → `ynab_transform` → `apply_filter_selections` chain plus any re-sync, grouped by run id), newest first, each with its jobs, plus `total` runs. Backs the paginated list on home-hud `/budget/sync` (`?runsPage=N`).
- `GET /jobs/:id` — fetch one job.
- `GET /ynab/sync-state` — YNAB delta cursor per plan/endpoint.
- `GET /ynab/sync-runs`, `GET /ynab/plans`, `GET /ynab/raw-responses` — metadata for the home-hud YNAB page (never raw payloads).
- `GET /ynab/raw-responses/export?limit=&after=` — full raw responses **with payloads**, oldest first, keyset paged (`next` cursor). Only for `local:pull-remote`; payloads are personal financial data.
- `GET|POST /filter-selections`, `GET|PUT|DELETE /filter-selections/:id`, `POST /filter-selections/preview`, `GET /filter-selections/audit`, `GET /ynab/reference` — filter rules, live preview, audit log and picker data; see [Filter rules](../../docs/budget/filter-selections.md).
- `GET /docs` — Swagger UI, generated from the Zod schemas (`src/openapi.ts`).

Schema and migrations live in `@abbottland/budget-db` (`packages/budget-db`), shared with `budget-worker`. The app applies pending migrations itself at startup under an advisory lock; see [Postgres & Drizzle](../../docs/dev-guide-postgres-drizzle.md).

## Adding a job type

1. Add a branch to `createJobSchema` in `src/schemas/jobs.ts` (and the OpenAPI doc picks it up).
2. Add a handler in `apps/budget-worker/src/worker/operations/` and register it in that folder's `index.ts`.

## Development

Port `4005`. Postgres is published on host port `5432`, so it conflicts with `video-api`'s dev dependency if both are up.

```sh
cp sample.env .env
pnpm dev:deps        # starts Postgres only; the app migrates itself on start
pnpm dev             # tsc-watch + node
pnpm test:unit
pnpm test:int        # needs dev:deps running; runs in its own throwaway DB (budget_api_test)
pnpm dev:deps:down
```

Schema changes: edit `packages/budget-db/src/schema/*.ts`, add the file to `drizzle.config.ts` if new, then `DATABASE_URL=... pnpm --filter @abbottland/budget-db db:generate` and commit the migration.

## Refreshing the local database from prod

Gets the local Postgres to a prod-like state (same pattern as `homelab-api`). Data flows one way, remote → local: the remote is read over its HTTP API (GET only) and the scripts refuse to run (`RemoteDatabaseTargetError`) unless `POSTGRES_HOST` is `localhost`, `127.0.0.1` or `::1`.

```sh
pnpm local:reset-from-remote   # wipe local DB, start a fresh one, pull; REMOTE_BUDGET_API_URL overrides the prod default
pnpm local:pull-remote         # only the pull, into whatever local DB is running (upserts, never deletes)
```

`local:reset-from-remote` runs `dev:deps:down` (destroys the container **and its volume**), `dev:deps`, then `local:pull-remote`, which applies every migration and copies the source-of-truth tables from `https://budget-api.local.abbottland.io`: raw YNAB responses (ids kept), delta cursors, filter rules and the filter audit log. It then queues a `ynab_transform` rebuild job; start `budget-worker` and it builds the typed tables from the raw rows, with no YNAB calls. The typed tables are not copied.

Re-running is safe: raw and audit rows are insert-if-missing by id, cursors and rules are upserts. The remote must already serve `GET /ynab/raw-responses/export`, so deploy this change to prod first. If `@abbottland/budget-db` changed since its last build, run `pnpm --filter @abbottland/budget-db build` first; the scripts use its compiled `dist`.
