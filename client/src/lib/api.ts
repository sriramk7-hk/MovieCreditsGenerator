import type { ChatActionResult } from '@shared/types/chat.types';
import type { ParseResult } from '@shared/types/job.types';

const BASE_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:5000';

interface ApiResponse<T> {
  success: boolean;
  data: T;
  error?: { message: string; statusCode: number };
}

async function request<T>(endpoint: string, options?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE_URL}${endpoint}`, {
    credentials: 'include',
    headers: { 'Content-Type': 'application/json', ...options?.headers },
    ...options,
  });

  const json = (await res.json()) as ApiResponse<T>;
  if (!json.success) throw new Error(json.error?.message ?? 'API request failed');
  return json.data;
}

// ---- Credits ----
export const api = {
  credits: {
    list: (page = 1, limit = 12) =>
      request<{ credits: unknown[]; total: number }>(`/credits?page=${page}&limit=${limit}`),
    get: (id: string) => request<Record<string, unknown>>(`/credits/${id}`),
    update: (id: string, body: Record<string, unknown>) =>
      request<Record<string, unknown>>(`/credits/${id}`, { method: 'PATCH', body: JSON.stringify(body) }),
    delete: (id: string) => request(`/credits/${id}`, { method: 'DELETE' }),
  },

  ingest: {
    uploadFile: async (file: File, onProgress?: (p: number) => void) => {
      const formData = new FormData();
      formData.append('file', file);

      return new Promise<{ jobId: string; fileName: string }>((resolve, reject) => {
        const xhr = new XMLHttpRequest();
        xhr.open('POST', `${BASE_URL}/ingest/upload`);
        xhr.withCredentials = true;
        xhr.upload.onprogress = (e) => {
          if (e.lengthComputable && onProgress) onProgress(Math.round((e.loaded / e.total) * 100));
        };
        xhr.onload = () => {
          const json = JSON.parse(xhr.responseText) as ApiResponse<{ jobId: string; fileName: string }>;
          json.success ? resolve(json.data) : reject(new Error(json.error?.message));
        };
        xhr.onerror = () => reject(new Error('Upload failed'));
        xhr.send(formData);
      });
    },
    uploadReference: async (file: File) => {
      const formData = new FormData();
      formData.append('file', file);
      const res = await fetch(`${BASE_URL}/ingest/upload-reference`, {
        method: 'POST',
        credentials: 'include',
        body: formData,
      });
      const json = (await res.json()) as ApiResponse<{ url: string }>;
      if (!json.success) throw new Error(json.error?.message ?? 'Reference upload failed');
      return json.data;
    },
    loadMock: () => request<{ parseResult: ParseResult }>('/ingest/mock', { method: 'POST' }),
    getParseResult: (jobId: string) =>
      request<{ status: string; parseResult?: ParseResult; progress?: number; message?: string; error?: string }>(`/ingest/parse-result/${jobId}`),
    confirmIngest: (
      parseResult: ParseResult,
      projectName: string,
      directorBrief?: string,
      referenceUrls?: string[],
      baseTemplateId?: string,
    ) =>
      request<{ creditId: string; projectId: string; videoId: string }>('/ingest/confirm', {
        method: 'POST',
        body: JSON.stringify({ parseResult, projectName, directorBrief, referenceUrls, baseTemplateId }),
      }),
    chat: (prompt: string, projectId?: string, videoId?: string) =>
      request<{ template: Record<string, unknown>; project: Record<string, unknown>; templateId: string; message: string }>('/ingest/chat', {
        method: 'POST',
        body: JSON.stringify({ prompt, projectId, videoId }),
      }),
    consistencyCheck: (creditId: string) =>
      request<{ warnings: unknown[]; count: number }>(`/ingest/consistency-check/${creditId}`, { method: 'POST' }),
  },

  templates: {
    list: () => request<unknown[]>('/templates'),
    get: (id: string) => request<Record<string, unknown>>(`/templates/${id}`),
    create: (body: Record<string, unknown>) =>
      request<Record<string, unknown>>('/templates', { method: 'POST', body: JSON.stringify(body) }),
    update: (id: string, body: Record<string, unknown>) =>
      request<Record<string, unknown>>(`/templates/${id}`, { method: 'PATCH', body: JSON.stringify(body) }),
    delete: (id: string) => request(`/templates/${id}`, { method: 'DELETE' }),
  },

  projects: {
    list: () => request<{ projects: unknown[] }>('/projects'),
    get: (id: string) => request<{ project: unknown }>(`/projects/${id}`),
    getBuiltIn: () => request<{ projects: unknown[] }>('/projects/built-in'),
    create: (body: { projectName: string; creditId: string }) => request<{ data: unknown }>('/projects', { method: 'POST', body: JSON.stringify(body) }),
    rename: (projectId: string, projectName: string) =>
      request<{ project: unknown }>(`/projects/${projectId}`, { method: 'PATCH', body: JSON.stringify({ projectName }) }),
    updateProject: (projectId: string, body: { projectName?: string; directorBrief?: string }) =>
      request<{ project: unknown }>(`/projects/${projectId}`, { method: 'PATCH', body: JSON.stringify(body) }),
    addVideo: (projectId: string, body: { videoName: string; baseTemplateId: string }) => request<{ project: unknown }>(`/projects/${projectId}/videos`, { method: 'POST', body: JSON.stringify(body) }),
    updateVideo: (projectId: string, videoId: string, body: Record<string, unknown>) => request<{ data: unknown }>(`/projects/${projectId}/videos/${videoId}`, { method: 'PUT', body: JSON.stringify(body) }),
    developerStatus: () => request<{ isDeveloper: boolean }>('/projects/me/developer-status'),
    saveAsBuiltIn: (body: {
      sourceProjectId: string;
      sourceVideoId: string;
      name: string;
      description?: string;
      genre?: string;
      applyPrompt?: string;
    }) => request<{ project: unknown; templateId: string; projectId: string }>('/projects/built-in', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
    deleteBuiltIn: (projectId: string) =>
      request<{ deleted: string }>(`/projects/built-in/${projectId}`, { method: 'DELETE' }),
    applySmartTemplate: (projectId: string, videoId: string, sourceProjectId: string) =>
      request<{
        video: unknown;
        summary: string;
        notes: string;
        tokensUsed: number;
      }>(`/projects/${projectId}/videos/${videoId}/apply-template`, {
        method: 'POST',
        body: JSON.stringify({ sourceProjectId }),
      }),
  },

  chat: {
    listSessions: (projectId: string, videoId: string) =>
      request<{ sessions: any[] }>(`/chat/sessions?projectId=${projectId}&videoId=${videoId}`),
    createSession: (body: { projectId: string; videoId: string; title?: string }) =>
      request<{ session: any }>('/chat/sessions', { method: 'POST', body: JSON.stringify(body) }),
    getSession: (sessionId: string) =>
      request<{ session: any }>(`/chat/sessions/${sessionId}`),
    sendMessage: (sessionId: string, prompt: string, projectId: string, videoId: string) =>
      request<ChatActionResult>(`/chat/sessions/${sessionId}/message`, {
        method: 'POST',
        body: JSON.stringify({ prompt, projectId, videoId }),
      }),
  },

  billing: {
    // Server creates the hosted checkout and returns its URL — the client just
    // redirects. The provider (LSq / Stripe / ...) is chosen server-side via
    // BILLING_PROVIDER, so the client doesn't know or care which it is.
    createCheckout: (planId: 'basic' | 'pro') =>
      request<{ url: string }>('/billing/checkout', {
        method: 'POST',
        body: JSON.stringify({ planId }),
      }),
    // Signed portal URL — expires (24h for LSq). Always fetch fresh on click,
    // never persist.
    createPortal: () =>
      request<{ url: string }>('/billing/portal', { method: 'POST' }),
    // Read-only subscription snapshot. Used after a successful checkout to
    // poll until the webhook lands.
    getSubscription: () =>
      request<{
        plan: string;
        status: string | null;
        currentPeriodEnd: number | null;
        endsAt: number | null;
        trialEndsAt: number | null;
        variantId: string | null;
        provider: string | null;
        testMode: boolean | null;
      }>('/billing/subscription'),
  },

  render: {
    previewLayout: (projectId: string, videoId: string, audioDuration?: number) => {
      const params = new URLSearchParams();
      if (audioDuration) params.set('audioDuration', String(audioDuration));
      return request<Record<string, unknown>>(`/render/layout/${projectId}/${videoId}?${params}`);
    },
    start: (body: {
      projectId: string;
      videoId: string;
      outputFormat?: 'mp4' | 'mov';
      codec?: string;
      resolution?: { width: number; height: number };
      audioUrl?: string;
      audioDuration?: number;
    }) => request<{ jobId: string; layout: Record<string, unknown>; message: string }>('/render/start', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
    getProgress: (jobId: string) =>
      request<{ jobId: string; status: string; progress: number; message: string; outputUrl?: string }>(`/render/progress/${jobId}`),
    updateLabel: (projectId: string, videoId: string, renderId: string, label: string) =>
      request<{ label: string }>(`/render/${projectId}/${videoId}/${renderId}`, { method: 'PATCH', body: JSON.stringify({ label }) }),
    deleteRender: (projectId: string, videoId: string, renderId: string) =>
      request<{ storageUsedGb: number }>(`/render/${projectId}/${videoId}/${renderId}`, { method: 'DELETE' }),
  },
};
