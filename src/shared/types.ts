export type PlatformType = 'twitch' | 'youtube' | 'generic';

export type StreamStatus = 'connecting' | 'connected' | 'paused' | 'error' | 'disconnected';

export interface ChatBadge {
  name: string;
  url?: string;
}

export interface ChatMessage {
  id: string;
  chatId: string;
  author: string;
  content: string;
  timestamp: number;
  avatar?: string;
  color?: string;
  badges?: ChatBadge[];
  platform: PlatformType;
}

export interface ChatStreamConfig {
  id: string;
  url: string;
  platform: PlatformType;
  channelName: string;
  status: StreamStatus;
  messageCount: number;
  messagesPerSec: number;
  createdAt: number;
  errorMessage?: string;
}

export interface TwitchWSConfig {
  serverUrl: string;
  nickPrefix: string;
  oauthToken?: string;
  capabilities: string[];
  maxReconnectAttempts: number;
}

// Client -> Server Messages
export type ClientWSMessage =
  | { type: 'ADD_CHAT'; payload: { url: string } }
  | { type: 'REMOVE_CHAT'; payload: { chatId: string } }
  | { type: 'PAUSE_CHAT'; payload: { chatId: string } }
  | { type: 'RESUME_CHAT'; payload: { chatId: string } }
  | { type: 'GET_STATE' }
  | { type: 'UPDATE_TWITCH_CONFIG'; payload: TwitchWSConfig };

// Server -> Client Messages
export type ServerWSMessage =
  | { type: 'INIT_STATE'; payload: { streams: ChatStreamConfig[]; recentMessages: Record<string, ChatMessage[]>; authToken: string; twitchConfig: TwitchWSConfig } }
  | { type: 'CHAT_ADDED'; payload: { stream: ChatStreamConfig } }
  | { type: 'CHAT_REMOVED'; payload: { chatId: string } }
  | { type: 'CHAT_STATUS_CHANGED'; payload: { chatId: string; status: StreamStatus; errorMessage?: string } }
  | { type: 'NEW_MESSAGE'; payload: { message: ChatMessage } }
  | { type: 'METRICS_UPDATE'; payload: { metrics: Record<string, { messageCount: number; messagesPerSec: number }> } }
  | { type: 'TWITCH_CONFIG_UPDATED'; payload: { config: TwitchWSConfig } }
  | { type: 'ERROR'; payload: { message: string; code?: string } };

