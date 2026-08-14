var g=Object.defineProperty;var y=(u,t,e)=>t in u?g(u,t,{enumerable:!0,configurable:!0,writable:!0,value:e}):u[t]=e;var c=(u,t,e)=>y(u,typeof t!="symbol"?t+"":t,e);(function(){const t=document.createElement("link").relList;if(t&&t.supports&&t.supports("modulepreload"))return;for(const s of document.querySelectorAll('link[rel="modulepreload"]'))a(s);new MutationObserver(s=>{for(const o of s)if(o.type==="childList")for(const i of o.addedNodes)i.tagName==="LINK"&&i.rel==="modulepreload"&&a(i)}).observe(document,{childList:!0,subtree:!0});function e(s){const o={};return s.integrity&&(o.integrity=s.integrity),s.referrerPolicy&&(o.referrerPolicy=s.referrerPolicy),s.crossOrigin==="use-credentials"?o.credentials="include":s.crossOrigin==="anonymous"?o.credentials="omit":o.credentials="same-origin",o}function a(s){if(s.ep)return;s.ep=!0;const o=e(s);fetch(s.href,o)}})();class S{constructor(t){c(this,"ws",null);c(this,"url");c(this,"handlers",new Set);c(this,"statusHandlers",new Set);c(this,"reconnectAttempts",0);c(this,"maxReconnectAttempts",10);c(this,"reconnectTimer",null);c(this,"connectionStatus","disconnected");this.url=t}connect(){if(!(this.ws&&(this.ws.readyState===WebSocket.OPEN||this.ws.readyState===WebSocket.CONNECTING))){this.setStatus("connecting");try{this.ws=new WebSocket(this.url),this.ws.onopen=()=>{console.log("[WS Service] Conectado ao servidor WebSocket"),this.reconnectAttempts=0,this.setStatus("connected")},this.ws.onmessage=t=>{try{const e=JSON.parse(t.data);this.handlers.forEach(a=>a(e))}catch(e){console.error("[WS Service] Erro ao parsear mensagem:",e)}},this.ws.onclose=()=>{console.log("[WS Service] Conexão encerrada"),this.setStatus("disconnected"),this.scheduleReconnect()},this.ws.onerror=t=>{console.error("[WS Service] Erro na conexão:",t),this.setStatus("disconnected")}}catch(t){console.error("[WS Service] Exceção ao conectar:",t),this.setStatus("disconnected"),this.scheduleReconnect()}}}setStatus(t){this.connectionStatus=t,this.statusHandlers.forEach(e=>e(t))}scheduleReconnect(){if(this.reconnectTimer&&clearTimeout(this.reconnectTimer),this.reconnectAttempts>=this.maxReconnectAttempts){console.warn("[WS Service] Limite máximo de tentativas de reconexão atingido.");return}this.reconnectAttempts++;const t=Math.min(1e3*Math.pow(1.5,this.reconnectAttempts),1e4);console.log(`[WS Service] Tentando reconectar em ${Math.round(t/1e3)}s...`),this.reconnectTimer=window.setTimeout(()=>{this.connect()},t)}send(t){this.ws&&this.ws.readyState===WebSocket.OPEN?this.ws.send(JSON.stringify(t)):console.warn("[WS Service] Não foi possível enviar mensagem. WS desconectado.")}addChat(t){this.send({type:"ADD_CHAT",payload:{url:t}})}removeChat(t){this.send({type:"REMOVE_CHAT",payload:{chatId:t}})}pauseChat(t){this.send({type:"PAUSE_CHAT",payload:{chatId:t}})}resumeChat(t){this.send({type:"RESUME_CHAT",payload:{chatId:t}})}updateTwitchConfig(t){this.send({type:"UPDATE_TWITCH_CONFIG",payload:t})}onMessage(t){return this.handlers.add(t),()=>this.handlers.delete(t)}onStatusChange(t){return this.statusHandlers.add(t),t(this.connectionStatus),()=>this.statusHandlers.delete(t)}getStatus(){return this.connectionStatus}}class C{constructor(t,e){c(this,"container");c(this,"wsService");c(this,"streams",new Map);c(this,"messages",new Map);c(this,"searchFilters",new Map);c(this,"autoScroll",new Map);c(this,"totalMsgsPerSec",0);c(this,"twitchConfig",{serverUrl:"wss://irc-ws.chat.twitch.tv:443",nickPrefix:"justinfan",oauthToken:"",capabilities:["twitch.tv/tags","twitch.tv/commands"],maxReconnectAttempts:5});c(this,"currentToken","");this.container=t,this.wsService=e,this.initLayout(),this.bindEvents(),this.listenWebSocket()}initLayout(){this.container.innerHTML=`
      <nav class="navbar">
        <div class="nav-brand">
          <div class="brand-icon">⚡</div>
          <div class="brand-title">MultiChat Stream</div>
        </div>
        <div class="nav-stats">
          <button id="btn-open-twitch-config" class="btn-twitch-config" title="Configurações do WebSocket IRC da Twitch">
            🟣 Twitch WS Config
          </button>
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

      <!-- TWITCH WS CONFIG MODAL -->
      <div id="twitch-config-modal" class="modal-overlay">
        <div class="modal-card">
          <div class="modal-header">
            <h3 class="modal-title">🟣 Configurações da Conexão WebSocket Twitch (IRC)</h3>
            <button id="btn-close-twitch-modal" class="btn-modal-close">✕</button>
          </div>
          <form id="twitch-config-form" class="modal-body">
            <div class="info-box">
              <label class="info-label" for="tw-server-url">Servidor WebSocket (Twitch IRC):</label>
              <input type="text" id="tw-server-url" class="info-input" placeholder="wss://irc-ws.chat.twitch.tv:443" required />
            </div>

            <div class="info-box">
              <label class="info-label" for="tw-nick-prefix">Prefixo de Nick (Anônimo / Bot):</label>
              <input type="text" id="tw-nick-prefix" class="info-input" placeholder="justinfan" required />
              <small class="form-subtitle">Para acesso anônimo sem login, utilize 'justinfan' seguido de números.</small>
            </div>

            <div class="info-box">
              <label class="info-label" for="tw-oauth-token">OAuth Token (Opcional):</label>
              <input type="password" id="tw-oauth-token" class="info-input" placeholder="oauth:abcdef123456..." />
              <small class="form-subtitle">Preencha apenas se desejar autenticar com uma conta real da Twitch (PASS oauth:token).</small>
            </div>

            <div class="info-box">
              <span class="info-label">Capacidades IRC (CAP REQ):</span>
              <div class="checkbox-group">
                <label class="checkbox-label">
                  <input type="checkbox" id="cap-tags" value="twitch.tv/tags" checked />
                  twitch.tv/tags (Badges, cores, IDs)
                </label>
                <label class="checkbox-label">
                  <input type="checkbox" id="cap-commands" value="twitch.tv/commands" checked />
                  twitch.tv/commands (Comandos IRC de sala)
                </label>
                <label class="checkbox-label">
                  <input type="checkbox" id="cap-membership" value="twitch.tv/membership" />
                  twitch.tv/membership (Lista de membros/JOIN/PART)
                </label>
              </div>
            </div>

            <div class="info-box">
              <label class="info-label" for="tw-max-reconnect">Tentativas Máximas de Reconexão:</label>
              <input type="number" id="tw-max-reconnect" class="info-input" min="1" max="20" value="5" required />
            </div>

            <div class="modal-footer">
              <button type="submit" class="btn-save-config">💾 Salvar Configurações</button>
            </div>
          </form>
        </div>
      </div>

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
    `}bindEvents(){const t=this.container.querySelector("#conn-modal"),e=this.container.querySelector("#btn-open-modal"),a=this.container.querySelector("#btn-close-modal");e==null||e.addEventListener("click",()=>{this.updateModalData(),t==null||t.classList.add("active")}),a==null||a.addEventListener("click",()=>{t==null||t.classList.remove("active")}),t==null||t.addEventListener("click",r=>{r.target===t&&t.classList.remove("active")});const s=this.container.querySelector("#twitch-config-modal"),o=this.container.querySelector("#btn-open-twitch-config"),i=this.container.querySelector("#btn-close-twitch-modal"),n=this.container.querySelector("#twitch-config-form");o==null||o.addEventListener("click",()=>{this.populateTwitchForm(),s==null||s.classList.add("active")}),i==null||i.addEventListener("click",()=>{s==null||s.classList.remove("active")}),s==null||s.addEventListener("click",r=>{r.target===s&&s.classList.remove("active")}),n==null||n.addEventListener("submit",r=>{r.preventDefault();const l=this.container.querySelector("#tw-server-url").value.trim(),m=this.container.querySelector("#tw-nick-prefix").value.trim(),v=this.container.querySelector("#tw-oauth-token").value.trim(),b=parseInt(this.container.querySelector("#tw-max-reconnect").value,10)||5,f=[];this.container.querySelector("#cap-tags").checked&&f.push("twitch.tv/tags"),this.container.querySelector("#cap-commands").checked&&f.push("twitch.tv/commands"),this.container.querySelector("#cap-membership").checked&&f.push("twitch.tv/membership");const w={serverUrl:l,nickPrefix:m,oauthToken:v,capabilities:f,maxReconnectAttempts:b};this.wsService.updateTwitchConfig(w),s==null||s.classList.remove("active"),this.showToast("🟣 Configurações do WebSocket Twitch salvas com sucesso!")});const d=this.container.querySelector("#add-url-form"),h=this.container.querySelector("#url-input");d==null||d.addEventListener("submit",r=>{r.preventDefault();const l=h.value.trim();l&&(this.wsService.addChat(l),h.value="")}),this.container.querySelectorAll(".btn-preset").forEach(r=>{r.addEventListener("click",()=>{const l=r.getAttribute("data-url");l&&this.wsService.addChat(l)})})}populateTwitchForm(){if(!this.twitchConfig)return;const t=this.container.querySelector("#tw-server-url"),e=this.container.querySelector("#tw-nick-prefix"),a=this.container.querySelector("#tw-oauth-token"),s=this.container.querySelector("#tw-max-reconnect"),o=this.container.querySelector("#cap-tags"),i=this.container.querySelector("#cap-commands"),n=this.container.querySelector("#cap-membership");t&&(t.value=this.twitchConfig.serverUrl||"wss://irc-ws.chat.twitch.tv:443"),e&&(e.value=this.twitchConfig.nickPrefix||"justinfan"),a&&(a.value=this.twitchConfig.oauthToken||""),s&&(s.value=(this.twitchConfig.maxReconnectAttempts||5).toString());const d=this.twitchConfig.capabilities||[];o&&(o.checked=d.includes("twitch.tv/tags")),i&&(i.checked=d.includes("twitch.tv/commands")),n&&(n.checked=d.includes("twitch.tv/membership"))}updateModalData(){var h,p;const e=`${window.location.protocol==="https:"?"wss:":"ws:"}//${window.location.host}`,a=this.container.querySelector("#modal-ws-url"),s=this.container.querySelector("#modal-auth-token"),o=this.container.querySelector("#modal-code-js"),i=this.container.querySelector("#modal-code-py");a&&(a.value=e),s&&(s.value=this.currentToken||"mc_token_live_..."),o&&(o.textContent=`// JavaScript / Node.js Connection Example
const ws = new WebSocket("${e}");

ws.onopen = () => {
  console.log("Conectado ao servidor MultiChat!");
};

ws.onmessage = (event) => {
  const data = JSON.parse(event.data);
  console.log("Evento recebido:", data);
};`),i&&(i.textContent=`# Python websockets Connection Example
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

asyncio.run(listen_chat())`);const n=this.container.querySelector("#btn-copy-ws-url");n==null||n.replaceWith(n.cloneNode(!0)),(h=this.container.querySelector("#btn-copy-ws-url"))==null||h.addEventListener("click",()=>{navigator.clipboard.writeText(e),this.showToast("📋 URL WebSocket copiada!")});const d=this.container.querySelector("#btn-copy-auth-token");d==null||d.replaceWith(d.cloneNode(!0)),(p=this.container.querySelector("#btn-copy-auth-token"))==null||p.addEventListener("click",()=>{this.currentToken&&(navigator.clipboard.writeText(this.currentToken),this.showToast("📋 Token de autenticação copiado!"))})}listenWebSocket(){const t=this.container.querySelector("#btn-copy-token");t==null||t.addEventListener("click",()=>{this.currentToken&&navigator.clipboard.writeText(this.currentToken).then(()=>{this.showToast("📋 Token copiado para a área de transferência!")}).catch(()=>{this.showToast("Erro ao copiar token",!0)})}),this.wsService.onStatusChange(e=>{const a=this.container.querySelector("#ws-status-badge"),s=this.container.querySelector("#ws-status-text");!a||!s||(a.className=`ws-status-badge ws-${e}`,e==="connected"?s.textContent="Conectado":e==="connecting"?s.textContent="Conectando...":s.textContent="Desconectado")}),this.wsService.onMessage(e=>{switch(e.type){case"INIT_STATE":{if(this.streams.clear(),this.messages.clear(),e.payload.authToken){this.currentToken=e.payload.authToken;const a=this.container.querySelector("#token-val");a&&(a.textContent=this.currentToken,a.setAttribute("title",`Token Completo: ${this.currentToken}`))}e.payload.twitchConfig&&(this.twitchConfig=e.payload.twitchConfig),e.payload.streams.forEach(a=>{this.streams.set(a.id,a),this.autoScroll.set(a.id,!0)});for(const[a,s]of Object.entries(e.payload.recentMessages))this.messages.set(a,s);this.renderGrid(),this.updateNavStats();break}case"TWITCH_CONFIG_UPDATED":{this.twitchConfig=e.payload.config,this.showToast("🟣 Configurações Twitch sincronizadas com o servidor");break}case"CHAT_ADDED":{const{stream:a}=e.payload;this.streams.set(a.id,a),this.messages.set(a.id,[]),this.autoScroll.set(a.id,!0),this.renderGrid(),this.updateNavStats(),this.showToast(`Chat "${a.channelName}" adicionado com sucesso!`);break}case"CHAT_REMOVED":{const{chatId:a}=e.payload,s=this.streams.get(a);this.streams.delete(a),this.messages.delete(a),this.autoScroll.delete(a),this.searchFilters.delete(a);const o=this.container.querySelector(`#card-${a}`);o&&o.remove(),this.renderGridIfEmpty(),this.updateNavStats(),s&&this.showToast(`Chat "${s.channelName}" removido.`);break}case"CHAT_STATUS_CHANGED":{const{chatId:a,status:s}=e.payload,o=this.streams.get(a);o&&(o.status=s,this.updateCardHeader(a));break}case"NEW_MESSAGE":{const{message:a}=e.payload,s=this.messages.get(a.chatId)||[];s.push(a),s.length>200&&s.shift(),this.messages.set(a.chatId,s),this.appendMessageToCard(a);break}case"METRICS_UPDATE":{const{metrics:a}=e.payload;let s=0;for(const[o,i]of Object.entries(a)){const n=this.streams.get(o);n&&(n.messageCount=i.messageCount,n.messagesPerSec=i.messagesPerSec,s+=i.messagesPerSec,this.updateCardMetrics(o))}this.totalMsgsPerSec=s,this.updateNavStats();break}case"ERROR":{this.showToast(e.payload.message,!0);break}}})}updateNavStats(){const t=this.container.querySelector("#stat-active-count"),e=this.container.querySelector("#stat-total-rate");t&&(t.textContent=this.streams.size.toString()),e&&(e.textContent=`${this.totalMsgsPerSec} msg/s`)}renderGrid(){const t=this.container.querySelector("#chat-grid");if(t){if(this.streams.size===0){t.innerHTML=`
        <div class="empty-grid">
          <div class="empty-icon">📺</div>
          <h3 class="empty-title">Nenhum chat monitorado no momento</h3>
          <p>Cole uma URL acima ou clique em um dos testes rápidos para iniciar a transmissão em tempo real.</p>
        </div>
      `;return}t.innerHTML="",this.streams.forEach(e=>{const a=this.createCardElement(e);t.appendChild(a);const s=this.messages.get(e.id)||[],o=a.querySelector(".messages-container");o&&(s.forEach(i=>{o.appendChild(this.createMessageElement(i))}),o.scrollTop=o.scrollHeight)})}}renderGridIfEmpty(){this.streams.size===0&&this.renderGrid()}createCardElement(t){const e=document.createElement("div");e.className="chat-card",e.id=`card-${t.id}`;const a=`platform-${t.platform}`,s=t.platform==="twitch"?"TWITCH":t.platform==="youtube"?"YOUTUBE":"GENERIC",o=t.status==="paused",i=this.getEmbedIframeUrl(t);e.innerHTML=`
      <div class="card-header">
        <div class="channel-info">
          <div class="platform-icon ${a}">
            ${s.charAt(0)}
          </div>
          <div class="channel-meta">
            <span class="channel-name" title="${t.channelName}">${t.channelName}</span>
            <a href="${t.url}" target="_blank" rel="noopener noreferrer" class="channel-url" title="${t.url}">
              ${this.truncateUrl(t.url)}
            </a>
          </div>
        </div>
        <div class="card-controls">
          ${i?`
          <button class="btn-icon btn-iframe-toggle" id="btn-iframe-${t.id}" title="Alternar visualização iFrame do Chat da Plataforma">
            📺
          </button>`:""}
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

      <div class="card-toolbar" id="toolbar-${t.id}">
        <input 
          type="text" 
          class="search-input" 
          id="search-${t.id}" 
          placeholder="Filtrar por autor ou texto..." 
        />
      </div>

      <div class="messages-container" id="msgs-${t.id}"></div>
      ${i?`
      <div class="iframe-container" id="iframe-box-${t.id}" style="display: none;">
        <iframe src="${i}" width="100%" height="100%" frameborder="0" allowfullscreen></iframe>
      </div>`:""}
    `;const n=e.querySelector(`#btn-iframe-${t.id}`);n&&n.addEventListener("click",()=>{const l=e.querySelector(`#msgs-${t.id}`),m=e.querySelector(`#iframe-box-${t.id}`),v=e.querySelector(`#toolbar-${t.id}`);m.style.display==="none"?(m.style.display="block",l.style.display="none",v.style.display="none",n.classList.add("active"),n.setAttribute("title","Voltar ao feed de mensagens unificado")):(m.style.display="none",l.style.display="flex",v.style.display="flex",n.classList.remove("active"),n.setAttribute("title","Alternar visualização iFrame do Chat da Plataforma"))});const d=e.querySelector(`#btn-pause-${t.id}`);d==null||d.addEventListener("click",()=>{const l=this.streams.get(t.id);l&&(l.status==="paused"?this.wsService.resumeChat(t.id):this.wsService.pauseChat(t.id))});const h=e.querySelector(`#btn-delete-${t.id}`);h==null||h.addEventListener("click",()=>{this.wsService.removeChat(t.id)});const p=e.querySelector(`#search-${t.id}`);p==null||p.addEventListener("input",l=>{const m=l.target.value.toLowerCase();this.searchFilters.set(t.id,m),this.applyFilter(t.id)});const r=e.querySelector(`#msgs-${t.id}`);return r==null||r.addEventListener("scroll",()=>{const l=r.scrollHeight-r.scrollTop-r.clientHeight<40;this.autoScroll.set(t.id,l)}),e}updateCardHeader(t){const e=this.streams.get(t);if(!e)return;const a=this.container.querySelector(`#card-${t}`);if(!a)return;const s=a.querySelector(`#btn-pause-${t}`);if(s){const i=e.status==="paused";s.textContent=i?"▶":"⏸",s.setAttribute("title",i?"Retomar":"Pausar")}const o=a.querySelector(`#metrics-${t}`);o&&(o.querySelector(".status-indicator").className=`status-indicator status-${e.status}`,o.querySelector(".status-label").textContent=e.status.toUpperCase())}updateCardMetrics(t){const e=this.streams.get(t);if(!e)return;const a=this.container.querySelector(`#rate-val-${t}`),s=this.container.querySelector(`#count-val-${t}`);a&&(a.textContent=`${e.messagesPerSec} msg/s`),s&&(s.textContent=`${e.messageCount} msgs`)}appendMessageToCard(t){const e=this.container.querySelector(`#msgs-${t.chatId}`);if(!e)return;const a=this.createMessageElement(t),s=this.searchFilters.get(t.chatId)||"";s&&(t.author.toLowerCase().includes(s)||t.content.toLowerCase().includes(s)||(a.style.display="none")),e.appendChild(a),e.children.length>150&&e.removeChild(e.firstElementChild),this.autoScroll.get(t.chatId)!==!1&&(e.scrollTop=e.scrollHeight)}applyFilter(t){const e=this.container.querySelector(`#msgs-${t}`);if(!e)return;const a=(this.searchFilters.get(t)||"").toLowerCase(),s=this.messages.get(t)||[];e.innerHTML="",s.forEach(o=>{(!a||o.author.toLowerCase().includes(a)||o.content.toLowerCase().includes(a))&&e.appendChild(this.createMessageElement(o))}),this.autoScroll.get(t)!==!1&&(e.scrollTop=e.scrollHeight)}createMessageElement(t){const e=document.createElement("div");e.className="msg-item";const a=new Date(t.timestamp).toLocaleTimeString([],{hour:"2-digit",minute:"2-digit",second:"2-digit"}),s=(t.badges||[]).map(i=>`<span class="msg-badge">${i.name}</span>`).join(""),o=t.avatar||`https://api.dicebear.com/7.x/identicon/svg?seed=${encodeURIComponent(t.author)}`;return e.innerHTML=`
      <img class="msg-avatar" src="${o}" alt="${t.author}" loading="lazy" />
      <div class="msg-content-wrapper">
        <div class="msg-meta">
          <span class="msg-time">${a}</span>
          <span class="msg-author" style="color: ${t.color||"#F3F4F6"}">${t.author}</span>
          ${s}
        </div>
        <div class="msg-text">${this.escapeHtml(t.content)}</div>
      </div>
    `,e}truncateUrl(t){try{const e=new URL(t);return e.hostname+e.pathname}catch{return t.length>30?t.substring(0,30)+"...":t}}escapeHtml(t){return t.replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&#039;")}getEmbedIframeUrl(t){const e=window.location.hostname||"localhost";if(t.platform==="twitch")return`https://www.twitch.tv/embed/${t.channelName.toLowerCase()}/chat?parent=${e}`;if(t.platform==="youtube"){const a=t.url.match(/(?:v=|\/live\/|\/v\/|youtu\.be\/|\/embed\/)([a-zA-Z0-9_-]{11})/);if(a)return`https://www.youtube.com/live_chat?v=${a[1]}&embed_domain=${e}`}return null}showToast(t,e=!1){const a=this.container.querySelector("#toast-container");if(!a)return;const s=document.createElement("div");s.className=`toast ${e?"toast-error":""}`,s.textContent=t,a.appendChild(s),setTimeout(()=>{s.remove()},4e3)}}document.addEventListener("DOMContentLoaded",()=>{const u=document.querySelector("#app");if(!u)return;const t=window.location.protocol==="https:"?"wss:":"ws:",e=window.location.host,a=`${t}//${e}`,s=new S(a);new C(u,s),s.connect()});
