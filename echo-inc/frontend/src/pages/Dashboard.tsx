import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { api, type Project } from "../api";
import "./Dashboard.css";

// Deterministic "spine color" per book so returning to the shelf feels stable,
// not randomly reshuffled — a small nod to how a real bookshelf works.
function spineHue(title: string): number {
  let h = 0;
  for (let i = 0; i < title.length; i++) h = (h * 31 + title.charCodeAt(i)) % 360;
  return h;
}

export default function Dashboard() {
  const [projects, setProjects] = useState<Project[] | null>(null);
  const [showNew, setShowNew] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const navigate = useNavigate();

  useEffect(() => {
    api
      .listProjects()
      .then(setProjects)
      .catch((e) => setError(e.message));
  }, []);

  async function handleCreate(title: string, author: string) {
    try {
      const project = await api.createProject({ title, author: author || undefined });
      navigate(`/project/${project.id}/write`);
    } catch (e) {
      setError((e as Error).message);
    }
  }

  return (
    <div className="dashboard">
      <header className="dashboard-header">
        <div>
          <p className="eyebrow">Echo Ink</p>
          <h1>My Projects</h1>
        </div>
        <button className="btn btn-primary" onClick={() => setShowNew(true)}>
          + New Book
        </button>
      </header>

      {error && <p className="dashboard-error">{error}</p>}

      {projects === null ? (
        <p className="dim">Opening the shelf…</p>
      ) : projects.length === 0 ? (
        <div className="empty-shelf">
          <p className="dim">The shelf is empty. Start a new book to begin writing.</p>
        </div>
      ) : (
        <div className="shelf">
          {projects.map((p) => {
            const audiobookPct = p.totalSections ? Math.round(((p.recordedSections ?? 0) / p.totalSections) * 100) : null;
            return (
              <button key={p.id} className="spine-card" onClick={() => navigate(`/project/${p.id}`)}>
                <div className="spine-band" style={{ background: `hsl(${spineHue(p.title)} 38% 42%)` }} />
                <div className="spine-body">
                  <h2 className="spine-title">{p.title}</h2>
                  {p.author && <p className="spine-author">{p.author}</p>}
                  <div className="spine-stats mono">
                    <span>{(p.wordCount ?? 0).toLocaleString()} words</span>
                    <span className="faint">·</span>
                    <span>{p.chapterCount ?? 0} chapters</span>
                  </div>
                  <p className="spine-audiobook mono">
                    Audiobook: {audiobookPct === null ? "Not Started" : `${audiobookPct}% recorded`}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      )}

      {showNew && <NewProjectModal onCancel={() => setShowNew(false)} onCreate={handleCreate} />}
    </div>
  );
}

function NewProjectModal({
  onCancel,
  onCreate,
}: {
  onCancel: () => void;
  onCreate: (title: string, author: string) => void;
}) {
  const [title, setTitle] = useState("");
  const [author, setAuthor] = useState("");

  return (
    <div className="modal-backdrop" onClick={onCancel}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <h2>New Book</h2>
        <p className="dim modal-hint">Only a title is required — everything else can wait.</p>
        <label className="field">
          <span>Title</span>
          <input
            autoFocus
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="The Drowned Crown"
            onKeyDown={(e) => e.key === "Enter" && title.trim() && onCreate(title.trim(), author.trim())}
          />
        </label>
        <label className="field">
          <span>Author (optional)</span>
          <input value={author} onChange={(e) => setAuthor(e.target.value)} placeholder="Your name" />
        </label>
        <div className="modal-actions">
          <button className="btn btn-quiet" onClick={onCancel}>
            Cancel
          </button>
          <button
            className="btn btn-primary"
            disabled={!title.trim()}
            onClick={() => onCreate(title.trim(), author.trim())}
          >
            Begin Writing
          </button>
        </div>
      </div>
    </div>
  );
}
