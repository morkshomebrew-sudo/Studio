import cors from "@fastify/cors";
import staticPlugin from "@fastify/static";
import Fastify from "fastify";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import "./db.js"; // ensures schema is created on boot
import audiobookRoutes from "./routes/audiobook.js";
import backupRoutes from "./routes/backup.js";
import coverRoutes from "./routes/cover.js";
import epubRoutes from "./routes/epub.js";
import exportRoutes from "./routes/exports.js";
import overviewRoutes from "./routes/overview.js";
import projectRoutes from "./routes/projects.js";
import recordingRoutes from "./routes/recordings.js";
import sectionRoutes from "./routes/sections.js";
import voiceRoutes from "./routes/voices.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
// 30MB covers a generously long single line/paragraph of dialogue recorded
// as uncompressed-ish audio; recordings are per-section, not per-chapter.
const app = Fastify({ logger: true, bodyLimit: 30 * 1024 * 1024 });

// Fastify doesn't parse audio/* or image/* bodies by default — take and
// cover uploads arrive as raw binary blobs, not JSON/form data.
app.addContentTypeParser(/^audio\//, { parseAs: "buffer" }, (_req, body, done) => {
  done(null, body);
});
app.addContentTypeParser(/^image\//, { parseAs: "buffer" }, (_req, body, done) => {
  done(null, body);
});

// Allow same-origin by default (no CORS needed once frontend+backend share a
// port behind the tunnel); still permissive for local dev across ports.
await app.register(cors, { origin: true });
await app.register(projectRoutes);
await app.register(overviewRoutes);
await app.register(exportRoutes);
await app.register(voiceRoutes);
await app.register(sectionRoutes);
await app.register(recordingRoutes);
await app.register(audiobookRoutes);
await app.register(coverRoutes);
await app.register(epubRoutes);
await app.register(backupRoutes);

app.get("/api/health", async () => ({ ok: true, app: "Echo Ink", phase: "1 — Manuscript" }));

// Serve the built frontend (frontend/dist) from the same server/port so a
// single Cloudflare Tunnel ingress rule covers the whole app. Set
// FRONTEND_DIST to override the path; defaults to the sibling frontend/dist
// produced by `npm run build` in frontend/.
const frontendDist = process.env.FRONTEND_DIST ?? path.join(__dirname, "..", "..", "frontend", "dist");

if (fs.existsSync(frontendDist)) {
  await app.register(staticPlugin, { root: frontendDist, prefix: "/" });
  // React Router client-side routes (e.g. /project/:id/write) need to resolve
  // to index.html so the SPA router can take over; only for non-API, non-file requests.
  app.setNotFoundHandler((req, reply) => {
    if (req.raw.url?.startsWith("/api/")) {
      return reply.code(404).send({ error: "Not found." });
    }
    return reply.sendFile("index.html");
  });
  app.log.info(`Serving frontend from ${frontendDist}`);
} else {
  app.log.warn(
    `No built frontend found at ${frontendDist} — run "npm run build" in frontend/ to serve it from this port. API-only for now.`
  );
}

const port = Number(process.env.PORT ?? 4310);
const host = process.env.HOST ?? "0.0.0.0";

app.listen({ port, host }).then(() => {
  app.log.info(`Echo Ink server ready — local-first, no cloud connection required.`);
});
