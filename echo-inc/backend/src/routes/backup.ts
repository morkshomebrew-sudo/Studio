import { ZipArchive } from "archiver";
import type { FastifyInstance } from "fastify";
import fs from "node:fs";
import path from "node:path";
import { db, projectDir } from "../db.js";
import { chapterFromRow, projectFromRow, sectionFromRow, takeFromRow, voiceFromRow } from "../types.js";
import type { ChapterRow, ProjectRow, SectionRow, TakeRow, VoiceRow } from "../types.js";

function slugify(text: string): string {
  return (
    text
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/(^-|-$)/g, "") || "untitled"
  );
}

export default async function backupRoutes(app: FastifyInstance) {
  app.post("/api/exports/backup", async (req, reply) => {
    const { projectId } = req.body as { projectId: string };
    const projectRow = db.prepare("SELECT * FROM projects WHERE id = ?").get(projectId) as ProjectRow | undefined;
    if (!projectRow) return reply.code(404).send({ error: "Project not found." });
    const project = projectFromRow(projectRow);

    const chapters = (db.prepare("SELECT * FROM chapters WHERE project_id = ? ORDER BY position ASC").all(projectId) as ChapterRow[]).map(
      chapterFromRow
    );
    const voices = (db.prepare("SELECT * FROM voices WHERE project_id = ? ORDER BY created_at ASC").all(projectId) as VoiceRow[]).map(
      voiceFromRow
    );
    const chapterIds = chapters.map((c) => c.id);
    const sections: ReturnType<typeof sectionFromRow>[] = [];
    const takesBySection: Record<string, ReturnType<typeof takeFromRow>[]> = {};
    for (const chapterId of chapterIds) {
      const rows = db.prepare("SELECT * FROM sections WHERE chapter_id = ? ORDER BY start_offset ASC").all(chapterId) as SectionRow[];
      for (const row of rows) {
        const section = sectionFromRow(row);
        sections.push(section);
        const takeRows = db.prepare("SELECT * FROM takes WHERE section_id = ? ORDER BY take_number ASC").all(section.id) as TakeRow[];
        takesBySection[section.id] = takeRows.map(takeFromRow);
      }
    }

    const manifest = {
      formatVersion: 1,
      exportedAt: new Date().toISOString(),
      project,
      chapters,
      voices,
      sections,
      takes: takesBySection,
    };

    const dir = projectDir(projectId);
    const exportRoot = path.join(dir, "exports", new Date().toISOString().slice(0, 10));
    fs.mkdirSync(exportRoot, { recursive: true });
    const outputPath = path.join(exportRoot, `${slugify(project.title)}.echoink.zip`);

    await new Promise<void>((resolve, reject) => {
      const output = fs.createWriteStream(outputPath);
      const archive = new ZipArchive({ zlib: { level: 9 } });
      output.on("close", resolve);
      archive.on("error", reject);
      archive.pipe(output);

      archive.append(JSON.stringify(manifest, null, 2), { name: "project.json" });

      // Manuscript as clean markdown too, for portability outside Echo Ink.
      for (const chapter of chapters) {
        archive.append(chapter.content, { name: `manuscript/${slugify(chapter.title)}.md` });
      }

      // Raw audio + images straight from the project's data directory,
      // skipping any previously generated exports to avoid nesting backups.
      const audioDir = path.join(dir, "audio");
      if (fs.existsSync(audioDir)) archive.directory(audioDir, "audio");
      const imagesDir = path.join(dir, "images");
      if (fs.existsSync(imagesDir)) archive.directory(imagesDir, "images");

      archive.finalize();
    });

    return reply.send({ files: [outputPath] });
  });
}
