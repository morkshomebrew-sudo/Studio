import type { FastifyInstance } from "fastify";
import fs from "node:fs";
import path from "node:path";
import { nanoid } from "nanoid";
import { db, projectDir } from "../db.js";
import { hashText, sectionFromRow, takeFromRow, type SectionRow, type TakeRow } from "../types.js";

function now() {
  return new Date().toISOString();
}

const EXT_BY_MIME: Record<string, string> = {
  "audio/webm": "webm",
  "audio/ogg": "ogg",
  "audio/wav": "wav",
  "audio/x-wav": "wav",
  "audio/mp4": "m4a",
  "audio/mpeg": "mp3",
};

function extensionFor(mimeType: string): string {
  const base = mimeType.split(";")[0].trim().toLowerCase();
  return EXT_BY_MIME[base] ?? "webm";
}

/** Resolve which project a section belongs to, for on-disk audio storage. */
function projectIdForSection(sectionId: string): string | null {
  const row = db
    .prepare(
      `SELECT p.id AS project_id FROM sections s
       JOIN chapters c ON c.id = s.chapter_id
       JOIN projects p ON p.id = c.project_id
       WHERE s.id = ?`
    )
    .get(sectionId) as { project_id: string } | undefined;
  return row?.project_id ?? null;
}

/** The manuscript text a section currently points at, for drift detection (doc §29-30). */
function currentSectionText(sectionId: string): string | null {
  const row = db
    .prepare(
      `SELECT c.content AS content, s.start_offset AS start_offset, s.end_offset AS end_offset
       FROM sections s JOIN chapters c ON c.id = s.chapter_id WHERE s.id = ?`
    )
    .get(sectionId) as { content: string; start_offset: number; end_offset: number } | undefined;
  if (!row) return null;
  return row.content.slice(row.start_offset, row.end_offset);
}

export default async function recordingRoutes(app: FastifyInstance) {
  // Every take for a section, most recent last (doc §22).
  app.get("/api/sections/:sectionId/takes", async (req) => {
    const { sectionId } = req.params as { sectionId: string };
    const rows = db
      .prepare("SELECT * FROM takes WHERE section_id = ? ORDER BY take_number ASC")
      .all(sectionId) as TakeRow[];
    return rows.map(takeFromRow);
  });

  // Record a new take (doc §17/§21). Body is the raw audio blob; the
  // MediaRecorder's mimeType travels in Content-Type, duration as a header
  // since browsers don't reliably know it until after encoding stops.
  app.post("/api/sections/:sectionId/takes", async (req, reply) => {
    const { sectionId } = req.params as { sectionId: string };
    const section = db.prepare("SELECT * FROM sections WHERE id = ?").get(sectionId) as SectionRow | undefined;
    if (!section) return reply.code(404).send({ error: "Section not found." });

    const projectId = projectIdForSection(sectionId);
    if (!projectId) return reply.code(404).send({ error: "Parent project not found." });

    const body = req.body as Buffer;
    if (!body || body.length === 0) return reply.code(400).send({ error: "Empty audio upload." });

    const mimeType = (req.headers["content-type"] as string) || "audio/webm";
    const durationHeader = req.headers["x-duration-seconds"];
    const durationSeconds = durationHeader ? Number(durationHeader) : null;

    const maxTake = db
      .prepare("SELECT COALESCE(MAX(take_number), 0) AS m FROM takes WHERE section_id = ?")
      .get(sectionId) as { m: number };
    const takeNumber = maxTake.m + 1;

    const voiceId = section.voice_id ?? "unassigned";
    const audioDir = path.join(projectDir(projectId), "audio", voiceId, sectionId);
    fs.mkdirSync(audioDir, { recursive: true });
    const ext = extensionFor(mimeType);
    const fileName = `take-${String(takeNumber).padStart(3, "0")}.${ext}`;
    const absolutePath = path.join(audioDir, fileName);
    fs.writeFileSync(absolutePath, body);

    const relativePath = path.relative(projectDir(projectId), absolutePath);
    const takeId = `take_${nanoid(10)}`;
    const timestamp = now();
    db.prepare(
      `INSERT INTO takes (id, section_id, take_number, file_path, mime_type, duration_seconds, notes, created_at)
       VALUES (?, ?, ?, ?, ?, ?, NULL, ?)`
    ).run(takeId, sectionId, takeNumber, relativePath, mimeType, durationSeconds, timestamp);

    // First take recorded for this section: auto-select it and flip status
    // from Not Recorded, mirroring the doc's "recording happens, status
    // updates" flow (§17/§23). Later takes don't auto-select — the
    // performer explicitly picks the best one (§22).
    const isFirstTake = takeNumber === 1;
    if (isFirstTake) {
      const text = currentSectionText(sectionId) ?? "";
      db.prepare(
        "UPDATE sections SET selected_take_id = ?, recording_status = ?, recorded_text_hash = ?, updated_at = ? WHERE id = ?"
      ).run(
        takeId,
        section.recording_status === "not_recorded" ? "recorded" : section.recording_status,
        hashText(text),
        timestamp,
        sectionId
      );
    }

    const row = db.prepare("SELECT * FROM takes WHERE id = ?").get(takeId) as TakeRow;
    return reply.code(201).send(takeFromRow(row));
  });

  // Stream a take's audio for playback (doc §20 — previous-line context).
  app.get("/api/takes/:takeId/audio", async (req, reply) => {
    const { takeId } = req.params as { takeId: string };
    const take = db.prepare("SELECT * FROM takes WHERE id = ?").get(takeId) as TakeRow | undefined;
    if (!take) return reply.code(404).send({ error: "Take not found." });

    const projectId = projectIdForSection(take.section_id);
    if (!projectId) return reply.code(404).send({ error: "Parent project not found." });

    const absolutePath = path.join(projectDir(projectId), take.file_path);
    if (!fs.existsSync(absolutePath)) return reply.code(404).send({ error: "Audio file missing on disk." });

    reply.header("Content-Type", take.mime_type);
    reply.header("Cache-Control", "no-store");
    return reply.send(fs.createReadStream(absolutePath));
  });

  // Rename/annotate a take (doc §22 — "Add notes").
  app.patch("/api/takes/:takeId", async (req, reply) => {
    const { takeId } = req.params as { takeId: string };
    const existing = db.prepare("SELECT * FROM takes WHERE id = ?").get(takeId) as TakeRow | undefined;
    if (!existing) return reply.code(404).send({ error: "Take not found." });

    const body = req.body as Partial<{ notes: string }>;
    db.prepare("UPDATE takes SET notes = ? WHERE id = ?").run(body.notes ?? existing.notes, takeId);
    const row = db.prepare("SELECT * FROM takes WHERE id = ?").get(takeId) as TakeRow;
    return takeFromRow(row);
  });

  // Choose which take is authoritative for this section (doc §22).
  app.patch("/api/sections/:sectionId/select-take", async (req, reply) => {
    const { sectionId } = req.params as { sectionId: string };
    const { takeId } = req.body as { takeId: string | null };
    const section = db.prepare("SELECT * FROM sections WHERE id = ?").get(sectionId) as SectionRow | undefined;
    if (!section) return reply.code(404).send({ error: "Section not found." });

    if (takeId) {
      const take = db.prepare("SELECT * FROM takes WHERE id = ? AND section_id = ?").get(takeId, sectionId);
      if (!take) return reply.code(400).send({ error: "Take does not belong to this section." });
    }
    const newHash = takeId ? hashText(currentSectionText(sectionId) ?? "") : section.recorded_text_hash;
    db.prepare("UPDATE sections SET selected_take_id = ?, recorded_text_hash = ?, updated_at = ? WHERE id = ?").run(
      takeId,
      newHash,
      now(),
      sectionId
    );
    const row = db.prepare("SELECT * FROM sections WHERE id = ?").get(sectionId) as SectionRow;
    return sectionFromRow(row);
  });

  // Delete a take. Abandoned takes are only removed when the user
  // explicitly asks — never automatically (doc §60).
  app.delete("/api/takes/:takeId", async (req, reply) => {
    const { takeId } = req.params as { takeId: string };
    const take = db.prepare("SELECT * FROM takes WHERE id = ?").get(takeId) as TakeRow | undefined;
    if (!take) return reply.code(204).send();

    const projectId = projectIdForSection(take.section_id);
    if (projectId) {
      const absolutePath = path.join(projectDir(projectId), take.file_path);
      fs.rm(absolutePath, { force: true }, () => {});
    }

    const section = db.prepare("SELECT * FROM sections WHERE id = ?").get(take.section_id) as SectionRow | undefined;
    db.prepare("DELETE FROM takes WHERE id = ?").run(takeId);

    if (section?.selected_take_id === takeId) {
      // Fall back to the most recent remaining take, if any.
      const nextBest = db
        .prepare("SELECT id FROM takes WHERE section_id = ? ORDER BY take_number DESC LIMIT 1")
        .get(take.section_id) as { id: string } | undefined;
      db.prepare("UPDATE sections SET selected_take_id = ?, updated_at = ? WHERE id = ?").run(
        nextBest?.id ?? null,
        now(),
        take.section_id
      );
    }

    return reply.code(204).send();
  });
}
