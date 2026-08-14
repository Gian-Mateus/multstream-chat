import { BaseObserver } from './BaseObserver.js';
export class GenericObserver extends BaseObserver {
    isManuallyPaused = false;
    timer = null;
    messages = [
        "Olá a todos no chat!",
        "Servidor rodando liso na mesma porta 🚀",
        "Qual o assunto de hoje?",
        "Show de bola essa aplicação em TypeScript",
        "WebSocket em tempo real é massa demais",
        "Monitorando mensagens em múltiplos canais!",
        "Muito top esse dashboard unificado",
        "Node + Express + Vite FTW ✨"
    ];
    users = [
        "Alex_Dev", "Carla_TS", "Bruno_Backend", "Fernanda_UI", "Diego_Fullstack", "Patricia_QA"
    ];
    constructor(id, url, channelName) {
        super(id, url, 'generic', channelName);
    }
    async start() {
        this.setStatus('connecting');
        setTimeout(() => {
            if (!this.isManuallyPaused) {
                this.setStatus('connected');
                this.loop();
            }
        }, 500);
    }
    loop() {
        if (this.timer)
            clearTimeout(this.timer);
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
    sendRandomMessage() {
        const author = this.users[Math.floor(Math.random() * this.users.length)];
        const text = this.messages[Math.floor(Math.random() * this.messages.length)];
        const message = {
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
        if (this.timer) {
            clearTimeout(this.timer);
            this.timer = null;
        }
        this.cleanup();
    }
}
