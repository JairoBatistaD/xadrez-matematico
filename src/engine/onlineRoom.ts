import type { OnlineMessage } from '../types/game';

const CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

export function generateRoomCode(length = 6): string {
  let code = '';
  for (let i = 0; i < length; i++) {
    code += CODE_ALPHABET[Math.floor(Math.random() * CODE_ALPHABET.length)];
  }
  return code;
}

export function normalizeRoomCode(raw: string): string {
  return raw
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 8);
}

export function getWebSocketUrl(): string {
  const envUrl = import.meta.env.VITE_WS_URL as string | undefined;
  if (envUrl && envUrl.trim().length > 0) {
    return envUrl.trim();
  }
  if (typeof window === 'undefined') {
    return 'ws://localhost:3001/ws';
  }
  const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${protocol}//${window.location.host}/ws`;
}

export function buildInviteUrl(code: string): string {
  if (typeof window === 'undefined') return `?sala=${code}`;
  const url = new URL(window.location.href);
  url.search = '';
  url.hash = '';
  url.searchParams.set('sala', normalizeRoomCode(code));
  return url.toString();
}

export function readInviteCodeFromUrl(): string | null {
  if (typeof window === 'undefined') return null;
  const params = new URLSearchParams(window.location.search);
  const raw = params.get('sala');
  if (!raw) return null;
  const cleaned = normalizeRoomCode(raw);
  return cleaned.length >= 4 ? cleaned : null;
}

export function clearInviteCodeFromUrl(): void {
  if (typeof window === 'undefined') return;
  const url = new URL(window.location.href);
  if (url.searchParams.has('sala')) {
    url.searchParams.delete('sala');
    window.history.replaceState({}, '', url.toString());
  }
}

export interface RoomClientCallbacks {
  onMessage: (msg: OnlineMessage) => void;
  onPeerConnected: () => void;
  onPeerDisconnected: (reason?: string) => void;
  onError: (message: string) => void;
}

type ServerPacket =
  | { type: 'room_created'; code: string }
  | { type: 'room_joined'; code: string }
  | { type: 'room_error'; code?: string; message: string }
  | { type: 'peer_connected' }
  | { type: 'peer_disconnected'; reason?: string }
  | { type: 'relay'; payload: OnlineMessage }
  | { type: 'pong' };

export class OnlineRoomClient {
  private ws: WebSocket | null = null;
  private callbacks: RoomClientCallbacks;
  private pingIntervalId: number | null = null;
  private connectTimeoutId: number | null = null;
  private destroyed = false;
  private peerActive = false;

  constructor(callbacks: RoomClientCallbacks) {
    this.callbacks = callbacks;
  }

  hostRoom(code: string): Promise<string> {
    const normalized = normalizeRoomCode(code);
    return this.openAndRun<string>((ws, resolve, reject) => {
      ws.send(JSON.stringify({ type: 'create_room', code: normalized }));
      return (packet) => {
        if (packet.type === 'room_created') {
          resolve(packet.code);
          return true;
        }
        if (packet.type === 'room_error') {
          reject(new Error(packet.message));
          return true;
        }
        return false;
      };
    });
  }

  joinRoom(code: string): Promise<void> {
    const normalized = normalizeRoomCode(code);
    if (normalized.length < 4) {
      return Promise.reject(new Error('Digite um código de sala válido.'));
    }

    return this.openAndRun<void>((ws, resolve, reject) => {
      ws.send(JSON.stringify({ type: 'join_room', code: normalized }));
      return (packet) => {
        if (packet.type === 'room_joined') {
          resolve();
          return true;
        }
        if (packet.type === 'room_error') {
          reject(new Error(packet.message));
          return true;
        }
        return false;
      };
    });
  }

  private openAndRun<T>(
    onSocketOpen: (
      ws: WebSocket,
      resolve: (value: T) => void,
      reject: (err: Error) => void
    ) => (packet: ServerPacket) => boolean
  ): Promise<T> {
    this.destroy();
    this.destroyed = false;
    this.peerActive = false;

    const wsUrl = getWebSocketUrl();

    return new Promise<T>((resolve, reject) => {
      let settled = false;
      let handshakeHandler: ((packet: ServerPacket) => boolean) | null = null;

      const finishReject = (message: string) => {
        this.clearTimers();
        if (!settled) {
          settled = true;
          this.destroy();
          reject(new Error(message));
        }
      };

      const finishResolve = (value: T) => {
        if (this.connectTimeoutId !== null) {
          window.clearTimeout(this.connectTimeoutId);
          this.connectTimeoutId = null;
        }
        if (!settled) {
          settled = true;
          resolve(value);
        }
      };

      let ws: WebSocket;
      try {
        ws = new WebSocket(wsUrl);
      } catch {
        reject(new Error('Não foi possível iniciar a conexão com o servidor de salas.'));
        return;
      }

      this.ws = ws;

      // 25s timeout gives Render free tier time to wake up if needed
      this.connectTimeoutId = window.setTimeout(() => {
        finishReject(
          'Tempo esgotado ao conectar ao servidor de salas. Se o servidor no Render estiver acordando, tente novamente em alguns segundos.'
        );
      }, 25000);

      ws.addEventListener('open', () => {
        if (this.destroyed) return;
        this.startKeepalive();
        handshakeHandler = onSocketOpen(ws, finishResolve, (err) => {
          finishReject(err.message);
        });
      });

      ws.addEventListener('message', (event) => {
        if (this.destroyed) return;
        let packet: ServerPacket;
        try {
          packet = JSON.parse(String(event.data)) as ServerPacket;
        } catch {
          return;
        }

        if (packet.type === 'pong') return;

        if (!settled && handshakeHandler) {
          const consumed = handshakeHandler(packet);
          if (consumed) return;
        }

        switch (packet.type) {
          case 'peer_connected': {
            this.peerActive = true;
            this.callbacks.onPeerConnected();
            break;
          }
          case 'relay': {
            if (packet.payload && typeof packet.payload === 'object') {
              this.callbacks.onMessage(packet.payload);
            }
            break;
          }
          case 'peer_disconnected': {
            this.peerActive = false;
            this.callbacks.onPeerDisconnected(
              packet.reason || 'O oponente saiu da sala.'
            );
            break;
          }
          case 'room_error': {
            this.callbacks.onError(packet.message);
            break;
          }
        }
      });

      ws.addEventListener('error', () => {
        if (this.destroyed) return;
        if (!settled) {
          finishReject(
            'Não foi possível conectar ao servidor WebSocket. Certifique-se de rodar o projeto como Web Service (npm start).'
          );
        } else {
          this.callbacks.onError('Erro de conexão com o servidor da sala.');
        }
      });

      ws.addEventListener('close', () => {
        this.clearTimers();
        if (this.destroyed) return;
        if (!settled) {
          finishReject(
            'Conexão fechada pelo servidor de salas. Verifique se o Web Service está ativo.'
          );
        } else if (this.peerActive) {
          this.peerActive = false;
          this.callbacks.onPeerDisconnected('Conexão com o servidor encerrada.');
        }
      });
    });
  }

  send(msg: OnlineMessage): boolean {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return false;
    this.ws.send(JSON.stringify({ type: 'relay', payload: msg }));
    return true;
  }

  private startKeepalive() {
    if (this.pingIntervalId !== null) {
      window.clearInterval(this.pingIntervalId);
    }
    this.pingIntervalId = window.setInterval(() => {
      if (this.ws && this.ws.readyState === WebSocket.OPEN) {
        this.ws.send(JSON.stringify({ type: 'ping' }));
      }
    }, 18000);
  }

  private clearTimers() {
    if (this.connectTimeoutId !== null) {
      window.clearTimeout(this.connectTimeoutId);
      this.connectTimeoutId = null;
    }
    if (this.pingIntervalId !== null) {
      window.clearInterval(this.pingIntervalId);
      this.pingIntervalId = null;
    }
  }

  destroy() {
    this.destroyed = true;
    this.peerActive = false;
    this.clearTimers();
    if (this.ws) {
      try {
        this.ws.close();
      } catch {
        // ignore
      }
      this.ws = null;
    }
  }
}
