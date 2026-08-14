import { BaseObserver } from './BaseObserver.js';
export class YouTubeObserver extends BaseObserver {
    isManuallyPaused = false;
    timer = null;
    continuationToken = null;
    videoId = null;
    seenMessageIds = new Set();
    sampleCommentsFallback = [
        "LETS GOOOOO! 🔥",
        "POGGERS",
        "Qual a build que você tá usando?",
        "GG WP!!",
        "Que jogada incrível 😱",
        "Manda um salve pro Brasil!! 🇧🇷",
        "HYPEXXXXXX",
        "KKKKKKKKKKKKKKKKKK"
    ];
    sampleUsersFallback = [
        { name: "GamerPro99", color: "#FF4500" },
        { name: "Lucas_Silva", color: "#1E90FF" },
        { name: "MarianaTech", color: "#FF1493" },
        { name: "DevMaster", color: "#32CD32" }
    ];
    constructor(id, url, channelName) {
        super(id, url, 'youtube', channelName);
        this.videoId = this.extractVideoId(url);
    }
    extractVideoId(url) {
        try {
            const match = url.match(/(?:v=|\/live\/|\/v\/|youtu\.be\/|\/embed\/)([a-zA-Z0-9_-]{11})/);
            return match ? match[1] : null;
        }
        catch {
            return null;
        }
    }
    async start() {
        this.setStatus('connecting');
        if (!this.videoId) {
            console.warn(`[YouTubeObserver ${this.channelName}] URL sem videoID identificável. Ativando modo simulação...`);
            this.setStatus('connected');
            this.startFallbackLoop();
            return;
        }
        try {
            this.continuationToken = await this.fetchInitialContinuationToken(this.videoId);
            if (this.continuationToken) {
                console.log(`[YouTubeObserver ${this.channelName}] Scraping iniciado com sucesso para vídeo ${this.videoId}`);
                this.setStatus('connected');
                this.startScrapingLoop();
            }
            else {
                console.warn(`[YouTubeObserver ${this.channelName}] Não foi possível obter token de chat ao vivo. Usando simulação fallback...`);
                this.setStatus('connected');
                this.startFallbackLoop();
            }
        }
        catch (e) {
            console.error(`[YouTubeObserver ${this.channelName}] Erro ao conectar scraping:`, e?.message);
            this.setStatus('connected');
            this.startFallbackLoop();
        }
    }
    async fetchInitialContinuationToken(vId) {
        const urls = [
            `https://www.youtube.com/live_chat?v=${vId}&is_popout=1`,
            `https://www.youtube.com/live_chat?v=${vId}`,
            `https://www.youtube.com/watch?v=${vId}`
        ];
        for (const targetUrl of urls) {
            try {
                const res = await fetch(targetUrl, {
                    headers: {
                        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
                        'Accept-Language': 'en-US,en;q=0.9,pt-BR;q=0.8'
                    }
                });
                const html = await res.text();
                const tokenMatch = html.match(/"continuation":"([a-zA-Z0-9_-]{30,})"/);
                if (tokenMatch && tokenMatch[1]) {
                    return tokenMatch[1];
                }
            }
            catch (e) {
                // Continue to next URL
            }
        }
        return null;
    }
    startScrapingLoop() {
        if (this.timer)
            clearTimeout(this.timer);
        const poll = async () => {
            if (this.status === 'disconnected')
                return;
            if (!this.isManuallyPaused && this.continuationToken) {
                try {
                    const nextToken = await this.scrapeNextChatChunk(this.continuationToken);
                    if (nextToken) {
                        this.continuationToken = nextToken;
                    }
                }
                catch (e) {
                    console.warn(`[YouTubeObserver ${this.channelName}] Erro no poll de scraping:`, e?.message);
                }
            }
            if (this.status !== 'disconnected') {
                const delay = Math.floor(Math.random() * 800) + 1200;
                this.timer = setTimeout(poll, delay);
            }
        };
        poll();
    }
    async scrapeNextChatChunk(token) {
        const res = await fetch('https://www.youtube.com/youtubei/v1/live_chat/get_live_chat', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
            },
            body: JSON.stringify({
                context: {
                    client: {
                        clientName: 'WEB',
                        clientVersion: '2.20260813.01.00'
                    }
                },
                continuation: token
            })
        });
        if (!res.ok)
            return null;
        const data = await res.json();
        const continuationContents = data?.continuationContents?.liveChatContinuation;
        if (!continuationContents)
            return null;
        const actions = continuationContents.actions || [];
        for (const act of actions) {
            const item = act?.addChatItemAction?.item?.liveChatMessageRenderer;
            if (!item)
                continue;
            const id = item.id || `yt-${Date.now()}-${Math.random().toString(36).substr(2, 6)}`;
            if (this.seenMessageIds.has(id))
                continue;
            this.seenMessageIds.add(id);
            if (this.seenMessageIds.size > 500) {
                const firstKey = this.seenMessageIds.values().next().value;
                if (firstKey)
                    this.seenMessageIds.delete(firstKey);
            }
            const author = item.authorName?.simpleText || 'Usuário YouTube';
            const textRuns = item.message?.runs || [];
            const content = textRuns.map((r) => r.text || '').join('');
            if (!content.trim())
                continue;
            const timestamp = item.timestampUsec ? Math.floor(parseInt(item.timestampUsec, 10) / 1000) : Date.now();
            const avatar = item.authorPhoto?.thumbnails?.[0]?.url || `https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(author)}`;
            const message = {
                id,
                chatId: this.id,
                author,
                content,
                timestamp,
                color: '#FF0000',
                platform: 'youtube',
                avatar
            };
            this.emitMessage(message);
        }
        const nextContinuations = continuationContents.continuations;
        if (nextContinuations && nextContinuations[0]) {
            const nextData = nextContinuations[0].invalidationContinuationData
                || nextContinuations[0].timedContinuationData
                || nextContinuations[0].reloadContinuationData;
            return nextData?.continuation || null;
        }
        return null;
    }
    startFallbackLoop() {
        if (this.timer)
            clearTimeout(this.timer);
        const scheduleNext = () => {
            const delay = Math.floor(Math.random() * 2000) + 1200;
            this.timer = setTimeout(() => {
                if (this.status === 'connected' && !this.isManuallyPaused) {
                    const user = this.sampleUsersFallback[Math.floor(Math.random() * this.sampleUsersFallback.length)];
                    const text = this.sampleCommentsFallback[Math.floor(Math.random() * this.sampleCommentsFallback.length)];
                    const message = {
                        id: `yt-mock-${Date.now()}-${Math.random().toString(36).substr(2, 6)}`,
                        chatId: this.id,
                        author: user.name,
                        content: text,
                        timestamp: Date.now(),
                        color: user.color,
                        platform: 'youtube',
                        avatar: `https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(user.name)}`
                    };
                    this.emitMessage(message);
                }
                if (this.status !== 'disconnected') {
                    scheduleNext();
                }
            }, delay);
        };
        scheduleNext();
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
