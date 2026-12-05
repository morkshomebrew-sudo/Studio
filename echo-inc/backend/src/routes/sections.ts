import type { FastifyInstance } from "fastify";
import { nanoid } from "nanoid";
import { db } from "../db.js";
import { sectionFromRow, type ChapterRow, type SectionRow } from "../types.js";

function now() {
  return new Date().toISOString();
}

const VALID_STATUSES = ["not_recorded", "recorded", "needs_review", "approved", "re_record", "skipped"];

export default async function sectionRoutes(app: FastifyInstance) {
  // All sections for one chapter, used to render inline highlights + the
  // "assigned sections" list in the Book Inspector (doc §11, §31).
  app.get("/api/chapters/:chapterId/sections", async (req) => {
    const { chapterId } = req.params as { chapterId: string };
    const rows = db
      .prepare("SELECT * FROM sections WHERE chapter_id = ? ORDER BY start_offset ASC")
      .all(chapterId) as SectionRow[];
    return rows.map(sectionFromRow);
  });

  // Highlight text -> "Create Recording Section" (doc §12).
  app.post("/api/sections", async (req, reply) => {
    const body = req.body as { chapterId: string; voiceId?: string | null; startOffset: number; endOffset: number };
    if (!body.chapterId || body.startOffset == null || body.endOffset == null || body.endOffset <= body.startOffset) {
      return reply.code(400).send({ error: "chapterId, startOffset, and endOffset (> startOffset) are required." });
    }
    const chapter = db.prepare("SELECT * FROM chapters WHERE id = ?").get(body.chapterId) as ChapterRow | undefined;
    if (!chapter) return reply.code(404).send({ error: "Chapter not found." });

    const sectionId = `sec_${nanoid(10)}`;
    const timestamp = now();
    db.prepare(
      `INSERT INTO sections (id, chapter_id, voice_id, start_offset, end_offset, recording_status, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, 'not_recorded', ?, ?)`
    ).run(sectionId, body.chapterId, body.voiceId ?? null, body.startOffset, body.endOffset, timestamp, timestamp);

    const row = db.prepare("SELECT * FROM sections WHERE id = ?").get(sectionId) as SectionRow;
    return reply.code(201).send(sectionFromRow(row));
  });

  // Reassign voice, change status, or nudge boundaries (doc §15, §23).
  app.patch("/api/sections/:sectionId", async (req, reply) => {
    const { sectionId } = req.params as { sectionId: string };
    const existing = db.prepare("SELECT * FROM sections WHERE id = ?").get(sectionId) as SectionRow | undefined;
    if (!existing) return reply.code(404).send({ error: "Section not found." });

    const body = req.body as Partial<{
      voiceId: string | null;
      recordingStatus: string;
      startOffset: number;
      endOffset: number;
      productionNotes: string;
    }>;
    if (body.recordingStatus && !VALID_STATUSES.includes(body.recordingStatus)) {
      return reply.code(400).send({ error: `recordingStatus must be one of: ${VALID_STATUSES.join(", ")}` });
    }

    const merged = {
      id: sectionId,
      voice_id: body.voiceId !== undefined ? body.voiceId : existing.voice_id,
      recording_status: body.recordingStatus ?? existing.recording_status,
      start_offset: body.startOffset ?? existing.start_offset,
      end_offset: body.endOffset ?? existing.end_offset,
      production_notes: body.productionNotes !== undefined ? body.productionNotes : existing.production_notes,
      updated_at: now(),
    };
    db.prepare(
      `UPDATE sections SET voice_id=@voice_id, recording_status=@recording_status,
        start_offset=@start_offset, end_offset=@end_offset, production_notes=@production_notes,
        updated_at=@updated_at WHERE id=@id`
    ).run(merged);

    const row = db.prepare("SELECT * FROM sections WHERE id = ?").get(sectionId) as SectionRow;
    return sectionFromRow(row);
  });

  app.delete("/api/sections/:sectionId", async (req, reply) => {
    const { sectionId } = req.params as { sectionId: string };
    db.prepare("DELETE FROM sections WHERE id = ?").run(sectionId);
    return reply.code(204).send();
  });
}
