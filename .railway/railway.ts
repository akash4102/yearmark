import { defineRailway, github, project, service, volume } from "railway/iac";

/**
 * Railway Infrastructure as Code for Yearmark (https://github.com/akash4102/yearmark).
 *
 * Preview changes with `railway config plan` and apply them with `railway config apply`
 * from the repository root after `railway login` and `railway link`.
 *
 * Railway does not read this file during a build/deploy; it is evaluated by the
 * Railway CLI (or the Railway Agent / MCP server) to create and update the
 * project's service, volume, variables, and settings.
 */
export default defineRailway(() => {
  // Goals and logs live in one SQLite file on this volume, mounted at /data.
  // Omit size/region so Railway uses the plan defaults (0.5 GB on Free) and
  // places it with the service.
  const data = volume("yearmark-data");

  const web = service("yearmark", {
    // Railway pulls main on every push and auto-deploys (GitHub autodeploys).
    source: github("akash4102/yearmark", { branch: "main" }),
    // The repo root has a multi-stage Dockerfile that builds the React client
    // and runs `node server/src/index.js` on the injected $PORT.
    build: { builder: "DOCKERFILE", dockerfilePath: "Dockerfile" },
    healthcheck: "/api/health",
    healthcheckTimeout: 60,
    // SQLite is a single-writer file database: keep exactly one replica.
    replicas: 1,
    env: {
      NODE_ENV: "production",
      YEARMARK_DB: "/data/yearmark.db",
    },
    volumeMounts: {
      "/data": data,
    },
  });

  return project("yearmark", {
    resources: [web, data],
  });
});
