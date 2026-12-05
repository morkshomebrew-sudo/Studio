import Database from "better-sqlite3";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// All project data lives under DATA_DIR, local-first: nothing leaves this machine.
export const DATA_DIR = process.env.ECHOINK_DATA_DIR ?? path.join(__dirname, "..", "data");
export const PROJECTS_DIR = path.join(DATA_DIR, "projects");

fs.mkdirSync(PROJECTS_DIR, { recursive: true });

export const db = new Database(path.join(DATA_DIR, "echoink.db"));
db.pragma("journal_mode = WAL");
db.pragma("foreign_keys = ON");

db.exec(`
CREATE TABLE IF NOT EXISTS projects (
  id            TEXT PRIMARY KEY,
  title         TEXT NOT NULL,
  author        TEXT,
  subtitle      TEXT,
  description   TEXT,
  language      TEXT,
  series        TEXT,
  book_number   TEXT,
  publisher     TEXT,
  copyright     TEXT,
  isbn          TEXT,
  cover_image   TEXT,
  chapter_order TEXT NOT NULL DEFAULT '[]', -- JSON array of chapter ids
  created_at    TEXT NOT NULL,
  updated_at    TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS chapters (
  id          TEXT PRIMARY KEY,
  project_id  TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  title       TEXT NOT NULL,
  position    INTEGER NOT NULL,
  content     TEXT NOT NULL DEFAULT '',
  is_complete INTEGER NOT NULL DEFAULT 0,
  created_at  TEXT NOT NULL,
  updated_at  TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_chapters_project ON chapters(project_id);

-- Voice assignment (Phase 2).
CREATE TABLE IF NOT EXISTS voices (
  id          TEXT PRIMARY KEY,
  project_id  TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  name        TEXT NOT NULL,
  description TEXT,
  color       TEXT,
  created_at  TEXT NOT NULL,
  updated_at  TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS sections (
  id                TEXT PRIMARY KEY,
  chapter_id        TEXT NOT NULL REFERENCES chapters(id) ON DELETE CASCADE,
  voice_id          TEXT REFERENCES voices(id) ON DELETE SET NULL,
  start_offset      INTEGER NOT NULL,
  end_offset        INTEGER NOT NULL,
  recording_status  TEXT NOT NULL DEFAULT 'not_recorded',
  recorded_text_hash TEXT,
  created_at        TEXT NOT NULL,
  updated_at        TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_sections_chapter ON sections(chapter_id);
CREATE INDEX IF NOT EXISTS idx_sections_voice ON sections(voice_id);

-- Recording takes (Phase 3). A section can accumulate multiple takes;
-- sections.selected_take_id (added via migration below) marks which one
-- is authoritative for the audiobook (doc §22).
CREATE TABLE IF NOT EXISTS takes (
  id                TEXT PRIMARY KEY,
  section_id        TEXT NOT NULL REFERENCES sections(id) ON DELETE CASCADE,
  take_number       INTEGER NOT NULL,
  file_path         TEXT NOT NULL, -- relative to the project's data directory
  mime_type         TEXT NOT NULL,
  duration_seconds  REAL,
  notes             TEXT,
  created_at        TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_takes_section ON takes(section_id);
`);

// SQLite has no "ADD COLUMN IF NOT EXISTS" — these run once and are
// no-ops (caught + ignored) on every boot after the first time they succeed.
function addColumnIfMissing(table: string, columnDef: string) {
  try {
    db.exec(`ALTER TABLE ${table} ADD COLUMN ${columnDef}`);
  } catch (err) {
    const message = (err as Error).message ?? "";
    if (!message.includes("duplicate column name")) throw err;
  }
}

addColumnIfMissing("sections", "selected_take_id TEXT REFERENCES takes(id) ON DELETE SET NULL");
addColumnIfMissing("sections", "production_notes TEXT");

export function projectDir(projectId: string) {
  const dir = path.join(PROJECTS_DIR, projectId);
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}