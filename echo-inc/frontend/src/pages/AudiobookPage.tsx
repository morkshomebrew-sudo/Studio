import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { api, type AudiobookValidation, type Project, type ValidationIssueSection } from "../api";
import ProjectNav from "../components/ProjectNav";
import "./AudiobookPage.css";

export default function AudiobookPage() {
  const { projectId } = useParams<{ projectId: string }>();
  const navigate = useNavigate();
  const [project, setProject] = useState<Project | null>(null);
  const [validation, setValidation] = useState<AudiobookValidation | null>(null);
  const [mode, setMode] = useState<"single" | "chapters">("single");
  const [exporting, setExporting] = useState(false);
  const [result, setResult] = useState<{ files: string[]; skipped: { chapterTitle: string; sectionId: string }[] } | null>(
    null
  );
  const [error, setError] = useState<string | null>(null);

  async function load() {
    if (!projectId) return;
    const [p, v] = await Promise.all([api.getProject(projectId), api.validateAudiobook(projectId)]);
    setProject(p);
    setValidation(v);
  }

  useEffect(() => {
    load().catch((e) => setError(e.message));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [projectId]);

  async function handleExport() {
    if (!projectId) return;
    setExporting(true);
    setError(null);
    setResult(null);
    try {
      const res = await api.exportAudiobook(projectId, mode);
      setResult(res);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setExporting(false);
    }
  }

  function jumpTo(section: ValidationIssueSection) {
    navigate(`/project/${projectId}/chapter/${section.chapterId}`);
  }

  if (error && !validation) return <div className="editor-error">{error}</div>;
  if (!project || !validation) return <div className="editor-loading">Checking audiobook progress…</div>;

  const pct = validation.totalSections ? Math.round((validation.recordedSections / validation.totalSections) * 100) : 0;

  return (
    <div className="ab-shell">
      <ProjectNav title={project.title} />

      <div className="ab-body">
        <section className="ab-progress-card">
          <div className="ab-progress-header">
            <span>Audiobook Progress</span>
            <span className="mono">
              {validation.recordedSections} / {validation.totalSections}
            </span>
          </div>
          <div className="ab-progress-bar">
            <div className="ab-progress-fill" style={{ width: `${pct}%` }} />
          </div>
        </section>

        <section className="ab-validation">
          <h2>Validation</h2>
          <ValidationGroup
            label="Missing Audio"
            icon="⚠"
            items={validation.missingAudio}
            onJump={jumpTo}
            emptyText="Every section has a recording selected."
          />
          <ValidationGroup
            label="Marked Re-record"
            icon="↻"
            items={validation.markedReRecord}
            onJump={jumpTo}
            emptyText="No sections are flagged for re-recording."
          />
          <ValidationGroup
            label="Text Changed After Recording"
            icon="⚠"
            items={validation.textChanged}
            onJump={jumpTo}
            emptyText="No manuscript drift detected since recording."
          />
        </section>

        <section className="ab-export">
          <h2>Export</h2>
          {!validation.readyToExport && (
            <p className="dim ab-partial-note">
              {validation.missingAudio.length} section{validation.missingAudio.length === 1 ? "" : "s"} still need
              audio. You can export a partial audiobook now — unrecorded sections will be skipped — or finish
              recording first.
            </p>
          )}
          <div className="export-modes">
            <label className="field-inline">
              <input type="radio" checked={mode === "single"} onChange={() => setMode("single")} /> Single file
            </label>
            <label className="field-inline">
              <input type="radio" checked={mode === "chapters"} onChange={() => setMode("chapters")} /> One file per
              chapter
            </label>
          </div>
          <button className="btn btn-primary" disabled={exporting || validation.recordedSections === 0} onClick={handleExport}>
            {exporting ? "Assembling audiobook…" : "Export MP3"}
          </button>
          {error && <p className="ab-error">{error}</p>}
          {result && (
            <div className="export-result">
              {result.files.map((f) => (
                <a key={f} href={api.downloadUrl(f)} className="export-file-link mono">
                  ↓ {f.split("/").pop()}
                </a>
              ))}
              {result.skipped.length > 0 && (
                <p className="dim ab-skipped-note">
                  Skipped {result.skipped.length} unrecorded section{result.skipped.length === 1 ? "" : "s"}.
                </p>
              )}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

function ValidationGroup({
  label,
  icon,
  items,
  onJump,
  emptyText,
}: {
  label: string;
  icon: string;
  items: ValidationIssueSection[];
  onJump: (s: ValidationIssueSection) => void;
  emptyText: string;
}) {
  return (
    <div className="ab-validation-group">
      <p className={`ab-validation-label ${items.length > 0 ? "has-issues" : ""}`}>
        {items.length > 0 ? icon : "✓"} {label} ({items.length})
      </p>
      {items.length === 0 ? (
        <p className="dim faint-note">{emptyText}</p>
      ) : (
        <ul className="ab-issue-list">
          {items.map((s) => (
            <li key={s.id}>
              <button className="ab-issue-item" onClick={() => onJump(s)}>
                <span className="ab-issue-chapter">{s.chapterTitle}</span>
                <span className="ab-issue-excerpt">“{s.excerpt.trim().slice(0, 50)}”</span>
                {s.voiceName && <span className="ab-issue-voice mono">{s.voiceName}</span>}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
