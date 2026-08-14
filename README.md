# 🚀 MultiChat Stream

[![TypeScript](https://img.shields.io/badge/TypeScript-5.4-blue.svg)](https://www.typescriptlang.org/)
[![Node.js](https://img.shields.io/badge/Node.js-v18%2B-green.svg)](https://nodejs.org/)
[![Express](https://img.shields.io/badge/Express-4.19-lightgrey.svg)](https://expressjs.com/)
[![Vite](https://img.shields.io/badge/Vite-5.2-646CFF.svg)](https://vitejs.dev/)
[![WebSocket](https://img.shields.io/badge/WebSocket-ws-brightgreen.svg)](https://github.com/websockets/ws)
[![License](https://img.shields.io/badge/License-MIT-yellow.svg)](#licença)

**MultiChat Stream** é um dashboard em tempo real desenvolvido em **TypeScript** para monitorar e consolidar chats de transmissões ao vivo (lives) de múltiplas plataformas em uma única interface moderna, responsiva e performática.

Com uma arquitetura de **Servidor Unificado**, a aplicação executa o servidor HTTP Express, o WebSocket Server e o Vite Dev Middleware em uma única porta de rede, oferecendo atualização instantânea de mensagens e fluxo contínuo de dados.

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

Monitorar o chat de várias transmissões simultâneas pode ser desafiador para criadores de conteúdo, moderadores ou entusiastas de eSports. O **MultiChat Stream** resolve essa dor permitindo adicionar múltiplos canais de live em tempo real. 

O sistema conecta-se diretamente aos serviços de chat (como o IRC oficial da Twitch via WebSocket), parseia as mensagens, badges e cores dos usuários, e as distribui instantaneamente para a interface do usuário com métricas de desempenho em tempo real.

---

## ✨ Funcionalidades Principais

- 📡 **Suporte Multiplataforma**:
  - **Twitch IRC Native**: Conexão WebSocket real com o servidor IRC da Twitch (`wss://irc-ws.chat.twitch.tv:443`) com autenticação anônima (`justinfan`), reconexão automática com *Exponential Backoff* e suporte a tags de badges (`Streamer`, `Mod`, `Sub`) e cores personalizadas de nicks.
  - **YouTube Live**: Suporte a monitoramento e simulação de chats de transmissões do YouTube.
  - **Plataformas Genéricas**: Suporte extensível para adição de qualquer URL de transmissão.
- ⚡ **Servidor Unificado Fullstack**:
  - Backend (Express + WS) e Frontend (Vite) rodam sincronizados na mesma porta (`http://localhost:3000`).
  - Em desenvolvimento, utiliza **Vite Dev Middleware** com HMR (Hot Module Replacement).
  - Em produção, serve os estáticos otimizados do build.
- 📊 **Métricas em Tempo Real**:
  - Cálculo contínuo de **Mensagens por Segundo (msg/s)** individuais e globais.
  - Contador acumulado de mensagens processadas por chat.
- 🎨 **Interface Moderna & Responsiva**:
  - Design estilo **Glassmorphism** escuro e elegante.
  - Layout dinâmico com colunas lado a lado ou visualização de aba única.
  - Avatares gerados dinamicamente via API DiceBear.
  - Controles individuais por stream: Pausar, Retomar e Remover canal.
- 💾 **Persistência de Dados**:
  - Salva automaticamente as URLs das streams monitoradas em `data/streams.json` e as restaura no carregamento do servidor.

---

## 🏗️ Arquitetura & Design Patterns

O projeto segue princípios de arquitetura limpa e padrão de projeto **Observer (Publicador/Inscrito)**:

```mermaid
graph TD
    Client UI[Cliente Frontend - Vanilla TS / CSS] <== WebSocket ==> WSHandler[WebSocket Handler]
    WSHandler <== Events ==> Manager[Observer Manager]
    Manager --> TwitchObs[Twitch Observer - IRC WS]
    Manager --> YTObs[YouTube Observer]
    Manager --> GenObs[Generic Observer]
    Manager <--> Storage[(JSON Storage - data/streams.json)]
```

- **`ObserverManager`**: Atua como o gerenciador central de streams. Instancia, inicia, pausa ou remove observadores de chat e emite eventos de novas mensagens e métricas.
- **`BaseObserver`**: Classe abstrata que herda de `EventEmitter` e define o contrato base para todas as plataformas de stream.
- **`Shared Types`**: Tipagem fortemente declarada compartilhada entre o servidor Node.js e o cliente frontend (`shared/types.ts`).

---

## 🛠️ Tecnologias Utilizadas

### Backend
- **Node.js**: Ambiente de execução JavaScript.
- **TypeScript 5**: Tipagem estática avançada em todo o código.
- **Express**: Framework web HTTP.
- **ws**: Biblioteca WebSocket nativa de alta performance.
- **tsx**: Execução TypeScript rápida com recarregamento em tempo real.

### Frontend
- **HTML5 & Vanilla CSS3**: Estilização rica com variáveis CSS, suporte a Glassmorphism e layout flexível.
- **Vite 5**: Bundler rápido e moderno.
- **DiceBear API**: Geração dinâmica de avatares para usuários do chat.

---

## 📂 Estrutura do Projeto

```
multichat-stream/
├── data/                    # Armazenamento JSON de streams persistidas
│   └── streams.json
├── dist/                    # Build de produção do frontend (gerado no build)
├── dist-server/             # Build de produção do backend (gerado no build)
├── src/
│   ├── client/              # Código fonte da interface (Frontend)
│   │   ├── components/      # Componentes UI (Dashboard.ts, etc.)
│   │   ├── main.ts          # Ponto de entrada do cliente
│   │   ├── style.css        # Estilos globais e componentes Glassmorphism
│   │   └── websocket.ts     # Cliente WebSocket do frontend
│   ├── engine/              # Motor de observadores (Backend)
│   │   ├── observers/       # Implementações específicas (Twitch, YouTube, Generic)
│   │   │   ├── BaseObserver.ts
│   │   │   ├── GenericObserver.ts
│   │   │   ├── TwitchObserver.ts
│   │   │   └── YouTubeObserver.ts
│   │   └── ObserverManager.ts
│   ├── shared/              # Interfaces e tipos compartilhados
│   │   └── types.ts
│   ├── ws/                  # Manipulador de conexões WebSocket do servidor
│   │   └── wsHandler.ts
│   └── server.ts            # Servidor unificado Express + WS + Vite
├── index.html               # Documento HTML principal
├── package.json             # Scripts e dependências do projeto
├── tsconfig.json            # Configuração do TypeScript frontend
├── tsconfig.server.json     # Configuração do TypeScript backend
└── vite.config.ts           # Configuração do Vite
```

---

## 📋 Pré-requisitos

Antes de iniciar, certifique-se de ter instalado em sua máquina:
- **Node.js** (versão 18.0.0 ou superior)
- **npm** (geralmente instalado com o Node.js) ou **pnpm** / **yarn**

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

Inicie o servidor de desenvolvimento unificado com suporte a hot reload no backend e HMR no frontend:

```bash
npm run dev
```

Acesse no navegador:
👉 **`http://localhost:3000`**

### 4. Build e Produção

Para compilar o projeto para produção:

```bash
npm run build
```

Para rodar a versão compilada de produção:

```bash
npm start
```

---

## 🔌 Protocolo WebSocket & API REST

### Endpoints REST

- **`GET /api/health`**: Retorna o status de integridade do servidor, tempo de atividade e contagem de streams ativas.
- **`GET /api/streams`**: Retorna a lista de streams ativas e suas configurações.

### Tipos de Mensagem WebSocket

#### Cliente ➔ Servidor
- `ADD_CHAT`: Adiciona uma nova stream informando a URL.
- `REMOVE_CHAT`: Remove uma stream pelo seu ID.
- `PAUSE_CHAT`: Pausa a recepção de mensagens de uma stream.
- `RESUME_CHAT`: Retoma a recepção de mensagens de uma stream.
- `GET_STATE`: Solicita o estado atual das streams e histórico recente.

#### Servidor ➔ Cliente
- `INIT_STATE`: Envia o estado inicial com todas as streams e mensagens recentes.
- `CHAT_ADDED`: Notifica a adição de um novo chat.
- `CHAT_REMOVED`: Notifica a remoção de um chat.
- `CHAT_STATUS_CHANGED`: Atualiza o status da conexão da stream (`connecting`, `connected`, `paused`, `error`, `disconnected`).
- `NEW_MESSAGE`: Envia uma nova mensagem recebida do chat em tempo real.
- `METRICS_UPDATE`: Transmite a atualização contínua de contagem e velocidade de mensagens (msg/s).
- `ERROR`: Transmite um erro do servidor para o cliente.

---

## 📄 Licença

Este projeto está sob a licença **MIT**. Consulte o arquivo `LICENSE` para obter mais detalhes.

---

<p align="center">
  Desenvolvido com 💜 por <a href="https://github.com/Gian-Mateus">Gian Mateus</a>
</p>
