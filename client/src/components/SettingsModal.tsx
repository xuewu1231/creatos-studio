import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  RefreshCw,
  Trash2,
  X,
  Zap,
} from 'lucide-react';
import { api } from '../api';
import type { I18nKey } from '../i18n';
import type { SettingsState } from '../types';

interface SettingsModalProps {
  open: boolean;
  initialProviderId?: string;
  settings: SettingsState;
  t: (key: I18nKey) => string;
  onClose: () => void;
  onUpdated: (next: SettingsState) => void;
  notify: (msg: string, variant?: 'info' | 'success' | 'error') => void;
}

interface ProviderDraft {
  apiKey: string;
  clearApiKey: boolean;
  baseUrl: string;
  defaultModel: string;
  modelsText: string;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  open,
  initialProviderId,
  settings,
  t,
  onClose,
  onUpdated,
  notify,
}) => {
  const [selectedId, setSelectedId] = useState(initialProviderId || 'openai');
  const [demoMode, setDemoMode] = useState(settings.demoMode);
  const [drafts, setDrafts] = useState<Record<string, ProviderDraft>>({});
  const [showKey, setShowKey] = useState(false);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [scanningOllama, setScanningOllama] = useState(false);
  const [testResult, setTestResult] = useState<{ ok: boolean; message: string } | null>(null);

  useEffect(() => {
    if (!open) return;
    if (initialProviderId) setSelectedId(initialProviderId);
    setDemoMode(settings.demoMode);
    const nextDrafts: Record<string, ProviderDraft> = {};
    for (const [id, cfg] of Object.entries(settings.providers)) {
      nextDrafts[id] = {
        apiKey: '',
        clearApiKey: false,
        baseUrl: cfg.baseUrl,
        defaultModel: cfg.defaultModel,
        modelsText: (cfg.models || []).join('\n'),
      };
    }
    setDrafts(nextDrafts);
    setTestResult(null);
    setShowKey(false);
  }, [open, initialProviderId, settings]);

  if (!open) return null;

  const currentCfg = settings.providers[selectedId] || Object.values(settings.providers)[0];
  const currentDraft = drafts[selectedId] || {
    apiKey: '',
    clearApiKey: false,
    baseUrl: currentCfg?.baseUrl || '',
    defaultModel: currentCfg?.defaultModel || '',
    modelsText: (currentCfg?.models || []).join('\n'),
  };

  const updateDraft = (patch: Partial<ProviderDraft>) => {
    setDrafts((prev) => ({
      ...prev,
      [selectedId]: { ...currentDraft, ...patch },
    }));
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const providersPayload: Record<string, unknown> = {};
      for (const [id, d] of Object.entries(drafts)) {
        const models = d.modelsText
          .split('\n')
          .map((m) => m.trim())
          .filter(Boolean);
        providersPayload[id] = {
          baseUrl: d.baseUrl,
          defaultModel: d.defaultModel || models[0] || '',
          models: models.length > 0 ? models : undefined,
          apiKey: d.apiKey.trim() || undefined,
          clearApiKey: d.clearApiKey || undefined,
        };
      }
      const updated = await api.updateSettings({
        demoMode,
        providers: providersPayload,
      });
      onUpdated(updated);
      notify('模型与密钥配置已保存到本地', 'success');
      onClose();
    } catch (err) {
      notify(err instanceof Error ? err.message : '保存失败', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleTest = async () => {
    setTesting(true);
    setTestResult(null);
    try {
      const res = await api.testProvider({
        providerId: selectedId,
        apiKey: currentDraft.apiKey.trim() || undefined,
        baseUrl: currentDraft.baseUrl.trim() || undefined,
        model: currentDraft.defaultModel.trim() || undefined,
      });
      setTestResult({ ok: true, message: res.message || '连接成功' });
      if (selectedId === 'ollama' && Array.isArray(res.models) && res.models.length > 0) {
        updateDraft({
          modelsText: res.models.join('\n'),
          defaultModel: res.models[0],
        });
      }
    } catch (err) {
      setTestResult({ ok: false, message: err instanceof Error ? err.message : '连接失败' });
    } finally {
      setTesting(false);
    }
  };

  const handleScanOllama = async () => {
    setScanningOllama(true);
    setTestResult(null);
    try {
      const res = await api.listOllamaModels(currentDraft.baseUrl);
      if (res.ok && res.models.length > 0) {
        const names = res.models.map((m) => m.name);
        updateDraft({ modelsText: names.join('\n'), defaultModel: names[0] });
        setTestResult({ ok: true, message: `已发现 ${names.length} 个本地 Ollama 模型` });
      } else {
        setTestResult({
          ok: false,
          message: res.error || '未检测到运行中的 Ollama 服务或暂无已拉取模型',
        });
      }
    } catch (err) {
      setTestResult({ ok: false, message: err instanceof Error ? err.message : '扫描失败' });
    } finally {
      setScanningOllama(false);
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        id="modal-settings"
        className="modal-card"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="settings-modal-title"
      >
        <div className="modal-header">
          <div>
            <h2 id="settings-modal-title">{t('settingsTitle')}</h2>
            <p>{t('settingsSubtitle')}</p>
          </div>
          <button type="button" className="btn btn-ghost btn-icon" onClick={onClose}>
            <X size={16} />
          </button>
        </div>

        <div className="modal-body">
          <div className="settings-layout">
            <div className="settings-nav">
              {Object.values(settings.providers).map((p) => (
                <button
                  key={p.id}
                  type="button"
                  className={`provider-nav-item ${selectedId === p.id ? 'active' : ''}`}
                  onClick={() => {
                    setSelectedId(p.id);
                    setTestResult(null);
                    setShowKey(false);
                  }}
                >
                  <span>{p.name}</span>
                  {p.isLocal ? (
                    <span className="tag neutral">{t('localModelTag')}</span>
                  ) : p.hasApiKey && !drafts[p.id]?.clearApiKey ? (
                    <span className="tag ok">{t('apiKeyConfigured')}</span>
                  ) : (
                    <span className="tag warn">{t('apiKeyUnconfigured')}</span>
                  )}
                </button>
              ))}
            </div>

            <div className="settings-detail">
              {/* Demo Mode Toggle */}
              <div className="demo-toggle-box">
                <div>
                  <div style={{ fontWeight: 600, fontSize: 12.5 }}>{t('demoModeLabel')}</div>
                  <div className="form-hint" style={{ marginTop: 2 }}>
                    {t('demoModeDesc')}
                  </div>
                </div>
                <button
                  type="button"
                  className={`switch ${demoMode ? 'checked' : ''}`}
                  onClick={() => setDemoMode((v) => !v)}
                  aria-pressed={demoMode}
                />
              </div>

              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <strong style={{ fontSize: 14 }}>{currentCfg.name}</strong>
                {!currentCfg.isLocal && currentCfg.hasApiKey && !currentDraft.clearApiKey && (
                  <span className="tag ok">
                    <CheckCircle2 size={11} />
                    <span>{currentCfg.apiKeyMasked}</span>
                  </span>
                )}
              </div>

              {!currentCfg.isLocal && (
                <div className="form-group">
                  <label className="form-label">
                    <span>{t('apiKeyLabel')}</span>
                    {currentCfg.hasApiKey && !currentDraft.clearApiKey && (
                      <button
                        type="button"
                        className="btn btn-danger-ghost btn-sm"
                        style={{ height: 22 }}
                        onClick={() => updateDraft({ apiKey: '', clearApiKey: true })}
                      >
                        <Trash2 size={11} />
                        <span>{t('clearKey')}</span>
                      </button>
                    )}
                  </label>
                  <div style={{ display: 'flex', gap: 6 }}>
                    <input
                      type={showKey ? 'text' : 'password'}
                      className="field-input"
                      value={currentDraft.apiKey}
                      onChange={(e) =>
                        updateDraft({ apiKey: e.target.value, clearApiKey: false })
                      }
                      placeholder={t('apiKeyPlaceholder')}
                      autoComplete="off"
                    />
                    <button
                      type="button"
                      className="btn btn-icon"
                      style={{ height: 30, width: 32 }}
                      onClick={() => setShowKey((v) => !v)}
                    >
                      {showKey ? <EyeOff size={14} /> : <Eye size={14} />}
                    </button>
                  </div>
                </div>
              )}

              <div className="form-group">
                <label className="form-label">{t('baseUrlLabel')}</label>
                <input
                  className="field-input"
                  value={currentDraft.baseUrl}
                  onChange={(e) => updateDraft({ baseUrl: e.target.value })}
                />
                <span className="form-hint">{t('baseUrlHint')}</span>
              </div>

              <div className="form-group">
                <label className="form-label">{t('defaultModelLabel')}</label>
                <input
                  className="field-input"
                  value={currentDraft.defaultModel}
                  onChange={(e) => updateDraft({ defaultModel: e.target.value })}
                />
              </div>

              <div className="form-group">
                <label className="form-label">{t('modelsListLabel')}</label>
                <textarea
                  className="node-textarea"
                  style={{ minHeight: 68, fontFamily: 'var(--font-mono)', fontSize: 12 }}
                  value={currentDraft.modelsText}
                  onChange={(e) => updateDraft({ modelsText: e.target.value })}
                />
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="btn"
                  disabled={testing}
                  onClick={() => void handleTest()}
                >
                  {testing ? <Loader2 size={13} className="spin" /> : <Zap size={13} />}
                  <span>{testing ? t('testing') : t('testConnection')}</span>
                </button>

                {selectedId === 'ollama' && (
                  <button
                    type="button"
                    className="btn"
                    disabled={scanningOllama}
                    onClick={() => void handleScanOllama()}
                  >
                    {scanningOllama ? (
                      <Loader2 size={13} className="spin" />
                    ) : (
                      <RefreshCw size={13} />
                    )}
                    <span>{t('scanOllama')}</span>
                  </button>
                )}
              </div>

              {testResult && (
                <div className={`test-result ${testResult.ok ? 'ok' : 'err'}`}>
                  {testResult.message}
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="modal-footer">
          <span className="form-hint">
            BYOK · OpenAI / Claude / Gemini / DeepSeek / Groq / Mistral / Ollama / Custom
          </span>
          <div style={{ display: 'flex', gap: 8 }}>
            <button type="button" className="btn" onClick={onClose}>
              {t('close')}
            </button>
            <button
              type="button"
              id="btn-save-settings"
              className="btn btn-primary"
              disabled={saving}
              onClick={() => void handleSave()}
            >
              {saving ? <Loader2 size={13} className="spin" /> : null}
              <span>{t('saveSettings')}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
