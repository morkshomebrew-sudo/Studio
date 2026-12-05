// In production the backend serves the built frontend from the same port,
// so requests are same-origin (empty base = relative "/api/..." paths).
// In dev (`npm run dev`, two separate servers) VITE_API_BASE points at the
// standalone backend — see .env.development.
const BASE = import.meta.env.VITE_API_BASE ?? "";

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

export interface ProjectOverview {
  chapterCount: number;
  chaptersComplete: number;
  wordCount: number;
  voiceCount: number;
  totalSections: number;
  recordedSections: number;
  audioRecordedSeconds: number;
  estimatedFullRuntimeSeconds: number;
  needsAttention: { unrecordedCount: number; reRecordCount: number; textChangedCount: number };
  continueWriting: { chapterId: string; chapterTitle: string } | null;
  continueRecording: { voiceId: string; voiceName: string; remaining: number } | null;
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

export type RecordingStatus = "not_recorded" | "recorded" | "needs_review" | "approved" | "re_record" | "skipped";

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

export interface Take {
  id: string;
  sectionId: string;
  takeNumber: number;
  mimeType: string;
  durationSeconds: number | null;
  notes: string | null;
  createdAt: string;
}

export interface TimelineSection {
  id: string;
  startOffset: number;
  endOffset: number;
  excerpt: string;
  voiceId: string | null;
  voiceName: string | null;
  recordingStatus: RecordingStatus;
  hasAudio: boolean;
  durationSeconds: number | null;
  textChanged: boolean;
}

export interface TimelineChapter {
  id: string;
  title: string;
  position: number;
  sections: TimelineSection[];
}

export interface ValidationIssueSection extends TimelineSection {
  chapterId: string;
  chapterTitle: string;
}

export interface AudiobookValidation {
  totalSections: number;
  recordedSections: number;
  missingAudio: ValidationIssueSection[];
  markedReRecord: ValidationIssueSection[];
  textChanged: ValidationIssueSection[];
  readyToExport: boolean;
}

export interface QueueEntry {
  id: string;
  chapterId: string;
  chapterTitle: string;
  startOffset: number;
  endOffset: number;
  excerpt: string;
  recordingStatus: RecordingStatus;
  selectedTakeId: string | null;
}

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    ...options,
    headers: { "Content-Type": "application/json", ...(options?.headers ?? {}) },
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({ error: res.statusText }));
    throw new Error(body.error ?? `Request failed: ${res.status}`);
  }
  if (res.status === 204) return undefined as T;
  return res.json();
}

export const api = {
  listProjects: () => request<Project[]>("/api/projects"),
  getProject: (id: string) => request<Project>(`/api/projects/${id}`),
  getProjectOverview: (id: string) => request<ProjectOverview>(`/api/projects/${id}/overview`),
  createProject: (data: { title: string; author?: string; description?: string; language?: string }) =>
    request<Project>("/api/projects", { method: "POST", body: JSON.stringify(data) }),
  updateProject: (id: string, data: Partial<Project>) =>
    request<Project>(`/api/projects/${id}`, { method: "PATCH", body: JSON.stringify(data) }),
  deleteProject: (id: string) => request<void>(`/api/projects/${id}`, { method: "DELETE" }),

  listChapters: (projectId: string) => request<Chapter[]>(`/api/projects/${projectId}/chapters`),
  createChapter: (projectId: string, data: { title?: string; content?: string }) =>
    request<Chapter>(`/api/projects/${projectId}/chapters`, { method: "POST", body: JSON.stringify(data) }),
  updateChapter: (chapterId: string, data: Partial<Pick<Chapter, "title" | "content" | "position" | "isComplete">>) =>
    request<Chapter>(`/api/chapters/${chapterId}`, { method: "PATCH", body: JSON.stringify(data) }),
  deleteChapter: (chapterId: string) => request<void>(`/api/chapters/${chapterId}`, { method: "DELETE" }),
  reorderChapters: (projectId: string, chapterIds: string[]) =>
    request<{ ok: true }>(`/api/projects/${projectId}/chapters/reorder`, {
      method: "POST",
      body: JSON.stringify({ chapterIds }),
    }),
  importMarkdown: (projectId: string, markdown: string, replaceExisting: boolean) =>
    request<Chapter[]>(`/api/projects/${projectId}/import-markdown`, {
      method: "POST",
      body: JSON.stringify({ markdown, replaceExisting }),
    }),

  exportMarkdown: (projectId: string, mode: "single" | "chapters") =>
    request<{ mode: string; files: string[]; directory: string }>("/api/exports/markdown", {
      method: "POST",
      body: JSON.stringify({ projectId, mode }),
    }),
  downloadUrl: (filePath: string) => `${BASE}/api/exports/download?path=${encodeURIComponent(filePath)}`,

  // --- Voices (Phase 2) ---
  listVoices: (projectId: string) => request<Voice[]>(`/api/projects/${projectId}/voices`),
  createVoice: (projectId: string, data: { name: string; description?: string; color?: string }) =>
    request<Voice>(`/api/projects/${projectId}/voices`, { method: "POST", body: JSON.stringify(data) }),
  updateVoice: (voiceId: string, data: Partial<Pick<Voice, "name" | "description" | "color">>) =>
    request<Voice>(`/api/voices/${voiceId}`, { method: "PATCH", body: JSON.stringify(data) }),
  deleteVoice: (voiceId: string) => request<void>(`/api/voices/${voiceId}`, { method: "DELETE" }),
  getVoiceQueue: (projectId: string, voiceId: string) =>
    request<QueueEntry[]>(`/api/projects/${projectId}/voices/${voiceId}/queue`),

  // --- Sections (Phase 2) ---
  listSections: (chapterId: string) => request<Section[]>(`/api/chapters/${chapterId}/sections`),
  createSection: (data: { chapterId: string; voiceId?: string | null; startOffset: number; endOffset: number }) =>
    request<Section>("/api/sections", { method: "POST", body: JSON.stringify(data) }),
  updateSection: (
    sectionId: string,
    data: Partial<{
      voiceId: string | null;
      recordingStatus: RecordingStatus;
      startOffset: number;
      endOffset: number;
      productionNotes: string;
    }>
  ) => request<Section>(`/api/sections/${sectionId}`, { method: "PATCH", body: JSON.stringify(data) }),
  deleteSection: (sectionId: string) => request<void>(`/api/sections/${sectionId}`, { method: "DELETE" }),

  // --- Recording takes (Phase 3) ---
  listTakes: (sectionId: string) => request<Take[]>(`/api/sections/${sectionId}/takes`),
  uploadTake: async (sectionId: string, blob: Blob, durationSeconds?: number) => {
    const res = await fetch(`${BASE}/api/sections/${sectionId}/takes`, {
      method: "POST",
      headers: {
        "Content-Type": blob.type || "audio/webm",
        ...(durationSeconds != null ? { "X-Duration-Seconds": String(durationSeconds) } : {}),
      },
      body: blob,
    });
    if (!res.ok) {
      const body = await res.json().catch(() => ({ error: res.statusText }));
      throw new Error(body.error ?? `Upload failed: ${res.status}`);
    }
    return res.json() as Promise<Take>;
  },
  updateTakeNotes: (takeId: string, notes: string) =>
    request<Take>(`/api/takes/${takeId}`, { method: "PATCH", body: JSON.stringify({ notes }) }),
  selectTake: (sectionId: string, takeId: string | null) =>
    request<Section>(`/api/sections/${sectionId}/select-take`, { method: "PATCH", body: JSON.stringify({ takeId }) }),
  deleteTake: (takeId: string) => request<void>(`/api/takes/${takeId}`, { method: "DELETE" }),
  takeAudioUrl: (takeId: string) => `${BASE}/api/takes/${takeId}/audio`,

  // --- Audiobook assembly (Phase 4) ---
  getAudiobookTimeline: (projectId: string) => request<TimelineChapter[]>(`/api/projects/${projectId}/audiobook/timeline`),
  validateAudiobook: (projectId: string) => request<AudiobookValidation>(`/api/projects/${projectId}/audiobook/validate`),
  exportAudiobook: (
    projectId: string,
    mode: "single" | "chapters",
    opts?: { gapMs?: number; chapterStartMs?: number; chapterEndMs?: number }
  ) =>
    request<{ mode: string; files: string[]; skipped: { chapterTitle: string; sectionId: string }[] }>(
      "/api/exports/audiobook",
      { method: "POST", body: JSON.stringify({ projectId, mode, ...opts }) }
    ),

  // --- Cover image (Phase 5) ---
  uploadCover: async (projectId: string, file: File) => {
    const res = await fetch(`${BASE}/api/projects/${projectId}/cover`, {
      method: "POST",
      headers: { "Content-Type": file.type || "image/jpeg" },
      body: file,
    });
    if (!res.ok) {
      const body = await res.json().catch(() => ({ error: res.statusText }));
      throw new Error(body.error ?? `Cover upload failed: ${res.status}`);
    }
    return res.json() as Promise<{ coverImage: string }>;
  },
  deleteCover: (projectId: string) => request<void>(`/api/projects/${projectId}/cover`, { method: "DELETE" }),
  coverImageUrl: (projectId: string) => `${BASE}/api/projects/${projectId}/cover/image`,

  // --- EPUB export (Phase 5) ---
  exportEpub: (projectId: string) =>
    request<{ files: string[] }>("/api/exports/epub", { method: "POST", body: JSON.stringify({ projectId }) }),

  // --- Full project backup (Phase 5) ---
  exportBackup: (projectId: string) =>
    request<{ files: string[] }>("/api/exports/backup", { method: "POST", body: JSON.stringify({ projectId }) }),
};
