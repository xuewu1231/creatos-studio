import express from 'express';
import cors from 'cors';
import multer from 'multer';
import path from 'node:path';
import fs from 'node:fs';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { fileURLToPath } from 'node:url';

const execFileAsync = promisify(execFile);
import {
  getPublicSettings,
  updateSettings,
  getFlows,
  saveFlows,
  getSources,
  saveSources,
  getOutputs,
  saveOutputs,
  getTemplates,
  saveTemplates,
} from './storage.js';
import { extractWebpage, extractYouTube, extractPdf } from './extractors.js';
import { handleAiStream, testProviderConnection, listOllamaModels } from './providers.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const PORT = Number(process.env.PORT || 3188);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 25 * 1024 * 1024 }, // 25MB
});

app.use(cors());
app.use(express.json({ limit: '30mb' }));

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, service: 'creatos-studio-server', timestamp: new Date().toISOString() });
});

// --- Settings & Providers ---
app.get('/api/settings', async (_req, res) => {
  try {
    res.json(await getPublicSettings());
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.put('/api/settings', async (req, res) => {
  try {
    res.json(await updateSettings(req.body || {}));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/settings/test', async (req, res) => {
  try {
    const { providerId, apiKey, baseUrl, model } = req.body || {};
    const result = await testProviderConnection(providerId, { apiKey, baseUrl, model });
    res.json(result);
  } catch (err) {
    res.status(400).json({ ok: false, error: err.message });
  }
});

app.get('/api/ollama/models', async (req, res) => {
  try {
    const models = await listOllamaModels(req.query.baseUrl ? String(req.query.baseUrl) : undefined);
    res.json({ ok: true, models });
  } catch (err) {
    res.status(200).json({ ok: false, models: [], error: err.message });
  }
});

// --- Flows Persistence ---
app.get('/api/flows', async (_req, res) => {
  try {
    res.json({ flows: await getFlows() });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.put('/api/flows', async (req, res) => {
  try {
    const flows = Array.isArray(req.body?.flows) ? req.body.flows : [];
    await saveFlows(flows);
    res.json({ ok: true, count: flows.length });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// --- Sources Library ---
app.get('/api/sources', async (_req, res) => {
  try {
    res.json({ sources: await getSources() });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/sources', async (req, res) => {
  try {
    const sources = await getSources();
    const item = {
      ...req.body,
      id: req.body?.id || `src_${Date.now()}`,
      createdAt: req.body?.createdAt || new Date().toISOString(),
    };
    const next = [item, ...sources.filter((s) => s.id !== item.id)];
    await saveSources(next);
    res.json({ ok: true, source: item, sources: next });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/sources/:id', async (req, res) => {
  try {
    const sources = await getSources();
    const next = sources.filter((s) => s.id !== req.params.id);
    await saveSources(next);
    res.json({ ok: true, sources: next });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// --- Outputs Archive ---
app.get('/api/outputs', async (_req, res) => {
  try {
    res.json({ outputs: await getOutputs() });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/outputs', async (req, res) => {
  try {
    const outputs = await getOutputs();
    const item = {
      ...req.body,
      id: req.body?.id || `out_${Date.now()}`,
      createdAt: req.body?.createdAt || new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    const next = [item, ...outputs.filter((o) => o.id !== item.id)];
    await saveOutputs(next);
    res.json({ ok: true, output: item, outputs: next });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/outputs/:id', async (req, res) => {
  try {
    const outputs = await getOutputs();
    const next = outputs.filter((o) => o.id !== req.params.id);
    await saveOutputs(next);
    res.json({ ok: true, outputs: next });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// --- Templates ---
app.get('/api/templates', async (_req, res) => {
  try {
    res.json({ templates: await getTemplates() });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/templates', async (req, res) => {
  try {
    const templates = await getTemplates();
    const item = {
      ...req.body,
      id: req.body?.id || `tpl_${Date.now()}`,
      createdAt: new Date().toISOString(),
    };
    const next = [item, ...templates.filter((t) => t.id !== item.id)];
    await saveTemplates(next);
    res.json({ ok: true, template: item, templates: next });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/templates/:id', async (req, res) => {
  try {
    const templates = await getTemplates();
    const next = templates.filter((t) => t.id !== req.params.id);
    await saveTemplates(next);
    res.json({ ok: true, templates: next });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// --- Multi-source Extractors ---
app.post('/api/extract/url', async (req, res) => {
  try {
    const { url } = req.body || {};
    if (!url) return res.status(400).json({ error: '缺少 url 参数' });
    const data = await extractWebpage(String(url));
    res.json({ ok: true, ...data });
  } catch (err) {
    res.status(400).json({ ok: false, error: err.message });
  }
});

app.post('/api/extract/youtube', async (req, res) => {
  try {
    const { url } = req.body || {};
    if (!url) return res.status(400).json({ error: '缺少 YouTube 链接' });
    const data = await extractYouTube(String(url));
    res.json({ ok: true, ...data });
  } catch (err) {
    res.status(400).json({ ok: false, error: err.message });
  }
});

app.post('/api/extract/pdf', upload.single('file'), async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ error: '未收到 PDF 文件' });
    const data = await extractPdf(req.file.buffer, req.file.originalname);
    res.json({ ok: true, ...data });
  } catch (err) {
    res.status(400).json({ ok: false, error: `PDF 解析失败：${err.message}` });
  }
});

// --- AI Streaming Endpoints ---
app.post('/api/ai/stream', async (req, res) => {
  res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders?.();

  const abortController = new AbortController();
  req.on('close', () => {
    if (!res.writableEnded) abortController.abort();
  });

  try {
    const { providerId, model, prompt, history, contexts, systemInstruction } = req.body || {};
    await handleAiStream({
      res,
      providerId,
      model,
      prompt,
      history,
      contexts,
      systemInstruction,
      signal: abortController.signal,
    });
  } catch (err) {
    if (!res.writableEnded) {
      res.write(`event: error\ndata: ${JSON.stringify({ error: err.message })}\n\n`);
    }
  } finally {
    if (!res.writableEnded) res.end();
  }
});

app.post('/api/ai/inline-edit', async (req, res) => {
  res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders?.();

  const abortController = new AbortController();
  req.on('close', () => {
    if (!res.writableEnded) abortController.abort();
  });

  const actionPrompts = {
    rewrite: '请用更清晰、自然且有说服力的表达方式改写下面这段文字，保持原意不变。仅输出改写后的正文，不要附加解释：',
    expand: '请对下面这段文字进行深入扩写，补充清晰的论证细节、逻辑层次与例子，保持风格一致。仅输出扩写后的正文：',
    shorten: '请将下面这段文字大幅精简，保留最核心的观点与关键信息，语言利落。仅输出精简后的正文：',
    polish: '请对下面这段文字进行专业润色，提升可读性、节奏感与精准度。仅输出润色后的正文：',
    translate: '请将下面这段文字翻译为英文（如果原文主要是英文，则翻译为流畅的简体中文）。仅输出译文正文：',
  };

  try {
    const { providerId, model, text, action, customInstruction } = req.body || {};
    const instruction =
      action === 'custom' && customInstruction
        ? `${customInstruction}\n仅输出修改后的正文，不要附加多余解释：`
        : actionPrompts[action] || actionPrompts.rewrite;

    await handleAiStream({
      res,
      providerId: providerId || 'openai',
      model,
      prompt: `${instruction}\n\n${text}`,
      systemInstruction: '你是精准的文字编辑专家，只输出编辑后的最终文本内容。',
      inlineAction: action || 'rewrite',
      signal: abortController.signal,
    });
  } catch (err) {
    if (!res.writableEnded) {
      res.write(`event: error\ndata: ${JSON.stringify({ error: err.message })}\n\n`);
    }
  } finally {
    if (!res.writableEnded) res.end();
  }
});

// --- Project Source Export (Zip & Self-Extracting Terminal Script) ---
const PROJECT_ROOT = path.resolve(__dirname, '../..');

app.get('/api/project/zip', async (_req, res) => {
  try {
    const { stdout } = await execFileAsync(
      'git',
      ['archive', '--format=zip', 'HEAD'],
      { cwd: PROJECT_ROOT, encoding: 'buffer', maxBuffer: 20 * 1024 * 1024 }
    );
    res.setHeader('Content-Type', 'application/zip');
    res.setHeader('Content-Disposition', 'attachment; filename="creatos-studio.zip"');
    res.send(stdout);
  } catch (err) {
    res.status(500).json({ error: `导出压缩包失败：${err.message}` });
  }
});

app.get('/api/project/install-script', async (req, res) => {
  try {
    const targetDir = String(req.query.dir || '/Users/ericbie/Documents/creatos-studio').replace(/["'`$\\]/g, '');
    const { stdout } = await execFileAsync(
      'tar',
      [
        '--exclude=node_modules',
        '--exclude=.git',
        '--exclude=dist',
        '--exclude=server/data',
        '--exclude=package-lock.json',
        '--exclude=client/package-lock.json',
        '--exclude=server/package-lock.json',
        '--exclude=client/src/assets/hero.png',
        '--exclude=client/src/assets/react.svg',
        '--exclude=client/src/assets/vite.svg',
        '--exclude=client/README.md',
        '-czf',
        '-',
        '.',
      ],
      { cwd: PROJECT_ROOT, encoding: 'buffer', maxBuffer: 20 * 1024 * 1024 }
    );
    const b64 = stdout.toString('base64');
    const wrapped = b64.match(/.{1,100}/g)?.join('\n') || b64;
    const script = [
      `mkdir -p "${targetDir}" && node -e "process.stdout.write(Buffer.from(require('fs').readFileSync(0,'utf8'),'base64'))" <<'CREATOS_ARCHIVE_EOF' | tar -xzf - -C "${targetDir}"`,
      wrapped,
      'CREATOS_ARCHIVE_EOF',
      `cd "${targetDir}" && echo "✅ Creatos Studio 已成功还原到 ${targetDir}"`,
    ].join('\n');
    res.json({ ok: true, targetDir, sizeBytes: stdout.length, script });
  } catch (err) {
    res.status(500).json({ error: `生成还原脚本失败：${err.message}` });
  }
});

// Serve built SPA in production / Electron packaging mode
const clientDist = path.resolve(__dirname, '../../client/dist');
if (process.env.NODE_ENV === 'production' && fs.existsSync(clientDist)) {
  app.use(express.static(clientDist));
  app.get('/{*splat}', (_req, res) => {
    res.sendFile(path.join(clientDist, 'index.html'));
  });
}

app.listen(PORT, '127.0.0.1', () => {
  console.log(`[Creatos Studio Server] running at http://127.0.0.1:${PORT}`);
});
