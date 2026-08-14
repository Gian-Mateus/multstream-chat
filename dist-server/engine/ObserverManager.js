import fs from 'fs';
import path from 'path';
import { EventEmitter } from 'events';
import { TwitchObserver } from './observers/TwitchObserver.js';
import { YouTubeObserver } from './observers/YouTubeObserver.js';
import { GenericObserver } from './observers/GenericObserver.js';
export class ObserverManager extends EventEmitter {
    observers = new Map();
    recentMessages = new Map();
    maxHistoryPerChat = 50;
    metricsTimer = null;
    storageFile;
    twitchConfigFile;
    twitchConfig;
    constructor() {
        super();
        const dataDir = path.resolve(process.cwd(), 'data');
        if (!fs.existsSync(dataDir)) {
            fs.mkdirSync(dataDir, { recursive: true });
        }
        this.storageFile = path.resolve(dataDir, 'streams.json');
        this.twitchConfigFile = path.resolve(dataDir, 'twitch_config.json');
        this.twitchConfig = this.loadTwitchConfig();
        this.metricsTimer = setInterval(() => {
            this.broadcastMetrics();
        }, 1000);
    }
    getTwitchConfig() {
        return { ...this.twitchConfig };
    }
    loadTwitchConfig() {
        const defaultConfig = {
            serverUrl: 'wss://irc-ws.chat.twitch.tv:443',
            nickPrefix: 'justinfan',
            oauthToken: '',
            capabilities: ['twitch.tv/tags', 'twitch.tv/commands'],
            maxReconnectAttempts: 5
        };
        try {
            if (fs.existsSync(this.twitchConfigFile)) {
                const raw = fs.readFileSync(this.twitchConfigFile, 'utf-8');
                return { ...defaultConfig, ...JSON.parse(raw) };
            }
        }
        catch (e) {
            console.error('[ObserverManager] Erro ao carregar twitch_config.json:', e);
        }
        return defaultConfig;
    }
    updateTwitchConfig(newConfig) {
        this.twitchConfig = { ...newConfig };
        try {
            fs.writeFileSync(this.twitchConfigFile, JSON.stringify(this.twitchConfig, null, 2), 'utf-8');
        }
        catch (e) {
            console.error('[ObserverManager] Erro ao salvar twitch_config.json:', e);
        }
        // Update active Twitch Observers
        for (const observer of this.observers.values()) {
            if (observer instanceof TwitchObserver) {
                observer.updateConfig(this.twitchConfig);
            }
        }
    }
    async loadSavedStreams() {
        try {
            if (fs.existsSync(this.storageFile)) {
                const raw = fs.readFileSync(this.storageFile, 'utf-8');
                const savedUrls = JSON.parse(raw);
                if (Array.isArray(savedUrls) && savedUrls.length > 0) {
                    console.log(`[ObserverManager] Carregando ${savedUrls.length} URLs salvas do disco...`);
                    for (const url of savedUrls) {
                        try {
                            await this.addStreamSilently(url);
                        }
                        catch (e) {
                            console.warn(`[ObserverManager] Erro ao restaurar URL "${url}":`, e);
                        }
                    }
                    return;
                }
            }
        }
        catch (e) {
            console.error('[ObserverManager] Erro ao carregar streams salvas:', e);
        }
        // Fallback seed streams if file doesn't exist
        await this.addStreamSilently('https://twitch.tv/gaules');
        await this.addStreamSilently('https://youtube.com/live/demo-stream');
    }
    saveStreams() {
        try {
            const urls = Array.from(this.observers.values()).map(obs => obs.url);
            fs.writeFileSync(this.storageFile, JSON.stringify(urls, null, 2), 'utf-8');
        }
        catch (e) {
            console.error('[ObserverManager] Erro ao salvar streams no arquivo JSON:', e);
        }
    }
    async addStreamSilently(urlStr) {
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
            observer = new TwitchObserver(id, cleanUrl, channelName, this.twitchConfig);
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
    async addStream(urlStr) {
        const config = await this.addStreamSilently(urlStr);
        this.saveStreams();
        return config;
    }
    async removeStream(id) {
        const observer = this.observers.get(id);
        if (!observer)
            return;
        await observer.stop();
        this.observers.delete(id);
        this.recentMessages.delete(id);
        this.saveStreams();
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
