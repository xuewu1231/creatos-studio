import type { Node, Edge, Viewport } from '@xyflow/react';

export type Locale = 'zh' | 'en';
export type Theme = 'light' | 'dark';

export type ContentSourceType = 'text' | 'pdf' | 'youtube' | 'web' | 'image';

export interface ContentNodeData extends Record<string, unknown> {
  title: string;
  sourceType: ContentSourceType;
  content: string;
  url?: string;
  fileName?: string;
  pageCount?: number;
  thumbnailUrl?: string;
  imageDataUrl?: string;
  author?: string;
  collapsed?: boolean;
  updatedAt?: string;
}

export interface BrowserNodeData extends Record<string, unknown> {
  title: string;
  url: string;
  content: string;
  description?: string;
  viewMode: 'reader' | 'iframe';
  fetchedAt?: string;
  collapsed?: boolean;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  createdAt: string;
  providerId?: string;
  model?: string;
  isDemo?: boolean;
}

export interface AINodeData extends Record<string, unknown> {
  title: string;
  providerId: string;
  model: string;
  prompt: string;
  systemInstruction?: string;
  messages: ChatMessage[];
  excludedSourceIds?: string[];
  autoRunPrompt?: string;
  collapsed?: boolean;
}

export interface EditorNodeData extends Record<string, unknown> {
  title: string;
  content: string;
  providerId: string;
  model: string;
  mode: 'write' | 'preview';
  collapsed?: boolean;
}

export type StudioNodeData = ContentNodeData | BrowserNodeData | AINodeData | EditorNodeData;
export type StudioNode = Node<StudioNodeData>;

export interface FlowProject {
  id: string;
  name: string;
  createdAt: string;
  updatedAt: string;
  nodes: StudioNode[];
  edges: Edge[];
  viewport?: Viewport;
}

export interface SavedSource {
  id: string;
  title: string;
  sourceType: ContentSourceType;
  content: string;
  url?: string;
  fileName?: string;
  pageCount?: number;
  thumbnailUrl?: string;
  imageDataUrl?: string;
  createdAt: string;
}

export interface SavedOutput {
  id: string;
  title: string;
  content: string;
  sourceFlowName?: string;
  createdAt: string;
  updatedAt?: string;
}

export interface FlowTemplate {
  id: string;
  name: string;
  nameEn?: string;
  description: string;
  descriptionEn?: string;
  builtIn?: boolean;
  nodes: StudioNode[];
  edges: Edge[];
  createdAt?: string;
}

export interface ProviderConfig {
  id: string;
  name: string;
  baseUrl: string;
  defaultModel: string;
  models: string[];
  enabled: boolean;
  supportsVision?: boolean;
  isLocal?: boolean;
  hasApiKey?: boolean;
  apiKeyMasked?: string;
}

export interface SettingsState {
  providers: Record<string, ProviderConfig>;
  demoMode: boolean;
}

export interface UpstreamContextItem {
  nodeId: string;
  title: string;
  type: string;
  content: string;
  url?: string;
  imageDataUrl?: string;
  included: boolean;
}
