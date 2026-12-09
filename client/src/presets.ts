import type { FlowProject, FlowTemplate } from './types';

export function createStarterFlow(): FlowProject {
  const now = new Date().toISOString();
  return {
    id: 'flow_starter_research',
    name: '深度调研画布示例 · 多模型并排分析',
    createdAt: now,
    updatedAt: now,
    nodes: [
      {
        id: 'node_content_1',
        type: 'contentNode',
        position: { x: 40, y: 40 },
        style: { width: 350, height: 340 },
        data: {
          title: 'Naval 财富原则摘录',
          sourceType: 'text',
          content: `# Naval Ravikant 关于财富与杠杆的核心观点

1. **追求财富，而不是金钱或地位**：财富是你在睡觉时依然能为你赚钱的资产。
2. **建立专长知识（Specific Knowledge）**：它无法通过标准化培训获得，往往诞生于你的真实好奇心与长期实践，看起来像玩耍，却极具稀缺性。
3. **运用无许可杠杆（Permissionless Leverage）**：代码与媒体不需要别人批准就能无限复制，边际成本几乎为零。
4. **承担个人声誉风险（Accountability）**：以自己的名字公开承担责任，从而获得股权、信任与长期复利。
5. **和长期主义者一起玩长期游戏**：人生中几乎所有回报（财富、人际关系、知识）都来自复利效应。`,
          updatedAt: now,
        },
      },
      {
        id: 'node_browser_1',
        type: 'browserNode',
        position: { x: 40, y: 410 },
        style: { width: 350, height: 270 },
        data: {
          title: '参考网页 · 独立创作者杠杆案例',
          url: 'https://nav.al/rich',
          description: 'How to Get Rich (without getting lucky) — 核心摘录与思考框架',
          viewMode: 'reader',
          content: `## 核心补充摘录：产品化你自己（Productize Yourself）

- "Productize" 强调规模化与杠杆（代码、内容、系统化流程）。
- "Yourself" 强调独特性与个人问责（专长知识、审美判断、长期信用）。
- 在 AI 时代，通用技能的供给急剧上升，真正的护城河转向：提出正确问题的能力、跨来源事实核查的判断力，以及将思考沉淀为可复用工作流的能力。`,
          fetchedAt: now,
        },
      },
      {
        id: 'node_ai_claude',
        type: 'aiNode',
        position: { x: 460, y: 30 },
        style: { width: 410, height: 330 },
        data: {
          title: 'Claude · 深度逻辑拆解',
          providerId: 'anthropic',
          model: 'claude-sonnet-4-20250514',
          prompt: '结合 {{Naval 财富原则摘录}} 和 {{参考网页 · 独立创作者杠杆案例}}，提炼 3 条 AI 时代普通人最容易落地的行动原则。',
          messages: [
            {
              id: 'msg_init_1',
              role: 'assistant',
              providerId: 'anthropic',
              model: 'claude-sonnet-4-20250514',
              isDemo: true,
              createdAt: now,
              content: `已连接左侧 **2 份研究资料**。你可以直接点击下方 **「发送」** 立即体验流式分析，或点击顶部 **「模型与密钥」** 配置 OpenAI / Claude / Gemini / DeepSeek / Ollama 后运行真实模型对比。\n\n- 支持在提示词中输入 \`{{\` 快速引用任意上游节点\n- 悬停任意回复可一键 **「转为编辑节点」** 进行内联润色`,
            },
          ],
          excludedSourceIds: [],
        },
      },
      {
        id: 'node_ai_gpt',
        type: 'aiNode',
        position: { x: 460, y: 390 },
        style: { width: 410, height: 310 },
        data: {
          title: 'GPT · 批判性反驳与盲点',
          providerId: 'openai',
          model: 'gpt-4o',
          prompt: '针对 {{Naval 财富原则摘录}} 中的观点，列出 2 个容易被误解的盲区，并给出反例或边界条件。',
          messages: [
            {
              id: 'msg_init_2',
              role: 'assistant',
              providerId: 'openai',
              model: 'gpt-4o',
              isDemo: true,
              createdAt: now,
              content: `将不同模型并排放在同一份资料右侧，可以一眼看出它们的**共识与分歧**。\n\n你也可以随时点击工具栏的 **「多模型并排对比」**，一键把同一问题同时发给 Claude、GPT、Gemini 或本地 Ollama。`,
            },
          ],
          excludedSourceIds: [],
        },
      },
      {
        id: 'node_editor_1',
        type: 'editorNode',
        position: { x: 940, y: 120 },
        style: { width: 390, height: 430 },
        data: {
          title: '成稿编辑器 · 内联 AI 精修',
          providerId: 'openai',
          model: 'gpt-4o',
          mode: 'write',
          content: `## AI 时代的「产品化你自己」

当生成内容的边际成本趋近于零，信息本身不再稀缺，稀缺的是持续积累的上下文与独立判断。

把 PDF、网页和视频收进同一张画布，让多个模型交叉验证，再把结论提炼成自己的观点——这才是深度思考的工作流。`,
        },
      },
    ],
    edges: [
      {
        id: 'edge_c1_claude',
        source: 'node_content_1',
        target: 'node_ai_claude',
        animated: false,
      },
      {
        id: 'edge_b1_claude',
        source: 'node_browser_1',
        target: 'node_ai_claude',
        animated: false,
      },
      {
        id: 'edge_c1_gpt',
        source: 'node_content_1',
        target: 'node_ai_gpt',
        animated: false,
      },
      {
        id: 'edge_claude_editor',
        source: 'node_ai_claude',
        target: 'node_editor_1',
        animated: false,
      },
    ],
  };
}

export function createBlankFlow(name = '未命名画布'): FlowProject {
  const now = new Date().toISOString();
  return {
    id: `flow_${Date.now()}`,
    name,
    createdAt: now,
    updatedAt: now,
    nodes: [
      {
        id: `content_${Date.now()}`,
        type: 'contentNode',
        position: { x: 100, y: 120 },
        style: { width: 350, height: 320 },
        data: {
          title: 'Research Notes',
          sourceType: 'text',
          content: '',
          updatedAt: now,
        },
      },
      {
        id: `ai_${Date.now() + 1}`,
        type: 'aiNode',
        position: { x: 540, y: 120 },
        style: { width: 420, height: 340 },
        data: {
          title: 'AI 助手',
          providerId: 'openai',
          model: 'gpt-4o',
          prompt: '基于 {{Research Notes}}，提炼核心要点并整理为清晰大纲。',
          messages: [],
          excludedSourceIds: [],
        },
      },
    ],
    edges: [
      {
        id: `edge_${Date.now()}`,
        source: `content_${Date.now()}`,
        target: `ai_${Date.now() + 1}`,
      },
    ],
  };
}

// Ensure matching edge IDs for blank flow
export function createCleanStarterPair(name: string): FlowProject {
  const now = new Date().toISOString();
  const cId = `content_${Date.now()}`;
  const aId = `ai_${Date.now() + 1}`;
  return {
    id: `flow_${Date.now()}`,
    name,
    createdAt: now,
    updatedAt: now,
    nodes: [
      {
        id: cId,
        type: 'contentNode',
        position: { x: 100, y: 120 },
        style: { width: 360, height: 320 },
        data: {
          title: '研究资料',
          sourceType: 'text',
          content: '',
          updatedAt: now,
        },
      },
      {
        id: aId,
        type: 'aiNode',
        position: { x: 540, y: 120 },
        style: { width: 420, height: 340 },
        data: {
          title: 'AI 分析节点',
          providerId: 'anthropic',
          model: 'claude-sonnet-4-20250514',
          prompt: '基于 {{研究资料}}，总结关键观点并整理结构化大纲。',
          messages: [],
          excludedSourceIds: [],
        },
      },
    ],
    edges: [{ id: `edge_${cId}_${aId}`, source: cId, target: aId }],
  };
}

export const BUILTIN_TEMPLATES: FlowTemplate[] = [
  {
    id: 'tpl_multi_model_compare',
    name: '三模型同文档并排对比',
    nameEn: '3-Model Side-by-Side Document Compare',
    description: '将一份 PDF 或笔记同时连接给 Claude、GPT 与 Gemini，并排检查回答共识与幻觉分歧。',
    descriptionEn: 'Connect one PDF or note to Claude, GPT, and Gemini side by side to spot agreement and divergence.',
    builtIn: true,
    nodes: [
      {
        id: 't_src_1',
        type: 'contentNode',
        position: { x: 50, y: 180 },
        style: { width: 350, height: 340 },
        data: {
          title: '核心文档 / PDF',
          sourceType: 'pdf',
          content: '',
        },
      },
      {
        id: 't_ai_1',
        type: 'aiNode',
        position: { x: 480, y: 20 },
        style: { width: 390, height: 260 },
        data: {
          title: 'Claude 分析',
          providerId: 'anthropic',
          model: 'claude-sonnet-4-20250514',
          prompt: '请基于 {{核心文档 / PDF}} 提取最关键的数据、结论和隐含假设。',
          messages: [],
          excludedSourceIds: [],
        },
      },
      {
        id: 't_ai_2',
        type: 'aiNode',
        position: { x: 480, y: 310 },
        style: { width: 390, height: 260 },
        data: {
          title: 'GPT 分析',
          providerId: 'openai',
          model: 'gpt-4o',
          prompt: '请基于 {{核心文档 / PDF}} 提取最关键的数据、结论和隐含假设。',
          messages: [],
          excludedSourceIds: [],
        },
      },
      {
        id: 't_ai_3',
        type: 'aiNode',
        position: { x: 480, y: 600 },
        style: { width: 390, height: 260 },
        data: {
          title: 'Gemini 分析',
          providerId: 'gemini',
          model: 'gemini-2.5-flash',
          prompt: '请基于 {{核心文档 / PDF}} 提取最关键的数据、结论和隐含假设。',
          messages: [],
          excludedSourceIds: [],
        },
      },
    ],
    edges: [
      { id: 'te_1', source: 't_src_1', target: 't_ai_1' },
      { id: 'te_2', source: 't_src_1', target: 't_ai_2' },
      { id: 'te_3', source: 't_src_1', target: 't_ai_3' },
    ],
  },
  {
    id: 'tpl_web_youtube_writing',
    name: '网页 + YouTube 深度内容创作流',
    nameEn: 'Web + YouTube Content Synthesis Flow',
    description: '左侧收集网页与 YouTube 视频字幕，中间 AI 综合大纲，右侧直接内联精修成稿。',
    descriptionEn: 'Gather web articles and YouTube transcripts, synthesize with AI, and polish in an Editor node.',
    builtIn: true,
    nodes: [
      {
        id: 'tw_browser',
        type: 'browserNode',
        position: { x: 40, y: 40 },
        style: { width: 350, height: 290 },
        data: {
          title: '参考网页资料',
          url: '',
          content: '',
          viewMode: 'reader',
        },
      },
      {
        id: 'tw_yt',
        type: 'contentNode',
        position: { x: 40, y: 360 },
        style: { width: 350, height: 290 },
        data: {
          title: 'YouTube 视频字幕',
          sourceType: 'youtube',
          content: '',
        },
      },
      {
        id: 'tw_ai',
        type: 'aiNode',
        position: { x: 460, y: 150 },
        style: { width: 410, height: 340 },
        data: {
          title: 'AI 综合大纲与初稿',
          providerId: 'anthropic',
          model: 'claude-sonnet-4-20250514',
          prompt: '综合 {{参考网页资料}} 与 {{YouTube 视频字幕}}，生成一篇结构清晰、有观点有论据的深度长文初稿。',
          messages: [],
          excludedSourceIds: [],
        },
      },
      {
        id: 'tw_editor',
        type: 'editorNode',
        position: { x: 940, y: 150 },
        style: { width: 390, height: 380 },
        data: {
          title: '最终稿件',
          content: '',
          providerId: 'openai',
          model: 'gpt-4o',
          mode: 'write',
        },
      },
    ],
    edges: [
      { id: 'twe_1', source: 'tw_browser', target: 'tw_ai' },
      { id: 'twe_2', source: 'tw_yt', target: 'tw_ai' },
      { id: 'twe_3', source: 'tw_ai', target: 'tw_editor' },
    ],
  },
  {
    id: 'tpl_vision_design_review',
    name: '图片视觉 + 需求文档评审流',
    nameEn: 'Vision Image & Spec Review Flow',
    description: '上传界面截图或设计图，连接需求说明，让支持视觉的多模态模型进行评审与改进建议。',
    descriptionEn: 'Upload UI screenshots or diagrams alongside product specs for multimodal AI critique.',
    builtIn: true,
    nodes: [
      {
        id: 'tv_img',
        type: 'contentNode',
        position: { x: 40, y: 40 },
        style: { width: 350, height: 310 },
        data: {
          title: '设计图 / 截图',
          sourceType: 'image',
          content: '',
        },
      },
      {
        id: 'tv_spec',
        type: 'contentNode',
        position: { x: 40, y: 380 },
        style: { width: 350, height: 240 },
        data: {
          title: '评审标准与目标',
          sourceType: 'text',
          content: '重点关注信息层级、可读性、交互摩擦点以及首屏转化率。',
        },
      },
      {
        id: 'tv_ai',
        type: 'aiNode',
        position: { x: 470, y: 140 },
        style: { width: 420, height: 360 },
        data: {
          title: '多模态视觉评审',
          providerId: 'openai',
          model: 'gpt-4o',
          prompt: '请结合 {{评审标准与目标}}，对 {{设计图 / 截图}} 给出具体的设计改进建议和优先级排序。',
          messages: [],
          excludedSourceIds: [],
        },
      },
    ],
    edges: [
      { id: 'tve_1', source: 'tv_img', target: 'tv_ai' },
      { id: 'tve_2', source: 'tv_spec', target: 'tv_ai' },
    ],
  },
];
