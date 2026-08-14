import { EventEmitter } from 'events';
import { ChatMessage, ChatStreamConfig, PlatformType, StreamStatus } from '../../shared/types.js';

export abstract class BaseObserver extends EventEmitter {
  public readonly id: string;
  public readonly url: string;
  public readonly platform: PlatformType;
  public readonly channelName: string;
  public readonly createdAt: number;

  protected status: StreamStatus = 'connecting';
  protected messageCount = 0;
  protected messagesInCurrentWindow = 0;
  protected currentMsgRate = 0;
  protected rateTimer: NodeJS.Timeout | null = null;

  constructor(id: string, url: string, platform: PlatformType, channelName: string) {
    super();
    this.id = id;
    this.url = url;
    this.platform = platform;
    this.channelName = channelName;
    this.createdAt = Date.now();

    this.rateTimer = setInterval(() => {
      this.currentMsgRate = this.messagesInCurrentWindow;
      this.messagesInCurrentWindow = 0;
    }, 1000);
  }

  public abstract start(): Promise<void>;
  public abstract stop(): Promise<void>;
  public abstract pause(): void;
  public abstract resume(): void;

  public getStatus(): StreamStatus {
    return this.status;
  }

  public getMessageCount(): number {
    return this.messageCount;
  }

  public getMessagesPerSec(): number {
    return this.currentMsgRate;
  }

  public getConfig(): ChatStreamConfig {
    return {
      id: this.id,
      url: this.url,
      platform: this.platform,
      channelName: this.channelName,
      status: this.status,
      messageCount: this.messageCount,
      messagesPerSec: this.currentMsgRate,
      createdAt: this.createdAt
    };
  }

  protected setStatus(newStatus: StreamStatus, errorMessage?: string) {
    this.status = newStatus;
    this.emit('status', newStatus, errorMessage);
  }

  protected emitMessage(message: ChatMessage) {
    if (this.status === 'paused') return;
    this.messageCount++;
    this.messagesInCurrentWindow++;
    this.emit('message', message);
  }

  protected cleanup() {
    if (this.rateTimer) {
      clearInterval(this.rateTimer);
      this.rateTimer = null;
    }
  }
}
