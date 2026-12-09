import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = process.env.CREATOS_DATA_DIR || path.resolve(__dirname, '../data');

export const DEFAULT_PROVIDERS = {
  openai: {
    id: 'openai',
    name: 'OpenAI',
    apiKey: '',
    baseUrl: 'https://api.openai.com/v1',
    defaultModel: 'gpt-4o',
    models: ['gpt-4o', 'gpt-4o-mini', 'gpt-4.1', 'o3-mini'],
    enabled: true,
    supportsVision: true,
  },
  anthropic: {
    id: 'anthropic',
    name: 'Anthropic Claude',
    apiKey: '',
    baseUrl: 'https://api.anthropic.com',
    defaultModel: 'claude-sonnet-4-20250514',
    models: [
      'claude-sonnet-4-20250514',
      'claude-3-7-sonnet-latest',
      'claude-3-5-sonnet-latest',
      'claude-3-5-haiku-latest',
    ],
    enabled: true,
    supportsVision: true,
  },
  gemini: {
    id: 'gemini',
    name: 'Google Gemini',
    apiKey: '',
    baseUrl: 'https://generativelanguage.googleapis.com',
    defaultModel: 'gemini-2.5-flash',
    models: ['gemini-2.5-pro', 'gemini-2.5-flash', 'gemini-2.0-flash'],
    enabled: true,
    supportsVision: true,
  },
  deepseek: {
    id: 'deepseek',
    name: 'DeepSeek',
    apiKey: '',
    baseUrl: 'https://api.deepseek.com/v1',
    defaultModel: 'deepseek-chat',
    models: ['deepseek-chat', 'deepseek-reasoner'],
    enabled: true,
    supportsVision: false,
  },
  groq: {
    id: 'groq',
    name: 'Groq',
    apiKey: '',
    baseUrl: 'https://api.groq.com/openai/v1',
    defaultModel: 'llama-3.3-70b-versatile',
    models: ['llama-3.3-70b-versatile', 'qwen-qwq-32b', 'mixtral-8x7b-32b'],
    enabled: true,
    supportsVision: false,
  },
  mistral: {
    id: 'mistral',
    name: 'Mistral',
    apiKey: '',
    baseUrl: 'https://api.mistral.ai/v1',
    defaultModel: 'mistral-large-latest',
    models: ['mistral-large-latest', 'mistral-small-latest', 'pixtral-large-latest'],
    enabled: true,
    supportsVision: true,
  },
  ollama: {
    id: 'ollama',
    name: 'Ollama (Local)',
    apiKey: '',
    baseUrl: 'http://127.0.0.1:11434',
    defaultModel: 'llama3.2',
    models: ['llama3.2', 'qwen2.5:7b', 'deepseek-r1:8b', 'gemma3'],
    enabled: true,
    supportsVision: true,
    isLocal: true,
  },
  custom: {
    id: 'custom',
    name: 'Custom (OpenAI Compatible)',
    apiKey: '',
    baseUrl: 'https://openrouter.ai/api/v1',
    defaultModel: 'openai/gpt-4o-mini',
    models: ['openai/gpt-4o-mini', 'anthropic/claude-sonnet-4'],
    enabled: true,
    supportsVision: true,
  },
};

async function ensureDir() {
  await fs.mkdir(DATA_DIR, { recursive: true });
}

async function readJson(filename, fallback) {
  await ensureDir();
  const fullPath = path.join(DATA_DIR, filename);
  try {
    const raw = await fs.readFile(fullPath, 'utf8');
    return JSON.parse(raw);
  } catch {
    return typeof fallback === 'function' ? fallback() : fallback;
  }
}

async function writeJson(filename, data) {
  await ensureDir();
  const fullPath = path.join(DATA_DIR, filename);
  const tmpPath = `${fullPath}.tmp`;
  await fs.writeFile(tmpPath, JSON.stringify(data, null, 2), 'utf8');
  await fs.rename(tmpPath, fullPath);
}

export function maskApiKey(key) {
  if (!key || typeof key !== 'string') return '';
  const trimmed = key.trim();
  if (trimmed.length <= 8) return '••••••••';
  return `${trimmed.slice(0, 5)}••••••${trimmed.slice(-4)}`;
}

export async function getRawSettings() {
  const saved = await readJson('settings.json', null);
  const merged = {};
  for (const [id, def] of Object.entries(DEFAULT_PROVIDERS)) {
    const existing = saved?.providers?.[id] || {};
    merged[id] = {
      ...def,
      ...existing,
      models: Array.isArray(existing.models) && existing.models.length > 0 ? existing.models : def.models,
    };
  }
  return {
    providers: merged,
    demoMode: saved?.demoMode ?? true,
  };
}

export async function getPublicSettings() {
  const raw = await getRawSettings();
  const publicProviders = {};
  for (const [id, cfg] of Object.entries(raw.providers)) {
    publicProviders[id] = {
      ...cfg,
      apiKey: undefined,
      hasApiKey: Boolean(cfg.apiKey && cfg.apiKey.trim().length > 0),
      apiKeyMasked: maskApiKey(cfg.apiKey),
    };
  }
  return {
    providers: publicProviders,
    demoMode: raw.demoMode,
  };
}

export async function updateSettings(patch) {
  const current = await getRawSettings();
  if (typeof patch.demoMode === 'boolean') {
    current.demoMode = patch.demoMode;
  }
  if (patch.providers && typeof patch.providers === 'object') {
    for (const [id, incoming] of Object.entries(patch.providers)) {
      if (!current.providers[id]) continue;
      const target = current.providers[id];
      if (typeof incoming.baseUrl === 'string') target.baseUrl = incoming.baseUrl.trim();
      if (typeof incoming.defaultModel === 'string') target.defaultModel = incoming.defaultModel.trim();
      if (typeof incoming.enabled === 'boolean') target.enabled = incoming.enabled;
      if (Array.isArray(incoming.models)) {
        const cleaned = incoming.models.map((m) => String(m).trim()).filter(Boolean);
        if (cleaned.length > 0) target.models = cleaned;
      }
      if (incoming.clearApiKey) {
        target.apiKey = '';
      } else if (typeof incoming.apiKey === 'string' && incoming.apiKey.trim().length > 0) {
        target.apiKey = incoming.apiKey.trim();
      }
    }
  }
  await writeJson('settings.json', current);
  return getPublicSettings();
}

export async function getFlows() {
  return readJson('flows.json', []);
}

export async function saveFlows(flows) {
  await writeJson('flows.json', flows);
  return flows;
}

export async function getSources() {
  return readJson('sources.json', []);
}

export async function saveSources(sources) {
  await writeJson('sources.json', sources);
  return sources;
}

export async function getOutputs() {
  return readJson('outputs.json', []);
}

export async function saveOutputs(outputs) {
  await writeJson('outputs.json', outputs);
  return outputs;
}

export async function getTemplates() {
  return readJson('templates.json', []);
}

export async function saveTemplates(templates) {
  await writeJson('templates.json', templates);
  return templates;
}
