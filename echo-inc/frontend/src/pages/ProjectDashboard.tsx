import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { api, type Project, type ProjectOverview } from "../api";
import ProjectNav from "../components/ProjectNav";
import "./ProjectDashboard.css";

function formatDuration(seconds: number): string {
  if (seconds < 60) return `${Math.round(seconds)}s`;
  const h = Math.floor(seconds / 3600);
  const m = Math.round((seconds % 3600) / 60);
  if (h === 0) return `${m}m`;
  return `${h}h ${m}m`;
}

export default function ProjectDashboard() {
  const { projectId } = useParams<{ projectId: string }>();
  const [project, setProject] = useState<Project | null>(null);
  const [overview, setOverview] = useState<ProjectOverview | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!projectId) return;
    Promise.all([api.getProject(projectId), api.getProjectOverview(projectId)])
      .then(([p, o]) => {
        setProject(p);
        setOverview(o);
      })
      .catch((e) => setError(e.message));
  }, [projectId]);

  if (error) return <div className="editor-error">{error}</div>;
  if (!project || !overview) return <div className="editor-loading">Opening project…</div>;

  const writingPct = overview.chapterCount ? Math.round((overview.chaptersComplete / overview.chapterCount) * 100) : 0;
  const audiobookPct = overview.totalSections ? Math.round((overview.recordedSections / overview.totalSections) * 100) : 0;
  const hasAttention =
    overview.needsAttention.unrecordedCount > 0 ||
    overview.needsAttention.reRecordCount > 0 ||
    overview.needsAttention.textChangedCount > 0;

  return (
    <div className="pd-shell">
      <ProjectNav title={project.title} />

      <div className="pd-body">
        <div className="pd-grid">
          {project.coverImage && (
            <img className="pd-cover" src={api.coverImageUrl(project.id)} alt="" />
          )}
          <div className="pd-stats">
            <p className="pd-wordcount mono">{overview.wordCount.toLocaleString()} words</p>

            <div className="pd-progress-row">
              <span className="pd-progress-label">Writing</span>
              <div className="pd-progress-bar">
                <div className="pd-progress-fill" style={{ width: `${writingPct}%` }} />
              </div>
              <span className="mono pd-progress-pct">{writingPct}%</span>
            </div>
            <div className="pd-progress-row">
              <span className="pd-progress-label">Audiobook</span>
              <div className="pd-progress-bar">
                <div className="pd-progress-fill accent-warm" style={{ width: `${audiobookPct}%` }} />
              </div>
              <span className="mono pd-progress-pct">{audiobookPct}%</span>
            </div>

            <div className="pd-metrics">
              <div className="pd-metric">
                <span className="pd-metric-value mono">{overview.voiceCount}</span>
                <span className="pd-metric-label">Voices</span>
              </div>
              <div className="pd-metric">
                <span className="pd-metric-value mono">{formatDuration(overview.audioRecordedSeconds)}</span>
                <span className="pd-metric-label">Audio Recorded</span>
              </div>
              <div className="pd-metric">
                <span className="pd-metric-value mono">{formatDuration(overview.estimatedFullRuntimeSeconds)}</span>
                <span className="pd-metric-label">Est. Full Runtime</span>
              </div>
            </div>
          </div>
        </div>

        <div className="pd-actions">
          {overview.continueWriting ? (
            <Link to={`/project/${projectId}/chapter/${overview.continueWriting.chapterId}`} className="pd-action-card">
              <span className="pd-action-title">Continue Writing</span>
              <span className="dim">{overview.continueWriting.chapterTitle}</span>
            </Link>
          ) : (
            <Link to={`/project/${projectId}/write`} className="pd-action-card">
              <span className="pd-action-title">Start Writing</span>
            </Link>
          )}

          {overview.continueRecording ? (
            <Link to={`/project/${projectId}/record/${overview.continueRecording.voiceId}`} className="pd-action-card">
              <span className="pd-action-title">Continue Recording</span>
              <span className="dim">
                {overview.continueRecording.voiceName} — {overview.continueRecording.remaining} remaining
              </span>
            </Link>
          ) : overview.voiceCount === 0 ? (
            <Link to={`/project/${projectId}/voices`} className="pd-action-card">
              <span className="pd-action-title">Add Characters</span>
              <span className="dim">Create voices to start recording</span>
            </Link>
          ) : (
            <div className="pd-action-card done">
              <span className="pd-action-title">Recording Up To Date</span>
              <span className="dim">Every assigned section has audio</span>
            </div>
          )}
        </div>

        <div className="pd-attention">
          <h2>Needs Attention</h2>
          {!hasAttention ? (
            <p className="dim">Nothing outstanding — the book is in good shape.</p>
          ) : (
            <Link to={`/project/${projectId}/audiobook`} className="pd-attention-list">
              {overview.needsAttention.unrecordedCount > 0 && (
                <span className="pd-attention-item">{overview.needsAttention.unrecordedCount} Unrecorded Sections</span>
              )}
              {overview.needsAttention.reRecordCount > 0 && (
                <span className="pd-attention-item">{overview.needsAttention.reRecordCount} Re-records</span>
              )}
              {overview.needsAttention.textChangedCount > 0 && (
                <span className="pd-attention-item">{overview.needsAttention.textChangedCount} Text Changes</span>
              )}
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}
