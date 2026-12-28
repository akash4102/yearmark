# Railway configuration

`.railway/railway.ts` is the Railway Infrastructure as Code definition for the `yearmark` project. It declares:

- service `yearmark` sourced from GitHub `akash4102/yearmark` (`main`), built with the root `Dockerfile`
- healthcheck `/api/health`, 1 replica
- environment variables `NODE_ENV=production` and `YEARMARK_DB=/data/yearmark.db`
- volume `yearmark-data` mounted at `/data` (the SQLite database lives here)

Railway does not read this directory during a normal build/deploy. Apply it with the [Railway CLI](https://docs.railway.com/cli):

```bash
railway login
railway init --name yearmark   # once, to create and link an empty project
railway config plan            # preview changes
railway config apply           # create/update service, volume, variables, settings
railway domain                 # generate https://<name>.up.railway.app
```

The `railway` npm package is a root devDependency so the CLI can evaluate `railway/iac`.

Do not add `railway.json` / `railway.toml`: Railway's Config as Code is deprecated and no longer read for new services (cutoff 2027-01-01).
