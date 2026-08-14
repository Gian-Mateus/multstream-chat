# 🚀 MultiChat Stream

[![TypeScript](https://img.shields.io/badge/TypeScript-5.4-blue.svg)](https://www.typescriptlang.org/)
[![Node.js](https://img.shields.io/badge/Node.js-v18%2B-green.svg)](https://nodejs.org/)
[![Express](https://img.shields.io/badge/Express-4.19-lightgrey.svg)](https://expressjs.com/)
[![Vite](https://img.shields.io/badge/Vite-5.2-646CFF.svg)](https://vitejs.dev/)
[![WebSocket](https://img.shields.io/badge/WebSocket-ws-brightgreen.svg)](https://github.com/websockets/ws)
[![License](https://img.shields.io/badge/License-MIT-yellow.svg)](#licença)

**MultiChat Stream** é um dashboard para monitorar e consolidar chats de transmissões ao vivo (lives) de diferentes plataformas em uma única interface.

O servidor monitora os chats (via WebSocket IRC nativo na Twitch e via Web Scraping em tempo real no YouTube sem custo de API), enfileira as mensagens recebidas e as transmite através de uma única conexão WebSocket para todos os clientes conectados. Além disso, a interface aceita exibição alternada via iFrame incorporado de cada plataforma.

---

## 📌 Sumário

- [Visão Geral](#-visão-geral)
- [Funcionalidades Principais](#-funcionalidades-principais)
- [Arquitetura & Design Patterns](#-arquitetura--design-patterns)
- [Tecnologias Utilizadas](#-tecnologias-utilizadas)
- [Estrutura do Projeto](#-estrutura-do-projeto)
- [Pré-requisitos](#-pré-requisitos)
- [Instalação e Execução](#-instalação-e-execução)
- [Protocolo WebSocket & API REST](#-protocolo-websocket--api-rest)
- [Licença](#-licença)

---

## 🔍 Visão Geral

Ao iniciar o servidor, o sistema conecta aos chats das streams cadastradas. Conforme as mensagens são capturadas (seja por WebSocket IRC ou Web Scraping), elas são enfileiradas e enviadas via WebSocket central para a interface. O dashboard permite visualizar o feed consolidado de todas as plataformas simultaneamente ou alternar para o iFrame de chat nativo da plataforma.

---

## ✨ Funcionalidades Principais

- **Captura e Monitoramento de Chats**:
  - **Twitch**: Conexão WebSocket IRC nativa (`wss://irc-ws.chat.twitch.tv:443`) com parse de tags, cores e badges (`Streamer`, `Mod`, `Sub`).
  - **YouTube**: Web Scraping em tempo real via endpoint de continuação do InnerTube (zero custo de API).
- **Visualização por iFrame Incorporado**:
  - Botão de alternância `📺` em cada card para exibir o iFrame oficial do chat da live da Twitch ou YouTube.
- **Transmissão WebSocket Centralizada**:
  - Consolidação de todas as mensagens em uma única conexão WebSocket distribuída para o frontend.
- **Configurações do WebSocket da Twitch**:
  - Modal de configuração (`🟣 Twitch WS Config`) para personalizar servidor IRC, prefixo de nick, token OAuth e capacidades IRC (`twitch.tv/tags`, `twitch.tv/commands`, `twitch.tv/membership`).
- **Métricas e Filtros**:
  - Taxa de mensagens por segundo (msg/s), total de mensagens acumuladas e filtro de busca por texto/autor.
- **Persistência**:
  - Salvamento automático em disco (`data/streams.json` e `data/twitch_config.json`).

---

## 🏗️ Arquitetura & Design Patterns

O projeto utiliza o padrão **Observer (Publicador/Inscrito)** para gerenciar as conexões de chat e emitir mensagens centralizadas.

```mermaid
graph TD
    Client UI[Cliente Frontend] <== WebSocket ==> WSHandler[WebSocket Handler]
    WSHandler <== Events ==> Manager[Observer Manager]
    Manager --> TwitchObs[Twitch Observer - IRC WS]
    Manager --> YTObs[YouTube Observer - Real Scraping]
    Manager --> GenObs[Generic Observer - Mock]
    Manager <--> Storage[(JSON Storage - data/)]
```

- **`ObserverManager`**: Gerencia o ciclo de vida dos observadores de chat.
- **`BaseObserver`**: Classe base padronizando eventos e estados dos observadores.
- **`Shared Types`**: Contrato de tipos TypeScript compartilhado (`shared/types.ts`).

---

## 🛠️ Tecnologias Utilizadas

### Backend
- **Node.js**
- **TypeScript**
- **Express**
- **ws** (WebSocket)

### Frontend
- **HTML5 & CSS3**
- **Vite**
- **DiceBear API** (avatares)

---

## 📂 Estrutura do Projeto

```
multichat-stream/
├── data/                    # Streams persistidas e configurações da Twitch
├── dist/                    # Build do frontend
├── dist-server/             # Build do backend
├── src/
│   ├── client/              # Frontend (main, componentes, estilos, websocket)
│   ├── engine/              # ObserverManager e observadores (Twitch, YouTube, Generic)
│   ├── shared/              # Tipos TypeScript compartilhados
│   ├── ws/                  # Handler do WebSocket do servidor
│   └── server.ts            # Servidor HTTP e WebSocket
├── index.html               # HTML principal
├── package.json             # Dependências e scripts
├── tsconfig.json            # Configuração TypeScript frontend
├── tsconfig.server.json     # Configuração TypeScript backend
└── vite.config.ts           # Configuração Vite
```

---

## 📋 Pré-requisitos

- **Node.js** (v18.0.0 ou superior)
- **npm** (ou gerenciador de pacotes equivalente)

---

## 🚀 Instalação e Execução

### 1. Clonar o Repositório

```bash
git clone https://github.com/Gian-Mateus/multstream-chat.git
cd multstream-chat
```

### 2. Instalar Dependências

```bash
npm install
```

### 3. Modo de Desenvolvimento

```bash
npm run dev
```

Acesse no navegador: `http://localhost:3000`

### 4. Build e Produção

```bash
npm run build
npm start
```

---

## 🔌 Protocolo WebSocket & API REST

### Endpoints REST

- **`GET /api/health`**: Status do servidor e tempo de atividade.
- **`GET /api/streams`**: Lista de streams monitoradas.

### Mensagens WebSocket

#### Cliente ➔ Servidor
- `ADD_CHAT`: Adiciona uma stream por URL.
- `REMOVE_CHAT`: Remove uma stream por ID.
- `PAUSE_CHAT` / `RESUME_CHAT`: Pausa e retoma a recepção de mensagens.
- `UPDATE_TWITCH_CONFIG`: Atualiza parâmetros do WebSocket IRC da Twitch.
- `GET_STATE`: Solicita estado atual e histórico.

#### Servidor ➔ Cliente
- `INIT_STATE`: Envia estado inicial, histórico e configurações.
- `CHAT_ADDED` / `CHAT_REMOVED`: Notifica alteração de streams.
- `CHAT_STATUS_CHANGED`: Notifica mudança de status de conexão.
- `NEW_MESSAGE`: Transmite nova mensagem recebida em tempo real.
- `METRICS_UPDATE`: Transmite taxa e contagem de mensagens.
- `TWITCH_CONFIG_UPDATED`: Transmite atualização das configurações da Twitch.
- `ERROR`: Notifica erros do servidor.

---

## 📄 Licença

Este projeto está sob a licença **MIT**. Veja o arquivo `LICENSE` para mais detalhes.
