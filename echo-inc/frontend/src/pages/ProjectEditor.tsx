import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { api, type Chapter, type Project, type RecordingStatus, type Section, type Voice } from "../api";
import MarkdownEditor from "../components/MarkdownEditor";
import ProjectNav from "../components/ProjectNav";
import "./ProjectEditor.css";

type SaveState = "idle" | "saving" | "saved";

const STATUS_OPTIONS: { value: RecordingStatus; label: string }[] = [
  { value: "not_recorded", label: "Not Recorded" },
  { value: "recorded", label: "Recorded" },
  { value: "needs_review", label: "Needs Review" },
  { value: "approved", label: "Approved" },
  { value: "re_record", label: "Re-record" },
  { value: "skipped", label: "Skipped" },
];

export default function ProjectEditor() {
  const { projectId, chapterId: chapterIdParam } = useParams<{ projectId: string; chapterId?: string }>();

  const [project, setProject] = useState<Project | null>(null);
  const [chapters, setChapters] = useState<Chapter[]>([]);
  const [voices, setVoices] = useState<Voice[]>([]);
  const [sections, setSections] = useState<Section[]>([]);
  const [activeChapterId, setActiveChapterId] = useState<string | null>(null);
  const [draft, setDraft] = useState<string>("");
  const [selection, setSelection] = useState<{ from: number; to: number } | null>(null);
  const [saveState, setSaveState] = useState<SaveState>("idle");
  const [showImport, setShowImport] = useState(false);
  const [showExport, setShowExport] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const load = useCallback(async () => {
    if (!projectId) return;
    const [p, chs, vs] = await Promise.all([
      api.getProject(projectId),
      api.listChapters(projectId),
      api.listVoices(projectId),
    ]);
    setProject(p);
    setChapters(chs);
    setVoices(vs);
    setActiveChapterId((prev) => prev ?? chs[0]?.id ?? null);
  }, [projectId]);

  useEffect(() => {
    load().catch((e) => setError(e.message));
  }, [load]);

  // Jumping in from a voice's recording queue (/project/:id/chapter/:chapterId).
  useEffect(() => {
    if (chapterIdParam) setActiveChapterId(chapterIdParam);
  }, [chapterIdParam]);

  useEffect(() => {
    const active = chapters.find((c) => c.id === activeChapterId);
    setDraft(active?.content ?? "");
    setSelection(null);
  }, [activeChapterId, chapters]);

  const loadSections = useCallback(() => {
    if (!activeChapterId) {
      setSections([]);
      return;
    }
    api.listSections(activeChapterId).then(setSections);
  }, [activeChapterId]);

  useEffect(() => {
    loadSections();
  }, [loadSections]);

  const activeChapter = chapters.find((c) => c.id === activeChapterId) ?? null;

  const voiceById = new Map(voices.map((v) => [v.id, v]));
  const voiceColor = useCallback(
    (voiceId: string | null) => {
      if (!voiceId) return "transparent";
      const v = voiceById.get(voiceId);
      return v?.color ? `${v.color}33` : "rgba(139,147,160,0.2)";
      // eslint-disable-next-line react-hooks/exhaustive-deps
    },
    [voices]
  );

  // Autosave: local edits reflect immediately; server save is debounced (doc section 44).
  function handleDraftChange(next: string) {
    setDraft(next);
    setSaveState("saving");
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(async () => {
      if (!activeChapterId) return;
      try {
        const updated = await api.updateChapter(activeChapterId, { content: next });
        setChapters((prev) => prev.map((c) => (c.id === updated.id ? updated : c)));
        setSaveState("saved");
        loadSections(); // offsets may have shifted (doc §29/§54)
      } catch (e) {
        setError((e as Error).message);
        setSaveState("idle");
      }
    }, 800);
  }

  async function addChapter() {
    if (!projectId) return;
    const chapter = await api.createChapter(projectId, { title: `Chapter ${chapters.length + 1}` });
    setChapters((prev) => [...prev, chapter]);
    setActiveChapterId(chapter.id);
  }

  async function renameChapter(chapterId: string, title: string) {
    const updated = await api.updateChapter(chapterId, { title });
    setChapters((prev) => prev.map((c) => (c.id === updated.id ? updated : c)));
  }

  async function toggleComplete(chapterId: string, isComplete: boolean) {
    const updated = await api.updateChapter(chapterId, { isComplete });
    setChapters((prev) => prev.map((c) => (c.id === updated.id ? updated : c)));
  }

  async function removeChapter(chapterId: string) {
    if (!confirm("Delete this chapter? This cannot be undone.")) return;
    await api.deleteChapter(chapterId);
    const remaining = chapters.filter((c) => c.id !== chapterId);
    setChapters(remaining);
    if (activeChapterId === chapterId) setActiveChapterId(remaining[0]?.id ?? null);
  }

  // Highlight text -> "Create Recording Section" -> assign a voice (doc §12/§15).
  async function assignSelectionToVoice(voiceId: string) {
    if (!activeChapterId || !selection) return;
    await api.createSection({ chapterId: activeChapterId, voiceId, startOffset: selection.from, endOffset: selection.to });
    setSelection(null);
    loadSections();
  }

  async function reassignSection(sectionId: string, voiceId: string | null) {
    await api.updateSection(sectionId, { voiceId });
    loadSections();
  }

  async function setSectionStatus(sectionId: string, recordingStatus: RecordingStatus) {
    await api.updateSection(sectionId, { recordingStatus });
    loadSections();
  }

  async function removeSection(sectionId: string) {
    await api.deleteSection(sectionId);
    loadSections();
  }

  if (error) return <div className="editor-error">{error}</div>;
  if (!project) return <div className="editor-loading">Opening manuscript…</div>;

  const wordCount = (activeChapter?.content ?? draft)
    .trim()
    .split(/\s+/)
    .filter(Boolean).length;

  return (
    <div className="editor-shell">
      <ProjectNav title={project.title} />
      <div className="editor-actionbar">
        <button className="btn btn-quiet" onClick={() => setShowImport(true)}>
          Import Markdown
        </button>
        <button className="btn btn-quiet" onClick={() => setShowExport(true)}>
          Export
        </button>
      </div>

      <div className="editor-columns">
        <aside className="pane pane-manuscript">
          <div className="pane-header">
            <span>Manuscript</span>
          </div>
          <ul className="chapter-list">
            {chapters.map((c) => (
              <li key={c.id}>
                <button
                  className={`chapter-item ${c.id === activeChapterId ? "active" : ""}`}
                  onClick={() => setActiveChapterId(c.id)}
                >
                  <span className={`status-dot ${c.isComplete ? "complete" : ""}`} />
                  <span className="chapter-item-title">{c.title}</span>
                </button>
              </li>
            ))}
          </ul>
          <button className="btn btn-quiet add-chapter" onClick={addChapter}>
            + Chapter
          </button>
        </aside>

        <main className="pane pane-editor">
          {activeChapter ? (
            <>
              <input
                className="chapter-title-input"
                value={activeChapter.title}
                onChange={(e) =>
                  setChapters((prev) =>
                    prev.map((c) => (c.id === activeChapter.id ? { ...c, title: e.target.value } : c))
                  )
                }
                onBlur={(e) => renameChapter(activeChapter.id, e.target.value)}
              />
              <div className="cm-wrapper">
                <MarkdownEditor
                  value={draft}
                  onChange={handleDraftChange}
                  placeholder="Rain hammered the docks…"
                  sections={sections}
                  voiceColor={voiceColor}
                  onSelectionChange={setSelection}
                />
              </div>
            </>
          ) : (
            <div className="empty-editor">
              <p className="dim">No chapters yet.</p>
              <button className="btn btn-primary" onClick={addChapter}>
                + Chapter
              </button>
            </div>
          )}
        </main>

        <aside className="pane pane-inspector">
          <div className="pane-header">Book Inspector</div>

          {selection && activeChapterId && (
            <section className="inspector-section assign-voice-section">
              <p className="inspector-label">Assign Selection</p>
              {voices.length === 0 ? (
                <p className="dim faint-note">
                  No voices yet — <Link to={`/project/${projectId}/voices`}>create one</Link> first.
                </p>
              ) : (
                <div className="voice-pill-row">
                  {voices.map((v) => (
                    <button
                      key={v.id}
                      className="voice-pill"
                      style={{ borderColor: v.color ?? undefined }}
                      onClick={() => assignSelectionToVoice(v.id)}
                    >
                      <span className="voice-pill-dot" style={{ background: v.color ?? "#8b93a0" }} />
                      {v.name}
                    </button>
                  ))}
                </div>
              )}
            </section>
          )}

          {activeChapter && (
            <>
              <section className="inspector-section">
                <p className="inspector-label">Status</p>
                <label className="complete-toggle">
                  <input
                    type="checkbox"
                    checked={activeChapter.isComplete}
                    onChange={(e) => toggleComplete(activeChapter.id, e.target.checked)}
                  />
                  Mark chapter complete
                </label>
              </section>
              <section className="inspector-section">
                <p className="inspector-label">Word Count</p>
                <p className="mono inspector-value">{wordCount.toLocaleString()}</p>
              </section>
              <section className="inspector-section">
                <p className="inspector-label">Saved</p>
                <p className="dim save-status">
                  {saveState === "saving" ? "Saving…" : saveState === "saved" ? "Saved" : "—"}
                </p>
              </section>

              <section className="inspector-section">
                <p className="inspector-label">Recording Sections ({sections.length})</p>
                {sections.length === 0 ? (
                  <p className="dim faint-note">Highlight text in the manuscript, then pick a voice above.</p>
                ) : (
                  <ul className="section-list">
                    {sections.map((s) => (
                      <li key={s.id} className="section-item">
                        <p className="section-excerpt">
                          “{activeChapter.content.slice(s.startOffset, s.endOffset).trim().slice(0, 60)}
                          {s.endOffset - s.startOffset > 60 ? "…" : ""}”
                        </p>
                        <div className="section-controls">
                          <select value={s.voiceId ?? ""} onChange={(e) => reassignSection(s.id, e.target.value || null)}>
                            <option value="">Unassigned</option>
                            {voices.map((v) => (
                              <option key={v.id} value={v.id}>
                                {v.name}
                              </option>
                            ))}
                          </select>
                          <select value={s.recordingStatus} onChange={(e) => setSectionStatus(s.id, e.target.value as RecordingStatus)}>
                            {STATUS_OPTIONS.map((o) => (
                              <option key={o.value} value={o.value}>
                                {o.label}
                              </option>
                            ))}
                          </select>
                          <button className="btn-quiet btn section-delete" onClick={() => removeSection(s.id)}>
                            ×
                          </button>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </section>

              <section className="inspector-section">
                <button className="btn btn-quiet danger" onClick={() => removeChapter(activeChapter.id)}>
                  Delete Chapter
                </button>
              </section>
            </>
          )}
          <section className="inspector-section project-summary">
            <p className="inspector-label">Book</p>
            <p className="mono inspector-value-small">
              {chapters.length} chapters ·{" "}
              {chapters.reduce((s, c) => s + (c.content.trim() ? c.content.trim().split(/\s+/).length : 0), 0).toLocaleString()}{" "}
              words
            </p>
          </section>
        </aside>
      </div>

      {showImport && projectId && (
        <ImportModal
          onCancel={() => setShowImport(false)}
          onImport={async (markdown, replace) => {
            const newChapters = await api.importMarkdown(projectId, markdown, replace);
            setChapters(newChapters);
            setActiveChapterId(newChapters[0]?.id ?? null);
            setShowImport(false);
          }}
        />
      )}

      {showExport && projectId && <ExportModal projectId={projectId} onCancel={() => setShowExport(false)} />}
    </div>
  );
}

function ImportModal({
  onCancel,
  onImport,
}: {
  onCancel: () => void;
  onImport: (markdown: string, replace: boolean) => Promise<void>;
}) {
  const [text, setText] = useState("");
  const [replace, setReplace] = useState(true);
  const [busy, setBusy] = useState(false);

  async function handleFile(file: File) {
    setText(await file.text());
  }

  return (
    <div className="modal-backdrop" onClick={onCancel}>
      <div className="modal modal-wide" onClick={(e) => e.stopPropagation()}>
        <h2>Import Markdown</h2>
        <p className="dim modal-hint">
          Paste a manuscript or choose a .md file. Each top-level "# Heading" becomes its own chapter.
        </p>
        <input
          type="file"
          accept=".md,.markdown,text/markdown,text/plain"
          onChange={(e) => e.target.files?.[0] && handleFile(e.target.files[0])}
        />
        <textarea
          className="import-textarea"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={"# Chapter One\nRain hammered the docks..."}
        />
        <label className="field-inline">
          <input type="checkbox" checked={replace} onChange={(e) => setReplace(e.target.checked)} />
          Replace existing chapters
        </label>
        <div className="modal-actions">
          <button className="btn btn-quiet" onClick={onCancel}>
            Cancel
          </button>
          <button
            className="btn btn-primary"
            disabled={!text.trim() || busy}
            onClick={async () => {
              setBusy(true);
              await onImport(text, replace);
              setBusy(false);
            }}
          >
            {busy ? "Importing…" : "Import"}
          </button>
        </div>
      </div>
    </div>
  );
}

function ExportModal({ projectId, onCancel }: { projectId: string; onCancel: () => void }) {
  const [mode, setMode] = useState<"single" | "chapters">("single");
  const [result, setResult] = useState<{ files: string[] } | null>(null);
  const [busy, setBusy] = useState(false);

  return (
    <div className="modal-backdrop" onClick={onCancel}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <h2>Export Markdown</h2>
        <p className="dim modal-hint">A clean manuscript export, free of Echo Ink's internal notes.</p>
        <div className="export-modes">
          <label className="field-inline">
            <input type="radio" checked={mode === "single"} onChange={() => setMode("single")} /> Single file
          </label>
          <label className="field-inline">
            <input type="radio" checked={mode === "chapters"} onChange={() => setMode("chapters")} /> One file per
            chapter
          </label>
        </div>
        {result && (
          <div className="export-result mono">
            {result.files.map((f) => (
              <a key={f} href={api.downloadUrl(f)} className="export-file-link">
                ↓ {f.split("/").pop()}
              </a>
            ))}
          </div>
        )}
        <div className="modal-actions">
          <button className="btn btn-quiet" onClick={onCancel}>
            Close
          </button>
          <button
            className="btn btn-primary"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              const res = await api.exportMarkdown(projectId, mode);
              setResult(res);
              setBusy(false);
            }}
          >
            {busy ? "Exporting…" : "Export"}
          </button>
        </div>
      </div>
    </div>
  );
}
