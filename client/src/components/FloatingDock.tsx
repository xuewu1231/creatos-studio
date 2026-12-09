import React from 'react';
import {
  Columns2,
  FileText,
  Globe,
  LayoutGrid,
  Maximize2,
  PenLine,
  Sparkles,
} from 'lucide-react';
import type { I18nKey } from '../i18n';

interface FloatingDockProps {
  t: (key: I18nKey) => string;
  onAddNode: (type: 'contentNode' | 'browserNode' | 'aiNode' | 'editorNode') => void;
  onOpenCompare: () => void;
  onAutoLayout: () => void;
  onFitView: () => void;
}

export const FloatingDock: React.FC<FloatingDockProps> = ({
  t,
  onAddNode,
  onOpenCompare,
  onAutoLayout,
  onFitView,
}) => {
  return (
    <div className="floating-dock" role="toolbar" aria-label="Add canvas nodes">
      <button
        type="button"
        id="dock-add-content"
        className="dock-btn"
        onClick={() => onAddNode('contentNode')}
      >
        <FileText size={14} style={{ color: 'var(--accent-emerald)' }} />
        <span>{t('addContent')}</span>
      </button>

      <button
        type="button"
        id="dock-add-browser"
        className="dock-btn"
        onClick={() => onAddNode('browserNode')}
      >
        <Globe size={14} style={{ color: 'var(--accent-blue)' }} />
        <span>{t('addBrowser')}</span>
      </button>

      <button
        type="button"
        id="dock-add-ai"
        className="dock-btn"
        onClick={() => onAddNode('aiNode')}
      >
        <Sparkles size={14} />
        <span>{t('addAi')}</span>
      </button>

      <button
        type="button"
        id="dock-add-editor"
        className="dock-btn"
        onClick={() => onAddNode('editorNode')}
      >
        <PenLine size={14} style={{ color: 'var(--accent-amber)' }} />
        <span>{t('addEditor')}</span>
      </button>

      <span className="dock-sep" />

      <button
        type="button"
        id="dock-compare"
        className="dock-btn emphasis"
        onClick={onOpenCompare}
      >
        <Columns2 size={14} />
        <span>{t('splitCompare')}</span>
      </button>

      <span className="dock-sep" />

      <button
        type="button"
        id="dock-auto-layout"
        className="dock-btn"
        title={t('autoLayout')}
        onClick={onAutoLayout}
      >
        <LayoutGrid size={14} />
      </button>

      <button
        type="button"
        id="dock-fit-view"
        className="dock-btn"
        title={t('fitView')}
        onClick={onFitView}
      >
        <Maximize2 size={14} />
      </button>
    </div>
  );
};
