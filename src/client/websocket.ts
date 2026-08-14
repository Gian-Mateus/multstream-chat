import { ClientWSMessage, ServerWSMessage } from '@shared/types';

type MessageHandler = (msg: ServerWSMessage) => void;
type StatusHandler = (status: 'connected' | 'connecting' | 'disconnected') => void;

export class WebSocketService {
  private ws: WebSocket | null = null;
  private url: string;
  private handlers: Set<MessageHandler> = new Set();
  private statusHandlers: Set<StatusHandler> = new Set();
  private reconnectAttempts = 0;
  private maxReconnectAttempts = 10;
  private reconnectTimer: number | null = null;
  private connectionStatus: 'connected' | 'connecting' | 'disconnected' = 'disconnected';

  constructor(url: string) {
    this.url = url;
  }

  public connect(): void {
    if (this.ws && (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)) {
      return;
    }

    this.setStatus('connecting');

    try {
      this.ws = new WebSocket(this.url);

      this.ws.onopen = () => {
        console.log('[WS Service] Conectado ao servidor WebSocket');
        this.reconnectAttempts = 0;
        this.setStatus('connected');
      };

      this.ws.onmessage = (event: MessageEvent) => {
        try {
          const msg: ServerWSMessage = JSON.parse(event.data);
          this.handlers.forEach(fn => fn(msg));
        } catch (e) {
          console.error('[WS Service] Erro ao parsear mensagem:', e);
        }
      };

      this.ws.onclose = () => {
        console.log('[WS Service] Conexão encerrada');
        this.setStatus('disconnected');
        this.scheduleReconnect();
      };

      this.ws.onerror = (error) => {
        console.error('[WS Service] Erro na conexão:', error);
        this.setStatus('disconnected');
      };
    } catch (e) {
      console.error('[WS Service] Exceção ao conectar:', e);
      this.setStatus('disconnected');
      this.scheduleReconnect();
    }
  }

  private setStatus(status: 'connected' | 'connecting' | 'disconnected'): void {
    this.connectionStatus = status;
    this.statusHandlers.forEach(fn => fn(status));
  }

  private scheduleReconnect(): void {
    if (this.reconnectTimer) clearTimeout(this.reconnectTimer);

    if (this.reconnectAttempts >= this.maxReconnectAttempts) {
      console.warn('[WS Service] Limite máximo de tentativas de reconexão atingido.');
      return;
    }

    this.reconnectAttempts++;
    const delay = Math.min(1000 * Math.pow(1.5, this.reconnectAttempts), 10000);
    console.log(`[WS Service] Tentando reconectar em ${Math.round(delay / 1000)}s...`);

    this.reconnectTimer = window.setTimeout(() => {
      this.connect();
    }, delay);
  }

  public send(msg: ClientWSMessage): void {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(msg));
    } else {
      console.warn('[WS Service] Não foi possível enviar mensagem. WS desconectado.');
    }
  }

  public addChat(url: string): void {
    this.send({ type: 'ADD_CHAT', payload: { url } });
  }

  public removeChat(chatId: string): void {
    this.send({ type: 'REMOVE_CHAT', payload: { chatId } });
  }

  public pauseChat(chatId: string): void {
    this.send({ type: 'PAUSE_CHAT', payload: { chatId } });
  }

  public resumeChat(chatId: string): void {
    this.send({ type: 'RESUME_CHAT', payload: { chatId } });
  }

  public updateTwitchConfig(config: import('@shared/types').TwitchWSConfig): void {
    this.send({ type: 'UPDATE_TWITCH_CONFIG', payload: config });
  }

  public onMessage(handler: MessageHandler): () => void {
    this.handlers.add(handler);
    return () => this.handlers.delete(handler);
  }

  public onStatusChange(handler: StatusHandler): () => void {
    this.statusHandlers.add(handler);
    handler(this.connectionStatus);
    return () => this.statusHandlers.delete(handler);
  }

  public getStatus(): 'connected' | 'connecting' | 'disconnected' {
    return this.connectionStatus;
  }
}
