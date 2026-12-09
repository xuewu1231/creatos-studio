import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Handle, NodeResizer, Position, type NodeProps } from '@xyflow/react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import {
  AtSign,
  Check,
  ChevronDown,
  ChevronUp,
  Columns2,
  Copy,
  Eraser,
  Image as ImageIcon,
  PenLine,
  Send,
  Settings2,
  Sparkles,
  Square,
  Trash2,
} from 'lucide-react';
import { streamAiChat } from '../../api';
import { useStudio } from '../../context/StudioContext';
import type { AINodeData, ChatMessage } from '../../types';

export const AINode: React.FC<NodeProps> = ({ id, data, selected }) => {
  const nodeData = data as AINodeData;
  const {
    t,
    settings,
    updateNodeData,
    deleteNode,
    duplicateNode,
    getUpstreamContexts,
    createEditorFromMessage,
    openCompareFromNode,
    openSettingsModal,
    notify,
  } = useStudio();

  const [streaming, setStreaming] = useState(false);
  const [showRefs, setShowRefs] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const threadRef = useRef<HTMLDivElement>(null);
  const autoRunHandledRef = useRef<string | undefined>(undefined);

  const providers = settings.providers;
  const currentProvider = providers[nodeData.providerId] || providers.openai || Object.values(providers)[0];
  const providerId = currentProvider?.id || 'openai';
  const availableModels = currentProvider?.models || ['gpt-4o'];
  const currentModel = nodeData.model || currentProvider?.defaultModel || availableModels[0];

  const upstreamContexts = getUpstreamContexts(id);
  const excludedSet = useMemo(() => new Set(nodeData.excludedSourceIds || []), [nodeData.excludedSourceIds]);
  const activeContexts = useMemo(
    () => upstreamContexts.filter((c) => !excludedSet.has(c.nodeId)),
    [upstreamContexts, excludedSet]
  );
  const hasVisionContext = activeContexts.some((c) => Boolean(c.imageDataUrl));

  useEffect(() => {
    if (threadRef.current) {
      threadRef.current.scrollTop = threadRef.current.scrollHeight;
    }
  }, [nodeData.messages?.length, streaming]);

  const toggleSourceInclusion = (sourceNodeId: string) => {
    const next = new Set(excludedSet);
    if (next.has(sourceNodeId)) next.delete(sourceNodeId);
    else next.add(sourceNodeId);
    updateNodeData(id, { excludedSourceIds: Array.from(next) });
  };

  const runPrompt = async (explicitPrompt?: string) => {
    const promptText = (explicitPrompt ?? nodeData.prompt ?? '').trim();
    if (!promptText || streaming) return;

    const userMsg: ChatMessage = {
      id: `msg_u_${Date.now()}`,
      role: 'user',
      content: promptText,
      createdAt: new Date().toISOString(),
    };
    const assistantId = `msg_a_${Date.now() + 1}`;
    const assistantPlaceholder: ChatMessage = {
      id: assistantId,
      role: 'assistant',
      content: '',
      providerId,
      model: currentModel,
      createdAt: new Date().toISOString(),
    };

    const prevMessages = Array.isArray(nodeData.messages) ? nodeData.messages : [];
    const nextMessages = [...prevMessages, userMsg, assistantPlaceholder];

    updateNodeData(id, {
      prompt: explicitPrompt ? nodeData.prompt : '',
      autoRunPrompt: undefined,
      messages: nextMessages,
    });

    const controller = new AbortController();
    abortRef.current = controller;
    setStreaming(true);

    let accumulated = '';
    try {
      await streamAiChat(
        {
          providerId,
          model: currentModel,
          prompt: promptText,
          history: prevMessages.slice(-8).map((m) => ({ role: m.role, content: m.content })),
          contexts: activeContexts.map((c) => ({
            title: c.title,
            type: c.type,
            content: c.content,
            url: c.url,
            imageDataUrl: c.imageDataUrl,
          })),
          systemInstruction: nodeData.systemInstruction,
        },
        {
          signal: controller.signal,
          onDelta: (delta) => {
            accumulated += delta;
            updateNodeData(id, {
              messages: [
                ...prevMessages,
                userMsg,
                { ...assistantPlaceholder, content: accumulated },
              ],
            });
          },
          onDone: (meta) => {
            updateNodeData(id, {
              messages: [
                ...prevMessages,
                userMsg,
                { ...assistantPlaceholder, content: accumulated, isDemo: Boolean(meta.demo) },
              ],
            });
          },
          onError: (errMsg) => {
            const errContent = accumulated
              ? `${accumulated}\n\n> ⚠️ ${errMsg}`
              : `> ⚠️ ${errMsg}`;
            updateNodeData(id, {
              messages: [
                ...prevMessages,
                userMsg,
                { ...assistantPlaceholder, content: errContent },
              ],
            });
            notify(errMsg, 'error');
          },
        }
      );
    } catch (err) {
      if ((err as Error).name !== 'AbortError') {
        notify(err instanceof Error ? err.message : '生成中断', 'error');
      }
    } finally {
      setStreaming(false);
      abortRef.current = null;
    }
  };

  // Support auto-running when spawned by Side-by-Side Compare
  useEffect(() => {
    if (nodeData.autoRunPrompt && autoRunHandledRef.current !== nodeData.autoRunPrompt) {
      autoRunHandledRef.current = nodeData.autoRunPrompt;
      void runPrompt(nodeData.autoRunPrompt);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [nodeData.autoRunPrompt]);

  const handleStop = () => {
    abortRef.current?.abort();
    setStreaming(false);
  };

  const handleInsertReference = (title: string) => {
    const cur = nodeData.prompt || '';
    const cleaned = cur.endsWith('{{') ? cur.slice(0, -2) : cur;
    updateNodeData(id, { prompt: `${cleaned}{{${title}}} ` });
    setShowRefs(false);
  };

  const handleCopy = (msgId: string, content: string) => {
    void navigator.clipboard.writeText(content);
    setCopiedId(msgId);
    setTimeout(() => setCopiedId(null), 1500);
  };

  const isKeyReady = Boolean(currentProvider?.hasApiKey || currentProvider?.isLocal);

  return (
    <div className={`studio-node ${selected ? 'selected' : ''} ${nodeData.collapsed ? 'collapsed' : ''}`}>
      <NodeResizer isVisible={selected && !nodeData.collapsed} minWidth={340} minHeight={260} />
      <Handle type="target" position={Position.Left} />
      <Handle type="source" position={Position.Right} />

      <div className="node-header">
        <div className="node-header-left">
          <span className="node-badge ai">
            <Sparkles size={13} />
          </span>
          <input
            className="node-title-input nodrag"
            value={nodeData.title || ''}
            placeholder={t('aiNode')}
            onChange={(e) => updateNodeData(id, { title: e.target.value })}
          />
        </div>
        <div className="node-header-actions nodrag">
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            style={{ height: 24, padding: '0 7px' }}
            title={t('compareModels')}
            onClick={() => openCompareFromNode(id)}
          >
            <Columns2 size={12} />
            <span>{t('splitCompare')}</span>
          </button>
          <button
            type="button"
            className="btn btn-ghost btn-sm btn-icon"
            title={t('duplicate')}
            onClick={() => duplicateNode(id)}
          >
            <Copy size={13} />
          </button>
          <button
            type="button"
            className="btn btn-ghost btn-sm btn-icon"
            onClick={() => updateNodeData(id, { collapsed: !nodeData.collapsed })}
          >
            {nodeData.collapsed ? <ChevronDown size={13} /> : <ChevronUp size={13} />}
          </button>
          <button
            type="button"
            className="btn btn-danger-ghost btn-sm btn-icon"
            title={t('delete')}
            onClick={() => deleteNode(id)}
          >
            <Trash2 size={13} />
          </button>
        </div>
      </div>

      {!nodeData.collapsed && (
        <div className="node-body">
          {/* Provider & Model selector bar */}
          <div className="ai-model-bar nodrag">
            <div className="model-select-group">
              <select
                className="select-field provider-picker"
                value={providerId}
                onChange={(e) => {
                  const nextProv = providers[e.target.value];
                  updateNodeData(id, {
                    providerId: e.target.value,
                    model: nextProv?.defaultModel || nextProv?.models?.[0] || '',
                  });
                }}
              >
                {Object.values(providers).map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>

              <select
                className="select-field model-picker"
                value={availableModels.includes(currentModel) ? currentModel : '__custom__'}
                onChange={(e) => {
                  if (e.target.value !== '__custom__') {
                    updateNodeData(id, { model: e.target.value });
                  }
                }}
              >
                {availableModels.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
                {!availableModels.includes(currentModel) && (
                  <option value="__custom__">{currentModel}</option>
                )}
              </select>
            </div>

            <button
              type="button"
              className="btn btn-ghost btn-sm"
              style={{ height: 26, padding: '0 7px' }}
              title={t('settings')}
              onClick={() => openSettingsModal(providerId)}
            >
              <span className={`status-indicator ${isKeyReady ? 'ready' : ''}`} />
              <Settings2 size={12} />
            </button>
          </div>

          {/* Smart Context chips */}
          <div className="context-chips-bar nodrag">
            {upstreamContexts.length > 0 ? (
              <>
                {upstreamContexts.map((ctx) => {
                  const isExcluded = excludedSet.has(ctx.nodeId);
                  return (
                    <button
                      key={ctx.nodeId}
                      type="button"
                      className={`context-chip ${isExcluded ? 'excluded' : ''}`}
                      title={isExcluded ? '点击重新包含此上下文' : '点击临时排除此上下文'}
                      onClick={() => toggleSourceInclusion(ctx.nodeId)}
                    >
                      <span>{ctx.title}</span>
                    </button>
                  );
                })}
                {hasVisionContext && (
                  <span className="context-chip vision">
                    <ImageIcon size={11} />
                    <span>{t('visionAttached')}</span>
                  </span>
                )}
              </>
            ) : (
              <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>{t('noContextHint')}</span>
            )}
          </div>

          {/* Conversation thread */}
          <div ref={threadRef} className="ai-thread nodrag nowheel">
            {!nodeData.messages || nodeData.messages.length === 0 ? (
              <div className="ai-empty-state">
                <Sparkles size={16} />
                <span>
                  {currentProvider?.name} · {currentModel}
                </span>
              </div>
            ) : (
              nodeData.messages.map((msg) => (
                <div key={msg.id} className={`chat-bubble ${msg.role}`}>
                  {msg.role === 'assistant' && (
                    <div className="chat-bubble-meta">
                      <span>
                        {msg.model || currentModel}
                        {msg.isDemo ? ` · ${t('demoBadge')}` : ''}
                      </span>
                      <div className="chat-bubble-actions">
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          style={{ height: 22, padding: '0 6px' }}
                          onClick={() => handleCopy(msg.id, msg.content)}
                        >
                          {copiedId === msg.id ? <Check size={11} /> : <Copy size={11} />}
                          <span>{copiedId === msg.id ? t('copied') : t('copy')}</span>
                        </button>
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          style={{ height: 22, padding: '0 6px' }}
                          onClick={() =>
                            createEditorFromMessage(
                              id,
                              `${nodeData.title || 'AI'} · 文稿`,
                              msg.content
                            )
                          }
                        >
                          <PenLine size={11} />
                          <span>{t('toEditor')}</span>
                        </button>
                      </div>
                    </div>
                  )}
                  {msg.role === 'assistant' ? (
                    <div className="md-body">
                      <ReactMarkdown remarkPlugins={[remarkGfm]}>
                        {msg.content || (streaming ? '▍' : '')}
                      </ReactMarkdown>
                    </div>
                  ) : (
                    msg.content
                  )}
                </div>
              ))
            )}
          </div>

          {/* Prompt composer */}
          <div className="ai-composer nodrag">
            {showRefs && upstreamContexts.length > 0 && (
              <div className="ref-popover">
                {upstreamContexts.map((ctx) => (
                  <button
                    key={ctx.nodeId}
                    type="button"
                    className="ref-popover-item"
                    onClick={() => handleInsertReference(ctx.title)}
                  >
                    <span>{`{{${ctx.title}}}`}</span>
                    <span style={{ fontSize: 10.5, color: 'var(--text-muted)' }}>{ctx.type}</span>
                  </button>
                ))}
              </div>
            )}

            <textarea
              className="nowheel"
              value={nodeData.prompt || ''}
              placeholder={t('promptPlaceholder')}
              onChange={(e) => {
                const val = e.target.value;
                updateNodeData(id, { prompt: val });
                if (val.endsWith('{{') && upstreamContexts.length > 0) {
                  setShowRefs(true);
                } else if (!val.includes('{{')) {
                  setShowRefs(false);
                }
              }}
              onKeyDown={(e) => {
                if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
                  e.preventDefault();
                  void runPrompt();
                } else if (e.key === 'Escape') {
                  setShowRefs(false);
                }
              }}
            />
            <div className="ai-composer-bar">
              <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  disabled={upstreamContexts.length === 0}
                  onClick={() => setShowRefs((v) => !v)}
                >
                  <AtSign size={12} />
                  <span>{t('insertRef')}</span>
                </button>
                {nodeData.messages && nodeData.messages.length > 0 && (
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    title={t('clearChat')}
                    onClick={() => updateNodeData(id, { messages: [] })}
                  >
                    <Eraser size={12} />
                  </button>
                )}
              </div>

              {streaming ? (
                <button type="button" className="btn btn-sm" onClick={handleStop}>
                  <Square size={11} />
                  <span>{t('stop')}</span>
                </button>
              ) : (
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  disabled={!(nodeData.prompt || '').trim()}
                  onClick={() => void runPrompt()}
                >
                  <Send size={12} />
                  <span>{t('send')}</span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
