import type { FastifyInstance } from "fastify";
import fs from "node:fs";
import path from "node:path";
import { db, projectDir } from "../db.js";
import { projectFromRow, type ChapterRow, type ProjectRow } from "../types.js";

function slugify(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "") || "untitled";
}

function frontMatter(project: ReturnType<typeof projectFromRow>): string {
  const lines = [`title: ${project.title}`];
  if (project.author) lines.push(`author: ${project.author}`);
  if (project.subtitle) lines.push(`subtitle: ${project.subtitle}`);
  if (project.language) lines.push(`language: ${project.language}`);
  if (project.series) lines.push(`series: ${project.series}`);
  if (project.bookNumber) lines.push(`book_number: ${project.bookNumber}`);
  if (project.publisher) lines.push(`publisher: ${project.publisher}`);
  if (project.isbn) lines.push(`isbn: ${project.isbn}`);
  if (project.copyright) lines.push(`copyright: ${project.copyright}`);
  return `---\n${lines.join("\n")}\n---\n\n`;
}

export default async function exportRoutes(app: FastifyInstance) {
  // Clean Markdown export — no Echo Ink internal metadata, voice labels, or notes.
  app.post("/api/exports/markdown", async (req, reply) => {
    const { projectId, mode } = req.body as { projectId: string; mode?: "single" | "chapters" };
    const projectRow = db.prepare("SELECT * FROM projects WHERE id = ?").get(projectId) as ProjectRow | undefined;
    if (!projectRow) return reply.code(404).send({ error: "Project not found." });
    const project = projectFromRow(projectRow);

    const chapterRows = db
      .prepare("SELECT * FROM chapters WHERE project_id = ? ORDER BY position ASC")
      .all(projectId) as ChapterRow[];

    const dir = projectDir(projectId);
    const exportRoot = path.join(dir, "exports", new Date().toISOString().slice(0, 10));
    fs.mkdirSync(exportRoot, { recursive: true });

    const bookSlug = slugify(project.title);

    if ((mode ?? "single") === "chapters") {
      const chaptersDir = path.join(exportRoot, "chapters");
      fs.mkdirSync(chaptersDir, { recursive: true });
      const files: string[] = [];
      chapterRows.forEach((c, idx) => {
        const filename = `${String(idx + 1).padStart(2, "0")}-${slugify(c.title)}.md`;
        const filePath = path.join(chaptersDir, filename);
        fs.writeFileSync(filePath, `# ${c.title}\n\n${c.content.trim()}\n`, "utf-8");
        files.push(filePath);
      });
      return reply.send({ mode: "chapters", files, directory: chaptersDir });
    }

    const singleFilePath = path.join(exportRoot, `${bookSlug}.md`);
    const body = chapterRows.map((c) => `# ${c.title}\n\n${c.content.trim()}`).join("\n\n---\n\n");
    fs.writeFileSync(singleFilePath, frontMatter(project) + body + "\n", "utf-8");
    return reply.send({ mode: "single", files: [singleFilePath], directory: exportRoot });
  });

  // Serve an exported file for download.
  app.get("/api/exports/download", async (req, reply) => {
    const { path: filePath } = req.query as { path: string };
    const projectsRoot = path.resolve(projectDir("").replace(/\/$/, ""), "..");
    const resolved = path.resolve(filePath);
    if (!resolved.startsWith(path.resolve(projectsRoot))) {
      return reply.code(400).send({ error: "Invalid path." });
    }
    if (!fs.existsSync(resolved)) return reply.code(404).send({ error: "File not found." });
    reply.header("Content-Disposition", `attachment; filename="${path.basename(resolved)}"`);
    return reply.send(fs.createReadStream(resolved));
  });
}
