import { createHash } from "node:crypto";

export interface Project {
  id: string;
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
  createdAt: string;
  updatedAt: string;
  wordCount?: number;
  chapterCount?: number;
  totalSections?: number;
  recordedSections?: number;
}

export interface Chapter {
  id: string;
  projectId: string;
  title: string;
  position: number;
  content: string;
  isComplete: boolean;
  createdAt: string;
  updatedAt: string;
  wordCount?: number;
}

export interface ProjectRow {
  id: string;
  title: string;
  author: string | null;
  subtitle: string | null;
  description: string | null;
  language: string | null;
  series: string | null;
  book_number: string | null;
  publisher: string | null;
  copyright: string | null;
  isbn: string | null;
  cover_image: string | null;
  chapter_order: string;
  created_at: string;
  updated_at: string;
}

export interface ChapterRow {
  id: string;
  project_id: string;
  title: string;
  position: number;
  content: string;
  is_complete: number;
  created_at: string;
  updated_at: string;
}

export function projectFromRow(row: ProjectRow): Project {
  return {
    id: row.id,
    title: row.title,
    author: row.author,
    subtitle: row.subtitle,
    description: row.description,
    language: row.language,
    series: row.series,
    bookNumber: row.book_number,
    publisher: row.publisher,
    copyright: row.copyright,
    isbn: row.isbn,
    coverImage: row.cover_image,
    chapterOrder: JSON.parse(row.chapter_order || "[]"),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function chapterFromRow(row: ChapterRow): Chapter {
  return {
    id: row.id,
    projectId: row.project_id,
    title: row.title,
    position: row.position,
    content: row.content,
    isComplete: !!row.is_complete,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function countWords(markdown: string): number {
  const stripped = markdown
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/[#>*_`~-]/g, " ")
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1");
  const words = stripped.trim().split(/\s+/).filter(Boolean);
  return words.length;
}

export function hashText(text: string): string {
  return createHash("sha256").update(text).digest("hex");
}

// --- Voices & Sections (Phase 2) ---

export type RecordingStatus =
  | "not_recorded"
  | "recorded"
  | "needs_review"
  | "approved"
  | "re_record"
  | "skipped";

export interface Voice {
  id: string;
  projectId: string;
  name: string;
  description: string | null;
  color: string | null;
  createdAt: string;
  updatedAt: string;
  sectionCount?: number;
  completedCount?: number;
}

export interface Section {
  id: string;
  chapterId: string;
  voiceId: string | null;
  startOffset: number;
  endOffset: number;
  recordingStatus: RecordingStatus;
  recordedTextHash: string | null;
  selectedTakeId: string | null;
  productionNotes: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface VoiceRow {
  id: string;
  project_id: string;
  name: string;
  description: string | null;
  color: string | null;
  created_at: string;
  updated_at: string;
}

export interface SectionRow {
  id: string;
  chapter_id: string;
  voice_id: string | null;
  start_offset: number;
  end_offset: number;
  recording_status: string;
  recorded_text_hash: string | null;
  selected_take_id: string | null;
  production_notes: string | null;
  created_at: string;
  updated_at: string;
}

export function voiceFromRow(row: VoiceRow): Voice {
  return {
    id: row.id,
    projectId: row.project_id,
    name: row.name,
    description: row.description,
    color: row.color,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function sectionFromRow(row: SectionRow): Section {
  return {
    id: row.id,
    chapterId: row.chapter_id,
    voiceId: row.voice_id,
    startOffset: row.start_offset,
    endOffset: row.end_offset,
    recordingStatus: row.recording_status as RecordingStatus,
    recordedTextHash: row.recorded_text_hash,
    selectedTakeId: row.selected_take_id,
    productionNotes: row.production_notes,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

// --- Takes (Phase 3) ---

export interface Take {
  id: string;
  sectionId: string;
  takeNumber: number;
  mimeType: string;
  durationSeconds: number | null;
  notes: string | null;
  createdAt: string;
}

export interface TakeRow {
  id: string;
  section_id: string;
  take_number: number;
  file_path: string;
  mime_type: string;
  duration_seconds: number | null;
  notes: string | null;
  created_at: string;
}

export function takeFromRow(row: TakeRow): Take {
  return {
    id: row.id,
    sectionId: row.section_id,
    takeNumber: row.take_number,
    mimeType: row.mime_type,
    durationSeconds: row.duration_seconds,
    notes: row.notes,
    createdAt: row.created_at,
  };
}
