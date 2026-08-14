import { EventEmitter } from 'events';
export class BaseObserver extends EventEmitter {
    id;
    url;
    platform;
    channelName;
    createdAt;
    status = 'connecting';
    messageCount = 0;
    messagesInCurrentWindow = 0;
    currentMsgRate = 0;
    rateTimer = null;
    constructor(id, url, platform, channelName) {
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
    getStatus() {
        return this.status;
    }
    getMessageCount() {
        return this.messageCount;
    }
    getMessagesPerSec() {
        return this.currentMsgRate;
    }
    getConfig() {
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
    setStatus(newStatus, errorMessage) {
        this.status = newStatus;
        this.emit('status', newStatus, errorMessage);
    }
    emitMessage(message) {
        if (this.status === 'paused')
            return;
        this.messageCount++;
        this.messagesInCurrentWindow++;
        this.emit('message', message);
    }
    cleanup() {
        if (this.rateTimer) {
            clearInterval(this.rateTimer);
            this.rateTimer = null;
        }
    }
}
