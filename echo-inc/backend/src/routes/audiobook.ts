import type { FastifyInstance } from "fastify";
import fs from "node:fs";
import path from "node:path";
import { concatMp3sCopy, concatToFile, embedCoverArt, type ConcatItem } from "../audio.js";
import { db, projectDir } from "../db.js";
import { hashText, projectFromRow, type ChapterRow, type ProjectRow, type SectionRow, type TakeRow } from "../types.js";

function slugify(text: string): string {
  return (
    text
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/(^-|-$)/g, "") || "untitled"
  );
}

interface TimelineSection {
  id: string;
  startOffset: number;
  endOffset: number;
  excerpt: string;
  voiceId: string | null;
  voiceName: string | null;
  recordingStatus: string;
  hasAudio: boolean;
  durationSeconds: number | null;
  textChanged: boolean;
}

interface TimelineChapter {
  id: string;
  title: string;
  position: number;
  sections: TimelineSection[];
}

function buildTimeline(projectId: string): TimelineChapter[] {
  const chapters = db
    .prepare("SELECT * FROM chapters WHERE project_id = ? ORDER BY position ASC")
    .all(projectId) as ChapterRow[];

  return chapters.map((chapter) => {
    const rows = db
      .prepare(
        `SELECT s.*, v.name AS voice_name, t.duration_seconds AS take_duration
         FROM sections s
         LEFT JOIN voices v ON v.id = s.voice_id
         LEFT JOIN takes t ON t.id = s.selected_take_id
         WHERE s.chapter_id = ?
         ORDER BY s.start_offset ASC`
      )
      .all(chapter.id) as (SectionRow & { voice_name: string | null; take_duration: number | null })[];

    const sections: TimelineSection[] = rows.map((r) => {
      const currentExcerpt = chapter.content.slice(r.start_offset, r.end_offset);
      const textChanged = !!r.recorded_text_hash && r.recorded_text_hash !== hashText(currentExcerpt);
      return {
        id: r.id,
        startOffset: r.start_offset,
        endOffset: r.end_offset,
        excerpt: currentExcerpt,
        voiceId: r.voice_id,
        voiceName: r.voice_name,
        recordingStatus: r.recording_status,
        hasAudio: !!r.selected_take_id,
        durationSeconds: r.take_duration,
        textChanged,
      };
    });

    return { id: chapter.id, title: chapter.title, position: chapter.position, sections };
  });
}

export default async function audiobookRoutes(app: FastifyInstance) {
  // Manuscript-order timeline across all chapters (doc §32).
  app.get("/api/projects/:id/audiobook/timeline", async (req, reply) => {
    const { id } = req.params as { id: string };
    const project = db.prepare("SELECT id FROM projects WHERE id = ?").get(id);
    if (!project) return reply.code(404).send({ error: "Project not found." });
    return buildTimeline(id);
  });

  // Pre-export validation checklist (doc §33).
  app.get("/api/projects/:id/audiobook/validate", async (req, reply) => {
    const { id } = req.params as { id: string };
    const project = db.prepare("SELECT id FROM projects WHERE id = ?").get(id);
    if (!project) return reply.code(404).send({ error: "Project not found." });

    const timeline = buildTimeline(id);
    const allSections = timeline.flatMap((c) => c.sections.map((s) => ({ ...s, chapterId: c.id, chapterTitle: c.title })));

    const missingAudio = allSections.filter((s) => !s.hasAudio);
    const markedReRecord = allSections.filter((s) => s.recordingStatus === "re_record");
    const textChanged = allSections.filter((s) => s.textChanged);
    const totalSections = allSections.length;
    const recordedSections = allSections.filter((s) => s.hasAudio).length;

    return {
      totalSections,
      recordedSections,
      missingAudio,
      markedReRecord,
      textChanged,
      readyToExport: missingAudio.length === 0,
    };
  });

  // Assemble and encode the audiobook (doc §34-36). Sections without a
  // selected take are silently skipped (not blocked) — the person can check
  // /validate first and decide whether to export a partial book or finish
  // recording first; either is a legitimate choice, not an error state.
  app.post("/api/exports/audiobook", async (req, reply) => {
    const body = req.body as {
      projectId: string;
      mode?: "single" | "chapters";
      gapMs?: number;
      chapterStartMs?: number;
      chapterEndMs?: number;
    };
    const projectRow = db.prepare("SELECT * FROM projects WHERE id = ?").get(body.projectId) as ProjectRow | undefined;
    if (!projectRow) return reply.code(404).send({ error: "Project not found." });
    const project = projectFromRow(projectRow);

    const mode = body.mode ?? "single";
    const gapMs = body.gapMs ?? 400;
    const chapterStartMs = body.chapterStartMs ?? 1500;
    const chapterEndMs = body.chapterEndMs ?? 2000;

    const timeline = buildTimeline(body.projectId);
    const dir = projectDir(body.projectId);
    const exportRoot = path.join(dir, "exports", new Date().toISOString().slice(0, 10), "audiobook");
    const chaptersDir = path.join(exportRoot, "chapters");
    fs.mkdirSync(chaptersDir, { recursive: true });

    const bookSlug = slugify(project.title);
    const year = new Date().getFullYear().toString();
    const coverImagePath = project.coverImage ? path.join(dir, project.coverImage) : null;
    const chapterFiles: { title: string; path: string }[] = [];
    const skipped: { chapterTitle: string; sectionId: string }[] = [];

    for (const chapter of timeline) {
      const recordable = chapter.sections.filter((s) => s.hasAudio);
      const missing = chapter.sections.filter((s) => !s.hasAudio);
      missing.forEach((s) => skipped.push({ chapterTitle: chapter.title, sectionId: s.id }));
      if (recordable.length === 0) continue;

      // Resolve each selected take's on-disk file path.
      const items: ConcatItem[] = [{ type: "silence", ms: chapterStartMs }];
      recordable.forEach((section, idx) => {
        const sectionRow = db.prepare("SELECT selected_take_id FROM sections WHERE id = ?").get(section.id) as
          | { selected_take_id: string | null }
          | undefined;
        const takeId = sectionRow?.selected_take_id;
        const take = takeId ? (db.prepare("SELECT * FROM takes WHERE id = ?").get(takeId) as TakeRow | undefined) : undefined;
        if (!take) return;
        items.push({ type: "audio", path: path.join(dir, take.file_path) });
        if (idx < recordable.length - 1) items.push({ type: "silence", ms: gapMs });
      });
      items.push({ type: "silence", ms: chapterEndMs });

      const fileName = `${String(chapter.position + 1).padStart(2, "0")}-${slugify(chapter.title)}.mp3`;
      const outputPath = path.join(chaptersDir, fileName);
      await concatToFile(items, outputPath, "mp3", {
        title: chapter.title,
        album: project.title,
        artist: project.author ?? "",
        track: String(chapter.position + 1),
        date: year,
        copyright: project.copyright ?? "",
      });
      if (coverImagePath && fs.existsSync(coverImagePath)) {
        await embedCoverArt(outputPath, coverImagePath);
      }
      chapterFiles.push({ title: chapter.title, path: outputPath });
    }

    if (chapterFiles.length === 0) {
      return reply.code(400).send({ error: "No recorded sections to assemble yet.", skipped });
    }

    if (mode === "chapters") {
      return reply.send({ mode: "chapters", files: chapterFiles.map((c) => c.path), skipped });
    }

    const singlePath = path.join(exportRoot, `${bookSlug}.mp3`);
    await concatMp3sCopy(
      chapterFiles.map((c) => c.path),
      singlePath,
      { title: project.title, artist: project.author ?? "", album: project.title, date: year, copyright: project.copyright ?? "" }
    );
    if (coverImagePath && fs.existsSync(coverImagePath)) {
      await embedCoverArt(singlePath, coverImagePath);
    }
    return reply.send({ mode: "single", files: [singlePath], skipped });
  });
}
