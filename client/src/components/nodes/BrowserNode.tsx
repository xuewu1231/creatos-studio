import React, { useState } from 'react';
import { Handle, NodeResizer, Position, type NodeProps } from '@xyflow/react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import {
  ChevronDown,
  ChevronUp,
  Copy,
  ExternalLink,
  Globe,
  Loader2,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import { api } from '../../api';
import { useStudio } from '../../context/StudioContext';
import type { BrowserNodeData } from '../../types';

export const BrowserNode: React.FC<NodeProps> = ({ id, data, selected }) => {
  const nodeData = data as BrowserNodeData;
  const { t, updateNodeData, deleteNode, duplicateNode, notify } = useStudio();

  const [urlInput, setUrlInput] = useState(nodeData.url || '');
  const [loading, setLoading] = useState(false);
  const viewMode = nodeData.viewMode || 'reader';

  const handleFetch = async () => {
    let target = urlInput.trim();
    if (!target) return;
    if (!/^https?:\/\//i.test(target)) {
      target = `https://${target}`;
      setUrlInput(target);
    }
    setLoading(true);
    try {
      const res = await api.extractUrl(target);
      updateNodeData(id, {
        title: res.title || nodeData.title,
        url: res.url,
        description: res.description,
        content: res.content,
        fetchedAt: res.fetchedAt,
      });
      notify('网页内容已抓取，可直接连线给下游 AI 节点', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : '抓取网页失败', 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className={`studio-node ${selected ? 'selected' : ''} ${nodeData.collapsed ? 'collapsed' : ''}`}>
      <NodeResizer isVisible={selected && !nodeData.collapsed} minWidth={320} minHeight={230} />
      <Handle type="target" position={Position.Left} />
      <Handle type="source" position={Position.Right} />

      <div className="node-header">
        <div className="node-header-left">
          <span className="node-badge browser">
            <Globe size={13} />
          </span>
          <input
            className="node-title-input nodrag"
            value={nodeData.title || ''}
            placeholder={t('browserNode')}
            onChange={(e) => updateNodeData(id, { title: e.target.value })}
          />
        </div>
        <div className="node-header-actions nodrag">
          {nodeData.url && (
            <a
              href={nodeData.url}
              target="_blank"
              rel="noreferrer"
              className="btn btn-ghost btn-sm btn-icon"
              title="Open URL"
            >
              <ExternalLink size={13} />
            </a>
          )}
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
            <div className="browser-toolbar nodrag">
              <input
                className="field-input"
                value={urlInput}
                onChange={(e) => setUrlInput(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && void handleFetch()}
                placeholder={t('browserUrlPlaceholder')}
              />
              <button
                type="button"
                className="btn btn-primary btn-sm"
                disabled={loading || !urlInput.trim()}
                onClick={() => void handleFetch()}
              >
                {loading ? <Loader2 size={12} className="spin" /> : <RefreshCw size={12} />}
                <span>{t('browseBtn')}</span>
              </button>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
              <div className="browser-mode-toggle nodrag">
                <button
                  type="button"
                  className={`browser-mode-btn ${viewMode === 'reader' ? 'active' : ''}`}
                  onClick={() => updateNodeData(id, { viewMode: 'reader' })}
                >
                  {t('readerView')}
                </button>
                <button
                  type="button"
                  className={`browser-mode-btn ${viewMode === 'iframe' ? 'active' : ''}`}
                  onClick={() => updateNodeData(id, { viewMode: 'iframe' })}
                >
                  {t('iframeView')}
                </button>
              </div>
              {nodeData.url && (
                <span
                  style={{
                    fontSize: 11,
                    color: 'var(--text-muted)',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {nodeData.url}
                </span>
              )}
            </div>

            {viewMode === 'iframe' && nodeData.url ? (
              <>
                <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>{t('iframeNotice')}</div>
                <iframe
                  className="browser-iframe nodrag nowheel"
                  src={nodeData.url}
                  title={nodeData.title || 'Web Preview'}
                  sandbox="allow-scripts allow-same-origin allow-forms"
                />
              </>
            ) : (
              <div className="reader-surface nodrag nowheel">
                {nodeData.content ? (
                  <div className="md-body">
                    <ReactMarkdown remarkPlugins={[remarkGfm]}>{nodeData.content}</ReactMarkdown>
                  </div>
                ) : (
                  <div style={{ color: 'var(--text-muted)', fontSize: 12, padding: '14px 4px' }}>
                    {t('browserHint')}
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="node-footer">
            <span>
              {(nodeData.content || '').length.toLocaleString()} {t('chars')}
            </span>
            <span>{nodeData.fetchedAt ? 'Ready for AI context' : 'Waiting for URL'}</span>
          </div>
        </>
      )}
    </div>
  );
};
