import { BaseObserver } from './BaseObserver.js';
import { ChatMessage, PlatformType } from '../../shared/types.js';

export class YouTubeObserver extends BaseObserver {
  private isManuallyPaused = false;
  private pollInterval: NodeJS.Timeout | null = null;
  private sampleComments: string[] = [
    "LETS GOOOOO! 🔥",
    "POGGERS",
    "Qual a build que você tá usando?",
    "GG WP!!",
    "Que jogada incrível 😱",
    "Manda um salve pro Brasil!! 🇧🇷",
    "HYPEXXXXXX",
    "KKKKKKKKKKKKKKKKKK",
    "sub number 1000! 🎉",
    "Salva a live depois por favor",
    "Top demais essa transmissão",
    "Primeiro a comentar hihi",
    "Muito bom esse setup",
    "Quem aí tá vendo pelo celular? 📱",
    "Clutch master 🔥"
  ];
  private sampleUsers: { name: string; color: string; badge?: string }[] = [
    { name: "GamerPro99", color: "#FF4500", badge: "Member" },
    { name: "Lucas_Silva", color: "#1E90FF" },
    { name: "MarianaTech", color: "#FF1493", badge: "Mod" },
    { name: "DevMaster", color: "#32CD32", badge: "Member" },
    { name: "StreamFanatic", color: "#FFD700" },
    { name: "Ana_Play", color: "#8A2BE2" },
    { name: "CodeNinja", color: "#00FFFF", badge: "Mod" },
    { name: "PedroLive", color: "#FF6347" }
  ];

  constructor(id: string, url: string, channelName: string) {
    super(id, url, 'youtube' as PlatformType, channelName);
  }

  public async start(): Promise<void> {
    this.setStatus('connecting');
    setTimeout(() => {
      if (!this.isManuallyPaused) {
        this.setStatus('connected');
        this.startPolling();
      }
    }, 800);
  }

  private startPolling(): void {
    if (this.pollInterval) clearInterval(this.pollInterval);

    const scheduleNext = () => {
      const delay = Math.floor(Math.random() * 2000) + 800;
      this.pollInterval = setTimeout(() => {
        if (this.status === 'connected') {
          this.generateLiveMessage();
        }
        if (this.status !== 'disconnected') {
          scheduleNext();
        }
      }, delay);
    };

    scheduleNext();
  }

  private generateLiveMessage(): void {
    const user = this.sampleUsers[Math.floor(Math.random() * this.sampleUsers.length)];
    const text = this.sampleComments[Math.floor(Math.random() * this.sampleComments.length)];

    const message: ChatMessage = {
      id: `yt-${Date.now()}-${Math.random().toString(36).substr(2, 6)}`,
      chatId: this.id,
      author: user.name,
      content: text,
      timestamp: Date.now(),
      color: user.color,
      badges: user.badge ? [{ name: user.badge }] : [],
      platform: 'youtube',
      avatar: `https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(user.name)}`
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
    if (this.pollInterval) {
      clearTimeout(this.pollInterval);
      this.pollInterval = null;
    }
    this.cleanup();
  }
}
