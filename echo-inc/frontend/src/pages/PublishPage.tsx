import { useEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { api, type Project } from "../api";
import ProjectNav from "../components/ProjectNav";
import "./PublishPage.css";

type SaveState = "idle" | "saving" | "saved";

export default function PublishPage() {
  const { projectId } = useParams<{ projectId: string }>();
  const [project, setProject] = useState<Project | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saveState, setSaveState] = useState<SaveState>("idle");
  const [coverBust, setCoverBust] = useState(0);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!projectId) return;
    api
      .getProject(projectId)
      .then(setProject)
      .catch((e) => setError(e.message));
  }, [projectId]);

  function field<K extends keyof Project>(key: K, value: Project[K]) {
    if (!project) return;
    const updated = { ...project, [key]: value };
    setProject(updated);
    setSaveState("saving");
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(async () => {
      try {
        await api.updateProject(project.id, { [key]: value });
        setSaveState("saved");
      } catch (e) {
        setError((e as Error).message);
        setSaveState("idle");
      }
    }, 700);
  }

  async function handleCoverFile(file: File) {
    if (!projectId) return;
    try {
      await api.uploadCover(projectId, file);
      setCoverBust((n) => n + 1);
      const updated = await api.getProject(projectId);
      setProject(updated);
    } catch (e) {
      setError((e as Error).message);
    }
  }

  async function removeCover() {
    if (!projectId) return;
    await api.deleteCover(projectId);
    setCoverBust((n) => n + 1);
    const updated = await api.getProject(projectId);
    setProject(updated);
  }

  if (error && !project) return <div className="editor-error">{error}</div>;
  if (!project) return <div className="editor-loading">Opening publish settings…</div>;

  return (
    <div className="pub-shell">
      <ProjectNav title={project.title} />
      <div className="editor-actionbar">
        <span className="dim save-status">
          {saveState === "saving" ? "Saving…" : saveState === "saved" ? "Saved" : ""}
        </span>
      </div>

      <div className="pub-body">
        <section className="pub-section">
          <h2>Book Details</h2>
          <div className="pub-grid">
            <div className="pub-cover-col">
              <div className="pub-cover-frame">
                {project.coverImage ? (
                  <img src={`${api.coverImageUrl(project.id)}?v=${coverBust}`} alt="Cover" />
                ) : (
                  <div className="pub-cover-placeholder dim">No Cover</div>
                )}
              </div>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                style={{ display: "none" }}
                onChange={(e) => e.target.files?.[0] && handleCoverFile(e.target.files[0])}
              />
              <button className="btn btn-quiet pub-cover-btn" onClick={() => fileInputRef.current?.click()}>
                {project.coverImage ? "Replace Cover" : "Upload Cover"}
              </button>
              {project.coverImage && (
                <button className="btn btn-quiet danger pub-cover-btn" onClick={removeCover}>
                  Remove
                </button>
              )}
            </div>

            <div className="pub-fields">
              <label className="field">
                <span>Title</span>
                <input value={project.title} onChange={(e) => field("title", e.target.value)} />
              </label>
              <label className="field">
                <span>Author</span>
                <input value={project.author ?? ""} onChange={(e) => field("author", e.target.value)} />
              </label>
              <label className="field">
                <span>Subtitle</span>
                <input value={project.subtitle ?? ""} onChange={(e) => field("subtitle", e.target.value)} />
              </label>
              <label className="field">
                <span>Description</span>
                <textarea rows={3} value={project.description ?? ""} onChange={(e) => field("description", e.target.value)} />
              </label>
              <div className="pub-field-row">
                <label className="field">
                  <span>Language</span>
                  <input value={project.language ?? ""} onChange={(e) => field("language", e.target.value)} placeholder="en" />
                </label>
                <label className="field">
                  <span>Series</span>
                  <input value={project.series ?? ""} onChange={(e) => field("series", e.target.value)} />
                </label>
                <label className="field">
                  <span>Book #</span>
                  <input value={project.bookNumber ?? ""} onChange={(e) => field("bookNumber", e.target.value)} />
                </label>
              </div>
              <div className="pub-field-row">
                <label className="field">
                  <span>Publisher</span>
                  <input value={project.publisher ?? ""} onChange={(e) => field("publisher", e.target.value)} />
                </label>
                <label className="field">
                  <span>Copyright</span>
                  <input value={project.copyright ?? ""} onChange={(e) => field("copyright", e.target.value)} placeholder="2026 Your Name" />
                </label>
                <label className="field">
                  <span>ISBN</span>
                  <input value={project.isbn ?? ""} onChange={(e) => field("isbn", e.target.value)} />
                </label>
              </div>
            </div>
          </div>
        </section>

        <ExportSection projectId={project.id} />
      </div>
    </div>
  );
}

function ExportSection({ projectId }: { projectId: string }) {
  const [busy, setBusy] = useState<string | null>(null);
  const [results, setResults] = useState<Record<string, string[]>>({});
  const [error, setError] = useState<string | null>(null);

  async function run(key: string, fn: () => Promise<{ files: string[] }>) {
    setBusy(key);
    setError(null);
    try {
      const res = await fn();
      setResults((prev) => ({ ...prev, [key]: res.files }));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(null);
    }
  }

  return (
    <section className="pub-section">
      <h2>Export</h2>
      {error && <p className="ab-error">{error}</p>}
      <div className="pub-export-grid">
        <ExportCard
          title="Markdown"
          description="Clean source manuscript, no Echo Ink markup."
          busy={busy === "markdown"}
          files={results.markdown}
          onExport={() => run("markdown", () => api.exportMarkdown(projectId, "single"))}
        />
        <ExportCard
          title="EPUB"
          description="Standard ebook — chapters, cover, metadata."
          busy={busy === "epub"}
          files={results.epub}
          onExport={() => run("epub", () => api.exportEpub(projectId))}
        />
        <ExportCard
          title="Audiobook (MP3)"
          description="Assembled from recorded takes."
          busy={false}
          files={undefined}
          linkTo={`/project/${projectId}/audiobook`}
          linkLabel="Open Audiobook Tools"
        />
        <ExportCard
          title="Project Backup"
          description="Full .echoink.zip — manuscript, audio, images, metadata."
          busy={busy === "backup"}
          files={results.backup}
          onExport={() => run("backup", () => api.exportBackup(projectId))}
        />
      </div>
    </section>
  );
}

function ExportCard({
  title,
  description,
  busy,
  files,
  onExport,
  linkTo,
  linkLabel,
}: {
  title: string;
  description: string;
  busy: boolean;
  files?: string[];
  onExport?: () => void;
  linkTo?: string;
  linkLabel?: string;
}) {
  return (
    <div className="pub-export-card">
      <h3>{title}</h3>
      <p className="dim">{description}</p>
      {linkTo ? (
        <Link to={linkTo} className="btn btn-quiet">
          {linkLabel}
        </Link>
      ) : (
        <button className="btn btn-quiet" disabled={busy} onClick={onExport}>
          {busy ? "Working…" : `Export ${title}`}
        </button>
      )}
      {files && files.length > 0 && (
        <div className="pub-export-files">
          {files.map((f) => (
            <a key={f} href={api.downloadUrl(f)} className="export-file-link mono">
              ↓ {f.split("/").pop()}
            </a>
          ))}
        </div>
      )}
    </div>
  );
}
