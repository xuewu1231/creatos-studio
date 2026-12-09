import React, { useEffect, useState } from 'react';
import { Check, Columns2, X } from 'lucide-react';
import type { I18nKey } from '../i18n';
import type { SettingsState, StudioNode } from '../types';

interface CompareTarget {
  providerId: string;
  model: string;
  label: string;
}

interface CompareModalProps {
  open: boolean;
  t: (key: I18nKey) => string;
  settings: SettingsState;
  nodes: StudioNode[];
  initialSourceIds: string[];
  initialPrompt?: string;
  onClose: () => void;
  onRunCompare: (payload: {
    sourceNodeIds: string[];
    prompt: string;
    targets: CompareTarget[];
  }) => void;
}

export const CompareModal: React.FC<CompareModalProps> = ({
  open,
  t,
  settings,
  nodes,
  initialSourceIds,
  initialPrompt,
  onClose,
  onRunCompare,
}) => {
  const sourceCandidates = nodes.filter(
    (n) => n.type === 'contentNode' || n.type === 'browserNode' || n.type === 'editorNode'
  );

  const [selectedSourceIds, setSelectedSourceIds] = useState<string[]>([]);
  const [prompt, setPrompt] = useState('');
  const [selectedProviderIds, setSelectedProviderIds] = useState<string[]>([
    'anthropic',
    'openai',
    'gemini',
  ]);

  useEffect(() => {
    if (!open) return;
    setSelectedSourceIds(
      initialSourceIds.length > 0
        ? initialSourceIds
        : sourceCandidates.slice(0, 2).map((n) => n.id)
    );
    setPrompt(
      initialPrompt ||
        '基于上述参考资料，提炼核心结论、3 条关键洞察，并指出不同角度可能存在的分歧或风险。'
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  if (!open) return null;

  const toggleSource = (id: string) => {
    setSelectedSourceIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const toggleProvider = (pid: string) => {
    setSelectedProviderIds((prev) => {
      if (prev.includes(pid)) {
        return prev.length <= 1 ? prev : prev.filter((x) => x !== pid);
      }
      if (prev.length >= 4) return prev;
      return [...prev, pid];
    });
  };

  const handleSubmit = () => {
    if (!prompt.trim() || selectedProviderIds.length === 0) return;
    const targets: CompareTarget[] = selectedProviderIds.map((pid) => {
      const cfg = settings.providers[pid];
      return {
        providerId: pid,
        model: cfg?.defaultModel || cfg?.models?.[0] || 'gpt-4o',
        label: cfg?.name || pid,
      };
    });
    onRunCompare({
      sourceNodeIds: selectedSourceIds,
      prompt: prompt.trim(),
      targets,
    });
    onClose();
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        id="modal-compare"
        className="modal-card compact"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
      >
        <div className="modal-header">
          <div>
            <h2>{t('compareTitle')}</h2>
            <p>{t('compareDesc')}</p>
          </div>
          <button type="button" className="btn btn-ghost btn-icon" onClick={onClose}>
            <X size={16} />
          </button>
        </div>

        <div className="modal-body compare-body">
          <div className="form-group">
            <label className="form-label">{t('compareSelectSources')}</label>
            {sourceCandidates.length === 0 ? (
              <span className="form-hint">当前画布暂无资料节点，将直接并行提问。</span>
            ) : (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                {sourceCandidates.map((n) => {
                  const active = selectedSourceIds.includes(n.id);
                  const title = String((n.data as { title?: string }).title || n.id);
                  return (
                    <button
                      key={n.id}
                      type="button"
                      className={`btn btn-sm ${active ? 'btn-primary' : ''}`}
                      onClick={() => toggleSource(n.id)}
                    >
                      {active && <Check size={11} />}
                      <span>{title}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <div className="form-group">
            <label className="form-label">{t('compareSelectModels')}</label>
            <div className="compare-grid">
              {Object.values(settings.providers).map((p) => {
                const isSelected = selectedProviderIds.includes(p.id);
                return (
                  <button
                    key={p.id}
                    type="button"
                    className={`compare-option ${isSelected ? 'selected' : ''}`}
                    onClick={() => toggleProvider(p.id)}
                  >
                    <div style={{ textAlign: 'left', minWidth: 0 }}>
                      <div style={{ fontWeight: 600, fontSize: 12.5 }}>{p.name}</div>
                      <div
                        style={{
                          fontSize: 11,
                          color: 'var(--text-muted)',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {p.defaultModel}
                      </div>
                    </div>
                    <span
                      className={`tag ${p.hasApiKey || p.isLocal ? 'ok' : 'neutral'}`}
                      style={{ flexShrink: 0 }}
                    >
                      {p.isLocal ? 'Local' : p.hasApiKey ? 'Key' : 'Demo'}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="form-group">
            <label className="form-label">{t('comparePromptLabel')}</label>
            <textarea
              className="node-textarea"
              style={{ minHeight: 84 }}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder={t('comparePromptPlaceholder')}
            />
          </div>
        </div>

        <div className="modal-footer">
          <span className="form-hint">已选 {selectedProviderIds.length} 个模型并行对比</span>
          <div style={{ display: 'flex', gap: 8 }}>
            <button type="button" className="btn" onClick={onClose}>
              {t('close')}
            </button>
            <button
              type="button"
              id="btn-run-compare"
              className="btn btn-primary"
              disabled={!prompt.trim() || selectedProviderIds.length === 0}
              onClick={handleSubmit}
            >
              <Columns2 size={14} />
              <span>{t('runCompare')}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
