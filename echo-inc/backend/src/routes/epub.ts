import type { FastifyInstance } from "fastify";
import fs from "node:fs";
import path from "node:path";
import { buildEpub } from "../epub.js";
import { db, projectDir } from "../db.js";
import { projectFromRow, type ChapterRow, type ProjectRow } from "../types.js";

function slugify(text: string): string {
  return (
    text
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/(^-|-$)/g, "") || "untitled"
  );
}

export default async function epubRoutes(app: FastifyInstance) {
  app.post("/api/exports/epub", async (req, reply) => {
    const { projectId } = req.body as { projectId: string };
    const projectRow = db.prepare("SELECT * FROM projects WHERE id = ?").get(projectId) as ProjectRow | undefined;
    if (!projectRow) return reply.code(404).send({ error: "Project not found." });
    const project = projectFromRow(projectRow);

    const chapterRows = db
      .prepare("SELECT * FROM chapters WHERE project_id = ? ORDER BY position ASC")
      .all(projectId) as ChapterRow[];
    if (chapterRows.length === 0) {
      return reply.code(400).send({ error: "This book has no chapters yet." });
    }

    const dir = projectDir(projectId);
    const coverImagePath = project.coverImage ? path.join(dir, project.coverImage) : null;

    const epubBuffer = await buildEpub(
      {
        title: project.title,
        author: project.author,
        subtitle: project.subtitle,
        language: project.language,
        publisher: project.publisher,
        copyright: project.copyright,
        isbn: project.isbn,
        description: project.description,
        coverImagePath,
      },
      chapterRows.map((c) => ({ title: c.title, markdown: c.content }))
    );

    const exportRoot = path.join(dir, "exports", new Date().toISOString().slice(0, 10));
    fs.mkdirSync(exportRoot, { recursive: true });
    const outputPath = path.join(exportRoot, `${slugify(project.title)}.epub`);
    fs.writeFileSync(outputPath, epubBuffer);

    return reply.send({ files: [outputPath] });
  });
}
