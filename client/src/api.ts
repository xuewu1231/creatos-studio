import type {
  FlowProject,
  FlowTemplate,
  SavedOutput,
  SavedSource,
  SettingsState,
  UpstreamContextItem,
} from './types';

async function jsonFetch<T>(url: string, options?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(options?.headers || {}),
    },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data as T;
}

export const api = {
  getSettings: () => jsonFetch<SettingsState>('/api/settings'),
  updateSettings: (payload: Record<string, unknown>) =>
    jsonFetch<SettingsState>('/api/settings', {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  testProvider: (payload: { providerId: string; apiKey?: string; baseUrl?: string; model?: string }) =>
    jsonFetch<{ ok: boolean; message?: string; models?: string[]; error?: string }>('/api/settings/test', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  listOllamaModels: (baseUrl?: string) =>
    jsonFetch<{ ok: boolean; models: Array<{ name: string; size?: number }>; error?: string }>(
      `/api/ollama/models${baseUrl ? `?baseUrl=${encodeURIComponent(baseUrl)}` : ''}`
    ),

  getFlows: () => jsonFetch<{ flows: FlowProject[] }>('/api/flows'),
  saveFlows: (flows: FlowProject[]) =>
    jsonFetch<{ ok: boolean }>('/api/flows', {
      method: 'PUT',
      body: JSON.stringify({ flows }),
    }),

  getSources: () => jsonFetch<{ sources: SavedSource[] }>('/api/sources'),
  saveSource: (source: Omit<SavedSource, 'id' | 'createdAt'> & { id?: string }) =>
    jsonFetch<{ ok: boolean; source: SavedSource; sources: SavedSource[] }>('/api/sources', {
      method: 'POST',
      body: JSON.stringify(source),
    }),
  deleteSource: (id: string) =>
    jsonFetch<{ ok: boolean; sources: SavedSource[] }>(`/api/sources/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),

  getOutputs: () => jsonFetch<{ outputs: SavedOutput[] }>('/api/outputs'),
  saveOutput: (output: Omit<SavedOutput, 'id' | 'createdAt'> & { id?: string }) =>
    jsonFetch<{ ok: boolean; output: SavedOutput; outputs: SavedOutput[] }>('/api/outputs', {
      method: 'POST',
      body: JSON.stringify(output),
    }),
  deleteOutput: (id: string) =>
    jsonFetch<{ ok: boolean; outputs: SavedOutput[] }>(`/api/outputs/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),

  getTemplates: () => jsonFetch<{ templates: FlowTemplate[] }>('/api/templates'),
  saveTemplate: (tpl: Omit<FlowTemplate, 'id'> & { id?: string }) =>
    jsonFetch<{ ok: boolean; template: FlowTemplate; templates: FlowTemplate[] }>('/api/templates', {
      method: 'POST',
      body: JSON.stringify(tpl),
    }),
  deleteTemplate: (id: string) =>
    jsonFetch<{ ok: boolean; templates: FlowTemplate[] }>(`/api/templates/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),

  extractUrl: (url: string) =>
    jsonFetch<{ ok: boolean; url: string; title: string; description: string; content: string; fetchedAt: string }>(
      '/api/extract/url',
      {
        method: 'POST',
        body: JSON.stringify({ url }),
      }
    ),

  extractYouTube: (url: string) =>
    jsonFetch<{
      ok: boolean;
      videoId: string;
      url: string;
      title: string;
      author: string;
      thumbnailUrl: string;
      transcriptAvailable: boolean;
      note?: string;
      content: string;
      fetchedAt: string;
    }>('/api/extract/youtube', {
      method: 'POST',
      body: JSON.stringify({ url }),
    }),

  extractPdf: async (file: File) => {
    const form = new FormData();
    form.append('file', file);
    const res = await fetch('/api/extract/pdf', { method: 'POST', body: form });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || 'PDF 解析失败');
    return data as {
      ok: boolean;
      filename: string;
      title: string;
      pages: number;
      content: string;
      truncated: boolean;
      charCount: number;
    };
  },
};

async function consumeSse(
  url: string,
  body: Record<string, unknown>,
  handlers: {
    onDelta: (text: string) => void;
    onDone?: (meta: { demo?: boolean; provider?: string; model?: string }) => void;
    onError: (message: string) => void;
    signal?: AbortSignal;
  }
) {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal: handlers.signal,
  });

  if (!res.ok || !res.body) {
    const err = await res.text().catch(() => `HTTP ${res.status}`);
    handlers.onError(err);
    return;
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let currentEvent = 'message';

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const chunks = buffer.split('\n\n');
    buffer = chunks.pop() || '';

    for (const chunk of chunks) {
      const lines = chunk.split('\n');
      currentEvent = 'message';
      let dataStr = '';
      for (const line of lines) {
        if (line.startsWith('event:')) {
          currentEvent = line.slice(6).trim();
        } else if (line.startsWith('data:')) {
          dataStr += line.slice(5).trim();
        }
      }
      if (!dataStr) continue;
      try {
        const parsed = JSON.parse(dataStr);
        if (currentEvent === 'delta' && parsed.text) {
          handlers.onDelta(parsed.text);
        } else if (currentEvent === 'error') {
          handlers.onError(parsed.error || 'Unknown error');
        } else if (currentEvent === 'done') {
          handlers.onDone?.(parsed);
        }
      } catch {
        // skip malformed chunks
      }
    }
  }
}

export function streamAiChat(
  payload: {
    providerId: string;
    model: string;
    prompt: string;
    history: Array<{ role: 'user' | 'assistant'; content: string }>;
    contexts: Array<Pick<UpstreamContextItem, 'title' | 'type' | 'content' | 'url' | 'imageDataUrl'>>;
    systemInstruction?: string;
  },
  handlers: {
    onDelta: (text: string) => void;
    onDone?: (meta: { demo?: boolean; provider?: string; model?: string }) => void;
    onError: (message: string) => void;
    signal?: AbortSignal;
  }
) {
  return consumeSse('/api/ai/stream', payload, handlers);
}

export function streamInlineEdit(
  payload: {
    providerId: string;
    model: string;
    text: string;
    action: 'rewrite' | 'expand' | 'shorten' | 'polish' | 'translate' | 'custom';
    customInstruction?: string;
  },
  handlers: {
    onDelta: (text: string) => void;
    onDone?: (meta: { demo?: boolean; provider?: string; model?: string }) => void;
    onError: (message: string) => void;
    signal?: AbortSignal;
  }
) {
  return consumeSse('/api/ai/inline-edit', payload, handlers);
}
