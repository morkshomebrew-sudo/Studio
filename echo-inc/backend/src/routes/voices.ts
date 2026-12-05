import type { FastifyInstance } from "fastify";
import { nanoid } from "nanoid";
import { db } from "../db.js";
import { voiceFromRow, type SectionRow, type VoiceRow } from "../types.js";

function now() {
  return new Date().toISOString();
}

export default async function voiceRoutes(app: FastifyInstance) {
  // Character Dashboard (doc §41): every voice with section/completion counts.
  app.get("/api/projects/:id/voices", async (req) => {
    const { id } = req.params as { id: string };
    const rows = db.prepare("SELECT * FROM voices WHERE project_id = ? ORDER BY created_at ASC").all(id) as VoiceRow[];
    const sectionCounts = db
      .prepare(
        `SELECT voice_id, COUNT(*) AS total,
                SUM(CASE WHEN recording_status IN ('recorded','approved') THEN 1 ELSE 0 END) AS completed
         FROM sections WHERE voice_id IS NOT NULL GROUP BY voice_id`
      )
      .all() as { voice_id: string; total: number; completed: number }[];
    const countsByVoice = new Map(sectionCounts.map((c) => [c.voice_id, c]));

    return rows.map((row) => {
      const voice = voiceFromRow(row);
      const counts = countsByVoice.get(voice.id);
      voice.sectionCount = counts?.total ?? 0;
      voice.completedCount = counts?.completed ?? 0;
      return voice;
    });
  });

  app.post("/api/projects/:id/voices", async (req, reply) => {
    const { id } = req.params as { id: string };
    const project = db.prepare("SELECT id FROM projects WHERE id = ?").get(id);
    if (!project) return reply.code(404).send({ error: "Project not found." });

    const body = req.body as { name?: string; description?: string; color?: string };
    if (!body.name || !body.name.trim()) return reply.code(400).send({ error: "Voice name is required." });

    const voiceId = `voice_${nanoid(10)}`;
    const timestamp = now();
    db.prepare(
      `INSERT INTO voices (id, project_id, name, description, color, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    ).run(voiceId, id, body.name.trim(), body.description ?? null, body.color ?? null, timestamp, timestamp);

    const row = db.prepare("SELECT * FROM voices WHERE id = ?").get(voiceId) as VoiceRow;
    return reply.code(201).send(voiceFromRow(row));
  });

  app.patch("/api/voices/:voiceId", async (req, reply) => {
    const { voiceId } = req.params as { voiceId: string };
    const existing = db.prepare("SELECT * FROM voices WHERE id = ?").get(voiceId) as VoiceRow | undefined;
    if (!existing) return reply.code(404).send({ error: "Voice not found." });

    const body = req.body as Partial<{ name: string; description: string; color: string }>;
    const merged = {
      id: voiceId,
      name: body.name ?? existing.name,
      description: body.description ?? existing.description,
      color: body.color ?? existing.color,
      updated_at: now(),
    };
    db.prepare("UPDATE voices SET name=@name, description=@description, color=@color, updated_at=@updated_at WHERE id=@id").run(
      merged
    );
    const row = db.prepare("SELECT * FROM voices WHERE id = ?").get(voiceId) as VoiceRow;
    return voiceFromRow(row);
  });

  app.delete("/api/voices/:voiceId", async (req, reply) => {
    const { voiceId } = req.params as { voiceId: string };
    // Unassign (not delete) any sections pointing at this voice — the text
    // stays marked as a recording section, just without a performer yet.
    db.prepare("UPDATE sections SET voice_id = NULL WHERE voice_id = ?").run(voiceId);
    db.prepare("DELETE FROM voices WHERE id = ?").run(voiceId);
    return reply.code(204).send();
  });

  // Character-specific queue (doc §18/§41): every section assigned to this
  // voice, in manuscript order (chapter position, then text position).
  app.get("/api/projects/:id/voices/:voiceId/queue", async (req, reply) => {
    const { id, voiceId } = req.params as { id: string; voiceId: string };
    const voice = db.prepare("SELECT * FROM voices WHERE id = ? AND project_id = ?").get(voiceId, id) as
      | VoiceRow
      | undefined;
    if (!voice) return reply.code(404).send({ error: "Voice not found." });

    const rows = db
      .prepare(
        `SELECT s.*, c.title AS chapter_title, c.position AS chapter_position, c.content AS chapter_content
         FROM sections s
         JOIN chapters c ON c.id = s.chapter_id
         WHERE s.voice_id = ?
         ORDER BY c.position ASC, s.start_offset ASC`
      )
      .all(voiceId) as (SectionRow & { chapter_title: string; chapter_position: number; chapter_content: string })[];

    return rows.map((r) => ({
      id: r.id,
      chapterId: r.chapter_id,
      chapterTitle: r.chapter_title,
      startOffset: r.start_offset,
      endOffset: r.end_offset,
      excerpt: r.chapter_content.slice(r.start_offset, r.end_offset),
      recordingStatus: r.recording_status,
      selectedTakeId: r.selected_take_id,
    }));
  });
}
