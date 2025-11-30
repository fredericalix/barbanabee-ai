/**
 * Types partagés pour l'extension Barbanee AI
 */

// Configuration de l'extension stockée dans chrome.storage
export interface ExtensionConfig {
  apiUrl: string;
  modelName: string;
  defaultTargetLanguage: string;
  summaryStyle: 'short' | 'detailed';
  availableLanguages: Language[];
}

// Langue pour la traduction
export interface Language {
  code: string;
  name: string;
}

// Configuration par défaut
export const DEFAULT_CONFIG: ExtensionConfig = {
  apiUrl: 'http://localhost:1234/v1/chat/completions',
  modelName: 'local-model',
  defaultTargetLanguage: 'français',
  summaryStyle: 'short',
  availableLanguages: [
    { code: 'fr', name: 'Français' },
    { code: 'en', name: 'Anglais' },
    { code: 'es', name: 'Espagnol' },
    { code: 'de', name: 'Allemand' },
    { code: 'it', name: 'Italien' },
    { code: 'pt', name: 'Portugais' },
    { code: 'zh', name: 'Chinois' },
    { code: 'ja', name: 'Japonais' },
    { code: 'ar', name: 'Arabe' }
  ]
};

// Messages échangés entre les scripts
export type MessageType =
  | 'PING'
  | 'GENERATE_TEXT'
  | 'TRANSLATE_TEXT'
  | 'CORRECT_TEXT'
  | 'SUMMARIZE_PAGE'
  | 'INSERT_TEXT'
  | 'SHOW_OVERLAY'
  | 'GET_PAGE_CONTENT'
  | 'GET_SELECTION'
  | 'GET_ACTIVE_ELEMENT_INFO';

export interface BaseMessage {
  type: MessageType;
}

export interface PingMessage extends BaseMessage {
  type: 'PING';
}

export interface GenerateTextMessage extends BaseMessage {
  type: 'GENERATE_TEXT';
  prompt: string;
}

export interface TranslateTextMessage extends BaseMessage {
  type: 'TRANSLATE_TEXT';
  text: string;
  targetLanguage: string;
  isEditable: boolean;
}

export interface CorrectTextMessage extends BaseMessage {
  type: 'CORRECT_TEXT';
  text: string;
}

export interface SummarizePageMessage extends BaseMessage {
  type: 'SUMMARIZE_PAGE';
}

export interface InsertTextMessage extends BaseMessage {
  type: 'INSERT_TEXT';
  text: string;
}

export interface ShowOverlayMessage extends BaseMessage {
  type: 'SHOW_OVERLAY';
  content: string;
  title?: string;
}

export interface GetPageContentMessage extends BaseMessage {
  type: 'GET_PAGE_CONTENT';
}

export interface GetSelectionMessage extends BaseMessage {
  type: 'GET_SELECTION';
}

export interface GetActiveElementInfoMessage extends BaseMessage {
  type: 'GET_ACTIVE_ELEMENT_INFO';
}

export type ExtensionMessage =
  | PingMessage
  | GenerateTextMessage
  | TranslateTextMessage
  | CorrectTextMessage
  | SummarizePageMessage
  | InsertTextMessage
  | ShowOverlayMessage
  | GetPageContentMessage
  | GetSelectionMessage
  | GetActiveElementInfoMessage;

// Réponses
export interface MessageResponse {
  success: boolean;
  data?: unknown;
  error?: string;
}

export interface PageContentResponse extends MessageResponse {
  data?: {
    content: string;
    title: string;
    url: string;
  };
}

export interface SelectionResponse extends MessageResponse {
  data?: {
    text: string;
    isEditable: boolean;
  };
}

export interface ActiveElementInfoResponse extends MessageResponse {
  data?: {
    hasActiveElement: boolean;
    isEditable: boolean;
    tagName?: string;
  };
}

// Format de requête OpenAI-compatible pour LM Studio
export interface LLMRequest {
  model: string;
  messages: LLMMessage[];
  temperature?: number;
  max_tokens?: number;
  stream?: boolean;
}

export interface LLMMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export interface LLMResponse {
  id: string;
  object: string;
  created: number;
  model: string;
  choices: LLMChoice[];
  usage?: {
    prompt_tokens: number;
    completion_tokens: number;
    total_tokens: number;
  };
}

export interface LLMChoice {
  index: number;
  message: LLMMessage;
  finish_reason: string;
}
