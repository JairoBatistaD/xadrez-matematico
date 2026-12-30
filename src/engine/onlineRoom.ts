import Peer, { type DataConnection } from 'peerjs';
import type { OnlineMessage } from '../types/game';

const ROOM_PREFIX = 'xm-xadrez-matematico-v1-';
const CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

const ICE_CONFIG: RTCConfiguration = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
    { urls: 'stun:stun2.l.google.com:19302' },
  ],
};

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

export function roomCodeToPeerId(code: string): string {
  return `${ROOM_PREFIX}${normalizeRoomCode(code)}`;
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

function mapPeerError(err: { type?: string; message?: string }): string {
  switch (err.type) {
    case 'peer-unavailable':
      return 'Sala não encontrada. Confira o código e peça para o anfitrião manter a aba aberta.';
    case 'unavailable-id':
      return 'Este código de sala já está em uso. Tente gerar um novo código.';
    case 'network':
    case 'server-error':
    case 'socket-error':
    case 'socket-closed':
      return 'Não foi possível conectar ao servidor de salas. Verifique sua conexão e tente novamente.';
    case 'webrtc':
      return 'Falha na conexão direta (WebRTC). Tente novamente ou teste em outra rede.';
    default:
      return err.message || 'Erro ao conectar na sala online.';
  }
}

export interface RoomClientCallbacks {
  onMessage: (msg: OnlineMessage) => void;
  onPeerConnected: () => void;
  onPeerDisconnected: (reason?: string) => void;
  onError: (message: string) => void;
}

export class OnlineRoomClient {
  private peer: Peer | null = null;
  private conn: DataConnection | null = null;
  private callbacks: RoomClientCallbacks;
  private joinTimeoutId: number | null = null;
  private destroyed = false;

  constructor(callbacks: RoomClientCallbacks) {
    this.callbacks = callbacks;
  }

  /**
   * Creates a host peer with the given room code and waits for 1 guest to connect.
   */
  hostRoom(code: string): Promise<string> {
    this.destroy();
    this.destroyed = false;

    const normalized = normalizeRoomCode(code);
    const peerId = roomCodeToPeerId(normalized);

    return new Promise((resolve, reject) => {
      const peer = new Peer(peerId, {
        debug: 0,
        config: ICE_CONFIG,
      });
      this.peer = peer;
      let settled = false;

      peer.on('open', () => {
        if (!settled) {
          settled = true;
          resolve(normalized);
        }
      });

      peer.on('connection', (incomingConn) => {
        // Allow only a single opponent per 1v1 room
        if (this.conn && this.conn.open) {
          incomingConn.on('open', () => {
            incomingConn.send({ type: 'room_full' } satisfies OnlineMessage);
            window.setTimeout(() => incomingConn.close(), 250);
          });
          return;
        }
        this.attachConnection(incomingConn);
      });

      peer.on('error', (err) => {
        const msg = mapPeerError(err);
        if (!settled) {
          settled = true;
          reject(new Error(msg));
        } else if (!this.destroyed) {
          this.callbacks.onError(msg);
        }
      });
    });
  }

  /**
   * Connects as a guest to an existing host room code.
   */
  joinRoom(code: string): Promise<void> {
    this.destroy();
    this.destroyed = false;

    const normalized = normalizeRoomCode(code);
    if (normalized.length < 4) {
      return Promise.reject(new Error('Digite um código de sala válido.'));
    }

    const hostPeerId = roomCodeToPeerId(normalized);

    return new Promise((resolve, reject) => {
      const peer = new Peer({
        debug: 0,
        config: ICE_CONFIG,
      });
      this.peer = peer;
      let settled = false;

      const fail = (message: string) => {
        this.clearJoinTimeout();
        if (!settled) {
          settled = true;
          reject(new Error(message));
        } else if (!this.destroyed) {
          this.callbacks.onError(message);
        }
      };

      this.joinTimeoutId = window.setTimeout(() => {
        fail(
          'Tempo esgotado ao entrar na sala. Confira o código e se o anfitrião está online.'
        );
        this.destroy();
      }, 14000);

      peer.on('open', () => {
        const conn = peer.connect(hostPeerId, { reliable: true });
        this.attachConnection(conn, () => {
          this.clearJoinTimeout();
          if (!settled) {
            settled = true;
            resolve();
          }
        });
      });

      peer.on('error', (err) => {
        fail(mapPeerError(err));
      });
    });
  }

  private attachConnection(conn: DataConnection, onOpenOnce?: () => void) {
    this.conn = conn;

    conn.on('open', () => {
      onOpenOnce?.();
      this.callbacks.onPeerConnected();
    });

    conn.on('data', (data) => {
      if (data && typeof data === 'object' && 'type' in data) {
        this.callbacks.onMessage(data as OnlineMessage);
      }
    });

    conn.on('close', () => {
      if (!this.destroyed) {
        this.callbacks.onPeerDisconnected('O oponente saiu da sala.');
      }
    });

    conn.on('error', (err) => {
      if (!this.destroyed) {
        this.callbacks.onError(
          err?.message || 'Erro de comunicação na sala online.'
        );
      }
    });
  }

  send(msg: OnlineMessage): boolean {
    if (!this.conn || !this.conn.open) return false;
    this.conn.send(msg);
    return true;
  }

  private clearJoinTimeout() {
    if (this.joinTimeoutId !== null) {
      window.clearTimeout(this.joinTimeoutId);
      this.joinTimeoutId = null;
    }
  }

  destroy() {
    this.destroyed = true;
    this.clearJoinTimeout();
    if (this.conn) {
      try {
        this.conn.close();
      } catch {
        // ignore
      }
      this.conn = null;
    }
    if (this.peer) {
      try {
        this.peer.destroy();
      } catch {
        // ignore
      }
      this.peer = null;
    }
  }
}
