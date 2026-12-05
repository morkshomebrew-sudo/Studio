import type { FastifyInstance } from "fastify";
import { nanoid } from "nanoid";
import { db } from "../db.js";
import {
  chapterFromRow,
  countWords,
  projectFromRow,
  type ChapterRow,
  type ProjectRow,
  type SectionRow,
} from "../types.js";

function now() {
  return new Date().toISOString();
}

/**
 * When manuscript text is edited, recording-section offsets can drift out of
 * sync (doc §54 flags this as a real technical challenge — full stable
 * anchoring is deferred to a later phase). As a practical stopgap for now:
 * find the common prefix/suffix between old and new content, and shift any
 * section that falls entirely before or after the edited span by the length
 * delta, so edits elsewhere in the chapter don't silently misalign
 * unrelated sections. Sections overlapping the edit itself are left as-is —
 * the user can re-highlight if needed.
 */
function shiftSectionOffsets(chapterId: string, oldContent: string, newContent: string) {
  if (oldContent === newContent) return;
  const sections = db.prepare("SELECT * FROM sections WHERE chapter_id = ?").all(chapterId) as SectionRow[];
  if (sections.length === 0) return;

  let prefixLen = 0;
  const maxPrefix = Math.min(oldContent.length, newContent.length);
  while (prefixLen < maxPrefix && oldContent[prefixLen] === newContent[prefixLen]) prefixLen++;

  let suffixLen = 0;
  const maxSuffix = Math.min(oldContent.length, newContent.length) - prefixLen;
  while (
    suffixLen < maxSuffix &&
    oldContent[oldContent.length - 1 - suffixLen] === newContent[newContent.length - 1 - suffixLen]
  ) {
    suffixLen++;
  }

  const oldEditEnd = oldContent.length - suffixLen;
  const delta = newContent.length - oldContent.length;
  const update = db.prepare("UPDATE sections SET start_offset = ?, end_offset = ?, updated_at = ? WHERE id = ?");
  const timestamp = now();

  for (const s of sections) {
    if (s.end_offset <= prefixLen) {
      continue; // entirely before the edit — untouched
    } else if (s.start_offset >= oldEditEnd) {
      update.run(s.start_offset + delta, s.end_offset + delta, timestamp, s.id); // entirely after — shift
    }
    // else: overlaps the edited span — left as-is, user can re-highlight
  }
}

/** Split a pasted/imported Markdown manuscript into chapters on H1 headings. */
function splitIntoChapters(markdown: string): { title: string; content: string }[] {
  const lines = markdown.replace(/\r\n/g, "\n").split("\n");
  const chapters: { title: string; content: string[] }[] = [];

  for (const line of lines) {
    const h1 = /^#\s+(.*)/.exec(line);
    if (h1) {
      chapters.push({ title: h1[1].trim() || "Untitled Chapter", content: [] });
      continue;
    }
    if (chapters.length === 0) {
      // Content before the first heading becomes an initial chapter.
      chapters.push({ title: "Chapter 1", content: [] });
    }
    chapters[chapters.length - 1].content.push(line);
  }

  if (chapters.length === 0) {
    chapters.push({ title: "Chapter 1", content: lines });
  }

  return chapters.map((c) => ({
    title: c.title,
    content: c.content.join("\n").trim(),
  }));
}

export default async function projectRoutes(app: FastifyInstance) {
  // List all projects, with word/chapter/audiobook summary for the dashboard.
  app.get("/api/projects", async () => {
    const rows = db.prepare("SELECT * FROM projects ORDER BY updated_at DESC").all() as ProjectRow[];
    return rows.map((row) => {
      const project = projectFromRow(row);
      const chapterRows = db
        .prepare("SELECT content FROM chapters WHERE project_id = ?")
        .all(project.id) as { content: string }[];
      project.chapterCount = chapterRows.length;
      project.wordCount = chapterRows.reduce((sum, c) => sum + countWords(c.content), 0);

      const sectionStats = db
        .prepare(
          `SELECT COUNT(*) AS total, SUM(CASE WHEN selected_take_id IS NOT NULL THEN 1 ELSE 0 END) AS recorded
           FROM sections s JOIN chapters c ON c.id = s.chapter_id WHERE c.project_id = ?`
        )
        .get(project.id) as { total: number; recorded: number | null };
      project.totalSections = sectionStats.total;
      project.recordedSections = sectionStats.recorded ?? 0;
      return project;
    });
  });

  app.post("/api/projects", async (req, reply) => {
    const body = req.body as Partial<ProjectRow> & { title: string };
    if (!body.title || !body.title.trim()) {
      return reply.code(400).send({ error: "Title is required." });
    }
    const id = `proj_${nanoid(10)}`;
    const timestamp = now();
    db.prepare(
      `INSERT INTO projects
        (id, title, author, subtitle, description, language, series, book_number,
         publisher, copyright, isbn, cover_image, chapter_order, created_at, updated_at)
       VALUES (@id, @title, @author, @subtitle, @description, @language, @series, @book_number,
               @publisher, @copyright, @isbn, @cover_image, '[]', @created_at, @updated_at)`
    ).run({
      id,
      title: body.title.trim(),
      author: body.author ?? null,
      subtitle: body.subtitle ?? null,
      description: body.description ?? null,
      language: body.language ?? null,
      series: body.series ?? null,
      book_number: body.book_number ?? null,
      publisher: body.publisher ?? null,
      copyright: body.copyright ?? null,
      isbn: body.isbn ?? null,
      cover_image: body.cover_image ?? null,
      created_at: timestamp,
      updated_at: timestamp,
    });
    const row = db.prepare("SELECT * FROM projects WHERE id = ?").get(id) as ProjectRow;
    return reply.code(201).send(projectFromRow(row));
  });

  app.get("/api/projects/:id", async (req, reply) => {
    const { id } = req.params as { id: string };
    const row = db.prepare("SELECT * FROM projects WHERE id = ?").get(id) as ProjectRow | undefined;
    if (!row) return reply.code(404).send({ error: "Project not found." });
    return projectFromRow(row);
  });

  app.patch("/api/projects/:id", async (req, reply) => {
    const { id } = req.params as { id: string };
    const existing = db.prepare("SELECT * FROM projects WHERE id = ?").get(id) as ProjectRow | undefined;
    if (!existing) return reply.code(404).send({ error: "Project not found." });

    const body = req.body as Partial<{
      title: string;
      author: string | null;
      subtitle: string | null;
      description: string | null;
      language: string | null;
      series: string | null;
      bookNumber: string | null;
      publisher: string | null;
      copyright: string | null;
      isbn: string | null;
      coverImage: string | null;
      chapterOrder: string[];
    }>;
    const merged: ProjectRow = {
      ...existing,
      title: body.title ?? existing.title,
      author: body.author !== undefined ? body.author : existing.author,
      subtitle: body.subtitle !== undefined ? body.subtitle : existing.subtitle,
      description: body.description !== undefined ? body.description : existing.description,
      language: body.language !== undefined ? body.language : existing.language,
      series: body.series !== undefined ? body.series : existing.series,
      book_number: body.bookNumber !== undefined ? body.bookNumber : existing.book_number,
      publisher: body.publisher !== undefined ? body.publisher : existing.publisher,
      copyright: body.copyright !== undefined ? body.copyright : existing.copyright,
      isbn: body.isbn !== undefined ? body.isbn : existing.isbn,
      cover_image: body.coverImage !== undefined ? body.coverImage : existing.cover_image,
      chapter_order: body.chapterOrder ? JSON.stringify(body.chapterOrder) : existing.chapter_order,
      updated_at: now(),
    };
    db.prepare(
      `UPDATE projects SET title=@title, author=@author, subtitle=@subtitle, description=@description,
        language=@language, series=@series, book_number=@book_number, publisher=@publisher,
        copyright=@copyright, isbn=@isbn, cover_image=@cover_image, chapter_order=@chapter_order,
        updated_at=@updated_at WHERE id=@id`
    ).run(merged);
    const row = db.prepare("SELECT * FROM projects WHERE id = ?").get(id) as ProjectRow;
    return projectFromRow(row);
  });

  app.delete("/api/projects/:id", async (req, reply) => {
    const { id } = req.params as { id: string };
    db.prepare("DELETE FROM projects WHERE id = ?").run(id);
    return reply.code(204).send();
  });

  // --- Chapters ---

  app.get("/api/projects/:id/chapters", async (req) => {
    const { id } = req.params as { id: string };
    const rows = db
      .prepare("SELECT * FROM chapters WHERE project_id = ? ORDER BY position ASC")
      .all(id) as ChapterRow[];
    return rows.map((r) => {
      const c = chapterFromRow(r);
      c.wordCount = countWords(c.content);
      return c;
    });
  });

  app.post("/api/projects/:id/chapters", async (req, reply) => {
    const { id } = req.params as { id: string };
    const project = db.prepare("SELECT * FROM projects WHERE id = ?").get(id) as ProjectRow | undefined;
    if (!project) return reply.code(404).send({ error: "Project not found." });

    const body = req.body as { title?: string; content?: string };
    const maxPos = db
      .prepare("SELECT COALESCE(MAX(position), -1) AS m FROM chapters WHERE project_id = ?")
      .get(id) as { m: number };
    const chapterId = `chap_${nanoid(10)}`;
    const timestamp = now();
    db.prepare(
      `INSERT INTO chapters (id, project_id, title, position, content, is_complete, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, 0, ?, ?)`
    ).run(chapterId, id, body.title?.trim() || "Untitled Chapter", maxPos.m + 1, body.content ?? "", timestamp, timestamp);

    const order: string[] = JSON.parse(project.chapter_order || "[]");
    order.push(chapterId);
    db.prepare("UPDATE projects SET chapter_order = ?, updated_at = ? WHERE id = ?").run(
      JSON.stringify(order),
      timestamp,
      id
    );

    const row = db.prepare("SELECT * FROM chapters WHERE id = ?").get(chapterId) as ChapterRow;
    return reply.code(201).send(chapterFromRow(row));
  });

  app.patch("/api/chapters/:chapterId", async (req, reply) => {
    const { chapterId } = req.params as { chapterId: string };
    const existing = db.prepare("SELECT * FROM chapters WHERE id = ?").get(chapterId) as ChapterRow | undefined;
    if (!existing) return reply.code(404).send({ error: "Chapter not found." });

    const body = req.body as Partial<{ title: string; content: string; position: number; isComplete: boolean }>;
    const merged = {
      title: body.title ?? existing.title,
      content: body.content ?? existing.content,
      position: body.position ?? existing.position,
      is_complete: body.isComplete !== undefined ? (body.isComplete ? 1 : 0) : existing.is_complete,
      updated_at: now(),
      id: chapterId,
    };
    if (body.content !== undefined && body.content !== existing.content) {
      shiftSectionOffsets(chapterId, existing.content, body.content);
    }
    db.prepare(
      "UPDATE chapters SET title=@title, content=@content, position=@position, is_complete=@is_complete, updated_at=@updated_at WHERE id=@id"
    ).run(merged);
    const row = db.prepare("SELECT * FROM chapters WHERE id = ?").get(chapterId) as ChapterRow;
    return chapterFromRow(row);
  });

  app.delete("/api/chapters/:chapterId", async (req, reply) => {
    const { chapterId } = req.params as { chapterId: string };
    const chapter = db.prepare("SELECT * FROM chapters WHERE id = ?").get(chapterId) as ChapterRow | undefined;
    if (!chapter) return reply.code(404).send();
    db.prepare("DELETE FROM chapters WHERE id = ?").run(chapterId);
    const project = db
      .prepare("SELECT * FROM projects WHERE id = ?")
      .get(chapter.project_id) as ProjectRow;
    const order: string[] = JSON.parse(project.chapter_order || "[]").filter((cid: string) => cid !== chapterId);
    db.prepare("UPDATE projects SET chapter_order = ?, updated_at = ? WHERE id = ?").run(
      JSON.stringify(order),
      now(),
      project.id
    );
    return reply.code(204).send();
  });

  app.post("/api/projects/:id/chapters/reorder", async (req, reply) => {
    const { id } = req.params as { id: string };
    const { chapterIds } = req.body as { chapterIds: string[] };
    const timestamp = now();
    const updatePos = db.prepare("UPDATE chapters SET position = ?, updated_at = ? WHERE id = ? AND project_id = ?");
    const txn = db.transaction((ids: string[]) => {
      ids.forEach((cid, idx) => updatePos.run(idx, timestamp, cid, id));
      db.prepare("UPDATE projects SET chapter_order = ?, updated_at = ? WHERE id = ?").run(
        JSON.stringify(ids),
        timestamp,
        id
      );
    });
    txn(chapterIds);
    return reply.send({ ok: true });
  });

  // Import a full Markdown manuscript, splitting on H1 headings into chapters.
  app.post("/api/projects/:id/import-markdown", async (req, reply) => {
    const { id } = req.params as { id: string };
    const project = db.prepare("SELECT * FROM projects WHERE id = ?").get(id) as ProjectRow | undefined;
    if (!project) return reply.code(404).send({ error: "Project not found." });

    const { markdown, replaceExisting } = req.body as { markdown: string; replaceExisting?: boolean };
    if (typeof markdown !== "string" || !markdown.trim()) {
      return reply.code(400).send({ error: "markdown is required." });
    }

    const parsed = splitIntoChapters(markdown);
    const timestamp = now();

    const txn = db.transaction(() => {
      if (replaceExisting) {
        db.prepare("DELETE FROM chapters WHERE project_id = ?").run(id);
      }
      const startPos = replaceExisting
        ? 0
        : ((db.prepare("SELECT COALESCE(MAX(position), -1) AS m FROM chapters WHERE project_id = ?").get(id) as { m: number }).m + 1);

      const newIds: string[] = [];
      parsed.forEach((c, idx) => {
        const chapterId = `chap_${nanoid(10)}`;
        db.prepare(
          `INSERT INTO chapters (id, project_id, title, position, content, is_complete, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, 0, ?, ?)`
        ).run(chapterId, id, c.title, startPos + idx, c.content, timestamp, timestamp);
        newIds.push(chapterId);
      });

      const order: string[] = replaceExisting ? newIds : [...JSON.parse(project.chapter_order || "[]"), ...newIds];
      db.prepare("UPDATE projects SET chapter_order = ?, updated_at = ? WHERE id = ?").run(
        JSON.stringify(order),
        timestamp,
        id
      );
    });
    txn();

    const rows = db
      .prepare("SELECT * FROM chapters WHERE project_id = ? ORDER BY position ASC")
      .all(id) as ChapterRow[];
    return reply.code(201).send(rows.map(chapterFromRow));
  });
}
