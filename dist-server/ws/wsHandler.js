import { WebSocket } from 'ws';
export function setupWebSocket(wss, observerManager) {
    const broadcast = (msg) => {
        const json = JSON.stringify(msg);
        wss.clients.forEach(client => {
            if (client.readyState === WebSocket.OPEN) {
                client.send(json);
            }
        });
    };
    const sendToClient = (ws, msg) => {
        if (ws.readyState === WebSocket.OPEN) {
            ws.send(JSON.stringify(msg));
        }
    };
    observerManager.on('newMessage', (message) => {
        broadcast({
            type: 'NEW_MESSAGE',
            payload: { message }
        });
    });
    observerManager.on('statusChanged', (chatId, status, errorMessage) => {
        broadcast({
            type: 'CHAT_STATUS_CHANGED',
            payload: { chatId, status, errorMessage }
        });
    });
    observerManager.on('metricsUpdate', (metrics) => {
        broadcast({
            type: 'METRICS_UPDATE',
            payload: { metrics }
        });
    });
    observerManager.on('streamRemoved', (chatId) => {
        broadcast({
            type: 'CHAT_REMOVED',
            payload: { chatId }
        });
    });
    // Generate session token
    const sessionToken = `mc_token_live_${Math.random().toString(36).substring(2, 10)}${Date.now().toString(36)}`;
    // Client Connection Handler
    wss.on('connection', (ws, req) => {
        console.log('[WebSocket] Novo cliente conectado:', req.socket.remoteAddress);
        // Send initial state with session authToken and twitchConfig
        sendToClient(ws, {
            type: 'INIT_STATE',
            payload: {
                streams: observerManager.getStreams(),
                recentMessages: observerManager.getRecentMessages(),
                authToken: sessionToken,
                twitchConfig: observerManager.getTwitchConfig()
            }
        });
        ws.on('message', async (raw) => {
            try {
                const clientMsg = JSON.parse(raw.toString());
                switch (clientMsg.type) {
                    case 'ADD_CHAT': {
                        try {
                            const stream = await observerManager.addStream(clientMsg.payload.url);
                            broadcast({
                                type: 'CHAT_ADDED',
                                payload: { stream }
                            });
                        }
                        catch (err) {
                            sendToClient(ws, {
                                type: 'ERROR',
                                payload: { message: err?.message || 'Erro ao adicionar chat' }
                            });
                        }
                        break;
                    }
                    case 'REMOVE_CHAT': {
                        await observerManager.removeStream(clientMsg.payload.chatId);
                        break;
                    }
                    case 'PAUSE_CHAT': {
                        observerManager.pauseStream(clientMsg.payload.chatId);
                        break;
                    }
                    case 'RESUME_CHAT': {
                        observerManager.resumeStream(clientMsg.payload.chatId);
                        break;
                    }
                    case 'UPDATE_TWITCH_CONFIG': {
                        observerManager.updateTwitchConfig(clientMsg.payload);
                        broadcast({
                            type: 'TWITCH_CONFIG_UPDATED',
                            payload: { config: observerManager.getTwitchConfig() }
                        });
                        break;
                    }
                    case 'GET_STATE': {
                        sendToClient(ws, {
                            type: 'INIT_STATE',
                            payload: {
                                streams: observerManager.getStreams(),
                                recentMessages: observerManager.getRecentMessages(),
                                authToken: sessionToken,
                                twitchConfig: observerManager.getTwitchConfig()
                            }
                        });
                        break;
                    }
                }
            }
            catch (err) {
                console.error('[WebSocket] Erro ao processar mensagem:', err);
            }
        });
        ws.on('close', () => {
            console.log('[WebSocket] Cliente desconectado');
        });
        ws.on('error', (err) => {
            console.error('[WebSocket] Erro na conexão:', err);
        });
    });
}
