import http from 'http';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import express from 'express';
import cors from 'cors';
import { WebSocketServer } from 'ws';
import { ObserverManager } from './engine/ObserverManager.js';
import { setupWebSocket } from './ws/wsHandler.js';
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');
const PORT = process.env.PORT || 3000;
const isProd = process.env.NODE_ENV === 'production';
async function startServer() {
    const app = express();
    app.use(cors());
    app.use(express.json());
    const server = http.createServer(app);
    const wss = new WebSocketServer({ server });
    const observerManager = new ObserverManager();
    setupWebSocket(wss, observerManager);
    // REST API Endpoints
    app.get('/api/health', (req, res) => {
        res.json({
            status: 'ok',
            mode: isProd ? 'production' : 'development',
            uptime: process.uptime(),
            activeStreamsCount: observerManager.getStreams().length,
            timestamp: new Date().toISOString()
        });
    });
    app.get('/api/streams', (req, res) => {
        res.json(observerManager.getStreams());
    });
    // Integration with Vite Dev Server or Production Static Files
    if (!isProd) {
        console.log('[Server] Integrando Vite Dev Middleware no Express...');
        const { createServer: createViteServer } = await import('vite');
        const vite = await createViteServer({
            server: { middlewareMode: true },
            appType: 'custom',
            root: rootDir
        });
        app.use(vite.middlewares);
        app.use('*', async (req, res, next) => {
            const url = req.originalUrl;
            try {
                let template = fs.readFileSync(path.resolve(rootDir, 'index.html'), 'utf-8');
                template = await vite.transformIndexHtml(url, template);
                res.status(200).set({ 'Content-Type': 'text/html' }).end(template);
            }
            catch (e) {
                vite.ssrFixStacktrace(e);
                next(e);
            }
        });
    }
    else {
        console.log('[Server] Servindo arquivos estáticos de produção (dist)...');
        const distPath = path.resolve(rootDir, 'dist');
        app.use(express.static(distPath));
        app.use('*', (req, res) => {
            res.sendFile(path.resolve(distPath, 'index.html'));
        });
    }
    // Seed default demonstration streams
    try {
        console.log('[Server] Inicializando canais de demonstração...');
        await observerManager.addStream('https://twitch.tv/gaules');
        await observerManager.addStream('https://youtube.com/live/demo-stream');
    }
    catch (err) {
        console.error('[Server] Erro ao adicionar canais padrões:', err);
    }
    server.listen(PORT, () => {
        console.log(`=======================================================`);
        console.log(`🚀 MultiChat Fullstack Ativo em: http://localhost:${PORT}`);
        console.log(`📡 WebSocket escutando na mesma porta: ws://localhost:${PORT}`);
        console.log(`⚙️  Modo: ${isProd ? 'PRODUÇÃO' : 'DESENVOLVIMENTO (Vite Dev Middleware)'}`);
        console.log(`=======================================================`);
    });
    process.on('SIGINT', () => {
        console.log('\n[Server] Encerrando servidor e observadores...');
        observerManager.destroy();
        wss.close();
        server.close(() => {
            process.exit(0);
        });
    });
}
startServer().catch(err => {
    console.error('[Server] Falha fatal ao inicializar servidor:', err);
});
