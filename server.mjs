import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { WebSocketServer, WebSocket } from 'ws';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DIST_DIR = path.join(__dirname, 'dist');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
};

function sendJson(ws, data) {
  if (ws && ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(data));
  }
}

function normalizeCode(raw) {
  return String(raw ?? '')
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 8);
}

export function createGameServer(distDir = DIST_DIR) {
  /** @type {Map<string, { host: WebSocket; guest: WebSocket | null; createdAt: number }>} */
  const rooms = new Map();

  const httpServer = http.createServer((req, res) => {
    const reqUrl = new URL(req.url || '/', 'http://localhost');

    if (reqUrl.pathname === '/health') {
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ ok: true, rooms: rooms.size }));
      return;
    }

    if (!fs.existsSync(distDir)) {
      res.writeHead(503, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Frontend ainda não compilado. Execute: npm run build');
      return;
    }

    let safeRelPath = decodeURIComponent(reqUrl.pathname).replace(/^\/+/, '');
    if (!safeRelPath) safeRelPath = 'index.html';

    const resolvedDist = path.resolve(distDir);
    let filePath = path.resolve(resolvedDist, safeRelPath);

    // Prevent path traversal outside distDir
    if (!filePath.startsWith(resolvedDist)) {
      res.writeHead(403);
      res.end('Forbidden');
      return;
    }

    // SPA fallback to index.html when file does not exist
    if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
      filePath = path.join(resolvedDist, 'index.html');
    }

    const ext = path.extname(filePath).toLowerCase();
    const contentType = MIME_TYPES[ext] || 'application/octet-stream';

    // Cache hashed Vite assets aggressively, keep index.html fresh
    const cacheControl = safeRelPath.startsWith('assets/')
      ? 'public, max-age=31536000, immutable'
      : 'no-cache';

    res.writeHead(200, {
      'Content-Type': contentType,
      'Cache-Control': cacheControl,
    });

    fs.createReadStream(filePath).pipe(res);
  });

  const wss = new WebSocketServer({ server: httpServer, path: '/ws' });

  function leaveCurrentRoom(ws, reason = 'O oponente saiu da sala.') {
    const code = ws._roomCode;
    if (!code) return;
    ws._roomCode = null;
    ws._roomRole = null;

    const room = rooms.get(code);
    if (!room) return;

    const other = room.host === ws ? room.guest : room.host;
    if (other && other.readyState === WebSocket.OPEN) {
      other._roomCode = null;
      other._roomRole = null;
      sendJson(other, { type: 'peer_disconnected', reason });
    }
    rooms.delete(code);
  }

  wss.on('connection', (ws) => {
    ws._isAlive = true;
    ws._roomCode = null;
    ws._roomRole = null;

    ws.on('pong', () => {
      ws._isAlive = true;
    });

    ws.on('message', (raw) => {
      let msg;
      try {
        msg = JSON.parse(raw.toString('utf8'));
      } catch {
        return;
      }
      if (!msg || typeof msg.type !== 'string') return;

      switch (msg.type) {
        case 'ping': {
          ws._isAlive = true;
          sendJson(ws, { type: 'pong' });
          break;
        }

        case 'create_room': {
          leaveCurrentRoom(ws);
          const code = normalizeCode(msg.code);
          if (code.length < 4) {
            sendJson(ws, {
              type: 'room_error',
              code: 'invalid_code',
              message: 'Código de sala inválido.',
            });
            return;
          }
          if (rooms.has(code)) {
            sendJson(ws, {
              type: 'room_error',
              code: 'code_taken',
              message: 'Este código já está em uso. Tente gerar outro.',
            });
            return;
          }

          rooms.set(code, { host: ws, guest: null, createdAt: Date.now() });
          ws._roomCode = code;
          ws._roomRole = 'host';
          sendJson(ws, { type: 'room_created', code });
          break;
        }

        case 'join_room': {
          leaveCurrentRoom(ws);
          const code = normalizeCode(msg.code);
          const room = rooms.get(code);
          if (!room) {
            sendJson(ws, {
              type: 'room_error',
              code: 'not_found',
              message:
                'Sala não encontrada. Confira o código e verifique se o anfitrião está com a sala aberta.',
            });
            return;
          }
          if (room.guest && room.guest.readyState === WebSocket.OPEN) {
            sendJson(ws, {
              type: 'room_error',
              code: 'room_full',
              message: 'Esta sala já está cheia (2 jogadores conectados).',
            });
            return;
          }

          room.guest = ws;
          ws._roomCode = code;
          ws._roomRole = 'guest';

          sendJson(ws, { type: 'room_joined', code });
          sendJson(room.host, { type: 'peer_connected' });
          sendJson(ws, { type: 'peer_connected' });
          break;
        }

        case 'relay': {
          const code = ws._roomCode;
          if (!code) return;
          const room = rooms.get(code);
          if (!room) return;
          const target = room.host === ws ? room.guest : room.host;
          if (target && target.readyState === WebSocket.OPEN) {
            sendJson(target, { type: 'relay', payload: msg.payload });
          }
          break;
        }
      }
    });

    ws.on('close', () => {
      leaveCurrentRoom(ws);
    });

    ws.on('error', () => {
      leaveCurrentRoom(ws);
    });
  });

  // Keepalive heartbeat so Render/mobile proxies never drop active games
  const heartbeatInterval = setInterval(() => {
    for (const ws of wss.clients) {
      if (ws._isAlive === false) {
        leaveCurrentRoom(ws, 'A conexão com o oponente caiu.');
        ws.terminate();
        continue;
      }
      ws._isAlive = false;
      ws.ping();
    }
  }, 25000);

  wss.on('close', () => {
    clearInterval(heartbeatInterval);
  });

  return { httpServer, wss, rooms };
}

const isMain =
  process.argv[1] && path.resolve(process.argv[1]) === __filename;

if (isMain) {
  const port = Number.parseInt(process.env.PORT || '3001', 10);
  const { httpServer } = createGameServer();
  httpServer.listen(port, '0.0.0.0', () => {
    console.log(`Xadrez Matemático rodando em http://0.0.0.0:${port}`);
  });
}
