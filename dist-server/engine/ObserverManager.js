import { EventEmitter } from 'events';
import { TwitchObserver } from './observers/TwitchObserver.js';
import { YouTubeObserver } from './observers/YouTubeObserver.js';
import { GenericObserver } from './observers/GenericObserver.js';
export class ObserverManager extends EventEmitter {
    observers = new Map();
    recentMessages = new Map();
    maxHistoryPerChat = 50;
    metricsTimer = null;
    constructor() {
        super();
        this.metricsTimer = setInterval(() => {
            this.broadcastMetrics();
        }, 1000);
    }
    async addStream(urlStr) {
        const cleanUrl = urlStr.trim();
        if (!cleanUrl) {
            throw new Error('URL da stream não pode estar vazia.');
        }
        for (const obs of this.observers.values()) {
            if (obs.url.toLowerCase() === cleanUrl.toLowerCase()) {
                throw new Error(`A URL "${cleanUrl}" já está cadastrada.`);
            }
        }
        const { platform, channelName } = this.parseUrl(cleanUrl);
        const id = `chat_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
        let observer;
        if (platform === 'twitch') {
            observer = new TwitchObserver(id, cleanUrl, channelName);
        }
        else if (platform === 'youtube') {
            observer = new YouTubeObserver(id, cleanUrl, channelName);
        }
        else {
            observer = new GenericObserver(id, cleanUrl, channelName);
        }
        this.recentMessages.set(id, []);
        this.observers.set(id, observer);
        observer.on('message', (msg) => {
            const history = this.recentMessages.get(id) || [];
            history.push(msg);
            if (history.length > this.maxHistoryPerChat) {
                history.shift();
            }
            this.recentMessages.set(id, history);
            this.emit('newMessage', msg);
        });
        observer.on('status', (status, errorMessage) => {
            this.emit('statusChanged', id, status, errorMessage);
        });
        await observer.start();
        return observer.getConfig();
    }
    async removeStream(id) {
        const observer = this.observers.get(id);
        if (!observer)
            return;
        await observer.stop();
        this.observers.delete(id);
        this.recentMessages.delete(id);
        this.emit('streamRemoved', id);
    }
    pauseStream(id) {
        const observer = this.observers.get(id);
        if (observer) {
            observer.pause();
        }
    }
    resumeStream(id) {
        const observer = this.observers.get(id);
        if (observer) {
            observer.resume();
        }
    }
    getStreams() {
        return Array.from(this.observers.values()).map(obs => obs.getConfig());
    }
    getRecentMessages() {
        const result = {};
        for (const [id, msgs] of this.recentMessages.entries()) {
            result[id] = msgs;
        }
        return result;
    }
    broadcastMetrics() {
        const metrics = {};
        for (const [id, obs] of this.observers.entries()) {
            metrics[id] = {
                messageCount: obs.getMessageCount(),
                messagesPerSec: obs.getMessagesPerSec()
            };
        }
        this.emit('metricsUpdate', metrics);
    }
    parseUrl(urlStr) {
        let formattedUrl = urlStr;
        if (!formattedUrl.startsWith('http://') && !formattedUrl.startsWith('https://')) {
            formattedUrl = 'https://' + formattedUrl;
        }
        try {
            const parsed = new URL(formattedUrl);
            const hostname = parsed.hostname.toLowerCase();
            if (hostname.includes('twitch.tv')) {
                const pathSegments = parsed.pathname.split('/').filter(Boolean);
                const channelName = pathSegments[0] || 'twitch_user';
                return { platform: 'twitch', channelName };
            }
            if (hostname.includes('youtube.com') || hostname.includes('youtu.be')) {
                let channelName = 'YouTube Stream';
                if (parsed.searchParams.get('v')) {
                    channelName = `Video ${parsed.searchParams.get('v')}`;
                }
                else {
                    const pathSegments = parsed.pathname.split('/').filter(Boolean);
                    if (pathSegments.length > 0) {
                        channelName = pathSegments[pathSegments.length - 1];
                    }
                }
                return { platform: 'youtube', channelName };
            }
            const channelName = hostname.replace('www.', '');
            return { platform: 'generic', channelName };
        }
        catch (e) {
            return { platform: 'generic', channelName: urlStr };
        }
    }
    destroy() {
        if (this.metricsTimer)
            clearInterval(this.metricsTimer);
        for (const obs of this.observers.values()) {
            obs.stop();
        }
        this.observers.clear();
    }
}
