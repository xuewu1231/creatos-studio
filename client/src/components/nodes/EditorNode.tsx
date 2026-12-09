import React, { useRef, useState } from 'react';
import { Handle, NodeResizer, Position, type NodeProps } from '@xyflow/react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import {
  Archive,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Download,
  Loader2,
  PenLine,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { streamInlineEdit } from '../../api';
import { useStudio } from '../../context/StudioContext';
import type { EditorNodeData } from '../../types';

type EditAction = 'rewrite' | 'expand' | 'shorten' | 'polish' | 'translate' | 'custom';

export const EditorNode: React.FC<NodeProps> = ({ id, data, selected }) => {
  const nodeData = data as EditorNodeData;
  const { t, settings, updateNodeData, deleteNode, duplicateNode, saveEditorToOutputs, notify } =
    useStudio();

  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const [customInstruction, setCustomInstruction] = useState('');
  const [editing, setEditing] = useState(false);
  const [diffState, setDiffState] = useState<{
    original: string;
    refined: string;
    start: number;
    end: number;
  } | null>(null);

  const providers = settings.providers;
  const providerId = nodeData.providerId || 'openai';
  const currentProvider = providers[providerId] || providers.openai || Object.values(providers)[0];
  const currentModel = nodeData.model || currentProvider?.defaultModel || 'gpt-4o';
  const mode = nodeData.mode || 'write';

  const runInlineAi = async (action: EditAction) => {
    const fullContent = nodeData.content || '';
    if (!fullContent.trim() || editing) return;

    const el = textareaRef.current;
    let start = 0;
    let end = fullContent.length;
    if (el && el.selectionStart !== el.selectionEnd) {
      start = el.selectionStart;
      end = el.selectionEnd;
    }

    const targetSlice = fullContent.slice(start, end);
    setDiffState({ original: targetSlice, refined: '', start, end });
    setEditing(true);

    let acc = '';
    try {
      await streamInlineEdit(
        {
          providerId,
          model: currentModel,
          text: targetSlice,
          action,
          customInstruction: action === 'custom' ? customInstruction : undefined,
        },
        {
          onDelta: (delta) => {
            acc += delta;
            setDiffState((prev) => (prev ? { ...prev, refined: acc } : null));
          },
          onError: (errMsg) => {
            notify(errMsg, 'error');
            setDiffState(null);
          },
        }
      );
    } finally {
      setEditing(false);
    }
  };

  const applyDiff = () => {
    if (!diffState) return;
    const full = nodeData.content || '';
    const next = `${full.slice(0, diffState.start)}${diffState.refined}${full.slice(diffState.end)}`;
    updateNodeData(id, { content: next });
    setDiffState(null);
    setCustomInstruction('');
    notify('已应用 AI 改写', 'success');
  };

  const handleDownloadMd = () => {
    const blob = new Blob([nodeData.content || ''], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${(nodeData.title || 'draft').replace(/[^\w\u4e00-\u9fa5-]+/g, '_')}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className={`studio-node ${selected ? 'selected' : ''} ${nodeData.collapsed ? 'collapsed' : ''}`}>
      <NodeResizer isVisible={selected && !nodeData.collapsed} minWidth={340} minHeight={260} />
      <Handle type="target" position={Position.Left} />
      <Handle type="source" position={Position.Right} />

      <div className="node-header">
        <div className="node-header-left">
          <span className="node-badge editor">
            <PenLine size={13} />
          </span>
          <input
            className="node-title-input nodrag"
            value={nodeData.title || ''}
            placeholder={t('editorNode')}
            onChange={(e) => updateNodeData(id, { title: e.target.value })}
          />
        </div>
        <div className="node-header-actions nodrag">
          <button
            type="button"
            className="btn btn-ghost btn-sm btn-icon"
            title={t('saveToOutputs')}
            onClick={() => void saveEditorToOutputs(nodeData.title || 'Draft', nodeData.content || '')}
          >
            <Archive size={13} />
          </button>
          <button
            type="button"
            className="btn btn-ghost btn-sm btn-icon"
            title={t('downloadMd')}
            onClick={handleDownloadMd}
          >
            <Download size={13} />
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
        <>
          <div className="node-body">
            {/* Mode toggle + inline AI model selector */}
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
              <div className="browser-mode-toggle nodrag">
                <button
                  type="button"
                  className={`browser-mode-btn ${mode === 'write' ? 'active' : ''}`}
                  onClick={() => updateNodeData(id, { mode: 'write' })}
                >
                  {t('writeMode')}
                </button>
                <button
                  type="button"
                  className={`browser-mode-btn ${mode === 'preview' ? 'active' : ''}`}
                  onClick={() => updateNodeData(id, { mode: 'preview' })}
                >
                  {t('previewMode')}
                </button>
              </div>

              <select
                className="select-field nodrag"
                style={{ height: 24, fontSize: 11.5 }}
                value={providerId}
                onChange={(e) => {
                  const p = providers[e.target.value];
                  updateNodeData(id, {
                    providerId: e.target.value,
                    model: p?.defaultModel || p?.models?.[0] || '',
                  });
                }}
              >
                {Object.values(providers).map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>

            {/* Inline AI Editing Toolbar */}
            <div className="inline-ai-panel nodrag">
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
                <span style={{ fontSize: 11, fontWeight: 600, color: 'var(--text-secondary)', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                  {editing ? <Loader2 size={11} className="spin" /> : <Sparkles size={11} />}
                  {t('inlineAiTitle')}
                </span>
              </div>
              <div className="inline-action-row">
                {(
                  [
                    ['rewrite', t('actionRewrite')],
                    ['expand', t('actionExpand')],
                    ['shorten', t('actionShorten')],
                    ['polish', t('actionPolish')],
                    ['translate', t('actionTranslate')],
                  ] as Array<[EditAction, string]>
                ).map(([act, label]) => (
                  <button
                    key={act}
                    type="button"
                    className="btn btn-sm"
                    style={{ height: 23, padding: '0 7px', fontSize: 11 }}
                    disabled={editing || !(nodeData.content || '').trim()}
                    onClick={() => void runInlineAi(act)}
                  >
                    {label}
                  </button>
                ))}
              </div>

              <div style={{ display: 'flex', gap: 5 }}>
                <input
                  className="field-input"
                  style={{ height: 26, fontSize: 11.5 }}
                  value={customInstruction}
                  onChange={(e) => setCustomInstruction(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && customInstruction.trim()) {
                      void runInlineAi('custom');
                    }
                  }}
                  placeholder={t('customEditPlaceholder')}
                />
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  style={{ height: 26 }}
                  disabled={editing || !customInstruction.trim() || !(nodeData.content || '').trim()}
                  onClick={() => void runInlineAi('custom')}
                >
                  {t('run')}
                </button>
              </div>
            </div>

            {/* Original vs Refined Diff Preview */}
            {diffState && (
              <div className="diff-preview nodrag nowheel">
                <div className="diff-block-label">{t('originalLabel')}</div>
                <div className="diff-original">{diffState.original}</div>
                <div className="diff-block-label" style={{ marginTop: 4 }}>
                  {t('refinedLabel')}
                </div>
                <div className="diff-refined">{diffState.refined || '…'}</div>
                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 6, marginTop: 4 }}>
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => setDiffState(null)}
                  >
                    <X size={12} />
                    <span>{t('discardEdit')}</span>
                  </button>
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    disabled={editing || !diffState.refined}
                    onClick={applyDiff}
                  >
                    <Check size={12} />
                    <span>{t('applyEdit')}</span>
                  </button>
                </div>
              </div>
            )}

            {mode === 'preview' ? (
              <div className="reader-surface nodrag nowheel">
                <div className="md-body">
                  <ReactMarkdown remarkPlugins={[remarkGfm]}>
                    {nodeData.content || '*Empty*'}
                  </ReactMarkdown>
                </div>
              </div>
            ) : (
              <textarea
                ref={textareaRef}
                className="node-textarea nodrag nowheel"
                value={nodeData.content || ''}
                onChange={(e) => updateNodeData(id, { content: e.target.value })}
                placeholder={t('editorPlaceholder')}
              />
            )}
          </div>

          <div className="node-footer">
            <span>
              {(nodeData.content || '').length.toLocaleString()} {t('chars')}
            </span>
            <span>{t('inlineHint')}</span>
          </div>
        </>
      )}
    </div>
  );
};
