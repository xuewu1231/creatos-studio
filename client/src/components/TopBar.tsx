import React, { useRef } from 'react';
import {
  Bookmark,
  Columns2,
  Download,
  FolderDown,
  Image as ImageIcon,
  KeyRound,
  Languages,
  Moon,
  PanelLeft,
  Sun,
  Upload,
} from 'lucide-react';
import type { I18nKey } from '../i18n';
import type { Locale, SettingsState, Theme } from '../types';

interface TopBarProps {
  locale: Locale;
  theme: Theme;
  t: (key: I18nKey) => string;
  sidebarOpen: boolean;
  onToggleSidebar: () => void;
  flowName: string;
  onRenameFlow: (name: string) => void;
  saving: boolean;
  settings: SettingsState;
  onOpenCompare: () => void;
  onSaveTemplate: () => void;
  onImportFile: (file: File) => void;
  onExportJson: () => void;
  onExportPng: () => void;
  onOpenExportProject: () => void;
  onToggleLocale: () => void;
  onToggleTheme: () => void;
  onOpenSettings: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({
  locale,
  theme,
  t,
  sidebarOpen,
  onToggleSidebar,
  flowName,
  onRenameFlow,
  saving,
  settings,
  onOpenCompare,
  onSaveTemplate,
  onImportFile,
  onExportJson,
  onExportPng,
  onOpenExportProject,
  onToggleLocale,
  onToggleTheme,
  onOpenSettings,
}) => {
  const importRef = useRef<HTMLInputElement>(null);

  const configuredCount = Object.values(settings.providers).filter(
    (p) => !p.isLocal && p.hasApiKey
  ).length;

  return (
    <header className="studio-topbar">
      <div className="topbar-left">
        <button
          type="button"
          id="btn-toggle-sidebar"
          className="btn btn-ghost btn-icon"
          title="Sidebar"
          onClick={onToggleSidebar}
          aria-pressed={sidebarOpen}
        >
          <PanelLeft size={16} />
        </button>

        <div className="brand-mark">
          <span className="brand-logo" aria-hidden="true">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3">
              <rect x="3" y="4" width="7" height="7" rx="1.5" />
              <rect x="14" y="4" width="7" height="7" rx="1.5" />
              <rect x="14" y="13" width="7" height="7" rx="1.5" />
              <path d="M10 7.5h4M10 7.5c2 0 2 9 4 9" />
            </svg>
          </span>
          <span>Creatos</span>
        </div>

        <span className="topbar-divider" />

        <input
          id="input-flow-name"
          className="flow-title-input"
          value={flowName}
          onChange={(e) => onRenameFlow(e.target.value)}
          aria-label="Flow title"
        />

        <span className="save-status">
          <span className={`save-dot ${saving ? 'saving' : ''}`} />
          <span>{saving ? t('saving') : t('saved')}</span>
        </span>
      </div>

      <div className="topbar-right">
        <button
          type="button"
          id="btn-open-compare"
          className="btn btn-primary"
          onClick={onOpenCompare}
        >
          <Columns2 size={14} />
          <span>{t('compareModels')}</span>
        </button>

        <button
          type="button"
          id="btn-save-template"
          className="btn"
          title={t('saveTemplate')}
          onClick={onSaveTemplate}
        >
          <Bookmark size={14} />
          <span>{t('saveTemplate')}</span>
        </button>

        <button
          type="button"
          id="btn-import-flow"
          className="btn"
          title={t('importFlow')}
          onClick={() => importRef.current?.click()}
        >
          <Upload size={14} />
          <span>{t('importFlow')}</span>
        </button>
        <input
          ref={importRef}
          type="file"
          accept=".json,.flow,.md,.txt"
          style={{ display: 'none' }}
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) onImportFile(f);
            e.target.value = '';
          }}
        />

        <button
          type="button"
          id="btn-export-json"
          className="btn"
          title={t('exportJson')}
          onClick={onExportJson}
        >
          <Download size={14} />
          <span>JSON</span>
        </button>

        <button
          type="button"
          id="btn-export-png"
          className="btn"
          title={t('exportPng')}
          onClick={onExportPng}
        >
          <ImageIcon size={14} />
          <span>PNG</span>
        </button>

        <span className="topbar-divider" />

        <button
          type="button"
          id="btn-open-settings"
          className="key-status-pill"
          onClick={onOpenSettings}
        >
          <span className={`status-indicator ${configuredCount > 0 ? 'ready' : ''}`} />
          <KeyRound size={13} />
          <span>
            {configuredCount > 0
              ? `${configuredCount} ${t('keysReady')}`
              : settings.demoMode
                ? `${t('settings')} · ${t('demoBadge')}`
                : t('settings')}
          </span>
        </button>

        <button
          type="button"
          id="btn-export-project"
          className="btn btn-ghost btn-icon"
          onClick={onOpenExportProject}
          title={locale === 'zh' ? '导出项目源码到本地 / GitHub' : 'Export Project Source'}
        >
          <FolderDown size={15} />
        </button>

        <button
          type="button"
          id="btn-toggle-locale"
          className="btn btn-ghost"
          style={{ padding: '0 8px' }}
          onClick={onToggleLocale}
          title="Switch Language"
        >
          <Languages size={14} />
          <span>{locale === 'zh' ? '中' : 'EN'}</span>
        </button>

        <button
          type="button"
          id="btn-toggle-theme"
          className="btn btn-ghost btn-icon"
          onClick={onToggleTheme}
          title="Toggle Theme"
        >
          {theme === 'light' ? <Moon size={15} /> : <Sun size={15} />}
        </button>
      </div>
    </header>
  );
};
