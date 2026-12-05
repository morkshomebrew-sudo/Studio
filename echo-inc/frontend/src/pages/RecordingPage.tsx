import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { api, type Chapter, type QueueEntry, type Take, type Voice } from "../api";
import "./RecordingPage.css";

const STATUS_OPTIONS: { value: string; label: string }[] = [
  { value: "not_recorded", label: "Not Recorded" },
  { value: "recorded", label: "Recorded" },
  { value: "needs_review", label: "Needs Review" },
  { value: "approved", label: "Approved" },
  { value: "re_record", label: "Re-record" },
  { value: "skipped", label: "Skipped" },
];

function pickSupportedMimeType(): string {
  const candidates = ["audio/webm;codecs=opus", "audio/webm", "audio/ogg;codecs=opus", "audio/mp4"];
  for (const c of candidates) {
    if (typeof MediaRecorder !== "undefined" && MediaRecorder.isTypeSupported?.(c)) return c;
  }
  return "";
}

export default function RecordingPage() {
  const { projectId, voiceId } = useParams<{ projectId: string; voiceId: string }>();

  const [voice, setVoice] = useState<Voice | null>(null);
  const [queue, setQueue] = useState<QueueEntry[] | null>(null);
  const [chaptersById, setChaptersById] = useState<Map<string, Chapter>>(new Map());
  const [index, setIndex] = useState(0);
  const [takes, setTakes] = useState<Take[]>([]);
  const [status, setStatus] = useState<string>("not_recorded");
  const [notes, setNotes] = useState("");
  const [error, setError] = useState<string | null>(null);

  const [devices, setDevices] = useState<MediaDeviceInfo[]>([]);
  const [deviceId, setDeviceId] = useState<string>("");
  const [micReady, setMicReady] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [uploading, setUploading] = useState(false);

  const streamRef = useRef<MediaStream | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const recordStartRef = useRef<number>(0);
  const noteSaveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const previewAudioRef = useRef<HTMLAudioElement | null>(null);

  const current = queue?.[index] ?? null;
  const previous = index > 0 ? queue?.[index - 1] ?? null : null;
  const next = queue && index < queue.length - 1 ? queue[index + 1] : null;
  const chapter = current ? chaptersById.get(current.chapterId) : null;

  // Load voice + queue + full chapter text (for surrounding context).
  const load = useCallback(async () => {
    if (!projectId || !voiceId) return;
    const [voices, q, chapters] = await Promise.all([
      api.listVoices(projectId),
      api.getVoiceQueue(projectId, voiceId),
      api.listChapters(projectId),
    ]);
    setVoice(voices.find((v) => v.id === voiceId) ?? null);
    setQueue(q);
    setChaptersById(new Map(chapters.map((c) => [c.id, c])));
  }, [projectId, voiceId]);

  useEffect(() => {
    load().catch((e) => setError(e.message));
  }, [load]);

  // Ask for mic permission once so device labels populate, then enumerate.
  useEffect(() => {
    navigator.mediaDevices
      ?.getUserMedia({ audio: true })
      .then((stream) => {
        stream.getTracks().forEach((t) => t.stop());
        setMicReady(true);
        return navigator.mediaDevices.enumerateDevices();
      })
      .then((list) => {
        if (!list) return;
        const inputs = list.filter((d) => d.kind === "audioinput");
        setDevices(inputs);
        setDeviceId((prev) => prev || inputs[0]?.deviceId || "");
      })
      .catch(() => setMicReady(false));
  }, []);

  // Load per-section state (takes, status, notes) whenever the queue position changes.
  const loadSectionState = useCallback(() => {
    if (!current) return;
    api.listTakes(current.id).then(setTakes);
    setStatus(current.recordingStatus);
    setNotes("");
    // Section list doesn't carry productionNotes in the queue payload; fetch
    // it once via the chapter's sections so the notes field is accurate.
    if (current.chapterId) {
      api.listSections(current.chapterId).then((sections) => {
        const s = sections.find((sec) => sec.id === current.id);
        if (s) setNotes(s.productionNotes ?? "");
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [current?.id]);

  useEffect(() => {
    loadSectionState();
  }, [loadSectionState]);

  function goTo(newIndex: number) {
    if (!queue) return;
    if (newIndex < 0 || newIndex >= queue.length) return;
    setIndex(newIndex);
  }

  async function refreshQueueEntry() {
    if (!projectId || !voiceId) return;
    const q = await api.getVoiceQueue(projectId, voiceId);
    setQueue(q);
  }

  // --- Recording ---

  async function startRecording() {
    if (isRecording || uploading || !current) return;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: deviceId ? { deviceId: { exact: deviceId } } : true,
      });
      streamRef.current = stream;
      chunksRef.current = [];
      const mimeType = pickSupportedMimeType();
      const recorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };
      recorder.onstop = handleRecordingStop;
      recorderRef.current = recorder;
      recorder.start();
      recordStartRef.current = Date.now();
      setElapsed(0);
      timerRef.current = setInterval(() => setElapsed((Date.now() - recordStartRef.current) / 1000), 100);
      setIsRecording(true);
    } catch (e) {
      setError("Couldn't access the microphone: " + (e as Error).message);
    }
  }

  function stopRecording() {
    if (!isRecording) return;
    recorderRef.current?.stop();
    streamRef.current?.getTracks().forEach((t) => t.stop());
    if (timerRef.current) clearInterval(timerRef.current);
    setIsRecording(false);
  }

  async function handleRecordingStop() {
    if (!current) return;
    const mimeType = recorderRef.current?.mimeType || "audio/webm";
    const blob = new Blob(chunksRef.current, { type: mimeType });
    const duration = (Date.now() - recordStartRef.current) / 1000;
    setUploading(true);
    try {
      await api.uploadTake(current.id, blob, duration);
      loadSectionState();
      refreshQueueEntry();
    } catch (e) {
      setError("Upload failed: " + (e as Error).message);
    } finally {
      setUploading(false);
    }
  }

  function playTake(takeId: string) {
    if (previewAudioRef.current) {
      previewAudioRef.current.pause();
    }
    const audio = new Audio(api.takeAudioUrl(takeId));
    previewAudioRef.current = audio;
    audio.play().catch(() => setError("Couldn't play that take."));
  }

  function playPreviousLine() {
    if (previous?.selectedTakeId) playTake(previous.selectedTakeId);
  }

  async function selectTake(takeId: string) {
    if (!current) return;
    await api.selectTake(current.id, takeId);
    refreshQueueEntry();
  }

  async function deleteTake(takeId: string) {
    if (!current) return;
    if (!confirm("Delete this take? This cannot be undone.")) return;
    await api.deleteTake(takeId);
    loadSectionState();
    refreshQueueEntry();
  }

  async function changeStatus(newStatus: string) {
    if (!current) return;
    setStatus(newStatus);
    await api.updateSection(current.id, { recordingStatus: newStatus as never });
    refreshQueueEntry();
  }

  function handleNotesChange(value: string) {
    setNotes(value);
    if (noteSaveTimer.current) clearTimeout(noteSaveTimer.current);
    noteSaveTimer.current = setTimeout(() => {
      if (current) api.updateSection(current.id, { productionNotes: value });
    }, 800);
  }

  function acceptAndNext() {
    if (status === "not_recorded" && takes.length > 0) changeStatus("recorded");
    goTo(index + 1);
  }

  // Keyboard shortcuts (doc §21), ignored while typing in the notes field.
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      const target = e.target as HTMLElement;
      if (target.tagName === "TEXTAREA" || target.tagName === "INPUT") return;
      if (e.code === "Space") {
        e.preventDefault();
        isRecording ? stopRecording() : startRecording();
      } else if (e.key.toLowerCase() === "r") {
        startRecording();
      } else if (e.key === "Enter") {
        acceptAndNext();
      } else if (e.key === "ArrowRight") {
        goTo(index + 1);
      } else if (e.key === "ArrowLeft") {
        goTo(index - 1);
      } else if (e.key.toLowerCase() === "p") {
        playPreviousLine();
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isRecording, index, queue, takes, status]);

  useEffect(() => {
    return () => {
      streamRef.current?.getTracks().forEach((t) => t.stop());
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, []);

  const contextWindow = useMemo(() => {
    if (!current || !chapter) return null;
    const before = chapter.content.slice(Math.max(0, current.startOffset - 120), current.startOffset).trim();
    const after = chapter.content.slice(current.endOffset, current.endOffset + 120).trim();
    return { before, after };
  }, [current, chapter]);

  if (error) return <div className="editor-error">{error}</div>;
  if (!voice || queue === null) return <div className="editor-loading">Opening recording session…</div>;

  if (queue.length === 0) {
    return (
      <div className="rec-shell">
        <header className="editor-topbar">
          <Link to={`/project/${projectId}/voice/${voiceId}`} className="btn-quiet btn back-link">
            ← {voice.name}
          </Link>
        </header>
        <div className="rec-empty">
          <p className="dim">No sections assigned to {voice.name} yet.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="rec-shell">
      <header className="editor-topbar">
        <Link to={`/project/${projectId}/voice/${voiceId}`} className="btn-quiet btn back-link">
          ← {voice.name}
        </Link>
        <h1 className="topbar-title">
          {voice.name} — {chapter?.title ?? ""}
        </h1>
        <div className="topbar-actions">
          <select className="device-select" value={deviceId} onChange={(e) => setDeviceId(e.target.value)}>
            {devices.length === 0 && <option value="">{micReady ? "Default microphone" : "Microphone (grant access)"}</option>}
            {devices.map((d) => (
              <option key={d.deviceId} value={d.deviceId}>
                {d.label || "Microphone"}
              </option>
            ))}
          </select>
        </div>
      </header>

      <div className="rec-body">
        <div className="rec-progress mono">
          {index + 1} / {queue.length}
        </div>

        {previous && (
          <div className="rec-context-line rec-previous">
            <span className="rec-context-label">Previous Line</span>
            <button className="rec-context-play" onClick={playPreviousLine} disabled={!previous.selectedTakeId} title="Play (P)">
              ▶
            </button>
            <p>“{previous.excerpt.trim()}”</p>
          </div>
        )}

        {contextWindow?.before && <p className="rec-narrative-context dim">…{contextWindow.before}</p>}

        <div className="rec-current-line">
          <p>{current!.excerpt.trim()}</p>
        </div>

        {contextWindow?.after && <p className="rec-narrative-context dim">{contextWindow.after}…</p>}

        {next && (
          <div className="rec-context-line rec-next">
            <span className="rec-context-label">Next Line</span>
            <p>“{next.excerpt.trim()}”</p>
          </div>
        )}

        <div className="rec-controls">
          <button
            className={`rec-record-btn ${isRecording ? "recording" : ""}`}
            onClick={isRecording ? stopRecording : startRecording}
            disabled={uploading}
          >
            {isRecording ? `■ Stop (${elapsed.toFixed(1)}s)` : uploading ? "Uploading…" : "● Record"}
          </button>
          <button className="btn btn-quiet" onClick={() => goTo(index - 1)} disabled={index === 0}>
            ← Previous
          </button>
          <button className="btn btn-primary" onClick={acceptAndNext} disabled={index >= queue.length - 1}>
            Accept & Next →
          </button>
        </div>

        <div className="rec-panels">
          <section className="rec-panel">
            <p className="inspector-label">Takes ({takes.length})</p>
            {takes.length === 0 ? (
              <p className="dim faint-note">No takes recorded yet for this line.</p>
            ) : (
              <ul className="take-list">
                {takes.map((t) => (
                  <li key={t.id} className={`take-item ${current!.selectedTakeId === t.id ? "selected" : ""}`}>
                    <button className="take-play" onClick={() => playTake(t.id)}>
                      ▶
                    </button>
                    <span className="take-label">
                      Take {t.takeNumber} {t.durationSeconds ? `· ${t.durationSeconds.toFixed(1)}s` : ""}
                    </span>
                    {current!.selectedTakeId === t.id ? (
                      <span className="take-selected mono">✓ Selected</span>
                    ) : (
                      <button className="btn-quiet btn take-select" onClick={() => selectTake(t.id)}>
                        Select
                      </button>
                    )}
                    <button className="btn-quiet btn take-delete" onClick={() => deleteTake(t.id)}>
                      ×
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="rec-panel">
            <p className="inspector-label">Status</p>
            <select value={status} onChange={(e) => changeStatus(e.target.value)}>
              {STATUS_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          </section>

          <section className="rec-panel">
            <p className="inspector-label">Recording Notes</p>
            <textarea
              className="rec-notes"
              value={notes}
              onChange={(e) => handleNotesChange(e.target.value)}
              placeholder="More aggressive. Pause longer after…"
              rows={3}
            />
          </section>
        </div>

        <p className="rec-shortcuts dim">
          <span className="mono">Space</span> record/stop · <span className="mono">Enter</span> accept &amp; next ·{" "}
          <span className="mono">←/→</span> navigate · <span className="mono">P</span> play previous
        </p>
      </div>
    </div>
  );
}
