import { BaseObserver } from './BaseObserver.js';
export class YouTubeObserver extends BaseObserver {
    isManuallyPaused = false;
    pollInterval = null;
    sampleComments = [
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
    sampleUsers = [
        { name: "GamerPro99", color: "#FF4500", badge: "Member" },
        { name: "Lucas_Silva", color: "#1E90FF" },
        { name: "MarianaTech", color: "#FF1493", badge: "Mod" },
        { name: "DevMaster", color: "#32CD32", badge: "Member" },
        { name: "StreamFanatic", color: "#FFD700" },
        { name: "Ana_Play", color: "#8A2BE2" },
        { name: "CodeNinja", color: "#00FFFF", badge: "Mod" },
        { name: "PedroLive", color: "#FF6347" }
    ];
    constructor(id, url, channelName) {
        super(id, url, 'youtube', channelName);
    }
    async start() {
        this.setStatus('connecting');
        setTimeout(() => {
            if (!this.isManuallyPaused) {
                this.setStatus('connected');
                this.startPolling();
            }
        }, 800);
    }
    startPolling() {
        if (this.pollInterval)
            clearInterval(this.pollInterval);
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
    generateLiveMessage() {
        const user = this.sampleUsers[Math.floor(Math.random() * this.sampleUsers.length)];
        const text = this.sampleComments[Math.floor(Math.random() * this.sampleComments.length)];
        const message = {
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
    pause() {
        this.isManuallyPaused = true;
        this.setStatus('paused');
    }
    resume() {
        this.isManuallyPaused = false;
        this.setStatus('connected');
    }
    async stop() {
        this.setStatus('disconnected');
        if (this.pollInterval) {
            clearTimeout(this.pollInterval);
            this.pollInterval = null;
        }
        this.cleanup();
    }
}
