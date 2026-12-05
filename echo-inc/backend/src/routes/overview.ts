import type { FastifyInstance } from "fastify";
import { countWords, hashText } from "../types.js";
import { db } from "../db.js";
import type { ChapterRow, ProjectRow, SectionRow, VoiceRow } from "../types.js";

// A rough, clearly-labeled speaking-rate estimate — not a promise. Average
// audiobook narration runs ~150 words/minute; used only for the "estimated
// full runtime if the whole manuscript were narrated" figure (doc §43).
const WORDS_PER_MINUTE = 150;

export default async function overviewRoutes(app: FastifyInstance) {
  app.get("/api/projects/:id/overview", async (req, reply) => {
    const { id } = req.params as { id: string };
    const projectRow = db.prepare("SELECT * FROM projects WHERE id = ?").get(id) as ProjectRow | undefined;
    if (!projectRow) return reply.code(404).send({ error: "Project not found." });

    const chapters = db.prepare("SELECT * FROM chapters WHERE project_id = ? ORDER BY position ASC").all(id) as ChapterRow[];
    const totalWords = chapters.reduce((sum, c) => sum + countWords(c.content), 0);
    const chaptersComplete = chapters.filter((c) => c.is_complete).length;

    const voices = db.prepare("SELECT * FROM voices WHERE project_id = ?").all(id) as VoiceRow[];

    const sectionRows = db
      .prepare(
        `SELECT s.*, t.duration_seconds AS take_duration, v.name AS voice_name
         FROM sections s
         JOIN chapters c ON c.id = s.chapter_id
         LEFT JOIN takes t ON t.id = s.selected_take_id
         LEFT JOIN voices v ON v.id = s.voice_id
         WHERE c.project_id = ?`
      )
      .all(id) as (SectionRow & { take_duration: number | null; voice_name: string | null })[];

    const chapterById = new Map(chapters.map((c) => [c.id, c]));
    const totalSections = sectionRows.length;
    const recordedSections = sectionRows.filter((s) => s.selected_take_id).length;
    const audioRecordedSeconds = sectionRows.reduce((sum, s) => sum + (s.take_duration ?? 0), 0);

    const reRecordCount = sectionRows.filter((s) => s.recording_status === "re_record").length;
    const textChangedCount = sectionRows.filter((s) => {
      if (!s.recorded_text_hash) return false;
      const chapter = chapterById.get(s.chapter_id);
      if (!chapter) return false;
      const currentText = chapter.content.slice(s.start_offset, s.end_offset);
      return s.recorded_text_hash !== hashText(currentText);
    }).length;
    const unrecordedCount = totalSections - recordedSections;

    // "Continue Writing": the most recently touched chapter.
    const lastEditedChapter = [...chapters].sort((a, b) => (a.updated_at < b.updated_at ? 1 : -1))[0] ?? null;

    // "Continue Recording": the voice with the most sections still needing audio.
    let nextRecordingVoiceId: string | null = null;
    let nextRecordingRemaining = 0;
    for (const voice of voices) {
      const remaining = sectionRows.filter((s) => s.voice_id === voice.id && !s.selected_take_id).length;
      if (remaining > nextRecordingRemaining) {
        nextRecordingRemaining = remaining;
        nextRecordingVoiceId = voice.id;
      }
    }
    const nextRecordingVoice = voices.find((v) => v.id === nextRecordingVoiceId) ?? null;

    return {
      chapterCount: chapters.length,
      chaptersComplete,
      wordCount: totalWords,
      voiceCount: voices.length,
      totalSections,
      recordedSections,
      audioRecordedSeconds,
      estimatedFullRuntimeSeconds: Math.round((totalWords / WORDS_PER_MINUTE) * 60),
      needsAttention: { unrecordedCount, reRecordCount, textChangedCount },
      continueWriting: lastEditedChapter ? { chapterId: lastEditedChapter.id, chapterTitle: lastEditedChapter.title } : null,
      continueRecording: nextRecordingVoice
        ? { voiceId: nextRecordingVoice.id, voiceName: nextRecordingVoice.name, remaining: nextRecordingRemaining }
        : null,
    };
  });
}
