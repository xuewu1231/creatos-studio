import React, { useRef, useState } from 'react';
import { Handle, NodeResizer, Position, type NodeProps } from '@xyflow/react';
import {
  BookmarkPlus,
  ChevronDown,
  ChevronUp,
  Copy,
  FileText,
  FileUp,
  Globe,
  Image as ImageIcon,
  Loader2,
  Trash2,
  Video,
} from 'lucide-react';
import { api } from '../../api';
import { useStudio } from '../../context/StudioContext';
import type { ContentNodeData, ContentSourceType } from '../../types';

export const ContentNode: React.FC<NodeProps> = ({ id, data, selected }) => {
  const nodeData = data as ContentNodeData;
  const { t, updateNodeData, deleteNode, duplicateNode, saveNodeToSources, notify } = useStudio();

  const [urlInput, setUrlInput] = useState(nodeData.url || '');
  const [loading, setLoading] = useState(false);
  const [dragging, setDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const textFileInputRef = useRef<HTMLInputElement>(null);

  const sourceType: ContentSourceType = nodeData.sourceType || 'text';

  const handleExtractUrl = async () => {
    const trimmed = urlInput.trim();
    if (!trimmed) return;
    setLoading(true);
    try {
      if (sourceType === 'youtube') {
        const res = await api.extractYouTube(trimmed);
        updateNodeData(id, {
          title: res.title || nodeData.title,
          url: res.url,
          content: res.content,
          thumbnailUrl: res.thumbnailUrl,
          author: res.author,
          updatedAt: new Date().toISOString(),
        });
        notify(res.transcriptAvailable ? '已提取 YouTube 字幕' : res.note || '已提取视频信息', 'success');
      } else {
        const res = await api.extractUrl(trimmed);
        updateNodeData(id, {
          title: res.title || nodeData.title,
          url: res.url,
          content: res.content,
          updatedAt: new Date().toISOString(),
        });
        notify('网页正文提取完成', 'success');
      }
    } catch (err) {
      notify(err instanceof Error ? err.message : '提取失败', 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleFileSelected = async (file: File) => {
    if (!file) return;
    if (file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf')) {
      setLoading(true);
      try {
        const res = await api.extractPdf(file);
        updateNodeData(id, {
          sourceType: 'pdf',
          title: res.title || file.name,
          fileName: res.filename,
          pageCount: res.pages,
          content: res.content,
          updatedAt: new Date().toISOString(),
        });
        notify(`已解析 PDF（${res.pages} 页，${res.charCount} 字）`, 'success');
      } catch (err) {
        notify(err instanceof Error ? err.message : 'PDF 解析失败', 'error');
      } finally {
        setLoading(false);
      }
      return;
    }

    if (file.type.startsWith('image/')) {
      const reader = new FileReader();
      reader.onload = () => {
        const dataUrl = String(reader.result || '');
        updateNodeData(id, {
          sourceType: 'image',
          title: nodeData.title === '内容节点' || nodeData.title === '研究资料' ? file.name : nodeData.title,
          fileName: file.name,
          imageDataUrl: dataUrl,
          updatedAt: new Date().toISOString(),
        });
        notify('图片已导入，连接至支持视觉的 AI 节点即可识别', 'success');
      };
      reader.readAsDataURL(file);
      return;
    }

    // Text / Markdown / JSON
    const text = await file.text();
    updateNodeData(id, {
      title: file.name.replace(/\.(md|txt|json)$/i, ''),
      fileName: file.name,
      content: text.slice(0, 80000),
      updatedAt: new Date().toISOString(),
    });
    notify(`已导入 ${file.name}`, 'success');
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) void handleFileSelected(file);
  };

  const handlePasteImage = (e: React.ClipboardEvent) => {
    const item = Array.from(e.clipboardData.items).find((i) => i.type.startsWith('image/'));
    if (item) {
      const file = item.getAsFile();
      if (file) void handleFileSelected(file);
    }
  };

  const tabs: Array<{ id: ContentSourceType; label: string; icon: React.ReactNode }> = [
    { id: 'text', label: t('tabText'), icon: <FileText size={12} /> },
    { id: 'pdf', label: t('tabPdf'), icon: <FileUp size={12} /> },
    { id: 'youtube', label: t('tabYoutube'), icon: <Video size={12} /> },
    { id: 'web', label: t('tabWeb'), icon: <Globe size={12} /> },
    { id: 'image', label: t('tabImage'), icon: <ImageIcon size={12} /> },
  ];

  return (
    <div
      className={`studio-node ${selected ? 'selected' : ''} ${nodeData.collapsed ? 'collapsed' : ''}`}
      onPaste={handlePasteImage}
    >
      <NodeResizer isVisible={selected && !nodeData.collapsed} minWidth={300} minHeight={220} />
      <Handle type="target" position={Position.Left} />
      <Handle type="source" position={Position.Right} />

      <div className="node-header">
        <div className="node-header-left">
          <span className="node-badge content">
            {sourceType === 'youtube' ? (
              <Video size={13} />
            ) : sourceType === 'image' ? (
              <ImageIcon size={13} />
            ) : sourceType === 'web' ? (
              <Globe size={13} />
            ) : (
              <FileText size={13} />
            )}
          </span>
          <input
            className="node-title-input nodrag"
            value={nodeData.title || ''}
            placeholder={t('contentNode')}
            onChange={(e) => updateNodeData(id, { title: e.target.value })}
          />
        </div>
        <div className="node-header-actions nodrag">
          <button
            type="button"
            className="btn btn-ghost btn-sm btn-icon"
            title={t('saveToSources')}
            onClick={() => void saveNodeToSources(nodeData)}
          >
            <BookmarkPlus size={13} />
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
            <div className="source-tabs nodrag">
              {tabs.map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  className={`source-tab ${sourceType === tab.id ? 'active' : ''}`}
                  onClick={() => updateNodeData(id, { sourceType: tab.id })}
                >
                  {tab.icon}
                  <span>{tab.label}</span>
                </button>
              ))}
            </div>

            {(sourceType === 'web' || sourceType === 'youtube') && (
              <div className="inline-fetch-row nodrag">
                <input
                  className="field-input"
                  value={urlInput}
                  onChange={(e) => setUrlInput(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && void handleExtractUrl()}
                  placeholder={
                    sourceType === 'youtube' ? t('fetchYoutubePlaceholder') : t('fetchUrlPlaceholder')
                  }
                />
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  disabled={loading || !urlInput.trim()}
                  onClick={() => void handleExtractUrl()}
                >
                  {loading ? <Loader2 size={12} className="spin" /> : t('extractBtn')}
                </button>
              </div>
            )}

            {sourceType === 'pdf' && (
              <div
                className={`dropzone nodrag ${dragging ? 'dragging' : ''}`}
                onClick={() => fileInputRef.current?.click()}
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragging(true);
                }}
                onDragLeave={() => setDragging(false)}
                onDrop={handleDrop}
              >
                {loading ? <Loader2 size={16} className="spin" /> : <FileUp size={16} />}
                <span>
                  {nodeData.fileName
                    ? `${nodeData.fileName} · ${nodeData.pageCount || 1} ${t('pages')}`
                    : t('uploadPdf')}
                </span>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".pdf,application/pdf"
                  style={{ display: 'none' }}
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) void handleFileSelected(f);
                  }}
                />
              </div>
            )}

            {sourceType === 'image' && (
              <>
                {nodeData.imageDataUrl ? (
                  <div className="media-preview-box nodrag">
                    <img src={nodeData.imageDataUrl} alt={nodeData.title} />
                    <button
                      type="button"
                      className="btn btn-sm"
                      style={{ position: 'absolute', right: 8, bottom: 8 }}
                      onClick={() => fileInputRef.current?.click()}
                    >
                      {t('replaceImage')}
                    </button>
                  </div>
                ) : (
                  <div
                    className={`dropzone nodrag ${dragging ? 'dragging' : ''}`}
                    onClick={() => fileInputRef.current?.click()}
                    onDragOver={(e) => {
                      e.preventDefault();
                      setDragging(true);
                    }}
                    onDragLeave={() => setDragging(false)}
                    onDrop={handleDrop}
                  >
                    <ImageIcon size={16} />
                    <span>{t('uploadImage')}</span>
                  </div>
                )}
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  style={{ display: 'none' }}
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) void handleFileSelected(f);
                  }}
                />
              </>
            )}

            {sourceType === 'youtube' && nodeData.thumbnailUrl && (
              <div className="media-preview-box nodrag" style={{ maxHeight: 112 }}>
                <img src={nodeData.thumbnailUrl} alt={nodeData.title} />
              </div>
            )}

            <textarea
              className="node-textarea nodrag nowheel"
              value={nodeData.content || ''}
              onChange={(e) => updateNodeData(id, { content: e.target.value })}
              placeholder={
                sourceType === 'image'
                  ? '可选：补充图片说明、分析重点或备注，随图片一起传给多模态模型...'
                  : t('notePlaceholder')
              }
            />
          </div>

          <div className="node-footer nodrag">
            <span>
              {(nodeData.content || '').length.toLocaleString()} {t('chars')}
              {nodeData.pageCount ? ` · ${nodeData.pageCount} ${t('pages')}` : ''}
            </span>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              style={{ height: 22, padding: '0 6px' }}
              onClick={() => textFileInputRef.current?.click()}
            >
              <FileUp size={11} />
              <span>{t('uploadTextFile')}</span>
            </button>
            <input
              ref={textFileInputRef}
              type="file"
              accept=".txt,.md,.markdown,.json,.pdf,image/*"
              style={{ display: 'none' }}
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void handleFileSelected(f);
              }}
            />
          </div>
        </>
      )}
    </div>
  );
};
