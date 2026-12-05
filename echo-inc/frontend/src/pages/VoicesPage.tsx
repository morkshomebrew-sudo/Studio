import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { api, type Project, type QueueEntry, type Voice } from "../api";
import ProjectNav from "../components/ProjectNav";
import "./VoicesPage.css";

const PALETTE = ["#c9a15d", "#6e97a0", "#a87f9e", "#7fa87f", "#c97a5d", "#7f93c9", "#c9c05d", "#9e9e9e"];

const STATUS_LABEL: Record<string, string> = {
  not_recorded: "Not Recorded",
  recorded: "Recorded",
  needs_review: "Needs Review",
  approved: "Approved",
  re_record: "Re-record",
  skipped: "Skipped",
};

export default function VoicesPage() {
  const { projectId, voiceId } = useParams<{ projectId: string; voiceId?: string }>();
  const navigate = useNavigate();
  const [project, setProject] = useState<Project | null>(null);
  const [voices, setVoices] = useState<Voice[]>([]);
  const [showNew, setShowNew] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function load() {
    if (!projectId) return;
    const [p, v] = await Promise.all([api.getProject(projectId), api.listVoices(projectId)]);
    setProject(p);
    setVoices(v);
  }

  useEffect(() => {
    load().catch((e) => setError(e.message));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [projectId]);

  async function handleCreate(name: string, description: string, color: string) {
    if (!projectId) return;
    await api.createVoice(projectId, { name, description: description || undefined, color });
    setShowNew(false);
    load();
  }

  async function handleDelete(id: string) {
    if (!confirm("Delete this voice? Sections assigned to it will become unassigned, not deleted.")) return;
    await api.deleteVoice(id);
    if (voiceId === id) navigate(`/project/${projectId}/voices`);
    load();
  }

  if (error) return <div className="editor-error">{error}</div>;
  if (!project) return <div className="editor-loading">Opening character dashboard…</div>;

  const activeVoice = voices.find((v) => v.id === voiceId) ?? null;

  return (
    <div className="voices-shell">
      <ProjectNav title={project.title} />
      <div className="editor-actionbar">
        <button className="btn btn-primary" onClick={() => setShowNew(true)}>
          + Voice
        </button>
      </div>

      <div className="voices-body">
        <aside className="voice-list">
          {voices.length === 0 ? (
            <p className="dim voice-empty">No voices yet. Add Narrator, John, Elizabeth…</p>
          ) : (
            voices.map((v) => {
              const pct = v.sectionCount ? Math.round(((v.completedCount ?? 0) / v.sectionCount) * 100) : 0;
              return (
                <Link key={v.id} to={`/project/${projectId}/voice/${v.id}`} className={`voice-card ${v.id === voiceId ? "active" : ""}`}>
                  <span className="voice-swatch" style={{ background: v.color ?? "#8b93a0" }} />
                  <div className="voice-card-body">
                    <p className="voice-card-name">{v.name}</p>
                    <p className="voice-card-progress mono">
                      {v.completedCount ?? 0} / {v.sectionCount ?? 0} sections
                    </p>
                    <div className="voice-card-bar">
                      <div className="voice-card-bar-fill" style={{ width: `${pct}%`, background: v.color ?? "#8b93a0" }} />
                    </div>
                  </div>
                </Link>
              );
            })
          )}
        </aside>

        <main className="voice-detail">
          {activeVoice ? (
            <VoiceQueue
              projectId={projectId!}
              voice={activeVoice}
              onDelete={() => handleDelete(activeVoice.id)}
              onUpdated={load}
            />
          ) : (
            <div className="voice-detail-empty dim">Select a character to see their recording queue.</div>
          )}
        </main>
      </div>

      {showNew && (
        <NewVoiceModal onCancel={() => setShowNew(false)} onCreate={handleCreate} />
      )}
    </div>
  );
}

function VoiceQueue({
  projectId,
  voice,
  onDelete,
  onUpdated,
}: {
  projectId: string;
  voice: Voice;
  onDelete: () => void;
  onUpdated: () => void;
}) {
  const [queue, setQueue] = useState<QueueEntry[] | null>(null);
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(voice.name);
  const [description, setDescription] = useState(voice.description ?? "");
  const [color, setColor] = useState(voice.color ?? PALETTE[0]);
  const [saving, setSaving] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    setQueue(null);
    api.getVoiceQueue(projectId, voice.id).then(setQueue);
    setEditing(false);
    setName(voice.name);
    setDescription(voice.description ?? "");
    setColor(voice.color ?? PALETTE[0]);
  }, [projectId, voice.id, voice.name, voice.description, voice.color]);

  async function save() {
    setSaving(true);
    await api.updateVoice(voice.id, { name: name.trim(), description: description.trim(), color });
    setSaving(false);
    setEditing(false);
    onUpdated();
  }

  return (
    <div>
      {editing ? (
        <div className="voice-edit-form">
          <label className="field">
            <span>Name</span>
            <input autoFocus value={name} onChange={(e) => setName(e.target.value)} />
          </label>
          <label className="field">
            <span>Performance Notes</span>
            <input value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Low, tired, deliberate…" />
          </label>
          <div className="field">
            <span>Color</span>
            <div className="swatch-row">
              {PALETTE.map((c) => (
                <button key={c} className={`swatch ${c === color ? "selected" : ""}`} style={{ background: c }} onClick={() => setColor(c)} />
              ))}
            </div>
          </div>
          <div className="voice-edit-actions">
            <button className="btn btn-quiet" onClick={() => setEditing(false)}>
              Cancel
            </button>
            <button className="btn btn-primary" disabled={!name.trim() || saving} onClick={save}>
              {saving ? "Saving…" : "Save"}
            </button>
          </div>
        </div>
      ) : (
        <div className="voice-detail-header">
          <div>
            <div className="voice-detail-title-row">
              <span className="voice-swatch" style={{ background: voice.color ?? "#8b93a0" }} />
              <h2>{voice.name}</h2>
            </div>
            {voice.description && <p className="dim">{voice.description}</p>}
          </div>
          <div className="voice-detail-actions">
            <button className="btn btn-primary" onClick={() => navigate(`/project/${projectId}/record/${voice.id}`)}>
              Start Recording
            </button>
            <button className="btn btn-quiet" onClick={() => setEditing(true)}>
              Edit
            </button>
            <button className="btn btn-quiet danger" onClick={onDelete}>
              Delete Voice
            </button>
          </div>
        </div>
      )}

      {queue === null ? (
        <p className="dim">Loading queue…</p>
      ) : queue.length === 0 ? (
        <div className="queue-empty-state">
          <p className="dim">No sections assigned to {voice.name} yet.</p>
          <p className="dim faint-note">
            Open the manuscript, highlight a line, and pick {voice.name} from the "Assign Selection" panel.
          </p>
          <button className="btn btn-primary" onClick={() => navigate(`/project/${projectId}/write`)}>
            Open Manuscript
          </button>
        </div>
      ) : (
        <ol className="queue-list">
          {queue.map((q, i) => (
            <li key={q.id} className="queue-item">
              <span className="queue-index mono">{i + 1}</span>
              <div className="queue-item-body">
                <button className="queue-excerpt" onClick={() => navigate(`/project/${projectId}/chapter/${q.chapterId}`)}>
                  “{q.excerpt.trim()}”
                </button>
                <p className="queue-meta dim">{q.chapterTitle}</p>
              </div>
              <span className={`status-badge status-${q.recordingStatus}`}>{STATUS_LABEL[q.recordingStatus]}</span>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}

function NewVoiceModal({
  onCancel,
  onCreate,
}: {
  onCancel: () => void;
  onCreate: (name: string, description: string, color: string) => void;
}) {
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [color, setColor] = useState(PALETTE[0]);

  return (
    <div className="modal-backdrop" onClick={onCancel}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <h2>New Voice</h2>
        <label className="field">
          <span>Name</span>
          <input autoFocus value={name} onChange={(e) => setName(e.target.value)} placeholder="John" />
        </label>
        <label className="field">
          <span>Performance Notes (optional)</span>
          <input
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Low, tired, deliberate. Slight coastal accent."
          />
        </label>
        <div className="field">
          <span>Color</span>
          <div className="swatch-row">
            {PALETTE.map((c) => (
              <button
                key={c}
                className={`swatch ${c === color ? "selected" : ""}`}
                style={{ background: c }}
                onClick={() => setColor(c)}
              />
            ))}
          </div>
        </div>
        <div className="modal-actions">
          <button className="btn btn-quiet" onClick={onCancel}>
            Cancel
          </button>
          <button className="btn btn-primary" disabled={!name.trim()} onClick={() => onCreate(name.trim(), description.trim(), color)}>
            Create Voice
          </button>
        </div>
      </div>
    </div>
  );
}
