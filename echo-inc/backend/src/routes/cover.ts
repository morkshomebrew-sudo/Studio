import type { FastifyInstance } from "fastify";
import fs from "node:fs";
import path from "node:path";
import { db, projectDir } from "../db.js";
import type { ProjectRow } from "../types.js";

const EXT_BY_MIME: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/jpg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

export default async function coverRoutes(app: FastifyInstance) {
  app.post("/api/projects/:id/cover", async (req, reply) => {
    const { id } = req.params as { id: string };
    const project = db.prepare("SELECT * FROM projects WHERE id = ?").get(id) as ProjectRow | undefined;
    if (!project) return reply.code(404).send({ error: "Project not found." });

    const body = req.body as Buffer;
    if (!body || body.length === 0) return reply.code(400).send({ error: "Empty image upload." });

    const mimeType = ((req.headers["content-type"] as string) || "image/jpeg").split(";")[0].trim();
    const ext = EXT_BY_MIME[mimeType];
    if (!ext) return reply.code(400).send({ error: "Unsupported image type. Use JPEG, PNG, or WebP." });

    const imagesDir = path.join(projectDir(id), "images");
    fs.mkdirSync(imagesDir, { recursive: true });
    // Remove any previous cover under a different extension.
    for (const oldExt of new Set(Object.values(EXT_BY_MIME))) {
      const oldPath = path.join(imagesDir, `cover.${oldExt}`);
      if (fs.existsSync(oldPath)) fs.rmSync(oldPath);
    }
    const fileName = `cover.${ext}`;
    fs.writeFileSync(path.join(imagesDir, fileName), body);

    const relativePath = path.join("images", fileName);
    db.prepare("UPDATE projects SET cover_image = ?, updated_at = ? WHERE id = ?").run(
      relativePath,
      new Date().toISOString(),
      id
    );
    return reply.send({ coverImage: relativePath });
  });

  app.get("/api/projects/:id/cover/image", async (req, reply) => {
    const { id } = req.params as { id: string };
    const project = db.prepare("SELECT * FROM projects WHERE id = ?").get(id) as ProjectRow | undefined;
    if (!project?.cover_image) return reply.code(404).send({ error: "No cover set." });

    const absolutePath = path.join(projectDir(id), project.cover_image);
    if (!fs.existsSync(absolutePath)) return reply.code(404).send({ error: "Cover file missing on disk." });

    const ext = path.extname(absolutePath).replace(".", "");
    reply.header("Content-Type", ext === "png" ? "image/png" : ext === "webp" ? "image/webp" : "image/jpeg");
    reply.header("Cache-Control", "no-store");
    return reply.send(fs.createReadStream(absolutePath));
  });

  app.delete("/api/projects/:id/cover", async (req, reply) => {
    const { id } = req.params as { id: string };
    const project = db.prepare("SELECT * FROM projects WHERE id = ?").get(id) as ProjectRow | undefined;
    if (!project) return reply.code(404).send({ error: "Project not found." });
    if (project.cover_image) {
      const absolutePath = path.join(projectDir(id), project.cover_image);
      fs.rm(absolutePath, { force: true }, () => {});
    }
    db.prepare("UPDATE projects SET cover_image = NULL, updated_at = ? WHERE id = ?").run(new Date().toISOString(), id);
    return reply.code(204).send();
  });
}
