import { getRawSettings } from './storage.js';

function normalizeBaseUrl(url, fallback) {
  const base = (url || fallback || '').trim().replace(/\/+$/, '');
  return base;
}

function buildContextBlock(contexts = []) {
  if (!Array.isArray(contexts) || contexts.length === 0) return '';
  const parts = contexts.map((ctx, idx) => {
    const header = `### [Source ${idx + 1}: ${ctx.title || 'Untitled'} (${ctx.type || 'content'})]${ctx.url ? `\nURL: ${ctx.url}` : ''}`;
    const body = (ctx.content || '').trim();
    return `${header}\n${body || '(Empty text content)'}`;
  });
  return `以下是画布中连接到当前 AI 节点的参考资料上下文，请严格基于这些资料回答用户问题，必要时明确标注引用来源节点名称：\n\n${parts.join('\n\n---\n\n')}`;
}

function resolvePromptReferences(prompt, contexts = []) {
  if (!prompt) return '';
  let resolved = prompt;
  for (const ctx of contexts) {
    if (!ctx.title) continue;
    const token = `{{${ctx.title}}}`;
    if (resolved.includes(token)) {
      resolved = resolved.split(token).join(`「${ctx.title}」`);
    }
  }
  return resolved;
}

function extractImagesFromContexts(contexts = []) {
  return contexts
    .filter((c) => c.imageDataUrl && typeof c.imageDataUrl === 'string' && c.imageDataUrl.startsWith('data:image/'))
    .map((c) => {
      const match = c.imageDataUrl.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
      if (!match) return null;
      return {
        title: c.title || 'Image',
        mimeType: match[1],
        base64: match[2],
        dataUrl: c.imageDataUrl,
      };
    })
    .filter(Boolean);
}

function sendSse(res, event, payload) {
  res.write(`event: ${event}\ndata: ${JSON.stringify(payload)}\n\n`);
}

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

async function streamDemoResponse({ res, providerId, model, prompt, contexts, inlineAction }) {
  const sourceNames = contexts.map((c) => c.title || 'Untitled');
  const snippets = contexts
    .filter((c) => c.content && c.content.trim().length > 0)
    .map((c) => {
      const firstLine = c.content.trim().split('\n').find((l) => l.trim().length > 10) || c.content.trim();
      return `- **${c.title}**：${firstLine.slice(0, 110)}${firstLine.length > 110 ? '…' : ''}`;
    });

  let text = '';
  if (inlineAction) {
    const original = prompt.trim();
    if (inlineAction === 'shorten') {
      text = `精简版本：${original.slice(0, Math.max(40, Math.floor(original.length * 0.55)))}${original.length > 60 ? '……（保留核心论点与关键结论）' : ''}`;
    } else if (inlineAction === 'expand') {
      text = `${original}\n\n进一步展开：从底层逻辑与实际执行两个维度来看，上述观点不仅说明了长期复利的核心机制，也强调了将零散资料转化为结构化认知资产的重要性。建议结合具体案例与可量化指标进行验证。`;
    } else if (inlineAction === 'translate') {
      const isMostlyChinese = /[\u4e00-\u9fa5]/.test(original);
      text = isMostlyChinese
        ? `[Demo Translation]\nThis refined English version preserves your core thesis and structure: "${original.slice(0, 140)}" — configure any cloud or Ollama model in Settings to get full production translation.`
        : `[演示翻译]\n以下为基于原文提炼的中文译文：该段落核心强调了结构化思考与长期积累的价值。（在右上角「模型与密钥设置」中配置任意云端 API Key 或 Ollama 本地模型后，即可获得真实大模型翻译结果。）`;
    } else {
      text = `润色优化版：${original}\n\n（当前为「演示模式」输出，用于验证画布连线与内联改写流程。在设置中填入 OpenAI / Claude / Gemini / DeepSeek / Ollama 等真实密钥后，将直接调用对应模型生成。）`;
    }
  } else {
    const providerFlavors = {
      anthropic: '结构化深度拆解视角（Claude 风格）',
      openai: '清晰要点与行动建议视角（GPT 风格）',
      gemini: '多源交叉印证与全景综述视角（Gemini 风格）',
      deepseek: '深度推理与逻辑链条视角（DeepSeek 风格）',
      ollama: '本地隐私推理视角（Ollama 风格）',
    };
    const flavor = providerFlavors[providerId] || '多模型研究助手视角';

    text = [
      `> **演示模式（Demo Mode）** · 模拟 \`${providerId} / ${model}\`（${flavor}）`,
      `> 尚未配置 \`${providerId}\` 的 API Key。点击顶部 **「设置 / API Keys」** 填入密钥即可切换为真实云端或本地模型调用。`,
      '',
      `### 针对你的问题`,
      `「${prompt.trim()}」`,
      '',
      sourceNames.length > 0
        ? `### 已读取画布上下文（${sourceNames.length} 个上游节点）\n${snippets.join('\n') || sourceNames.map((n) => `- **${n}**`).join('\n')}`
        : `### 上下文提示\n当前未连接上游内容节点——你可以从任意 **内容节点 / 浏览器节点** 右侧圆点拖一条连线到本 AI 节点左侧圆点，即可自动注入上下文。`,
      '',
      `### 核心洞察与对比要点`,
      providerId === 'anthropic'
        ? `1. **核心原则提炼**：结合上游素材，最关键的杠杆在于建立难以被标准化复制的「专长知识（Specific Knowledge）」，并用代码与媒体这类边际成本趋近于零的工具放大产出。\n2. **潜在盲点提醒**：单一视角容易产生幸存者偏差，建议搭配右侧其他模型节点交叉核验关键论据。\n3. **下一步建议**：悬停本条回复并点击 **「转为编辑节点」**，即可直接对结论进行内联润色与归档。`
        : providerId === 'gemini'
          ? `1. **跨来源综合**：将画布内的文字、网页与视频资料放在同一视野下，可以清晰看到「长期主义」与「个人声誉/问责制」在不同来源中反复出现。\n2. **结构化框架**：\n   - **输入层**：原始 PDF / 网页 / 视频字幕\n   - **处理层**：多模型并排交叉分析\n   - **输出层**：可编辑文稿 + 模板沉淀\n3. **可验证结论**：配置真实 Gemini Key 后，本节点还可直接读取你连接的图片节点进行多模态分析。`
          : `1. **关键结论**：基于当前连线资料，可将复杂研究拆解为「明确问题 → 汇总多源证据 → 多模型对比分歧 → 精修成品」四步。\n2. **执行清单**：\n   - 使用 \`{{节点名}}\` 精准指定重点参考资料；\n   - 点击节点右上角 **「并排对比」** 按钮，一键同时向 Claude / GPT / Gemini 提问；\n   - 在「设置」中填入 API Key 或连接本地 Ollama 立即投入实战。`,
    ].join('\n');
  }

  const chunkSize = 14;
  for (let i = 0; i < text.length; i += chunkSize) {
    if (res.writableEnded) return;
    sendSse(res, 'delta', { text: text.slice(i, i + chunkSize) });
    await sleep(16);
  }
  sendSse(res, 'done', { demo: true, provider: providerId, model });
}

async function streamOpenAICompatible({ res, baseUrl, apiKey, model, systemPrompt, messages, images, signal }) {
  const endpoint = baseUrl.endsWith('/chat/completions')
    ? baseUrl
    : `${baseUrl}/chat/completions`;

  const formattedMessages = [];
  if (systemPrompt) {
    formattedMessages.push({ role: 'system', content: systemPrompt });
  }
  for (let i = 0; i < messages.length; i++) {
    const m = messages[i];
    const isLastUser = i === messages.length - 1 && m.role === 'user';
    if (isLastUser && images.length > 0) {
      const content = [{ type: 'text', text: m.content }];
      for (const img of images) {
        content.push({
          type: 'image_url',
          image_url: { url: img.dataUrl },
        });
      }
      formattedMessages.push({ role: 'user', content });
    } else {
      formattedMessages.push({ role: m.role, content: m.content });
    }
  }

  const headers = { 'Content-Type': 'application/json' };
  if (apiKey) headers.Authorization = `Bearer ${apiKey}`;

  const upstream = await fetch(endpoint, {
    method: 'POST',
    headers,
    signal,
    body: JSON.stringify({
      model,
      messages: formattedMessages,
      stream: true,
    }),
  });

  if (!upstream.ok) {
    const errText = await upstream.text().catch(() => '');
    throw new Error(`Provider error (${upstream.status}): ${errText.slice(0, 400)}`);
  }

  const reader = upstream.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let inReasoning = false;

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split('\n');
    buffer = lines.pop() || '';

    for (const rawLine of lines) {
      const line = rawLine.trim();
      if (!line.startsWith('data:')) continue;
      const payload = line.slice(5).trim();
      if (!payload || payload === '[DONE]') continue;
      try {
        const json = JSON.parse(payload);
        const delta = json.choices?.[0]?.delta;
        if (!delta) continue;
        if (delta.reasoning_content) {
          if (!inReasoning) {
            inReasoning = true;
            sendSse(res, 'delta', { text: '> **思考过程**\n> ' });
          }
          sendSse(res, 'delta', { text: delta.reasoning_content.replace(/\n/g, '\n> ') });
        }
        if (delta.content) {
          if (inReasoning) {
            inReasoning = false;
            sendSse(res, 'delta', { text: '\n\n---\n\n' });
          }
          sendSse(res, 'delta', { text: delta.content });
        }
      } catch {
        // skip partial/non-JSON SSE comments
      }
    }
  }
}

async function streamAnthropic({ res, baseUrl, apiKey, model, systemPrompt, messages, images, signal }) {
  const endpoint = `${normalizeBaseUrl(baseUrl, 'https://api.anthropic.com')}/v1/messages`;

  const formattedMessages = messages.map((m, i) => {
    const isLastUser = i === messages.length - 1 && m.role === 'user';
    if (isLastUser && images.length > 0) {
      const content = images.map((img) => ({
        type: 'image',
        source: {
          type: 'base64',
          media_type: img.mimeType,
          data: img.base64,
        },
      }));
      content.push({ type: 'text', text: m.content });
      return { role: 'user', content };
    }
    return { role: m.role, content: m.content };
  });

  const upstream = await fetch(endpoint, {
    method: 'POST',
    signal,
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': apiKey,
      'anthropic-version': '2023-06-01',
    },
    body: JSON.stringify({
      model,
      max_tokens: 4096,
      system: systemPrompt || undefined,
      messages: formattedMessages,
      stream: true,
    }),
  });

  if (!upstream.ok) {
    const errText = await upstream.text().catch(() => '');
    throw new Error(`Anthropic error (${upstream.status}): ${errText.slice(0, 400)}`);
  }

  const reader = upstream.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split('\n');
    buffer = lines.pop() || '';

    for (const rawLine of lines) {
      const line = rawLine.trim();
      if (!line.startsWith('data:')) continue;
      const payload = line.slice(5).trim();
      if (!payload) continue;
      try {
        const json = JSON.parse(payload);
        if (json.type === 'content_block_delta' && json.delta?.type === 'text_delta' && json.delta?.text) {
          sendSse(res, 'delta', { text: json.delta.text });
        }
      } catch {
        // ignore
      }
    }
  }
}

async function streamGemini({ res, baseUrl, apiKey, model, systemPrompt, messages, images, signal }) {
  const base = normalizeBaseUrl(baseUrl, 'https://generativelanguage.googleapis.com');
  const endpoint = `${base}/v1beta/models/${encodeURIComponent(model)}:streamGenerateContent?alt=sse&key=${encodeURIComponent(apiKey)}`;

  const contents = messages.map((m, i) => {
    const isLastUser = i === messages.length - 1 && m.role === 'user';
    const parts = [{ text: m.content }];
    if (isLastUser && images.length > 0) {
      for (const img of images) {
        parts.push({
          inline_data: {
            mime_type: img.mimeType,
            data: img.base64,
          },
        });
      }
    }
    return {
      role: m.role === 'assistant' ? 'model' : 'user',
      parts,
    };
  });

  const body = { contents };
  if (systemPrompt) {
    body.systemInstruction = { parts: [{ text: systemPrompt }] };
  }

  const upstream = await fetch(endpoint, {
    method: 'POST',
    signal,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });

  if (!upstream.ok) {
    const errText = await upstream.text().catch(() => '');
    throw new Error(`Gemini error (${upstream.status}): ${errText.slice(0, 400)}`);
  }

  const reader = upstream.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split('\n');
    buffer = lines.pop() || '';

    for (const rawLine of lines) {
      const line = rawLine.trim();
      if (!line.startsWith('data:')) continue;
      const payload = line.slice(5).trim();
      if (!payload) continue;
      try {
        const json = JSON.parse(payload);
        const parts = json.candidates?.[0]?.content?.parts || [];
        for (const p of parts) {
          if (p.text) sendSse(res, 'delta', { text: p.text });
        }
      } catch {
        // ignore
      }
    }
  }
}

async function streamOllama({ res, baseUrl, model, systemPrompt, messages, images, signal }) {
  const endpoint = `${normalizeBaseUrl(baseUrl, 'http://127.0.0.1:11434')}/api/chat`;
  const formatted = [];
  if (systemPrompt) formatted.push({ role: 'system', content: systemPrompt });

  messages.forEach((m, i) => {
    const isLastUser = i === messages.length - 1 && m.role === 'user';
    const entry = { role: m.role, content: m.content };
    if (isLastUser && images.length > 0) {
      entry.images = images.map((img) => img.base64);
    }
    formatted.push(entry);
  });

  const upstream = await fetch(endpoint, {
    method: 'POST',
    signal,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model,
      messages: formatted,
      stream: true,
    }),
  });

  if (!upstream.ok) {
    const errText = await upstream.text().catch(() => '');
    throw new Error(`Ollama error (${upstream.status}): ${errText.slice(0, 400)}`);
  }

  const reader = upstream.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split('\n');
    buffer = lines.pop() || '';

    for (const rawLine of lines) {
      const line = rawLine.trim();
      if (!line) continue;
      try {
        const json = JSON.parse(line);
        if (json.message?.content) {
          sendSse(res, 'delta', { text: json.message.content });
        }
      } catch {
        // ignore
      }
    }
  }
}

export async function handleAiStream({
  res,
  providerId,
  model,
  prompt,
  history = [],
  contexts = [],
  systemInstruction = '',
  inlineAction = null,
  signal,
}) {
  const settings = await getRawSettings();
  const cfg = settings.providers[providerId];
  if (!cfg) {
    throw new Error(`未知的模型服务商: ${providerId}`);
  }

  const selectedModel = model || cfg.defaultModel;
  const resolvedPrompt = resolvePromptReferences(prompt, contexts);
  const contextBlock = buildContextBlock(contexts);
  const images = cfg.supportsVision ? extractImagesFromContexts(contexts) : [];

  const systemParts = [
    systemInstruction ||
      '你是一个集成在可视化研究画布（Creatos Studio）中的深度思考与写作助手。请使用清晰、结构化的 Markdown 回答。',
  ];
  if (contextBlock) systemParts.push(contextBlock);
  const fullSystemPrompt = systemParts.join('\n\n');

  const messages = [
    ...history.map((h) => ({ role: h.role, content: h.content })),
    { role: 'user', content: resolvedPrompt },
  ];

  // If no API key for a cloud provider: either run Demo Mode or return actionable guidance
  if (!cfg.isLocal && !cfg.apiKey) {
    if (settings.demoMode) {
      await streamDemoResponse({
        res,
        providerId,
        model: selectedModel,
        prompt: resolvedPrompt,
        contexts,
        inlineAction,
      });
      return;
    }
    throw new Error(
      `尚未配置 ${cfg.name} 的 API Key。请点击右上角「设置」填入密钥，或开启「演示模式」先体验流程。`
    );
  }

  if (providerId === 'anthropic') {
    await streamAnthropic({
      res,
      baseUrl: cfg.baseUrl,
      apiKey: cfg.apiKey,
      model: selectedModel,
      systemPrompt: fullSystemPrompt,
      messages,
      images,
      signal,
    });
  } else if (providerId === 'gemini') {
    await streamGemini({
      res,
      baseUrl: cfg.baseUrl,
      apiKey: cfg.apiKey,
      model: selectedModel,
      systemPrompt: fullSystemPrompt,
      messages,
      images,
      signal,
    });
  } else if (providerId === 'ollama') {
    try {
      await streamOllama({
        res,
        baseUrl: cfg.baseUrl,
        model: selectedModel,
        systemPrompt: fullSystemPrompt,
        messages,
        images,
        signal,
      });
    } catch (err) {
      if (settings.demoMode) {
        await streamDemoResponse({
          res,
          providerId,
          model: selectedModel,
          prompt: resolvedPrompt,
          contexts,
          inlineAction,
        });
        return;
      }
      throw new Error(`无法连接本地 Ollama（${cfg.baseUrl}）：${err.message}`);
    }
  } else {
    await streamOpenAICompatible({
      res,
      baseUrl: normalizeBaseUrl(cfg.baseUrl),
      apiKey: cfg.apiKey,
      model: selectedModel,
      systemPrompt: fullSystemPrompt,
      messages,
      images,
      signal,
    });
  }

  sendSse(res, 'done', { demo: false, provider: providerId, model: selectedModel });
}

export async function testProviderConnection(providerId, override = {}) {
  const settings = await getRawSettings();
  const baseCfg = settings.providers[providerId];
  if (!baseCfg) throw new Error(`未知服务商: ${providerId}`);

  const apiKey = override.apiKey?.trim() || baseCfg.apiKey;
  const baseUrl = normalizeBaseUrl(override.baseUrl || baseCfg.baseUrl);
  const model = override.model?.trim() || baseCfg.defaultModel;

  if (providerId === 'ollama') {
    const r = await fetch(`${baseUrl}/api/tags`, { signal: AbortSignal.timeout(5000) });
    if (!r.ok) throw new Error(`Ollama 返回 HTTP ${r.status}`);
    const data = await r.json();
    const names = (data.models || []).map((m) => m.name);
    return {
      ok: true,
      message: `连接成功，发现 ${names.length} 个本地模型`,
      models: names,
    };
  }

  if (!apiKey) {
    throw new Error('请先输入 API Key 再进行测试');
  }

  if (providerId === 'anthropic') {
    const r = await fetch(`${baseUrl}/v1/messages`, {
      method: 'POST',
      signal: AbortSignal.timeout(12000),
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model,
        max_tokens: 8,
        messages: [{ role: 'user', content: 'Hi' }],
      }),
    });
    if (!r.ok) {
      const txt = await r.text().catch(() => '');
      throw new Error(`HTTP ${r.status}: ${txt.slice(0, 220)}`);
    }
    return { ok: true, message: `Anthropic (${model}) 连接验证通过` };
  }

  if (providerId === 'gemini') {
    const r = await fetch(
      `${baseUrl}/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: 'POST',
        signal: AbortSignal.timeout(12000),
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ role: 'user', parts: [{ text: 'Hi' }] }],
          generationConfig: { maxOutputTokens: 8 },
        }),
      }
    );
    if (!r.ok) {
      const txt = await r.text().catch(() => '');
      throw new Error(`HTTP ${r.status}: ${txt.slice(0, 220)}`);
    }
    return { ok: true, message: `Google Gemini (${model}) 连接验证通过` };
  }

  // OpenAI-compatible providers
  const endpoint = baseUrl.endsWith('/chat/completions')
    ? baseUrl
    : `${baseUrl}/chat/completions`;
  const r = await fetch(endpoint, {
    method: 'POST',
    signal: AbortSignal.timeout(12000),
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model,
      max_tokens: 8,
      messages: [{ role: 'user', content: 'Hi' }],
    }),
  });
  if (!r.ok) {
    const txt = await r.text().catch(() => '');
    throw new Error(`HTTP ${r.status}: ${txt.slice(0, 220)}`);
  }
  return { ok: true, message: `${baseCfg.name} (${model}) 连接验证通过` };
}

export async function listOllamaModels(customBaseUrl) {
  const settings = await getRawSettings();
  const baseUrl = normalizeBaseUrl(customBaseUrl || settings.providers.ollama.baseUrl, 'http://127.0.0.1:11434');
  const r = await fetch(`${baseUrl}/api/tags`, { signal: AbortSignal.timeout(4000) });
  if (!r.ok) throw new Error(`Ollama HTTP ${r.status}`);
  const data = await r.json();
  return (data.models || []).map((m) => ({
    name: m.name,
    size: m.size,
    modifiedAt: m.modified_at,
  }));
}
