# syntax=docker/dockerfile:1

# ---- Build stage: install everything, compile the React client, drop dev dependencies ----
FROM node:24-slim AS build
WORKDIR /app

# Copy manifests first so dependency layers are cached between source changes.
COPY package.json package-lock.json ./
COPY server/package.json server/package.json
COPY client/package.json client/package.json
RUN npm ci

COPY server server
COPY client client
RUN npm run build && npm prune --omit=dev

# ---- Runtime stage: only what the server needs to run ----
FROM node:24-slim AS runtime
WORKDIR /app

ENV NODE_ENV=production \
    PORT=4000 \
    YEARMARK_DB=/data/yearmark.db

COPY --from=build /app/package.json ./package.json
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/server ./server
COPY --from=build /app/client/package.json ./client/package.json
COPY --from=build /app/client/dist ./client/dist

# Mount a persistent Railway volume at /data so the SQLite database survives restarts and redeploys.
# (Railway rejects the Dockerfile VOLUME instruction, so the mount is configured on the service.)
RUN mkdir -p /data
EXPOSE 4000

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:' + (process.env.PORT || 4000) + '/api/health').then((r) => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"

CMD ["node", "server/src/index.js"]
