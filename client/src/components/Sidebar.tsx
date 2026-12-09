import React, { useMemo, useState } from 'react';
import {
  Archive,
  BookOpen,
  Copy,
  FilePlus2,
  FolderKanban,
  LayoutTemplate,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import type { I18nKey } from '../i18n';
import type { FlowProject, FlowTemplate, Locale, SavedOutput, SavedSource } from '../types';

type SidebarTab = 'flows' | 'sources' | 'outputs' | 'templates';

interface SidebarProps {
  open: boolean;
  locale: Locale;
  t: (key: I18nKey) => string;
  flows: FlowProject[];
  activeFlowId: string;
  onSelectFlow: (id: string) => void;
  onCreateFlow: () => void;
  onDuplicateFlow: (id: string) => void;
  onDeleteFlow: (id: string) => void;
  sources: SavedSource[];
  onInsertSource: (src: SavedSource) => void;
  onDeleteSource: (id: string) => void;
  outputs: SavedOutput[];
  onInsertOutput: (out: SavedOutput) => void;
  onDeleteOutput: (id: string) => void;
  templates: FlowTemplate[];
  onApplyTemplate: (tpl: FlowTemplate) => void;
  onDeleteTemplate: (id: string) => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  open,
  locale,
  t,
  flows,
  activeFlowId,
  onSelectFlow,
  onCreateFlow,
  onDuplicateFlow,
  onDeleteFlow,
  sources,
  onInsertSource,
  onDeleteSource,
  outputs,
  onInsertOutput,
  onDeleteOutput,
  templates,
  onApplyTemplate,
  onDeleteTemplate,
}) => {
  const [tab, setTab] = useState<SidebarTab>('flows');
  const [query, setQuery] = useState('');

  const q = query.trim().toLowerCase();

  const filteredFlows = useMemo(
    () => flows.filter((f) => !q || f.name.toLowerCase().includes(q)),
    [flows, q]
  );

  const filteredSources = useMemo(
    () =>
      sources.filter(
        (s) =>
          !q ||
          s.title.toLowerCase().includes(q) ||
          (s.content || '').toLowerCase().includes(q)
      ),
    [sources, q]
  );

  const filteredOutputs = useMemo(
    () =>
      outputs.filter(
        (o) =>
          !q ||
          o.title.toLowerCase().includes(q) ||
          (o.content || '').toLowerCase().includes(q)
      ),
    [outputs, q]
  );

  const filteredTemplates = useMemo(
    () =>
      templates.filter((tpl) => {
        if (!q) return true;
        return (
          tpl.name.toLowerCase().includes(q) ||
          (tpl.nameEn || '').toLowerCase().includes(q) ||
          tpl.description.toLowerCase().includes(q)
        );
      }),
    [templates, q]
  );

  return (
    <aside className={`studio-sidebar ${open ? '' : 'collapsed'}`}>
      <nav className="sidebar-tabs" aria-label="Workspace sections">
        <button
          type="button"
          className={`sidebar-tab ${tab === 'flows' ? 'active' : ''}`}
          onClick={() => setTab('flows')}
        >
          <FolderKanban size={15} />
          <span>{t('flows')}</span>
        </button>
        <button
          type="button"
          className={`sidebar-tab ${tab === 'sources' ? 'active' : ''}`}
          onClick={() => setTab('sources')}
        >
          <BookOpen size={15} />
          <span>{t('sources')}</span>
        </button>
        <button
          type="button"
          className={`sidebar-tab ${tab === 'outputs' ? 'active' : ''}`}
          onClick={() => setTab('outputs')}
        >
          <Archive size={15} />
          <span>{t('outputs')}</span>
        </button>
        <button
          type="button"
          className={`sidebar-tab ${tab === 'templates' ? 'active' : ''}`}
          onClick={() => setTab('templates')}
        >
          <LayoutTemplate size={15} />
          <span>{t('templates')}</span>
        </button>
      </nav>

      <div className="sidebar-toolbar">
        <div className="search-box">
          <Search size={13} style={{ color: 'var(--text-muted)', flexShrink: 0 }} />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t('searchPlaceholder')}
          />
        </div>
        {tab === 'flows' && (
          <button
            type="button"
            id="btn-new-flow"
            className="btn btn-primary btn-sm btn-icon"
            style={{ width: 30, height: 30 }}
            title={t('newFlow')}
            onClick={onCreateFlow}
          >
            <Plus size={14} />
          </button>
        )}
      </div>

      <div className="sidebar-list">
        {tab === 'flows' &&
          filteredFlows.map((flow) => (
            <div
              key={flow.id}
              className={`sidebar-item ${flow.id === activeFlowId ? 'active' : ''}`}
              onClick={() => onSelectFlow(flow.id)}
            >
              <div className="sidebar-item-header">
                <span className="sidebar-item-title">{flow.name}</span>
                <div style={{ display: 'flex', gap: 2 }} onClick={(e) => e.stopPropagation()}>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm btn-icon"
                    style={{ width: 22, height: 22 }}
                    title={t('duplicate')}
                    onClick={() => onDuplicateFlow(flow.id)}
                  >
                    <Copy size={11} />
                  </button>
                  {flows.length > 1 && (
                    <button
                      type="button"
                      className="btn btn-danger-ghost btn-sm btn-icon"
                      style={{ width: 22, height: 22 }}
                      title={t('delete')}
                      onClick={() => onDeleteFlow(flow.id)}
                    >
                      <Trash2 size={11} />
                    </button>
                  )}
                </div>
              </div>
              <div className="sidebar-item-meta">
                <span>
                  {flow.nodes.length} nodes · {flow.edges.length} links
                </span>
                <span>{new Date(flow.updatedAt).toLocaleDateString()}</span>
              </div>
            </div>
          ))}

        {tab === 'sources' &&
          (filteredSources.length === 0 ? (
            <div className="sidebar-empty">{t('emptySources')}</div>
          ) : (
            filteredSources.map((src) => (
              <div key={src.id} className="sidebar-item">
                <div className="sidebar-item-header">
                  <span className="sidebar-item-title">{src.title}</span>
                  <span className="tag neutral">{src.sourceType}</span>
                </div>
                <div className="sidebar-item-preview">{src.content || src.url || src.fileName}</div>
                <div className="sidebar-item-actions">
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => onInsertSource(src)}
                  >
                    <FilePlus2 size={11} />
                    <span>{t('insertToCanvas')}</span>
                  </button>
                  <button
                    type="button"
                    className="btn btn-danger-ghost btn-sm btn-icon"
                    onClick={() => onDeleteSource(src.id)}
                  >
                    <Trash2 size={11} />
                  </button>
                </div>
              </div>
            ))
          ))}

        {tab === 'outputs' &&
          (filteredOutputs.length === 0 ? (
            <div className="sidebar-empty">{t('emptyOutputs')}</div>
          ) : (
            filteredOutputs.map((out) => (
              <div key={out.id} className="sidebar-item">
                <div className="sidebar-item-header">
                  <span className="sidebar-item-title">{out.title}</span>
                </div>
                <div className="sidebar-item-preview">{out.content}</div>
                <div className="sidebar-item-actions">
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => onInsertOutput(out)}
                  >
                    <FilePlus2 size={11} />
                    <span>{t('insertToCanvas')}</span>
                  </button>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() => void navigator.clipboard.writeText(out.content)}
                  >
                    <Copy size={11} />
                    <span>{t('copy')}</span>
                  </button>
                  <button
                    type="button"
                    className="btn btn-danger-ghost btn-sm btn-icon"
                    onClick={() => onDeleteOutput(out.id)}
                  >
                    <Trash2 size={11} />
                  </button>
                </div>
              </div>
            ))
          ))}

        {tab === 'templates' &&
          filteredTemplates.map((tpl) => (
            <div key={tpl.id} className="sidebar-item">
              <div className="sidebar-item-header">
                <span className="sidebar-item-title">
                  {locale === 'en' && tpl.nameEn ? tpl.nameEn : tpl.name}
                </span>
                {tpl.builtIn && <span className="tag neutral">Preset</span>}
              </div>
              <div className="sidebar-item-preview">
                {locale === 'en' && tpl.descriptionEn ? tpl.descriptionEn : tpl.description}
              </div>
              <div className="sidebar-item-actions">
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={() => onApplyTemplate(tpl)}
                >
                  <Plus size={11} />
                  <span>{t('applyTemplate')}</span>
                </button>
                {!tpl.builtIn && (
                  <button
                    type="button"
                    className="btn btn-danger-ghost btn-sm btn-icon"
                    onClick={() => onDeleteTemplate(tpl.id)}
                  >
                    <Trash2 size={11} />
                  </button>
                )}
              </div>
            </div>
          ))}
      </div>
    </aside>
  );
};
