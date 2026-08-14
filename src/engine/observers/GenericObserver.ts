import { BaseObserver } from './BaseObserver.js';
import { ChatMessage, PlatformType } from '../../shared/types.js';

export class GenericObserver extends BaseObserver {
  private isManuallyPaused = false;
  private timer: NodeJS.Timeout | null = null;
  private messages: string[] = [
    "Olá a todos no chat!",
    "Servidor rodando liso na mesma porta 🚀",
    "Qual o assunto de hoje?",
    "Show de bola essa aplicação em TypeScript",
    "WebSocket em tempo real é massa demais",
    "Monitorando mensagens em múltiplos canais!",
    "Muito top esse dashboard unificado",
    "Node + Express + Vite FTW ✨"
  ];
  private users: string[] = [
    "Alex_Dev", "Carla_TS", "Bruno_Backend", "Fernanda_UI", "Diego_Fullstack", "Patricia_QA"
  ];

  constructor(id: string, url: string, channelName: string) {
    super(id, url, 'generic' as PlatformType, channelName);
  }

  public async start(): Promise<void> {
    this.setStatus('connecting');
    setTimeout(() => {
      if (!this.isManuallyPaused) {
        this.setStatus('connected');
        this.loop();
      }
    }, 500);
  }

  private loop(): void {
    if (this.timer) clearTimeout(this.timer);

    const interval = Math.floor(Math.random() * 2500) + 1000;
    this.timer = setTimeout(() => {
      if (this.status === 'connected') {
        this.sendRandomMessage();
      }
      if (this.status !== 'disconnected') {
        this.loop();
      }
    }, interval);
  }

  private sendRandomMessage(): void {
    const author = this.users[Math.floor(Math.random() * this.users.length)];
    const text = this.messages[Math.floor(Math.random() * this.messages.length)];

    const message: ChatMessage = {
      id: `gen-${Date.now()}-${Math.random().toString(36).substr(2, 6)}`,
      chatId: this.id,
      author,
      content: text,
      timestamp: Date.now(),
      color: '#00F0FF',
      badges: [{ name: 'VIP' }],
      platform: 'generic',
      avatar: `https://api.dicebear.com/7.x/identicon/svg?seed=${encodeURIComponent(author)}`
    };

    this.emitMessage(message);
  }

  public pause(): void {
    this.isManuallyPaused = true;
    this.setStatus('paused');
  }

  public resume(): void {
    this.isManuallyPaused = false;
    this.setStatus('connected');
  }

  public async stop(): Promise<void> {
    this.setStatus('disconnected');
    if (this.timer) {
      clearTimeout(this.timer);
      this.timer = null;
    }
    this.cleanup();
  }
}
