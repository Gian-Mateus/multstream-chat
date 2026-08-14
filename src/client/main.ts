import './style.css';
import { WebSocketService } from './websocket';
import { Dashboard } from './components/Dashboard';

document.addEventListener('DOMContentLoaded', () => {
  const appEl = document.querySelector<HTMLDivElement>('#app');
  if (!appEl) return;

  const wsProtocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  const wsHost = window.location.host; // Contains hostname + port automatically (e.g. localhost:3000)
  const wsUrl = `${wsProtocol}//${wsHost}`;

  const wsService = new WebSocketService(wsUrl);
  new Dashboard(appEl, wsService);

  wsService.connect();
});
