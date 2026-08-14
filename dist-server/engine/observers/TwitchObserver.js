import WebSocket from 'ws';
import { BaseObserver } from './BaseObserver.js';
export class TwitchObserver extends BaseObserver {
    ws = null;
    isManuallyPaused = false;
    reconnectAttempts = 0;
    maxReconnectAttempts = 5;
    reconnectTimer = null;
    config;
    constructor(id, url, channelName, config) {
        super(id, url, 'twitch', channelName.toLowerCase());
        this.config = config || {
            serverUrl: 'wss://irc-ws.chat.twitch.tv:443',
            nickPrefix: 'justinfan',
            capabilities: ['twitch.tv/tags', 'twitch.tv/commands'],
            maxReconnectAttempts: 5
        };
        this.maxReconnectAttempts = this.config.maxReconnectAttempts;
    }
    updateConfig(config) {
        this.config = config;
        this.maxReconnectAttempts = config.maxReconnectAttempts;
        if (this.ws) {
            this.stop().then(() => this.start());
        }
    }
    async start() {
        this.setStatus('connecting');
        this.connect();
    }
    connect() {
        try {
            const serverUrl = this.config.serverUrl || 'wss://irc-ws.chat.twitch.tv:443';
            this.ws = new WebSocket(serverUrl);
            this.ws.on('open', () => {
                this.reconnectAttempts = 0;
                const caps = (this.config.capabilities && this.config.capabilities.length > 0)
                    ? this.config.capabilities.join(' ')
                    : 'twitch.tv/tags twitch.tv/commands';
                this.ws?.send(`CAP REQ :${caps}`);
                if (this.config.oauthToken && this.config.oauthToken.trim()) {
                    const token = this.config.oauthToken.startsWith('oauth:') ? this.config.oauthToken : `oauth:${this.config.oauthToken}`;
                    this.ws?.send(`PASS ${token}`);
                }
                const nick = this.config.nickPrefix ? `${this.config.nickPrefix}${Math.floor(10000 + Math.random() * 89999)}` : `justinfan${Math.floor(10000 + Math.random() * 89999)}`;
                this.ws?.send(`NICK ${nick}`);
                this.ws?.send(`JOIN #${this.channelName}`);
                if (!this.isManuallyPaused) {
                    this.setStatus('connected');
                }
                else {
                    this.setStatus('paused');
                }
            });
            this.ws.on('message', (data) => {
                const rawString = data.toString();
                this.handleIrcMessage(rawString);
            });
            this.ws.on('error', (err) => {
                console.error(`[TwitchObserver ${this.channelName}] WS error:`, err.message);
                this.setStatus('error', err.message);
            });
            this.ws.on('close', () => {
                if (this.status !== 'disconnected') {
                    this.handleReconnect();
                }
            });
        }
        catch (err) {
            this.setStatus('error', err?.message || 'Failed to connect to Twitch IRC');
        }
    }
    handleReconnect() {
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
    handleIrcMessage(raw) {
        const lines = raw.split('\r\n');
        for (const line of lines) {
            if (!line.trim())
                continue;
            if (line.startsWith('PING')) {
                this.ws?.send('PONG :tmi.twitch.tv');
                continue;
            }
            if (line.includes('PRIVMSG')) {
                this.parsePrivMsg(line);
            }
        }
    }
    parsePrivMsg(line) {
        try {
            let tagsRaw = '';
            let rest = line;
            if (line.startsWith('@')) {
                const firstSpace = line.indexOf(' ');
                tagsRaw = line.substring(1, firstSpace);
                rest = line.substring(firstSpace + 1);
            }
            const tags = {};
            tagsRaw.split(';').forEach(tag => {
                const [k, v] = tag.split('=');
                if (k)
                    tags[k] = v || '';
            });
            const privmsgIdx = rest.indexOf('PRIVMSG');
            if (privmsgIdx === -1)
                return;
            const afterPrivmsg = rest.substring(privmsgIdx);
            const colonIdx = afterPrivmsg.indexOf(' :');
            if (colonIdx === -1)
                return;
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
            if (isBroadcaster)
                badges.push({ name: 'Streamer' });
            if (isMod)
                badges.push({ name: 'Mod' });
            if (isSub)
                badges.push({ name: 'Sub' });
            const message = {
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
        }
        catch (e) {
            // Ignore invalid line
        }
    }
    pause() {
        this.isManuallyPaused = true;
        this.setStatus('paused');
    }
    resume() {
        this.isManuallyPaused = false;
        if (this.ws && this.ws.readyState === WebSocket.OPEN) {
            this.setStatus('connected');
        }
        else {
            this.start();
        }
    }
    async stop() {
        if (this.reconnectTimer)
            clearTimeout(this.reconnectTimer);
        this.setStatus('disconnected');
        if (this.ws) {
            this.ws.removeAllListeners();
            this.ws.close();
            this.ws = null;
        }
        this.cleanup();
    }
}
