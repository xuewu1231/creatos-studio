import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  addEdge,
  Controls,
  MiniMap,
  ReactFlow,
  ReactFlowProvider,
  useReactFlow,
  type Connection,
  type Edge,
  type NodeTypes,
  type OnEdgesChange,
  type OnNodesChange,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import { toPng } from 'html-to-image';
import { api } from './api';
import { CompareModal } from './components/CompareModal';
import { ExportProjectModal } from './components/ExportProjectModal';
import { FloatingDock } from './components/FloatingDock';
import { SettingsModal } from './components/SettingsModal';
import { Sidebar } from './components/Sidebar';
import { TopBar } from './components/TopBar';
import { AINode } from './components/nodes/AINode';
import { BrowserNode } from './components/nodes/BrowserNode';
import { ContentNode } from './components/nodes/ContentNode';
import { EditorNode } from './components/nodes/EditorNode';
import { StudioContext, type StudioContextValue } from './context/StudioContext';
import { createTranslator } from './i18n';
import { BUILTIN_TEMPLATES, createCleanStarterPair, createStarterFlow } from './presets';
import type {
  AINodeData,
  BrowserNodeData,
  ContentNodeData,
  EditorNodeData,
  FlowProject,
  FlowTemplate,
  Locale,
  SavedOutput,
  SavedSource,
  SettingsState,
  StudioNode,
  StudioNodeData,
  Theme,
  UpstreamContextItem,
} from './types';

const DEFAULT_SETTINGS: SettingsState = {
  demoMode: true,
  providers: {
    openai: {
      id: 'openai',
      name: 'OpenAI',
      baseUrl: 'https://api.openai.com/v1',
      defaultModel: 'gpt-4o',
      models: ['gpt-4o', 'gpt-4o-mini', 'gpt-4.1', 'o3-mini'],
      enabled: true,
      supportsVision: true,
    },
    anthropic: {
      id: 'anthropic',
      name: 'Anthropic Claude',
      baseUrl: 'https://api.anthropic.com',
      defaultModel: 'claude-sonnet-4-20250514',
      models: ['claude-sonnet-4-20250514', 'claude-3-7-sonnet-latest', 'claude-3-5-sonnet-latest'],
      enabled: true,
      supportsVision: true,
    },
    gemini: {
      id: 'gemini',
      name: 'Google Gemini',
      baseUrl: 'https://generativelanguage.googleapis.com',
      defaultModel: 'gemini-2.5-flash',
      models: ['gemini-2.5-pro', 'gemini-2.5-flash', 'gemini-2.0-flash'],
      enabled: true,
      supportsVision: true,
    },
    deepseek: {
      id: 'deepseek',
      name: 'DeepSeek',
      baseUrl: 'https://api.deepseek.com/v1',
      defaultModel: 'deepseek-chat',
      models: ['deepseek-chat', 'deepseek-reasoner'],
      enabled: true,
    },
    groq: {
      id: 'groq',
      name: 'Groq',
      baseUrl: 'https://api.groq.com/openai/v1',
      defaultModel: 'llama-3.3-70b-versatile',
      models: ['llama-3.3-70b-versatile', 'qwen-qwq-32b'],
      enabled: true,
    },
    mistral: {
      id: 'mistral',
      name: 'Mistral',
      baseUrl: 'https://api.mistral.ai/v1',
      defaultModel: 'mistral-large-latest',
      models: ['mistral-large-latest', 'mistral-small-latest'],
      enabled: true,
      supportsVision: true,
    },
    ollama: {
      id: 'ollama',
      name: 'Ollama (Local)',
      baseUrl: 'http://127.0.0.1:11434',
      defaultModel: 'llama3.2',
      models: ['llama3.2', 'qwen2.5:7b', 'deepseek-r1:8b'],
      enabled: true,
      isLocal: true,
      supportsVision: true,
    },
    custom: {
      id: 'custom',
      name: 'Custom (OpenAI Compatible)',
      baseUrl: 'https://openrouter.ai/api/v1',
      defaultModel: 'openai/gpt-4o-mini',
      models: ['openai/gpt-4o-mini', 'anthropic/claude-sonnet-4'],
      enabled: true,
      supportsVision: true,
    },
  },
};

const nodeTypes: NodeTypes = {
  contentNode: ContentNode,
  browserNode: BrowserNode,
  aiNode: AINode,
  editorNode: EditorNode,
};

interface ToastItem {
  id: string;
  message: string;
  variant: 'info' | 'success' | 'error';
}

function StudioWorkspace() {
  const reactFlow = useReactFlow<StudioNode, Edge>();
  const canvasWrapperRef = useRef<HTMLDivElement>(null);

  const [locale, setLocale] = useState<Locale>(
    () => (localStorage.getItem('creatos_locale') as Locale) || 'zh'
  );
  const [theme, setTheme] = useState<Theme>(
    () => (localStorage.getItem('creatos_theme') as Theme) || 'light'
  );
  const [sidebarOpen, setSidebarOpen] = useState(true);

  const [settings, setSettings] = useState<SettingsState>(DEFAULT_SETTINGS);
  const [flows, setFlows] = useState<FlowProject[]>(() => [createStarterFlow()]);
  const [activeFlowId, setActiveFlowId] = useState<string>('flow_starter_research');
  const [sources, setSources] = useState<SavedSource[]>([]);
  const [outputs, setOutputs] = useState<SavedOutput[]>([]);
  const [userTemplates, setUserTemplates] = useState<FlowTemplate[]>([]);

  const [saving, setSaving] = useState(false);
  const [hydrated, setHydrated] = useState(false);

  const [settingsModalOpen, setSettingsModalOpen] = useState(false);
  const [settingsFocusProvider, setSettingsFocusProvider] = useState<string | undefined>(undefined);
  const [exportProjectOpen, setExportProjectOpen] = useState(false);

  const [compareModal, setCompareModal] = useState<{
    open: boolean;
    sourceIds: string[];
    prompt?: string;
  }>({ open: false, sourceIds: [] });

  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const t = useMemo(() => createTranslator(locale), [locale]);

  const notify = useCallback((message: string, variant: 'info' | 'success' | 'error' = 'info') => {
    const id = `toast_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev.slice(-3), { id, message, variant }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id));
    }, 3200);
  }, []);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('creatos_theme', theme);
  }, [theme]);

  useEffect(() => {
    localStorage.setItem('creatos_locale', locale);
  }, [locale]);

  // Initial hydration from local backend
  useEffect(() => {
    let mounted = true;
    async function bootstrap() {
      try {
        const [setRes, flowsRes, srcRes, outRes, tplRes] = await Promise.all([
          api.getSettings().catch(() => DEFAULT_SETTINGS),
          api.getFlows().catch(() => ({ flows: [] as FlowProject[] })),
          api.getSources().catch(() => ({ sources: [] as SavedSource[] })),
          api.getOutputs().catch(() => ({ outputs: [] as SavedOutput[] })),
          api.getTemplates().catch(() => ({ templates: [] as FlowTemplate[] })),
        ]);
        if (!mounted) return;
        setSettings(setRes);
        if (flowsRes.flows && flowsRes.flows.length > 0) {
          setFlows(flowsRes.flows);
          setActiveFlowId(flowsRes.flows[0].id);
        } else {
          const starter = createStarterFlow();
          setFlows([starter]);
          setActiveFlowId(starter.id);
          void api.saveFlows([starter]).catch(() => {});
        }
        setSources(srcRes.sources || []);
        setOutputs(outRes.outputs || []);
        setUserTemplates(tplRes.templates || []);
      } finally {
        if (mounted) setHydrated(true);
      }
    }
    void bootstrap();
    return () => {
      mounted = false;
    };
  }, []);

  // Debounced auto-save to local backend
  useEffect(() => {
    if (!hydrated) return;
    setSaving(true);
    const timer = setTimeout(() => {
      void api
        .saveFlows(flows)
        .catch(() => {})
        .finally(() => setSaving(false));
    }, 550);
    return () => clearTimeout(timer);
  }, [flows, hydrated]);

  const activeFlow = useMemo(
    () => flows.find((f) => f.id === activeFlowId) || flows[0],
    [flows, activeFlowId]
  );

  const nodes = activeFlow?.nodes || [];
  const edges = activeFlow?.edges || [];

  const mutateActiveFlow = useCallback(
    (updater: (flow: FlowProject) => FlowProject) => {
      setFlows((prev) =>
        prev.map((f) =>
          f.id === activeFlowId ? { ...updater(f), updatedAt: new Date().toISOString() } : f
        )
      );
    },
    [activeFlowId]
  );

  const onNodesChange: OnNodesChange<StudioNode> = useCallback(
    (changes) => {
      mutateActiveFlow((f) => ({
        ...f,
        nodes: changes.applyTo(f.nodes),
      }));
    },
    [mutateActiveFlow]
  );

  const onEdgesChange: OnEdgesChange<Edge> = useCallback(
    (changes) => {
      mutateActiveFlow((f) => ({
        ...f,
        edges: changes.applyTo(f.edges),
      }));
    },
    [mutateActiveFlow]
  );

  const onConnect = useCallback(
    (connection: Connection) => {
      mutateActiveFlow((f) => ({
        ...f,
        edges: addEdge({ ...connection, id: `e_${Date.now()}_${Math.random().toString(36).slice(2, 6)}` }, f.edges),
      }));
    },
    [mutateActiveFlow]
  );

  const updateNodeData = useCallback(
    (nodeId: string, patch: Partial<StudioNodeData>) => {
      mutateActiveFlow((f) => ({
        ...f,
        nodes: f.nodes.map((n) =>
          n.id === nodeId ? { ...n, data: { ...n.data, ...patch } as StudioNodeData } : n
        ),
      }));
    },
    [mutateActiveFlow]
  );

  const deleteNode = useCallback(
    (nodeId: string) => {
      mutateActiveFlow((f) => ({
        ...f,
        nodes: f.nodes.filter((n) => n.id !== nodeId),
        edges: f.edges.filter((e) => e.source !== nodeId && e.target !== nodeId),
      }));
    },
    [mutateActiveFlow]
  );

  const duplicateNode = useCallback(
    (nodeId: string) => {
      mutateActiveFlow((f) => {
        const orig = f.nodes.find((n) => n.id === nodeId);
        if (!orig) return f;
        const clone: StudioNode = {
          ...orig,
          id: `${orig.type}_${Date.now()}`,
          position: { x: orig.position.x + 48, y: orig.position.y + 48 },
          selected: true,
          data: {
            ...orig.data,
            title: `${(orig.data as { title?: string }).title || 'Node'} (Copy)`,
          } as StudioNodeData,
        };
        return {
          ...f,
          nodes: [...f.nodes.map((n) => ({ ...n, selected: false })), clone],
        };
      });
    },
    [mutateActiveFlow]
  );

  const getUpstreamContexts = useCallback(
    (nodeId: string): UpstreamContextItem[] => {
      const incomingEdges = edges.filter((e) => e.target === nodeId);
      const items: UpstreamContextItem[] = [];
      const seen = new Set<string>();

      for (const edge of incomingEdges) {
        if (seen.has(edge.source)) continue;
        seen.add(edge.source);
        const srcNode = nodes.find((n) => n.id === edge.source);
        if (!srcNode) continue;

        if (srcNode.type === 'contentNode') {
          const d = srcNode.data as ContentNodeData;
          items.push({
            nodeId: srcNode.id,
            title: d.title || 'Content',
            type: d.sourceType || 'text',
            content: d.content || '',
            url: d.url,
            imageDataUrl: d.imageDataUrl,
            included: true,
          });
        } else if (srcNode.type === 'browserNode') {
          const d = srcNode.data as BrowserNodeData;
          items.push({
            nodeId: srcNode.id,
            title: d.title || d.url || 'Browser Page',
            type: 'web',
            content: d.content || '',
            url: d.url,
            included: true,
          });
        } else if (srcNode.type === 'editorNode') {
          const d = srcNode.data as EditorNodeData;
          items.push({
            nodeId: srcNode.id,
            title: d.title || 'Editor Draft',
            type: 'editor',
            content: d.content || '',
            included: true,
          });
        } else if (srcNode.type === 'aiNode') {
          const d = srcNode.data as AINodeData;
          const lastAssistant = [...(d.messages || [])]
            .reverse()
            .find((m) => m.role === 'assistant');
          items.push({
            nodeId: srcNode.id,
            title: d.title || 'AI Output',
            type: 'ai',
            content: lastAssistant?.content || '',
            included: true,
          });
        }
      }

      return items;
    },
    [edges, nodes]
  );

  const createEditorFromMessage = useCallback(
    (sourceNodeId: string, title: string, content: string) => {
      const src = nodes.find((n) => n.id === sourceNodeId);
      const newId = `editor_${Date.now()}`;
      const newNode: StudioNode = {
        id: newId,
        type: 'editorNode',
        position: {
          x: (src?.position.x ?? 400) + 460,
          y: src?.position.y ?? 140,
        },
        style: { width: 400, height: 420 },
        data: {
          title,
          content,
          providerId: 'openai',
          model: settings.providers.openai?.defaultModel || 'gpt-4o',
          mode: 'write',
        },
      };
      mutateActiveFlow((f) => ({
        ...f,
        nodes: [...f.nodes, newNode],
        edges: [
          ...f.edges,
          { id: `e_${sourceNodeId}_${newId}`, source: sourceNodeId, target: newId },
        ],
      }));
      notify('已创建可编辑文稿节点', 'success');
    },
    [nodes, mutateActiveFlow, settings.providers.openai?.defaultModel, notify]
  );

  const openCompareFromNode = useCallback(
    (aiNodeId: string) => {
      const aiNode = nodes.find((n) => n.id === aiNodeId);
      const incomingIds = edges.filter((e) => e.target === aiNodeId).map((e) => e.source);
      const prompt = (aiNode?.data as AINodeData | undefined)?.prompt || '';
      setCompareModal({ open: true, sourceIds: incomingIds, prompt });
    },
    [nodes, edges]
  );

  const handleRunCompare = useCallback(
    ({
      sourceNodeIds,
      prompt,
      targets,
    }: {
      sourceNodeIds: string[];
      prompt: string;
      targets: Array<{ providerId: string; model: string; label: string }>;
    }) => {
      const sourceNodes = nodes.filter((n) => sourceNodeIds.includes(n.id));
      const baseX =
        sourceNodes.length > 0
          ? Math.max(...sourceNodes.map((n) => n.position.x)) + 440
          : 460;
      const existingInColumn = nodes.filter(
        (n) => Math.abs(n.position.x - baseX) < 360
      );
      const baseY =
        existingInColumn.length > 0
          ? Math.max(
              ...existingInColumn.map((n) => {
                const h = typeof n.style?.height === 'number' ? n.style.height : 330;
                return n.position.y + h;
              })
            ) + 40
          : sourceNodes.length > 0
            ? Math.min(...sourceNodes.map((n) => n.position.y))
            : 60;

      const stamp = Date.now();
      const spawnedNodes: StudioNode[] = [];
      const spawnedEdges: Edge[] = [];

      targets.forEach((tgt, idx) => {
        const nid = `ai_cmp_${stamp}_${idx}`;
        spawnedNodes.push({
          id: nid,
          type: 'aiNode',
          position: { x: baseX, y: baseY + idx * 355 },
          style: { width: 410, height: 330 },
          data: {
            title: `${tgt.label} · 对比 #${idx + 1}`,
            providerId: tgt.providerId,
            model: tgt.model,
            prompt,
            autoRunPrompt: prompt,
            messages: [],
            excludedSourceIds: [],
          },
        });
        for (const sid of sourceNodeIds) {
          spawnedEdges.push({
            id: `e_cmp_${sid}_${nid}`,
            source: sid,
            target: nid,
          });
        }
      });

      mutateActiveFlow((f) => ({
        ...f,
        nodes: [...f.nodes, ...spawnedNodes],
        edges: [...f.edges, ...spawnedEdges],
      }));
      notify(`已创建 ${targets.length} 个并排 AI 对比节点并同步运行`, 'success');
      setTimeout(() => reactFlow.fitView({ padding: 0.16, duration: 380 }), 120);
    },
    [nodes, mutateActiveFlow, notify, reactFlow]
  );

  const handleAddNode = useCallback(
    (type: 'contentNode' | 'browserNode' | 'aiNode' | 'editorNode') => {
      const wrapper = canvasWrapperRef.current;
      const rect = wrapper?.getBoundingClientRect();
      const center = rect
        ? reactFlow.screenToFlowPosition({
            x: rect.left + rect.width / 2 + (Math.random() - 0.5) * 90,
            y: rect.top + rect.height / 2 + (Math.random() - 0.5) * 90,
          })
        : { x: 260, y: 180 };

      const id = `${type}_${Date.now()}`;
      let node: StudioNode;

      if (type === 'contentNode') {
        node = {
          id,
          type,
          position: center,
          style: { width: 350, height: 320 },
          data: {
            title: locale === 'zh' ? '内容节点' : 'Content Node',
            sourceType: 'text',
            content: '',
          },
        };
      } else if (type === 'browserNode') {
        node = {
          id,
          type,
          position: center,
          style: { width: 370, height: 320 },
          data: {
            title: locale === 'zh' ? '内嵌浏览器' : 'Embedded Browser',
            url: '',
            content: '',
            viewMode: 'reader',
          },
        };
      } else if (type === 'aiNode') {
        const defaultProv =
          Object.values(settings.providers).find((p) => !p.isLocal && p.hasApiKey) ||
          settings.providers.anthropic ||
          settings.providers.openai;
        node = {
          id,
          type,
          position: center,
          style: { width: 410, height: 350 },
          data: {
            title: `${defaultProv?.name || 'AI'} 节点`,
            providerId: defaultProv?.id || 'openai',
            model: defaultProv?.defaultModel || 'gpt-4o',
            prompt: '',
            messages: [],
            excludedSourceIds: [],
          },
        };
      } else {
        node = {
          id,
          type,
          position: center,
          style: { width: 390, height: 380 },
          data: {
            title: locale === 'zh' ? '文稿编辑器' : 'Editor Draft',
            content: '',
            providerId: 'openai',
            model: settings.providers.openai?.defaultModel || 'gpt-4o',
            mode: 'write',
          },
        };
      }

      mutateActiveFlow((f) => ({
        ...f,
        nodes: [...f.nodes, node],
      }));
    },
    [reactFlow, locale, settings.providers, mutateActiveFlow]
  );

  const handleAutoLayout = useCallback(() => {
    const col0 = nodes.filter((n) => n.type === 'contentNode' || n.type === 'browserNode');
    const col1 = nodes.filter((n) => n.type === 'aiNode');
    const col2 = nodes.filter((n) => n.type === 'editorNode');

    const positioned = new Map<string, { x: number; y: number }>();
    col0.forEach((n, i) => positioned.set(n.id, { x: 40, y: 40 + i * 365 }));
    col1.forEach((n, i) => positioned.set(n.id, { x: 470, y: 40 + i * 375 }));
    col2.forEach((n, i) => positioned.set(n.id, { x: 950, y: 40 + i * 420 }));

    mutateActiveFlow((f) => ({
      ...f,
      nodes: f.nodes.map((n) => ({
        ...n,
        position: positioned.get(n.id) || n.position,
      })),
    }));
    setTimeout(() => reactFlow.fitView({ padding: 0.14, duration: 350 }), 60);
    notify('画布节点已自动排版', 'info');
  }, [nodes, mutateActiveFlow, reactFlow, notify]);

  // Sources & Outputs library actions
  const saveNodeToSources = useCallback(
    async (data: ContentNodeData) => {
      try {
        const res = await api.saveSource({
          title: data.title || 'Untitled Source',
          sourceType: data.sourceType || 'text',
          content: data.content || '',
          url: data.url,
          fileName: data.fileName,
          pageCount: data.pageCount,
          thumbnailUrl: data.thumbnailUrl,
          imageDataUrl: data.imageDataUrl,
        });
        setSources(res.sources);
        notify('已收藏到全局资料库', 'success');
      } catch (err) {
        notify(err instanceof Error ? err.message : '保存失败', 'error');
      }
    },
    [notify]
  );

  const saveEditorToOutputs = useCallback(
    async (title: string, content: string) => {
      try {
        const res = await api.saveOutput({
          title: title || 'Untitled Output',
          content,
          sourceFlowName: activeFlow?.name,
        });
        setOutputs(res.outputs);
        notify('已归档到产出库', 'success');
      } catch (err) {
        notify(err instanceof Error ? err.message : '归档失败', 'error');
      }
    },
    [activeFlow?.name, notify]
  );

  const handleInsertSource = useCallback(
    (src: SavedSource) => {
      const id = `content_${Date.now()}`;
      const newNode: StudioNode = {
        id,
        type: 'contentNode',
        position: { x: 80 + Math.random() * 60, y: 80 + Math.random() * 60 },
        style: { width: 350, height: 320 },
        data: {
          title: src.title,
          sourceType: src.sourceType,
          content: src.content,
          url: src.url,
          fileName: src.fileName,
          pageCount: src.pageCount,
          thumbnailUrl: src.thumbnailUrl,
          imageDataUrl: src.imageDataUrl,
        },
      };
      mutateActiveFlow((f) => ({ ...f, nodes: [...f.nodes, newNode] }));
      notify(`已将「${src.title}」放入画布`, 'success');
    },
    [mutateActiveFlow, notify]
  );

  const handleInsertOutput = useCallback(
    (out: SavedOutput) => {
      const id = `editor_${Date.now()}`;
      const newNode: StudioNode = {
        id,
        type: 'editorNode',
        position: { x: 520 + Math.random() * 60, y: 120 + Math.random() * 60 },
        style: { width: 390, height: 380 },
        data: {
          title: out.title,
          content: out.content,
          providerId: 'openai',
          model: settings.providers.openai?.defaultModel || 'gpt-4o',
          mode: 'write',
        },
      };
      mutateActiveFlow((f) => ({ ...f, nodes: [...f.nodes, newNode] }));
      notify(`已将「${out.title}」放入画布`, 'success');
    },
    [mutateActiveFlow, settings.providers.openai?.defaultModel, notify]
  );

  // Flow management
  const handleCreateFlow = () => {
    const f = createCleanStarterPair(
      locale === 'zh' ? `新研究画布 ${flows.length + 1}` : `Research Flow ${flows.length + 1}`
    );
    setFlows((prev) => [f, ...prev]);
    setActiveFlowId(f.id);
    setTimeout(() => reactFlow.fitView({ padding: 0.2, duration: 300 }), 80);
  };

  const handleDuplicateFlow = (id: string) => {
    const orig = flows.find((f) => f.id === id);
    if (!orig) return;
    const copy: FlowProject = {
      ...JSON.parse(JSON.stringify(orig)),
      id: `flow_${Date.now()}`,
      name: `${orig.name} (Copy)`,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    setFlows((prev) => [copy, ...prev]);
    setActiveFlowId(copy.id);
  };

  const handleDeleteFlow = (id: string) => {
    if (flows.length <= 1) return;
    const remaining = flows.filter((f) => f.id !== id);
    setFlows(remaining);
    if (activeFlowId === id) setActiveFlowId(remaining[0].id);
  };

  const handleSaveTemplate = async () => {
    if (!activeFlow) return;
    const name = window.prompt(
      locale === 'zh' ? '输入模板名称：' : 'Template name:',
      `${activeFlow.name} 模板`
    );
    if (!name || !name.trim()) return;
    try {
      const res = await api.saveTemplate({
        name: name.trim(),
        description: `${activeFlow.nodes.length} nodes · ${activeFlow.edges.length} links`,
        nodes: activeFlow.nodes,
        edges: activeFlow.edges,
      });
      setUserTemplates(res.templates);
      notify('已保存为可复用画布模板', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : '模板保存失败', 'error');
    }
  };

  const handleApplyTemplate = (tpl: FlowTemplate) => {
    const now = new Date().toISOString();
    const flow: FlowProject = {
      id: `flow_${Date.now()}`,
      name: locale === 'en' && tpl.nameEn ? tpl.nameEn : tpl.name,
      createdAt: now,
      updatedAt: now,
      nodes: JSON.parse(JSON.stringify(tpl.nodes)),
      edges: JSON.parse(JSON.stringify(tpl.edges)),
    };
    setFlows((prev) => [flow, ...prev]);
    setActiveFlowId(flow.id);
    notify(`已基于模板「${flow.name}」新建画布`, 'success');
    setTimeout(() => reactFlow.fitView({ padding: 0.16, duration: 350 }), 90);
  };

  // Export & Import (.flow.json, .md, .txt, .png)
  const handleExportJson = () => {
    if (!activeFlow) return;
    const payload = {
      schema: 'creatos-studio-flow/v1',
      exportedAt: new Date().toISOString(),
      flow: activeFlow,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${activeFlow.name.replace(/[^\w\u4e00-\u9fa5-]+/g, '_')}.flow.json`;
    a.click();
    URL.revokeObjectURL(url);
    notify('已导出画布 JSON 文件（不含 API 密钥）', 'success');
  };

  const handleExportPng = async () => {
    const el = canvasWrapperRef.current?.querySelector('.react-flow') as HTMLElement | null;
    if (!el) return;
    try {
      const dataUrl = await toPng(el, {
        backgroundColor: theme === 'dark' ? '#111214' : '#f6f5f0',
        pixelRatio: 2,
        filter: (node) => {
          const cls = (node as HTMLElement).className;
          if (typeof cls === 'string' && (cls.includes('floating-dock') || cls.includes('react-flow__controls'))) {
            return false;
          }
          return true;
        },
      });
      const a = document.createElement('a');
      a.href = dataUrl;
      a.download = `${(activeFlow?.name || 'canvas').replace(/[^\w\u4e00-\u9fa5-]+/g, '_')}.png`;
      a.click();
      notify('已导出高清画布 PNG', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'PNG 导出失败', 'error');
    }
  };

  const handleImportFile = async (file: File) => {
    try {
      const lower = file.name.toLowerCase();
      if (lower.endsWith('.json') || lower.endsWith('.flow')) {
        const text = await file.text();
        const parsed = JSON.parse(text);
        const imported: FlowProject = parsed.flow || parsed;
        if (!Array.isArray(imported.nodes) || !Array.isArray(imported.edges)) {
          throw new Error('JSON 文件缺少 nodes 或 edges 字段');
        }
        const newFlow: FlowProject = {
          ...imported,
          id: `flow_imp_${Date.now()}`,
          name: imported.name || file.name.replace(/\.(flow\.)?json$/i, ''),
          updatedAt: new Date().toISOString(),
          createdAt: new Date().toISOString(),
        };
        setFlows((prev) => [newFlow, ...prev]);
        setActiveFlowId(newFlow.id);
        notify(`已导入画布「${newFlow.name}」`, 'success');
        setTimeout(() => reactFlow.fitView({ padding: 0.16, duration: 350 }), 90);
        return;
      }

      if (lower.endsWith('.pdf')) {
        const res = await api.extractPdf(file);
        const node: StudioNode = {
          id: `content_${Date.now()}`,
          type: 'contentNode',
          position: { x: 100, y: 120 },
          style: { width: 360, height: 340 },
          data: {
            title: res.title || file.name,
            sourceType: 'pdf',
            fileName: res.filename,
            pageCount: res.pages,
            content: res.content,
          },
        };
        mutateActiveFlow((f) => ({ ...f, nodes: [...f.nodes, node] }));
        notify(`已导入 PDF「${file.name}」`, 'success');
        return;
      }

      if (file.type.startsWith('image/')) {
        const reader = new FileReader();
        reader.onload = () => {
          const node: StudioNode = {
            id: `content_${Date.now()}`,
            type: 'contentNode',
            position: { x: 120, y: 140 },
            style: { width: 340, height: 310 },
            data: {
              title: file.name,
              sourceType: 'image',
              fileName: file.name,
              imageDataUrl: String(reader.result || ''),
              content: '',
            },
          };
          mutateActiveFlow((f) => ({ ...f, nodes: [...f.nodes, node] }));
          notify(`已导入图片「${file.name}」`, 'success');
        };
        reader.readAsDataURL(file);
        return;
      }

      // Markdown / TXT
      const text = await file.text();
      const node: StudioNode = {
        id: `content_${Date.now()}`,
        type: 'contentNode',
        position: { x: 110, y: 110 },
        style: { width: 360, height: 320 },
        data: {
          title: file.name.replace(/\.(md|txt)$/i, ''),
          sourceType: 'text',
          fileName: file.name,
          content: text.slice(0, 80000),
        },
      };
      mutateActiveFlow((f) => ({ ...f, nodes: [...f.nodes, node] }));
      notify(`已导入文档「${file.name}」为内容节点`, 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : '文件导入失败', 'error');
    }
  };

  const studioCtx = useMemo<StudioContextValue>(
    () => ({
      locale,
      theme,
      t,
      settings,
      updateNodeData,
      deleteNode,
      duplicateNode,
      getUpstreamContexts,
      createEditorFromMessage,
      openCompareFromNode,
      saveNodeToSources,
      saveEditorToOutputs,
      openSettingsModal: (pid) => {
        setSettingsFocusProvider(pid);
        setSettingsModalOpen(true);
      },
      notify,
    }),
    [
      locale,
      theme,
      t,
      settings,
      updateNodeData,
      deleteNode,
      duplicateNode,
      getUpstreamContexts,
      createEditorFromMessage,
      openCompareFromNode,
      saveNodeToSources,
      saveEditorToOutputs,
      notify,
    ]
  );

  const allTemplates = useMemo(
    () => [...userTemplates, ...BUILTIN_TEMPLATES],
    [userTemplates]
  );

  return (
    <StudioContext.Provider value={studioCtx}>
      <div className="studio-shell">
        <TopBar
          locale={locale}
          theme={theme}
          t={t}
          sidebarOpen={sidebarOpen}
          onToggleSidebar={() => setSidebarOpen((v) => !v)}
          flowName={activeFlow?.name || ''}
          onRenameFlow={(name) => mutateActiveFlow((f) => ({ ...f, name }))}
          saving={saving}
          settings={settings}
          onOpenCompare={() => setCompareModal({ open: true, sourceIds: [] })}
          onSaveTemplate={() => void handleSaveTemplate()}
          onImportFile={(file) => void handleImportFile(file)}
          onExportJson={handleExportJson}
          onExportPng={() => void handleExportPng()}
          onOpenExportProject={() => setExportProjectOpen(true)}
          onToggleLocale={() => setLocale((l) => (l === 'zh' ? 'en' : 'zh'))}
          onToggleTheme={() => setTheme((th) => (th === 'light' ? 'dark' : 'light'))}
          onOpenSettings={() => {
            setSettingsFocusProvider(undefined);
            setSettingsModalOpen(true);
          }}
        />

        <div className="studio-body">
          <Sidebar
            open={sidebarOpen}
            locale={locale}
            t={t}
            flows={flows}
            activeFlowId={activeFlowId}
            onSelectFlow={(id) => {
              setActiveFlowId(id);
              setTimeout(() => reactFlow.fitView({ padding: 0.15, duration: 280 }), 60);
            }}
            onCreateFlow={handleCreateFlow}
            onDuplicateFlow={handleDuplicateFlow}
            onDeleteFlow={handleDeleteFlow}
            sources={sources}
            onInsertSource={handleInsertSource}
            onDeleteSource={async (id) => {
              const res = await api.deleteSource(id);
              setSources(res.sources);
            }}
            outputs={outputs}
            onInsertOutput={handleInsertOutput}
            onDeleteOutput={async (id) => {
              const res = await api.deleteOutput(id);
              setOutputs(res.outputs);
            }}
            templates={allTemplates}
            onApplyTemplate={handleApplyTemplate}
            onDeleteTemplate={async (id) => {
              const res = await api.deleteTemplate(id);
              setUserTemplates(res.templates);
            }}
          />

          <main
            ref={canvasWrapperRef}
            className="canvas-stage"
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              const file = e.dataTransfer.files?.[0];
              if (file) {
                e.preventDefault();
                void handleImportFile(file);
              }
            }}
          >
            <ReactFlow
              nodes={nodes}
              edges={edges}
              nodeTypes={nodeTypes}
              onNodesChange={onNodesChange}
              onEdgesChange={onEdgesChange}
              onConnect={onConnect}
              fitView
              fitViewOptions={{ padding: 0.22 }}
              minZoom={0.2}
              maxZoom={2}
              deleteKeyCode={['Delete', 'Backspace']}
              proOptions={{ hideAttribution: true }}
            >
              <Controls position="bottom-left" />
              <MiniMap
                position="bottom-right"
                pannable
                zoomable
                nodeColor={(n) => {
                  if (n.type === 'contentNode') return theme === 'dark' ? '#2c4d3e' : '#cfe5d8';
                  if (n.type === 'browserNode') return theme === 'dark' ? '#2a415e' : '#d2e2f5';
                  if (n.type === 'editorNode') return theme === 'dark' ? '#573c26' : '#f2dfcc';
                  return theme === 'dark' ? '#3a3e47' : '#d8d5cc';
                }}
              />
            </ReactFlow>

            <FloatingDock
              t={t}
              onAddNode={handleAddNode}
              onOpenCompare={() => setCompareModal({ open: true, sourceIds: [] })}
              onAutoLayout={handleAutoLayout}
              onFitView={() => reactFlow.fitView({ padding: 0.16, duration: 300 })}
            />
          </main>
        </div>

        <SettingsModal
          open={settingsModalOpen}
          initialProviderId={settingsFocusProvider}
          settings={settings}
          t={t}
          onClose={() => setSettingsModalOpen(false)}
          onUpdated={setSettings}
          notify={notify}
        />

        <CompareModal
          open={compareModal.open}
          t={t}
          settings={settings}
          nodes={nodes}
          initialSourceIds={compareModal.sourceIds}
          initialPrompt={compareModal.prompt}
          onClose={() => setCompareModal({ open: false, sourceIds: [] })}
          onRunCompare={handleRunCompare}
        />

        <ExportProjectModal
          open={exportProjectOpen}
          onClose={() => setExportProjectOpen(false)}
          notify={notify}
        />

        <div className="toast-stack" aria-live="polite">
          {toasts.map((toast) => (
            <div key={toast.id} className={`toast-item ${toast.variant}`}>
              {toast.message}
            </div>
          ))}
        </div>
      </div>
    </StudioContext.Provider>
  );
}

export default function App() {
  return (
    <ReactFlowProvider>
      <StudioWorkspace />
    </ReactFlowProvider>
  );
}
