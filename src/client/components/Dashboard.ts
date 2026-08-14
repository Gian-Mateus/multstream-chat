import { ChatMessage, ChatStreamConfig, ServerWSMessage } from '@shared/types';
import { WebSocketService } from '../websocket';

export class Dashboard {
  private container: HTMLElement;
  private wsService: WebSocketService;
  private streams: Map<string, ChatStreamConfig> = new Map();
  private messages: Map<string, ChatMessage[]> = new Map();
  private searchFilters: Map<string, string> = new Map();
  private autoScroll: Map<string, boolean> = new Map();
  private totalMsgsPerSec = 0;

  constructor(container: HTMLElement, wsService: WebSocketService) {
    this.container = container;
    this.wsService = wsService;

    this.initLayout();
    this.bindEvents();
    this.listenWebSocket();
  }

  private initLayout(): void {
    this.container.innerHTML = `
      <nav class="navbar">
        <div class="nav-brand">
          <div class="brand-icon">⚡</div>
          <div class="brand-title">MultiChat Stream</div>
        </div>
        <div class="nav-stats">
          <button id="btn-open-modal" class="btn-info-connection" title="Ver dados de conexão para integração externa">
            🔌 Dados de Conexão
          </button>
          <div class="token-pill">
            <span class="token-label">🔑 WS Token:</span>
            <span id="token-val" class="token-val" title="Token de conexão WebSocket">...</span>
            <button id="btn-copy-token" class="btn-copy-token" title="Copiar Token">
              📋 Copiar
            </button>
          </div>
          <div class="stat-pill">
            <span>Canais Ativos:</span>
            <span id="stat-active-count" class="stat-val">0</span>
          </div>
          <div class="stat-pill">
            <span>Taxa Total:</span>
            <span id="stat-total-rate" class="stat-val">0 msg/s</span>
          </div>
          <div id="ws-status-badge" class="ws-status-badge ws-disconnected">
            <span class="dot"></span>
            <span id="ws-status-text">Desconectado</span>
          </div>
        </div>
      </nav>

      <main class="main-container">
        <section class="control-section">
          <div class="url-form-card">
            <div class="form-header">
              <h2 class="form-title">Adicionar Novo Chat de Live</h2>
              <p class="form-subtitle">Cole a URL do chat da Twitch, YouTube Live ou de qualquer stream para monitorar em tempo real.</p>
            </div>
            <form id="add-url-form" class="url-input-group">
              <input 
                type="text" 
                id="url-input" 
                class="url-input" 
                placeholder="Ex: https://twitch.tv/gaules ou https://youtube.com/watch?v=..." 
                required 
              />
              <button type="submit" class="btn-add">
                <span>+ Monitoring</span>
              </button>
            </form>
            <div class="presets-group">
              <span class="preset-label">Testes rápidos:</span>
              <button class="btn-preset" data-url="https://twitch.tv/gaules">
                🟣 Gaules (Twitch)
              </button>
              <button class="btn-preset" data-url="https://twitch.tv/shroud">
                🟣 Shroud (Twitch)
              </button>
              <button class="btn-preset" data-url="https://youtube.com/live/demo-stream">
                🔴 YouTube Live Demo
              </button>
              <button class="btn-preset" data-url="https://chat.stream.io/room1">
                🌐 Custom Room
              </button>
            </div>
          </div>
        </section>

        <section id="chat-grid" class="chat-grid">
          <!-- Chat Cards Will Be Rendered Dynamically Here -->
        </section>
      </main>

      <!-- CONNECTION INFO MODAL -->
      <div id="conn-modal" class="modal-overlay">
        <div class="modal-card">
          <div class="modal-header">
            <h3 class="modal-title">🔌 Dados para Conexão Externa WebSocket</h3>
            <button id="btn-close-modal" class="btn-modal-close">✕</button>
          </div>
          <div class="modal-body">
            <div class="info-box">
              <span class="info-label">Endereço WebSocket (WS URL):</span>
              <div class="info-field-group">
                <input type="text" id="modal-ws-url" class="info-input" readonly />
                <button class="btn-copy-token" id="btn-copy-ws-url">📋 Copiar URL</button>
              </div>
            </div>

            <div class="info-box">
              <span class="info-label">Token de Sessão Ativo (Auth Token):</span>
              <div class="info-field-group">
                <input type="text" id="modal-auth-token" class="info-input" readonly />
                <button class="btn-copy-token" id="btn-copy-auth-token">📋 Copiar Token</button>
              </div>
            </div>

            <div class="info-box">
              <span class="info-label">Exemplo de Conexão (JavaScript Browser / Node.js):</span>
              <pre class="code-block" id="modal-code-js"></pre>
            </div>

            <div class="info-box">
              <span class="info-label">Exemplo de Conexão (Python Websockets):</span>
              <pre class="code-block" id="modal-code-py"></pre>
            </div>
          </div>
        </div>
      </div>

      <div id="toast-container" class="toast-container"></div>
    `;
  }

  private bindEvents(): void {
    const modal = this.container.querySelector('#conn-modal') as HTMLElement;
    const openBtn = this.container.querySelector('#btn-open-modal');
    const closeBtn = this.container.querySelector('#btn-close-modal');

    openBtn?.addEventListener('click', () => {
      this.updateModalData();
      modal?.classList.add('active');
    });

    closeBtn?.addEventListener('click', () => {
      modal?.classList.remove('active');
    });

    modal?.addEventListener('click', (e) => {
      if (e.target === modal) {
        modal.classList.remove('active');
      }
    });
    const form = this.container.querySelector('#add-url-form') as HTMLFormElement;
    const urlInput = this.container.querySelector('#url-input') as HTMLInputElement;

    form?.addEventListener('submit', (e) => {
      e.preventDefault();
      const url = urlInput.value.trim();
      if (url) {
        this.wsService.addChat(url);
        urlInput.value = '';
      }
    });

    const presetBtns = this.container.querySelectorAll('.btn-preset');
    presetBtns.forEach(btn => {
      btn.addEventListener('click', () => {
        const url = btn.getAttribute('data-url');
        if (url) {
          this.wsService.addChat(url);
        }
      });
    });
  }

  private currentToken = '';

  private updateModalData(): void {
    const wsProtocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = `${wsProtocol}//${window.location.host}`;

    const wsUrlInput = this.container.querySelector('#modal-ws-url') as HTMLInputElement;
    const tokenInput = this.container.querySelector('#modal-auth-token') as HTMLInputElement;
    const codeJsEl = this.container.querySelector('#modal-code-js');
    const codePyEl = this.container.querySelector('#modal-code-py');

    if (wsUrlInput) wsUrlInput.value = wsUrl;
    if (tokenInput) tokenInput.value = this.currentToken || 'mc_token_live_...';

    if (codeJsEl) {
      codeJsEl.textContent = `// JavaScript / Node.js Connection Example
const ws = new WebSocket("${wsUrl}");

ws.onopen = () => {
  console.log("Conectado ao servidor MultiChat!");
};

ws.onmessage = (event) => {
  const data = JSON.parse(event.data);
  console.log("Evento recebido:", data);
};`;
    }

    if (codePyEl) {
      codePyEl.textContent = `# Python websockets Connection Example
import asyncio
import websockets
import json

async def listen_chat():
    uri = "${wsUrl}"
    async with websockets.connect(uri) as ws:
        print("Conectado ao MultiChat!")
        async for message in ws:
            data = json.loads(message)
            print("Novo Evento:", data)

asyncio.run(listen_chat())`;
    }

    // Modal Copy Buttons
    const copyWsBtn = this.container.querySelector('#btn-copy-ws-url');
    copyWsBtn?.replaceWith(copyWsBtn.cloneNode(true));
    this.container.querySelector('#btn-copy-ws-url')?.addEventListener('click', () => {
      navigator.clipboard.writeText(wsUrl);
      this.showToast('📋 URL WebSocket copiada!');
    });

    const copyTokenBtn = this.container.querySelector('#btn-copy-auth-token');
    copyTokenBtn?.replaceWith(copyTokenBtn.cloneNode(true));
    this.container.querySelector('#btn-copy-auth-token')?.addEventListener('click', () => {
      if (this.currentToken) {
        navigator.clipboard.writeText(this.currentToken);
        this.showToast('📋 Token de autenticação copiado!');
      }
    });
  }

  private listenWebSocket(): void {
    const copyBtn = this.container.querySelector('#btn-copy-token');
    copyBtn?.addEventListener('click', () => {
      if (this.currentToken) {
        navigator.clipboard.writeText(this.currentToken).then(() => {
          this.showToast('📋 Token copiado para a área de transferência!');
        }).catch(() => {
          this.showToast('Erro ao copiar token', true);
        });
      }
    });

    this.wsService.onStatusChange((status) => {
      const badge = this.container.querySelector('#ws-status-badge');
      const text = this.container.querySelector('#ws-status-text');

      if (!badge || !text) return;

      badge.className = `ws-status-badge ws-${status}`;
      if (status === 'connected') text.textContent = 'Conectado';
      else if (status === 'connecting') text.textContent = 'Conectando...';
      else text.textContent = 'Desconectado';
    });

    this.wsService.onMessage((msg: ServerWSMessage) => {
      switch (msg.type) {
        case 'INIT_STATE': {
          this.streams.clear();
          this.messages.clear();

          if (msg.payload.authToken) {
            this.currentToken = msg.payload.authToken;
            const tokenValEl = this.container.querySelector('#token-val');
            if (tokenValEl) {
              tokenValEl.textContent = this.currentToken;
              tokenValEl.setAttribute('title', `Token Completo: ${this.currentToken}`);
            }
          }

          msg.payload.streams.forEach(stream => {
            this.streams.set(stream.id, stream);
            this.autoScroll.set(stream.id, true);
          });

          for (const [id, msgs] of Object.entries(msg.payload.recentMessages)) {
            this.messages.set(id, msgs);
          }

          this.renderGrid();
          this.updateNavStats();
          break;
        }

        case 'CHAT_ADDED': {
          const { stream } = msg.payload;
          this.streams.set(stream.id, stream);
          this.messages.set(stream.id, []);
          this.autoScroll.set(stream.id, true);

          this.renderGrid();
          this.updateNavStats();
          this.showToast(`Chat "${stream.channelName}" adicionado com sucesso!`);
          break;
        }

        case 'CHAT_REMOVED': {
          const { chatId } = msg.payload;
          const stream = this.streams.get(chatId);
          this.streams.delete(chatId);
          this.messages.delete(chatId);
          this.autoScroll.delete(chatId);
          this.searchFilters.delete(chatId);

          const card = this.container.querySelector(`#card-${chatId}`);
          if (card) card.remove();

          this.renderGridIfEmpty();
          this.updateNavStats();
          if (stream) {
            this.showToast(`Chat "${stream.channelName}" removido.`);
          }
          break;
        }

        case 'CHAT_STATUS_CHANGED': {
          const { chatId, status } = msg.payload;
          const stream = this.streams.get(chatId);
          if (stream) {
            stream.status = status;
            this.updateCardHeader(chatId);
          }
          break;
        }

        case 'NEW_MESSAGE': {
          const { message } = msg.payload;
          const chatMsgs = this.messages.get(message.chatId) || [];
          chatMsgs.push(message);
          if (chatMsgs.length > 200) chatMsgs.shift();
          this.messages.set(message.chatId, chatMsgs);

          this.appendMessageToCard(message);
          break;
        }

        case 'METRICS_UPDATE': {
          const { metrics } = msg.payload;
          let totalRate = 0;

          for (const [id, m] of Object.entries(metrics)) {
            const stream = this.streams.get(id);
            if (stream) {
              stream.messageCount = m.messageCount;
              stream.messagesPerSec = m.messagesPerSec;
              totalRate += m.messagesPerSec;
              this.updateCardMetrics(id);
            }
          }

          this.totalMsgsPerSec = totalRate;
          this.updateNavStats();
          break;
        }

        case 'ERROR': {
          this.showToast(msg.payload.message, true);
          break;
        }
      }
    });
  }

  private updateNavStats(): void {
    const activeCountEl = this.container.querySelector('#stat-active-count');
    const totalRateEl = this.container.querySelector('#stat-total-rate');

    if (activeCountEl) activeCountEl.textContent = this.streams.size.toString();
    if (totalRateEl) totalRateEl.textContent = `${this.totalMsgsPerSec} msg/s`;
  }

  private renderGrid(): void {
    const grid = this.container.querySelector('#chat-grid');
    if (!grid) return;

    if (this.streams.size === 0) {
      grid.innerHTML = `
        <div class="empty-grid">
          <div class="empty-icon">📺</div>
          <h3 class="empty-title">Nenhum chat monitorado no momento</h3>
          <p>Cole uma URL acima ou clique em um dos testes rápidos para iniciar a transmissão em tempo real.</p>
        </div>
      `;
      return;
    }

    grid.innerHTML = '';
    this.streams.forEach((stream) => {
      const card = this.createCardElement(stream);
      grid.appendChild(card);

      const msgs = this.messages.get(stream.id) || [];
      const msgsContainer = card.querySelector(`.messages-container`) as HTMLElement;
      if (msgsContainer) {
        msgs.forEach(msg => {
          msgsContainer.appendChild(this.createMessageElement(msg));
        });
        msgsContainer.scrollTop = msgsContainer.scrollHeight;
      }
    });
  }

  private renderGridIfEmpty(): void {
    if (this.streams.size === 0) {
      this.renderGrid();
    }
  }

  private createCardElement(stream: ChatStreamConfig): HTMLElement {
    const card = document.createElement('div');
    card.className = 'chat-card';
    card.id = `card-${stream.id}`;

    const platformClass = `platform-${stream.platform}`;
    const platformLabel = stream.platform === 'twitch' ? 'TWITCH' : stream.platform === 'youtube' ? 'YOUTUBE' : 'GENERIC';
    const isPaused = stream.status === 'paused';

    card.innerHTML = `
      <div class="card-header">
        <div class="channel-info">
          <div class="platform-icon ${platformClass}">
            ${platformLabel.charAt(0)}
          </div>
          <div class="channel-meta">
            <span class="channel-name" title="${stream.channelName}">${stream.channelName}</span>
            <a href="${stream.url}" target="_blank" rel="noopener noreferrer" class="channel-url" title="${stream.url}">
              ${this.truncateUrl(stream.url)}
            </a>
          </div>
        </div>
        <div class="card-controls">
          <button class="btn-icon btn-pause" id="btn-pause-${stream.id}" title="${isPaused ? 'Retomar' : 'Pausar'}">
            ${isPaused ? '▶' : '⏸'}
          </button>
          <button class="btn-icon btn-delete" id="btn-delete-${stream.id}" title="Remover Chat">
            🗑
          </button>
        </div>
      </div>

      <div class="card-metrics" id="metrics-${stream.id}">
        <div class="status-indicator status-${stream.status}">
          <span class="status-dot"></span>
          <span class="status-label">${stream.status.toUpperCase()}</span>
        </div>
        <div class="msg-rate">
          <span id="rate-val-${stream.id}">${stream.messagesPerSec} msg/s</span> | 
          <span id="count-val-${stream.id}">${stream.messageCount} msgs</span>
        </div>
      </div>

      <div class="card-toolbar">
        <input 
          type="text" 
          class="search-input" 
          id="search-${stream.id}" 
          placeholder="Filtrar por autor ou texto..." 
        />
      </div>

      <div class="messages-container" id="msgs-${stream.id}"></div>
    `;

    const pauseBtn = card.querySelector(`#btn-pause-${stream.id}`);
    pauseBtn?.addEventListener('click', () => {
      const current = this.streams.get(stream.id);
      if (!current) return;
      if (current.status === 'paused') {
        this.wsService.resumeChat(stream.id);
      } else {
        this.wsService.pauseChat(stream.id);
      }
    });

    const deleteBtn = card.querySelector(`#btn-delete-${stream.id}`);
    deleteBtn?.addEventListener('click', () => {
      this.wsService.removeChat(stream.id);
    });

    const searchInput = card.querySelector(`#search-${stream.id}`) as HTMLInputElement;
    searchInput?.addEventListener('input', (e) => {
      const val = (e.target as HTMLInputElement).value.toLowerCase();
      this.searchFilters.set(stream.id, val);
      this.applyFilter(stream.id);
    });

    const msgsContainer = card.querySelector(`#msgs-${stream.id}`) as HTMLElement;
    msgsContainer?.addEventListener('scroll', () => {
      const isAtBottom = msgsContainer.scrollHeight - msgsContainer.scrollTop - msgsContainer.clientHeight < 40;
      this.autoScroll.set(stream.id, isAtBottom);
    });

    return card;
  }

  private updateCardHeader(chatId: string): void {
    const stream = this.streams.get(chatId);
    if (!stream) return;

    const card = this.container.querySelector(`#card-${chatId}`);
    if (!card) return;

    const pauseBtn = card.querySelector(`#btn-pause-${chatId}`);
    if (pauseBtn) {
      const isPaused = stream.status === 'paused';
      pauseBtn.textContent = isPaused ? '▶' : '⏸';
      pauseBtn.setAttribute('title', isPaused ? 'Retomar' : 'Pausar');
    }

    const metrics = card.querySelector(`#metrics-${chatId}`);
    if (metrics) {
      metrics.querySelector('.status-indicator')!.className = `status-indicator status-${stream.status}`;
      metrics.querySelector('.status-label')!.textContent = stream.status.toUpperCase();
    }
  }

  private updateCardMetrics(chatId: string): void {
    const stream = this.streams.get(chatId);
    if (!stream) return;

    const rateVal = this.container.querySelector(`#rate-val-${chatId}`);
    const countVal = this.container.querySelector(`#count-val-${chatId}`);

    if (rateVal) rateVal.textContent = `${stream.messagesPerSec} msg/s`;
    if (countVal) countVal.textContent = `${stream.messageCount} msgs`;
  }

  private appendMessageToCard(message: ChatMessage): void {
    const msgsContainer = this.container.querySelector(`#msgs-${message.chatId}`) as HTMLElement;
    if (!msgsContainer) return;

    const msgEl = this.createMessageElement(message);

    const filter = this.searchFilters.get(message.chatId) || '';
    if (filter) {
      const matches = message.author.toLowerCase().includes(filter) || message.content.toLowerCase().includes(filter);
      if (!matches) {
        msgEl.style.display = 'none';
      }
    }

    msgsContainer.appendChild(msgEl);

    if (msgsContainer.children.length > 150) {
      msgsContainer.removeChild(msgsContainer.firstElementChild!);
    }

    if (this.autoScroll.get(message.chatId) !== false) {
      msgsContainer.scrollTop = msgsContainer.scrollHeight;
    }
  }

  private applyFilter(chatId: string): void {
    const msgsContainer = this.container.querySelector(`#msgs-${chatId}`) as HTMLElement;
    if (!msgsContainer) return;

    const filter = (this.searchFilters.get(chatId) || '').toLowerCase();
    const chatMsgs = this.messages.get(chatId) || [];

    msgsContainer.innerHTML = '';
    chatMsgs.forEach(msg => {
      if (!filter || msg.author.toLowerCase().includes(filter) || msg.content.toLowerCase().includes(filter)) {
        msgsContainer.appendChild(this.createMessageElement(msg));
      }
    });

    if (this.autoScroll.get(chatId) !== false) {
      msgsContainer.scrollTop = msgsContainer.scrollHeight;
    }
  }

  private createMessageElement(msg: ChatMessage): HTMLElement {
    const div = document.createElement('div');
    div.className = 'msg-item';

    const timeStr = new Date(msg.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    const badgesHtml = (msg.badges || []).map(b => `<span class="msg-badge">${b.name}</span>`).join('');
    const avatarUrl = msg.avatar || `https://api.dicebear.com/7.x/identicon/svg?seed=${encodeURIComponent(msg.author)}`;

    div.innerHTML = `
      <img class="msg-avatar" src="${avatarUrl}" alt="${msg.author}" loading="lazy" />
      <div class="msg-content-wrapper">
        <div class="msg-meta">
          <span class="msg-time">${timeStr}</span>
          <span class="msg-author" style="color: ${msg.color || '#F3F4F6'}">${msg.author}</span>
          ${badgesHtml}
        </div>
        <div class="msg-text">${this.escapeHtml(msg.content)}</div>
      </div>
    `;

    return div;
  }

  private truncateUrl(url: string): string {
    try {
      const parsed = new URL(url);
      return parsed.hostname + parsed.pathname;
    } catch {
      return url.length > 30 ? url.substring(0, 30) + '...' : url;
    }
  }

  private escapeHtml(text: string): string {
    return text
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  }

  private showToast(message: string, isError = false): void {
    const container = this.container.querySelector('#toast-container');
    if (!container) return;

    const toast = document.createElement('div');
    toast.className = `toast ${isError ? 'toast-error' : ''}`;
    toast.textContent = message;

    container.appendChild(toast);

    setTimeout(() => {
      toast.remove();
    }, 4000);
  }
}
