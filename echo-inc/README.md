# Echo Ink — Phase 1 Scaffold

Local-first writing studio. This scaffold implements **Phase One — Manuscript**
from the development spec: project creation, the chapter system, the Markdown
editor, Markdown import, autosave, project metadata, and Markdown export.

Voice assignment, recording, audiobook assembly, and EPUB/MP3 export (Phases
2–5) are **not** implemented yet — the database schema includes stub tables
(`voices`, `sections`) so those phases can be added without a breaking
migration, but there is no UI or API for them yet.

## Stack

- **Backend:** Node.js, TypeScript, Fastify, SQLite (`better-sqlite3`)
- **Frontend:** React + TypeScript, Vite, CodeMirror 6, React Router

This matches the stack recommended in the spec (§46–49).

## Running it

Two terminals:

```bash
# Terminal 1 — API server (default port 4310)
cd backend
npm install
npm run dev

# Terminal 2 — web app (default port 5173)
cd frontend
npm install
npm run dev
```

Then open **http://localhost:5173**.

All project data is written to `backend/data/` (SQLite database +
`projects/<id>/exports/...` for exported files) — nothing leaves your
machine, no cloud account required, matching the spec's local-first
architecture (§5, §25).

## What's implemented

- **Dashboard** (`/`) — a shelf of your books with word/chapter counts;
  "+ New Book" needs only a title to start (§7).
- **Editor** (`/project/:id/write`) — three-pane layout: chapter list,
  Markdown editor (CodeMirror 6), and a Book Inspector panel (§9).
  - Create, rename, reorder-ready, complete-toggle, and delete chapters (§10).
  - Autosave: edits reflect instantly in the editor and are persisted to the
    server on a short debounce, with a visible save-status indicator (§44).
- **Markdown import** — paste or upload a `.md` file; each top-level
  `# Heading` becomes a chapter (§8, §72).
- **Markdown export** — clean manuscript export as a single file or one file
  per chapter, with no Echo Ink–internal markup (§38).

## What's next (Phase Two)

Per the spec's phased plan (§65–71), the next slice is **Voice Assignment**:
Voice Profiles, highlighting text to create recording sections, and
character-specific queues — laying the groundwork for Phase Three's
in-browser recording.

## Project structure

```
echo-ink/
  backend/
    src/
      db.ts          # SQLite schema + local data directory
      types.ts        # shared types + row <-> API mappers
      routes/
        projects.ts    # projects, chapters, markdown import, reorder
        exports.ts      # markdown export + file download
      server.ts        # Fastify app entrypoint
  frontend/
    src/
      api.ts            # typed API client
      components/
        MarkdownEditor.tsx  # CodeMirror 6 wrapper
      pages/
        Dashboard.tsx        # project shelf
        ProjectEditor.tsx     # three-pane writing view
```
