import { createContext, useContext } from 'react';
import type { I18nKey } from '../i18n';
import type {
  ContentNodeData,
  Locale,
  SettingsState,
  StudioNodeData,
  Theme,
  UpstreamContextItem,
} from '../types';

export interface StudioContextValue {
  locale: Locale;
  theme: Theme;
  t: (key: I18nKey) => string;
  settings: SettingsState;
  updateNodeData: (nodeId: string, patch: Partial<StudioNodeData>) => void;
  deleteNode: (nodeId: string) => void;
  duplicateNode: (nodeId: string) => void;
  getUpstreamContexts: (nodeId: string) => UpstreamContextItem[];
  createEditorFromMessage: (sourceNodeId: string, title: string, content: string) => void;
  openCompareFromNode: (aiNodeId: string) => void;
  saveNodeToSources: (data: ContentNodeData) => Promise<void>;
  saveEditorToOutputs: (title: string, content: string) => Promise<void>;
  openSettingsModal: (initialProviderId?: string) => void;
  notify: (message: string, variant?: 'info' | 'success' | 'error') => void;
}

export const StudioContext = createContext<StudioContextValue | null>(null);

export function useStudio(): StudioContextValue {
  const ctx = useContext(StudioContext);
  if (!ctx) throw new Error('useStudio must be used inside StudioContext.Provider');
  return ctx;
}
