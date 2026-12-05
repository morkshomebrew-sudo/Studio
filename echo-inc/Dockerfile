# syntax=docker/dockerfile:1

# --- Stage 1: build the frontend static bundle ---
FROM node:22-bookworm-slim AS frontend-build
WORKDIR /app/frontend
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci
COPY frontend/ ./
RUN npm run build

# --- Stage 2: install backend deps + compile TypeScript ---
FROM node:22-bookworm-slim AS backend-build
WORKDIR /app/backend
COPY backend/package.json backend/package-lock.json ./
# --ignore-scripts: better-sqlite3 ships prebuilt binaries for every platform
# inside its own npm package already (no download, no compiler needed) — but
# npm still auto-runs a useless "node-gyp rebuild" install step whenever it
# sees a binding.gyp file with no explicit install script. That step needs
# Python/build tools we don't want in this image and can fail outright in
# network-restricted environments. Skipping lifecycle scripts avoids it
# entirely; better-sqlite3 picks its bundled prebuild at require-time either way.
RUN npm ci --ignore-scripts
COPY backend/ ./
RUN npm run build

# --- Stage 3: slim runtime image ---
FROM node:22-bookworm-slim AS runtime
WORKDIR /app/backend

# ffmpeg powers audiobook assembly (concatenating takes, silence, MP3
# encoding) — see backend/src/audio.ts. Not needed for writing/recording,
# only for the "Export MP3" step, but the image needs it either way.
RUN apt-get update && apt-get install -y --no-install-recommends ffmpeg \
    && rm -rf /var/lib/apt/lists/*

ENV NODE_ENV=production
ENV HOST=0.0.0.0
ENV PORT=4310
# Data (SQLite db + exported files) lives here — mount this as a volume
# so it survives container rebuids/restarts.
ENV ECHOINK_DATA_DIR=/app/backend/data

COPY backend/package.json backend/package-lock.json ./
RUN npm ci --omit=dev --ignore-scripts

COPY --from=backend-build /app/backend/dist ./dist
COPY --from=frontend-build /app/frontend/dist ../frontend/dist

EXPOSE 4310

CMD ["node", "dist/server.js"]
