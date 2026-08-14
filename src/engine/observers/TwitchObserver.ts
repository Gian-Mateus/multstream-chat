import WebSocket from 'ws';
import { BaseObserver } from './BaseObserver.js';
import { ChatMessage, PlatformType } from '../../shared/types.js';

export class TwitchObserver extends BaseObserver {
  private ws: WebSocket | null = null;
  private isManuallyPaused = false;
  private reconnectAttempts = 0;
  private maxReconnectAttempts = 5;
  private reconnectTimer: NodeJS.Timeout | null = null;

  constructor(id: string, url: string, channelName: string) {
    super(id, url, 'twitch' as PlatformType, channelName.toLowerCase());
  }

  public async start(): Promise<void> {
    this.setStatus('connecting');
    this.connect();
  }

  private connect(): void {
    try {
      this.ws = new WebSocket('wss://irc-ws.chat.twitch.tv:443');

      this.ws.on('open', () => {
        this.reconnectAttempts = 0;
        this.ws?.send('CAP REQ :twitch.tv/tags twitch.tv/commands');
        const randomNum = Math.floor(10000 + Math.random() * 89999);
        this.ws?.send(`NICK justinfan${randomNum}`);
        this.ws?.send(`JOIN #${this.channelName}`);

        if (!this.isManuallyPaused) {
          this.setStatus('connected');
        } else {
          this.setStatus('paused');
        }
      });

      this.ws.on('message', (data: WebSocket.Data) => {
        const rawString = data.toString();
        this.handleIrcMessage(rawString);
      });

      this.ws.on('error', (err: Error) => {
        console.error(`[TwitchObserver ${this.channelName}] WS error:`, err.message);
        this.setStatus('error', err.message);
      });

      this.ws.on('close', () => {
        if (this.status !== 'disconnected') {
          this.handleReconnect();
        }
      });
    } catch (err: any) {
      this.setStatus('error', err?.message || 'Failed to connect to Twitch IRC');
    }
  }

  private handleReconnect(): void {
    if (this.reconnectAttempts >= this.maxReconnectAttempts) {
      this.setStatus('error', 'Exceeded maximum reconnect attempts to Twitch chat');
      return;
    }

    this.reconnectAttempts++;
    this.setStatus('connecting');
    const delay = Math.min(1000 * Math.pow(2, this.reconnectAttempts), 15000);
    this.reconnectTimer = setTimeout(() => {
      this.connect();
    }, delay);
  }

  private handleIrcMessage(raw: string): void {
    const lines = raw.split('\r\n');
    for (const line of lines) {
      if (!line.trim()) continue;

      if (line.startsWith('PING')) {
        this.ws?.send('PONG :tmi.twitch.tv');
        continue;
      }

      if (line.includes('PRIVMSG')) {
        this.parsePrivMsg(line);
      }
    }
  }

  private parsePrivMsg(line: string): void {
    try {
      let tagsRaw = '';
      let rest = line;

      if (line.startsWith('@')) {
        const firstSpace = line.indexOf(' ');
        tagsRaw = line.substring(1, firstSpace);
        rest = line.substring(firstSpace + 1);
      }

      const tags: Record<string, string> = {};
      tagsRaw.split(';').forEach(tag => {
        const [k, v] = tag.split('=');
        if (k) tags[k] = v || '';
      });

      const privmsgIdx = rest.indexOf('PRIVMSG');
      if (privmsgIdx === -1) return;

      const afterPrivmsg = rest.substring(privmsgIdx);
      const colonIdx = afterPrivmsg.indexOf(' :');
      if (colonIdx === -1) return;

      const content = afterPrivmsg.substring(colonIdx + 2).trim();

      let author = tags['display-name'] || '';
      if (!author) {
        const matchUser = rest.match(/^:([^!]+)!/);
        author = matchUser ? matchUser[1] : 'Anonymous';
      }

      const color = tags['color'] || '#9146FF';
      const isSub = tags['subscriber'] === '1';
      const isMod = tags['mod'] === '1';
      const isBroadcaster = tags['badges']?.includes('broadcaster');

      const badges = [];
      if (isBroadcaster) badges.push({ name: 'Streamer' });
      if (isMod) badges.push({ name: 'Mod' });
      if (isSub) badges.push({ name: 'Sub' });

      const message: ChatMessage = {
        id: tags['id'] || `tw-${Date.now()}-${Math.random().toString(36).substr(2, 6)}`,
        chatId: this.id,
        author,
        content,
        timestamp: tags['tmi-sent-ts'] ? parseInt(tags['tmi-sent-ts'], 10) : Date.now(),
        color,
        badges,
        platform: 'twitch',
        avatar: `https://api.dicebear.com/7.x/bottts/svg?seed=${encodeURIComponent(author)}`
      };

      this.emitMessage(message);
    } catch (e) {
      // Ignore invalid line
    }
  }

  public pause(): void {
    this.isManuallyPaused = true;
    this.setStatus('paused');
  }

  public resume(): void {
    this.isManuallyPaused = false;
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.setStatus('connected');
    } else {
      this.start();
    }
  }

  public async stop(): Promise<void> {
    if (this.reconnectTimer) clearTimeout(this.reconnectTimer);
    this.setStatus('disconnected');
    if (this.ws) {
      this.ws.removeAllListeners();
      this.ws.close();
      this.ws = null;
    }
    this.cleanup();
  }
}
