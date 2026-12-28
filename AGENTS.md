# AGENTS.md — Yearmark deployment notes

This file tells coding agents and the Railway Agent how this repository builds, runs, and must be deployed. Read it before changing deployment, hosting, database, or infrastructure files.

## What this app is

Yearmark is a year-long goal tracker. It is a single Node.js process:

- **Server:** Express 4 on Node 24 (`server/src/index.js`), REST API under `/api/*`, health check at `GET /api/health`, and static hosting of `client/dist` with SPA fallback.
- **Client:** React 18 + Vite 6, built into `client/dist` (gitignored — built during the build step).
- **Database:** one SQLite file using Node's built-in `node:sqlite` (`server/src/db.js`). No external database service is needed.

## Deploy target: Railway

Production runs as **one service** named `yearmark` built from the root `Dockerfile`, with **one persistent volume** mounted at `/data`.

| Setting | Value |
| --- | --- |
| Builder | Dockerfile (`Dockerfile` at repo root) |
| Start command (image CMD) | `node server/src/index.js` |
| Port | Railway-injected `PORT` (image defaults to `4000`); server listens on all interfaces |
| Health check | `GET /api/health` → `200 {"ok":true,"name":"yearmark-api"}` |
| Volume mount path | `/data` |
| Database path | `YEARMARK_DB=/data/yearmark.db` |
| Other env vars | `NODE_ENV=production` |
| Replicas | **1** — never scale horizontally; SQLite is a single-writer file database on one volume |
| Source | GitHub `akash4102/yearmark`, branch `main` |

Project-level infrastructure is declared in `.railway/railway.ts` (Railway Infrastructure as Code). Railway does **not** read `.railway/` during a build/deploy — apply it with the Railway CLI:

```bash
railway login
railway link            # or: railway init --name yearmark
railway config plan
railway config apply
railway domain          # exposes the service at https://<name>.up.railway.app
```

After the project exists, pushing to `main` auto-deploys through the GitHub source. Manual deploy: `railway up`, or `railway redeploy` for the latest commit.

## Why the volume matters

The container filesystem is ephemeral. Without the volume mounted at `/data`, every redeploy or restart wipes `yearmark.db`. With it, the database survives deploys, restarts, and Free-plan sleep. Keep `YEARMARK_DB=/data/yearmark.db` (the Dockerfile already defaults to this).

## Build and run locally

```bash
npm ci
npm run build           # builds client/dist
npm start               # serves app + API on http://localhost:4000
npm test                # 10 API tests (in-memory SQLite)
```

Docker equivalent:

```bash
docker build -t yearmark .
docker run --rm -p 4000:4000 -v yearmark_data:/data yearmark
```

## Rules for agents changing deployment

- **Do not add `railway.json` or `railway.toml`.** Railway's Config as Code is deprecated and no longer read for new services (hard cutoff 2027-01-01). Use `.railway/railway.ts` (Infrastructure as Code) for project/service/volume settings instead.
- **Do not remove or move the `/data` volume mount** or change the `YEARMARK_DB` path away from it.
- **Do not set replicas above 1** and do not add a managed database unless the app is migrated off SQLite first.
- **Do not commit** `server/data/*.db*`, `client/dist/`, `.env`, or `node_modules/` (all gitignored).
- Docker builds must stay `linux/amd64`-compatible on `node:24-slim` (the app requires Node 24 for built-in `node:sqlite`).
- The app has **no login**; anyone with the URL can edit goals. Do not expose additional admin or debug endpoints.

## Free plan constraints (Railway, Dec 2026)

- 1 project, up to 3 services, 1 volume of 0.5 GB per project, 0.5 GB RAM / 1 vCPU per service, 1 replica.
- Services run serverless and sleep after 5–10 minutes without outbound traffic, waking on the next request (first load may take a few seconds).
- $5 of usage credit per month; when it runs out the service pauses until the next cycle but the volume data is kept.
- Region is chosen by Railway on Free (no region picker). Custom domains and volume backups require paid plans; use the default `*.up.railway.app` domain.
- New accounts start on a 30-day Trial; switch to the Free plan from the workspace Plans page after the trial to keep running for $0.

## Key files

- `Dockerfile` — multi-stage build: `node:24-slim`, builds client, prunes dev deps, runs server, healthcheck, `/data` volume.
- `.dockerignore` — excludes `node_modules`, `client/dist`, `server/data`, `.env`, tests, git metadata.
- `.railway/railway.ts` — Railway IaC: project, service, GitHub source, Dockerfile builder, healthcheck, env, volume mount.
- `.nvmrc` / `package.json` `engines` — Node 24.
- `.env.example` — local-only env template (`PORT`, `YEARMARK_DB`); hosts set variables in Railway instead.
