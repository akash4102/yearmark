# Yearmark

**Make the year count.** Yearmark is a year-long goal tracker for every part of your life — health, finance, education, career, personal growth and relationships. Set goals for a calendar year, log progress in one tap, and see at a glance whether you are ahead of or behind a steady pace. Open the report to compare, day by day, what a steady pace *should* have produced with what you *actually* did.

## Highlights

- **Unlimited goals for any year** — each goal has a title, note, life area, icon, target, unit, date window and check-in rhythm (daily, weekly, monthly or flexible).
- **Two ways to make progress**
  - **Build up** — each log adds to your total (pages read, litres of water, gym days, savings…).
  - **Pay down** — each log reduces what is left (EMI, loan, debt). Overpayments are rejected, and logging the full remainder marks the goal complete.
- **One-tap quick logging** — every goal card has a quick-log button. The quick amount is derived automatically from the target and rhythm (target ÷ days / weeks / months), and you can override it per goal. A toast with **Undo** follows every quick log.
- **Full history editing** — open any goal to see its stats, pace note, progress-vs-pace chart and complete check-in history. Every entry can be edited or deleted.
- **Pace scoring** — Yearmark compares achieved progress with the share of the goal's timeline that has elapsed:
  - *Expected %* = elapsed days in the goal window ÷ days in the window (inclusive, capped at 100%).
  - *Pace score* = actual % ÷ expected % × 100.
  - Statuses: **Completed**, **Ahead** (≥ 110), **On track** (≥ 85), **Behind** (≥ 55), **Off track**, **Upcoming**, **Missed**, plus **Early start** for progress logged before a goal's start date.
- **Dashboard (Overview)** — hero ring with overall completion, stat cards, goal cards with quick log, momentum chart, daily focus checklist, life-area breakdown, recent activity and a consistency heatmap.
- **Goal library (Goals)** — search, filter by life area, and sort by "needs attention", newest, most progress or A–Z.
- **Progress report (Report)** — pick any day of the year with the slider, jump buttons (Today / Day 1, Day 100, Halfway, Year end) or a date picker, and get:
  - expected vs achieved for that day, pace score, goals on track and check-ins;
  - an expected-vs-actual chart across all 365 days;
  - a month-by-month tile grid (plan vs done);
  - a goal-by-goal table with expected value, achieved, remaining, on-pace days, score and status;
  - **Export CSV** and a print-friendly **Print / PDF** layout.
- **Nine starter templates** — 4L water, multivitamin, gym every day, daily protein, 1,000 pages, meditation, monthly savings, EMI/loan pay-down and a car fund — resolved for the chosen year (leap years get 366 days / 1,464 L).
- **Built for every screen** — sidebar on desktop, bottom navigation on tablets and phones; modals, forms and tables all adapt.

## Tech stack

| Layer    | Choice                                                                 |
| -------- | ---------------------------------------------------------------------- |
| Frontend | React 18, Vite 6, Recharts 2, lucide-react, Fontsource (Fraunces + Manrope) |
| Backend  | Node.js 24, Express 4, built-in `node:sqlite` (`DatabaseSync`)          |
| Storage  | SQLite file at `server/data/yearmark.db` (created automatically)       |
| Tests    | `node --test` against an in-memory database                            |

No external services, accounts or API keys are needed.

## Getting started

Requires **Node.js 24 or newer** (the server uses the built-in `node:sqlite` module).

```bash
npm install        # installs both workspaces (server + client)

# Development: API on :4000, Vite dev server on :5173 (proxies /api)
npm run dev

# Production: build the client, then serve API + app from :4000
npm run build
npm start
```

Then open <http://localhost:4000> (production) or <http://localhost:5173> (dev).

### Scripts

| Command         | What it does                                                        |
| --------------- | ------------------------------------------------------------------- |
| `npm run dev`   | Runs the API (`node --watch`) and Vite dev server together         |
| `npm run build` | Builds the production client into `client/dist`                    |
| `npm start`     | Starts the Express server on port 4000 and serves `client/dist`    |
| `npm test`      | Runs the API test suite (in-memory SQLite)                         |

### Configuration

| Variable        | Default                          | Purpose                       |
| --------------- | -------------------------------- | ----------------------------- |
| `PORT`          | `4000`                           | Port for the Express server   |
| `YEARMARK_DB`   | `server/data/yearmark.db`        | SQLite database file location |

Locally, `npm start` and `npm run dev` load a `.env` file from the project root when one exists — copy `.env.example` to `.env` to override the defaults. On a hosting platform, set the same names as service variables instead.

The database and its parent folder are created on first start. To start over, stop the server and delete `server/data/yearmark.db*`.

## Deploying

Yearmark needs a host that can run Node 24 and keep a file on disk, because its database is a single SQLite file. Hosts whose free tiers wipe the filesystem (for example Render's free web services) will lose data; a persistent volume or a small VM works.

### Railway (free plan)

The repository is ready to deploy on [Railway](https://railway.com) as a single service with a persistent volume:

- **`Dockerfile`** — multi-stage `node:24-slim` image; builds the React client, prunes dev dependencies, runs `node server/src/index.js`, exposes `PORT`, and defaults to `YEARMARK_DB=/data/yearmark.db`. Railway detects the root Dockerfile automatically.
- **`.railway/railway.ts`** — Railway Infrastructure as Code (the current replacement for the deprecated `railway.json` / `railway.toml`). It declares the `yearmark` project, the `yearmark` service sourced from `github("akash4102/yearmark")` on `main`, the Dockerfile builder, the `/api/health` healthcheck, 1 replica, the two environment variables and the `yearmark-data` volume mounted at `/data`.
- **`AGENTS.md`** — deployment notes read by coding agents and the Railway Agent (volume path, env vars, single-replica SQLite rule, free-plan limits).

#### Option A — Railway CLI (creates everything from `.railway/railway.ts`)

```bash
# One-time installs
brew install railway        # or: npm i -g @railway/cli
npm ci                      # installs the `railway` IaC SDK used to evaluate .railway/railway.ts

railway login               # opens the browser; signs up or signs in
railway init --name yearmark   # creates and links an empty project
railway config plan         # previews: + create service yearmark, + create volume yearmark-data, + variables
railway config apply        # creates the service, volume mount, env vars and settings
railway up                  # first deploy from the linked repo (or push to main once GitHub source is connected)
railway domain              # creates the free https://<name>.up.railway.app domain
```

If Railway asks you to connect GitHub while applying, approve the Railway GitHub App for `akash4102/yearmark` — that is what enables automatic deploys on every push to `main` (and requires your GitHub account to have contributor access to the repo).

#### Option B — Railway dashboard (no CLI)

1. Go to <https://railway.com/new> → **Deploy from GitHub repo** → pick `akash4102/yearmark` (grant the Railway GitHub App access if asked) → **Deploy Now**. Railway uses the root `Dockerfile` automatically; no build or start command is needed.
2. Open the service → **Settings → Volumes → Add Volume**, mount path `/data`. (Or right-click the canvas → **Volume** → attach to the service at `/data`.)
3. **Variables** tab → add `YEARMARK_DB=/data/yearmark.db` and `NODE_ENV=production` (`PORT` is injected by Railway).
4. **Settings → Networking → Generate Domain** → gives you `https://<name>.up.railway.app`.
5. **Settings → Healthcheck** → path `/api/health` (optional but recommended); keep replicas at **1**.

Without the `/data` volume, the SQLite database is wiped on every deploy, restart or sleep-wake — always add it before entering real data.

#### Free-plan facts (Railway, December 2026)

- **$0/month, no credit card**: $5 of usage credit each month, 1 project, up to 3 services, 1 volume of 0.5 GB, 1 vCPU / 0.5 GB RAM per service, 1 replica.
- **Serverless sleep**: services sleep after 5–10 minutes without outbound traffic and wake on the next request (the first page load after idle can take a few seconds). The SQLite volume keeps its data while asleep.
- **No region choice** on Free — Railway places the service and volume. **Custom domains and volume backups** need a paid plan; the free `*.up.railway.app` domain includes HTTPS.
- **Trial → Free**: new accounts start with a 30-day Trial. When it ends, switch the workspace to the **Free** plan from the Plans page so the service keeps running at $0.
- **Builds happen on Railway**: `client/dist` is gitignored, so do not expect it to exist in the repo — the Dockerfile builds it.

### Docker (other hosts or local)

```bash
# Build and run locally with a named volume
docker build -t yearmark .
docker run --rm -p 4000:4000 -v yearmark_data:/data yearmark
```

- **Fly.io** — `fly launch --no-deploy`, add a volume (`fly volumes create yearmark_data --size 1`) mounted at `/data`, then `fly deploy`.
- **Oracle Cloud / any VPS** — install Node 24, clone the repo, run `npm ci && npm run build`, keep `npm start` alive with `systemd`, and put Caddy or nginx in front for HTTPS. Free subdomains such as DuckDNS work with Let's Encrypt.

### Backups

The SQLite database is a single file (`YEARMARK_DB`). Copy it somewhere off the host now and then — free hosting volumes are not backed up automatically.

### Security

Yearmark has no built-in login, so anyone who knows the URL can view and edit goals. Put the deployment behind Cloudflare Access (free for small teams) or a similar gate if you want it private.

## Using Yearmark

- **Default year** — in December the app opens on the coming year (so in December 2026 it opens on 2027); any other month it opens on the current year. Switch years from the selector in the top bar (offered range: last year through three years ahead).
- **Empty state** — a year with no goals shows an onboarding card with one-click templates.
- **Dashboard vs report** — the dashboard counts every logged entry, so early check-ins for a future-dated goal show up immediately. The report is strictly *as of* the chosen day: check-ins dated after that day are never included.
- **Editing dates** — a goal's start/end date can be changed, but it must stay inside the goal's year and still contain every existing check-in.

## API

All endpoints are JSON under `/api`. Errors respond with `{ "error": "message", ... }`.

| Method   | Path                    | Description                                                        |
| -------- | ----------------------- | ------------------------------------------------------------------ |
| `GET`    | `/api/health`           | Health check                                                       |
| `GET`    | `/api/goals?year=2027`  | List goals for a year (each with its logs and derived totals)      |
| `POST`   | `/api/goals`            | Create a goal                                                      |
| `GET`    | `/api/goals/:id`        | Get one goal                                                       |
| `PUT`    | `/api/goals/:id`        | Update a goal                                                      |
| `DELETE` | `/api/goals/:id`        | Delete a goal and its logs                                         |
| `POST`   | `/api/goals/:id/logs`   | Add a check-in `{ amount, date, note }`                            |
| `PUT`    | `/api/logs/:id`         | Edit a check-in                                                    |
| `DELETE` | `/api/logs/:id`         | Delete a check-in                                                  |

Goal fields: `year`, `title`, `description`, `category` (`health`, `finance`, `education`, `career`, `personal`, `relationships`, `other`), `icon`, `mode` (`build` | `reduce`), `targetValue`, `unit`, `cadence` (`daily` | `weekly` | `monthly` | `flexible`), `quickAmount` (optional — derived when omitted), `startDate`, `endDate`.

Goals are returned with derived `achieved`, `remaining`, `progressPct`, `logCount` and `lastLogged` values. Adding a payment larger than the remaining balance on a pay-down goal returns `422` with the current `remaining` amount.

## Project structure

```
yearmark/
├── package.json              # npm workspaces, scripts, engines (Node >= 24)
├── package-lock.json
├── Dockerfile                # multi-stage production image (Node 24, volume at /data)
├── .dockerignore
├── .railway/railway.ts       # Railway Infrastructure as Code (service, volume, env, healthcheck)
├── AGENTS.md                 # deployment contract for agents / Railway Agent
├── .env.example              # PORT / YEARMARK_DB template for local .env
├── .nvmrc                    # Node 24
├── .gitignore
├── server/
│   ├── src/app.js            # Express app: REST API, validation, SPA fallback
│   ├── src/db.js             # node:sqlite connection + schema
│   ├── src/index.js          # HTTP entry point (PORT, YEARMARK_DB)
│   ├── src/constants.js      # categories, icons, cadences, modes
│   ├── tests/api.test.js     # API tests (node --test, in-memory DB)
│   └── data/                 # SQLite database lives here at runtime
└── client/
    ├── src/App.jsx           # state, actions, modals, toasts, routing (hash)
    ├── src/api.js            # fetch wrapper for the API
    ├── src/data.js           # categories, icons, templates, quick-amount logic
    ├── src/lib/              # dates, formatting, metrics (pace, series, months)
    ├── src/views/            # Overview, Goals, Report
    ├── src/components/       # cards, modals, charts, heatmap, sidebar…
    ├── src/*.css             # design tokens, layout, components, views, print
    └── dist/                 # production build output (npm run build)
```

## Design

Warm oatmeal background, deep forest sidebar, gold accents and terracotta life-area colours; Fraunces for display headings and Manrope for interface text. On screens up to 1024px the sidebar becomes a fixed bottom navigation bar, and the report has a dedicated print stylesheet that drops navigation, controls and shadows so it saves cleanly as a PDF.
