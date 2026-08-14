var p=Object.defineProperty;var m=(l,t,e)=>t in l?p(l,t,{enumerable:!0,configurable:!0,writable:!0,value:e}):l[t]=e;var c=(l,t,e)=>m(l,typeof t!="symbol"?t+"":t,e);(function(){const t=document.createElement("link").relList;if(t&&t.supports&&t.supports("modulepreload"))return;for(const a of document.querySelectorAll('link[rel="modulepreload"]'))s(a);new MutationObserver(a=>{for(const o of a)if(o.type==="childList")for(const n of o.addedNodes)n.tagName==="LINK"&&n.rel==="modulepreload"&&s(n)}).observe(document,{childList:!0,subtree:!0});function e(a){const o={};return a.integrity&&(o.integrity=a.integrity),a.referrerPolicy&&(o.referrerPolicy=a.referrerPolicy),a.crossOrigin==="use-credentials"?o.credentials="include":a.crossOrigin==="anonymous"?o.credentials="omit":o.credentials="same-origin",o}function s(a){if(a.ep)return;a.ep=!0;const o=e(a);fetch(a.href,o)}})();class v{constructor(t){c(this,"ws",null);c(this,"url");c(this,"handlers",new Set);c(this,"statusHandlers",new Set);c(this,"reconnectAttempts",0);c(this,"maxReconnectAttempts",10);c(this,"reconnectTimer",null);c(this,"connectionStatus","disconnected");this.url=t}connect(){if(!(this.ws&&(this.ws.readyState===WebSocket.OPEN||this.ws.readyState===WebSocket.CONNECTING))){this.setStatus("connecting");try{this.ws=new WebSocket(this.url),this.ws.onopen=()=>{console.log("[WS Service] Conectado ao servidor WebSocket"),this.reconnectAttempts=0,this.setStatus("connected")},this.ws.onmessage=t=>{try{const e=JSON.parse(t.data);this.handlers.forEach(s=>s(e))}catch(e){console.error("[WS Service] Erro ao parsear mensagem:",e)}},this.ws.onclose=()=>{console.log("[WS Service] Conexão encerrada"),this.setStatus("disconnected"),this.scheduleReconnect()},this.ws.onerror=t=>{console.error("[WS Service] Erro na conexão:",t),this.setStatus("disconnected")}}catch(t){console.error("[WS Service] Exceção ao conectar:",t),this.setStatus("disconnected"),this.scheduleReconnect()}}}setStatus(t){this.connectionStatus=t,this.statusHandlers.forEach(e=>e(t))}scheduleReconnect(){if(this.reconnectTimer&&clearTimeout(this.reconnectTimer),this.reconnectAttempts>=this.maxReconnectAttempts){console.warn("[WS Service] Limite máximo de tentativas de reconexão atingido.");return}this.reconnectAttempts++;const t=Math.min(1e3*Math.pow(1.5,this.reconnectAttempts),1e4);console.log(`[WS Service] Tentando reconectar em ${Math.round(t/1e3)}s...`),this.reconnectTimer=window.setTimeout(()=>{this.connect()},t)}send(t){this.ws&&this.ws.readyState===WebSocket.OPEN?this.ws.send(JSON.stringify(t)):console.warn("[WS Service] Não foi possível enviar mensagem. WS desconectado.")}addChat(t){this.send({type:"ADD_CHAT",payload:{url:t}})}removeChat(t){this.send({type:"REMOVE_CHAT",payload:{chatId:t}})}pauseChat(t){this.send({type:"PAUSE_CHAT",payload:{chatId:t}})}resumeChat(t){this.send({type:"RESUME_CHAT",payload:{chatId:t}})}onMessage(t){return this.handlers.add(t),()=>this.handlers.delete(t)}onStatusChange(t){return this.statusHandlers.add(t),t(this.connectionStatus),()=>this.statusHandlers.delete(t)}getStatus(){return this.connectionStatus}}class S{constructor(t,e){c(this,"container");c(this,"wsService");c(this,"streams",new Map);c(this,"messages",new Map);c(this,"searchFilters",new Map);c(this,"autoScroll",new Map);c(this,"totalMsgsPerSec",0);c(this,"currentToken","");this.container=t,this.wsService=e,this.initLayout(),this.bindEvents(),this.listenWebSocket()}initLayout(){this.container.innerHTML=`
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
    `}bindEvents(){const t=this.container.querySelector("#conn-modal"),e=this.container.querySelector("#btn-open-modal"),s=this.container.querySelector("#btn-close-modal");e==null||e.addEventListener("click",()=>{this.updateModalData(),t==null||t.classList.add("active")}),s==null||s.addEventListener("click",()=>{t==null||t.classList.remove("active")}),t==null||t.addEventListener("click",i=>{i.target===t&&t.classList.remove("active")});const a=this.container.querySelector("#add-url-form"),o=this.container.querySelector("#url-input");a==null||a.addEventListener("submit",i=>{i.preventDefault();const r=o.value.trim();r&&(this.wsService.addChat(r),o.value="")}),this.container.querySelectorAll(".btn-preset").forEach(i=>{i.addEventListener("click",()=>{const r=i.getAttribute("data-url");r&&this.wsService.addChat(r)})})}updateModalData(){var d,u;const e=`${window.location.protocol==="https:"?"wss:":"ws:"}//${window.location.host}`,s=this.container.querySelector("#modal-ws-url"),a=this.container.querySelector("#modal-auth-token"),o=this.container.querySelector("#modal-code-js"),n=this.container.querySelector("#modal-code-py");s&&(s.value=e),a&&(a.value=this.currentToken||"mc_token_live_..."),o&&(o.textContent=`// JavaScript / Node.js Connection Example
const ws = new WebSocket("${e}");

ws.onopen = () => {
  console.log("Conectado ao servidor MultiChat!");
};

ws.onmessage = (event) => {
  const data = JSON.parse(event.data);
  console.log("Evento recebido:", data);
};`),n&&(n.textContent=`# Python websockets Connection Example
import asyncio
import websockets
import json

async def listen_chat():
    uri = "${e}"
    async with websockets.connect(uri) as ws:
        print("Conectado ao MultiChat!")
        async for message in ws:
            data = json.loads(message)
            print("Novo Evento:", data)

asyncio.run(listen_chat())`);const i=this.container.querySelector("#btn-copy-ws-url");i==null||i.replaceWith(i.cloneNode(!0)),(d=this.container.querySelector("#btn-copy-ws-url"))==null||d.addEventListener("click",()=>{navigator.clipboard.writeText(e),this.showToast("📋 URL WebSocket copiada!")});const r=this.container.querySelector("#btn-copy-auth-token");r==null||r.replaceWith(r.cloneNode(!0)),(u=this.container.querySelector("#btn-copy-auth-token"))==null||u.addEventListener("click",()=>{this.currentToken&&(navigator.clipboard.writeText(this.currentToken),this.showToast("📋 Token de autenticação copiado!"))})}listenWebSocket(){const t=this.container.querySelector("#btn-copy-token");t==null||t.addEventListener("click",()=>{this.currentToken&&navigator.clipboard.writeText(this.currentToken).then(()=>{this.showToast("📋 Token copiado para a área de transferência!")}).catch(()=>{this.showToast("Erro ao copiar token",!0)})}),this.wsService.onStatusChange(e=>{const s=this.container.querySelector("#ws-status-badge"),a=this.container.querySelector("#ws-status-text");!s||!a||(s.className=`ws-status-badge ws-${e}`,e==="connected"?a.textContent="Conectado":e==="connecting"?a.textContent="Conectando...":a.textContent="Desconectado")}),this.wsService.onMessage(e=>{switch(e.type){case"INIT_STATE":{if(this.streams.clear(),this.messages.clear(),e.payload.authToken){this.currentToken=e.payload.authToken;const s=this.container.querySelector("#token-val");s&&(s.textContent=this.currentToken,s.setAttribute("title",`Token Completo: ${this.currentToken}`))}e.payload.streams.forEach(s=>{this.streams.set(s.id,s),this.autoScroll.set(s.id,!0)});for(const[s,a]of Object.entries(e.payload.recentMessages))this.messages.set(s,a);this.renderGrid(),this.updateNavStats();break}case"CHAT_ADDED":{const{stream:s}=e.payload;this.streams.set(s.id,s),this.messages.set(s.id,[]),this.autoScroll.set(s.id,!0),this.renderGrid(),this.updateNavStats(),this.showToast(`Chat "${s.channelName}" adicionado com sucesso!`);break}case"CHAT_REMOVED":{const{chatId:s}=e.payload,a=this.streams.get(s);this.streams.delete(s),this.messages.delete(s),this.autoScroll.delete(s),this.searchFilters.delete(s);const o=this.container.querySelector(`#card-${s}`);o&&o.remove(),this.renderGridIfEmpty(),this.updateNavStats(),a&&this.showToast(`Chat "${a.channelName}" removido.`);break}case"CHAT_STATUS_CHANGED":{const{chatId:s,status:a}=e.payload,o=this.streams.get(s);o&&(o.status=a,this.updateCardHeader(s));break}case"NEW_MESSAGE":{const{message:s}=e.payload,a=this.messages.get(s.chatId)||[];a.push(s),a.length>200&&a.shift(),this.messages.set(s.chatId,a),this.appendMessageToCard(s);break}case"METRICS_UPDATE":{const{metrics:s}=e.payload;let a=0;for(const[o,n]of Object.entries(s)){const i=this.streams.get(o);i&&(i.messageCount=n.messageCount,i.messagesPerSec=n.messagesPerSec,a+=n.messagesPerSec,this.updateCardMetrics(o))}this.totalMsgsPerSec=a,this.updateNavStats();break}case"ERROR":{this.showToast(e.payload.message,!0);break}}})}updateNavStats(){const t=this.container.querySelector("#stat-active-count"),e=this.container.querySelector("#stat-total-rate");t&&(t.textContent=this.streams.size.toString()),e&&(e.textContent=`${this.totalMsgsPerSec} msg/s`)}renderGrid(){const t=this.container.querySelector("#chat-grid");if(t){if(this.streams.size===0){t.innerHTML=`
        <div class="empty-grid">
          <div class="empty-icon">📺</div>
          <h3 class="empty-title">Nenhum chat monitorado no momento</h3>
          <p>Cole uma URL acima ou clique em um dos testes rápidos para iniciar a transmissão em tempo real.</p>
        </div>
      `;return}t.innerHTML="",this.streams.forEach(e=>{const s=this.createCardElement(e);t.appendChild(s);const a=this.messages.get(e.id)||[],o=s.querySelector(".messages-container");o&&(a.forEach(n=>{o.appendChild(this.createMessageElement(n))}),o.scrollTop=o.scrollHeight)})}}renderGridIfEmpty(){this.streams.size===0&&this.renderGrid()}createCardElement(t){const e=document.createElement("div");e.className="chat-card",e.id=`card-${t.id}`;const s=`platform-${t.platform}`,a=t.platform==="twitch"?"TWITCH":t.platform==="youtube"?"YOUTUBE":"GENERIC",o=t.status==="paused";e.innerHTML=`
      <div class="card-header">
        <div class="channel-info">
          <div class="platform-icon ${s}">
            ${a.charAt(0)}
          </div>
          <div class="channel-meta">
            <span class="channel-name" title="${t.channelName}">${t.channelName}</span>
            <a href="${t.url}" target="_blank" rel="noopener noreferrer" class="channel-url" title="${t.url}">
              ${this.truncateUrl(t.url)}
            </a>
          </div>
        </div>
        <div class="card-controls">
          <button class="btn-icon btn-pause" id="btn-pause-${t.id}" title="${o?"Retomar":"Pausar"}">
            ${o?"▶":"⏸"}
          </button>
          <button class="btn-icon btn-delete" id="btn-delete-${t.id}" title="Remover Chat">
            🗑
          </button>
        </div>
      </div>

      <div class="card-metrics" id="metrics-${t.id}">
        <div class="status-indicator status-${t.status}">
          <span class="status-dot"></span>
          <span class="status-label">${t.status.toUpperCase()}</span>
        </div>
        <div class="msg-rate">
          <span id="rate-val-${t.id}">${t.messagesPerSec} msg/s</span> | 
          <span id="count-val-${t.id}">${t.messageCount} msgs</span>
        </div>
      </div>

      <div class="card-toolbar">
        <input 
          type="text" 
          class="search-input" 
          id="search-${t.id}" 
          placeholder="Filtrar por autor ou texto..." 
        />
      </div>

      <div class="messages-container" id="msgs-${t.id}"></div>
    `;const n=e.querySelector(`#btn-pause-${t.id}`);n==null||n.addEventListener("click",()=>{const u=this.streams.get(t.id);u&&(u.status==="paused"?this.wsService.resumeChat(t.id):this.wsService.pauseChat(t.id))});const i=e.querySelector(`#btn-delete-${t.id}`);i==null||i.addEventListener("click",()=>{this.wsService.removeChat(t.id)});const r=e.querySelector(`#search-${t.id}`);r==null||r.addEventListener("input",u=>{const h=u.target.value.toLowerCase();this.searchFilters.set(t.id,h),this.applyFilter(t.id)});const d=e.querySelector(`#msgs-${t.id}`);return d==null||d.addEventListener("scroll",()=>{const u=d.scrollHeight-d.scrollTop-d.clientHeight<40;this.autoScroll.set(t.id,u)}),e}updateCardHeader(t){const e=this.streams.get(t);if(!e)return;const s=this.container.querySelector(`#card-${t}`);if(!s)return;const a=s.querySelector(`#btn-pause-${t}`);if(a){const n=e.status==="paused";a.textContent=n?"▶":"⏸",a.setAttribute("title",n?"Retomar":"Pausar")}const o=s.querySelector(`#metrics-${t}`);o&&(o.querySelector(".status-indicator").className=`status-indicator status-${e.status}`,o.querySelector(".status-label").textContent=e.status.toUpperCase())}updateCardMetrics(t){const e=this.streams.get(t);if(!e)return;const s=this.container.querySelector(`#rate-val-${t}`),a=this.container.querySelector(`#count-val-${t}`);s&&(s.textContent=`${e.messagesPerSec} msg/s`),a&&(a.textContent=`${e.messageCount} msgs`)}appendMessageToCard(t){const e=this.container.querySelector(`#msgs-${t.chatId}`);if(!e)return;const s=this.createMessageElement(t),a=this.searchFilters.get(t.chatId)||"";a&&(t.author.toLowerCase().includes(a)||t.content.toLowerCase().includes(a)||(s.style.display="none")),e.appendChild(s),e.children.length>150&&e.removeChild(e.firstElementChild),this.autoScroll.get(t.chatId)!==!1&&(e.scrollTop=e.scrollHeight)}applyFilter(t){const e=this.container.querySelector(`#msgs-${t}`);if(!e)return;const s=(this.searchFilters.get(t)||"").toLowerCase(),a=this.messages.get(t)||[];e.innerHTML="",a.forEach(o=>{(!s||o.author.toLowerCase().includes(s)||o.content.toLowerCase().includes(s))&&e.appendChild(this.createMessageElement(o))}),this.autoScroll.get(t)!==!1&&(e.scrollTop=e.scrollHeight)}createMessageElement(t){const e=document.createElement("div");e.className="msg-item";const s=new Date(t.timestamp).toLocaleTimeString([],{hour:"2-digit",minute:"2-digit",second:"2-digit"}),a=(t.badges||[]).map(n=>`<span class="msg-badge">${n.name}</span>`).join(""),o=t.avatar||`https://api.dicebear.com/7.x/identicon/svg?seed=${encodeURIComponent(t.author)}`;return e.innerHTML=`
      <img class="msg-avatar" src="${o}" alt="${t.author}" loading="lazy" />
      <div class="msg-content-wrapper">
        <div class="msg-meta">
          <span class="msg-time">${s}</span>
          <span class="msg-author" style="color: ${t.color||"#F3F4F6"}">${t.author}</span>
          ${a}
        </div>
        <div class="msg-text">${this.escapeHtml(t.content)}</div>
      </div>
    `,e}truncateUrl(t){try{const e=new URL(t);return e.hostname+e.pathname}catch{return t.length>30?t.substring(0,30)+"...":t}}escapeHtml(t){return t.replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&#039;")}showToast(t,e=!1){const s=this.container.querySelector("#toast-container");if(!s)return;const a=document.createElement("div");a.className=`toast ${e?"toast-error":""}`,a.textContent=t,s.appendChild(a),setTimeout(()=>{a.remove()},4e3)}}document.addEventListener("DOMContentLoaded",()=>{const l=document.querySelector("#app");if(!l)return;const t=window.location.protocol==="https:"?"wss:":"ws:",e=window.location.host,s=`${t}//${e}`,a=new v(s);new S(l,a),a.connect()});
