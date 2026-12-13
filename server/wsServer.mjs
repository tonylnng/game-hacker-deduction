import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import https from 'node:https';
import { pathToFileURL } from 'node:url';
import { createWsFrameDecoder, encodeWsFrame } from './wsFrame.mjs';
import { createHeistManager } from './game/heistEngine.mjs';
import { stepRoomBots } from './game/botController.mjs';
import {
  generateScenarioWithOptionalLLM,
  getWorldScenarios,
} from './worldEvents/scenarioGenerator.mjs';

const WS_GUID = '258EAFA5-E914-47DA-95CA-C5AB0DC85B11';

function sendJsonWs(client, msg) {
  if (!client || client.socket.destroyed) return;
  try {
    const buf = Buffer.from(JSON.stringify(msg), 'utf8');
    client.socket.write(encodeWsFrame(0x01, buf));
  } catch {
    // Ignore closing socket errors
  }
}

function sendJsonHttp(res, status, data) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  });
  res.end(JSON.stringify(data));
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', (chunk) => {
      raw += chunk;
      if (raw.length > 64 * 1024) {
        reject(new Error('Body too large'));
      }
    });
    req.on('end', () => {
      try {
        resolve(raw ? JSON.parse(raw) : {});
      } catch (err) {
        reject(err);
      }
    });
    req.on('error', reject);
  });
}

/**
 * Attaches both /api/* HTTP routes and /ws WebSocket upgrade handlers onto an existing HTTP/HTTPS server.
 */
export function attachBackendHandlers(server, options = {}) {
  const wsPath = options.wsPath || '/ws';
  const apiPrefix = options.apiPrefix || '/api';

  const manager = createHeistManager();
  /** @type {Map<string, { id: string, socket: import('node:net').Socket, roomCode: string | null }>} */
  const clientsById = new Map();

  // Warm up scenarios asynchronously without blocking boot
  getWorldScenarios(false)
    .then((list) => manager.setScenarios(list))
    .catch(() => {});

  function broadcastRoom(room) {
    if (!room) return;
    for (const player of room.players) {
      if (player.isBot) continue;
      const client = clientsById.get(player.id);
      if (!client) continue;
      const view = manager.buildPlayerView(room, player.id);
      if (view) {
        sendJsonWs(client, { type: 'MATCH_STATE', state: view });
      }
    }
  }

  // Authoritative 1Hz game simulation & AI Bot tick
  const tickTimer = setInterval(() => {
    for (const room of manager.rooms.values()) {
      const prevPhase = room.phase;
      manager.tickRoom(room, 1);
      const botChanged = stepRoomBots(manager, room);
      if (
        prevPhase !== room.phase ||
        botChanged ||
        room.phase === 'BRIEFING' ||
        room.phase === 'LIVE_INFILTRATION' ||
        room.phase === 'EMERGENCY_AUDIT'
      ) {
        broadcastRoom(room);
      }
    }
  }, 1000);
  if (typeof tickTimer.unref === 'function') tickTimer.unref();

  const existingListeners = server.listeners('request').slice();
  server.removeAllListeners('request');

  server.on('request', async (req, res) => {
    const reqUrl = new URL(req.url || '/', 'http://127.0.0.1');
    const pathname = reqUrl.pathname;

    if (pathname === `${apiPrefix}/health` || pathname === '/healthz') {
      sendJsonHttp(res, 200, { ok: true, service: 'hacker-deduct-ws', rooms: manager.rooms.size });
      return;
    }

    if (pathname === `${apiPrefix}/scenarios` && req.method === 'GET') {
      const list = await getWorldScenarios(false);
      manager.setScenarios(list);
      sendJsonHttp(res, 200, { ok: true, scenarios: list });
      return;
    }

    if (pathname === `${apiPrefix}/scenarios/refresh` && req.method === 'POST') {
      const list = await getWorldScenarios(true);
      manager.setScenarios(list);
      sendJsonHttp(res, 200, { ok: true, scenarios: list });
      return;
    }

    if (pathname === `${apiPrefix}/scenarios/synthesize` && req.method === 'POST') {
      try {
        const body = await readJsonBody(req);
        const headline = String(body.headline || '').trim();
        if (!headline) {
          sendJsonHttp(res, 400, { ok: false, error: '請提供新聞標題。' });
          return;
        }
        const scenario = await generateScenarioWithOptionalLLM(
          headline,
          String(body.source || '玩家自選真實頭條')
        );
        const current = manager.getScenarios();
        manager.setScenarios([scenario, ...current.filter((s) => s.id !== scenario.id)]);
        sendJsonHttp(res, 200, { ok: true, scenario });
      } catch {
        sendJsonHttp(res, 400, { ok: false, error: '無效的請求格式。' });
      }
      return;
    }

    if (existingListeners.length > 0) {
      for (const listener of existingListeners) {
        listener.call(server, req, res);
      }
    } else {
      res.writeHead(404);
      res.end('Not found');
    }
  });

  server.on('upgrade', (req, socket) => {
    const reqUrl = new URL(req.url || '/', 'http://127.0.0.1');
    if (reqUrl.pathname !== wsPath) {
      return; // Let Vite HMR handle non-/ws upgrades
    }

    const key = req.headers['sec-websocket-key'];
    if (!key) {
      socket.destroy();
      return;
    }

    const acceptKey = crypto
      .createHash('sha1')
      .update(`${key}${WS_GUID}`)
      .digest('base64');

    socket.write(
      [
        'HTTP/1.1 101 Switching Protocols',
        'Upgrade: websocket',
        'Connection: Upgrade',
        `Sec-WebSocket-Accept: ${acceptKey}`,
        '\r\n',
      ].join('\r\n')
    );

    const clientId = crypto.randomUUID();
    const client = { id: clientId, socket, roomCode: null };
    clientsById.set(clientId, client);

    sendJsonWs(client, { type: 'WELCOME', playerId: clientId });

    const decode = createWsFrameDecoder(({ opcode, payload }) => {
      if (opcode === 0x08) {
        socket.end();
        return;
      }
      if (opcode === 0x09) {
        socket.write(encodeWsFrame(0x0a, payload));
        return;
      }
      if (opcode !== 0x01) return;

      let msg;
      try {
        msg = JSON.parse(payload.toString('utf8'));
      } catch {
        sendJsonWs(client, { type: 'ERROR', message: '無效的 JSON 封包。' });
        return;
      }

      if (msg.type === 'PING') {
        sendJsonWs(client, { type: 'PONG' });
        return;
      }

      if (msg.type === 'CREATE_ROOM') {
        if (client.roomCode) {
          const prev = manager.leaveRoom(clientId);
          if (prev) broadcastRoom(prev);
        }
        const room = manager.createRoom(clientId, msg.callsign, msg.scenarioId);
        client.roomCode = room.code;
        broadcastRoom(room);
        return;
      }

      if (msg.type === 'JOIN_ROOM') {
        if (client.roomCode) {
          const prev = manager.leaveRoom(clientId);
          if (prev) broadcastRoom(prev);
        }
        const res = manager.joinRoom(msg.roomCode, clientId, msg.callsign);
        if (!res.ok) {
          sendJsonWs(client, { type: 'ERROR', message: res.error });
          return;
        }
        client.roomCode = res.room.code;
        broadcastRoom(res.room);
        return;
      }

      if (msg.type === 'LEAVE_ROOM') {
        const prev = manager.leaveRoom(clientId);
        client.roomCode = null;
        if (prev) broadcastRoom(prev);
        return;
      }

      const roomCode = client.roomCode;
      if (!roomCode) {
        sendJsonWs(client, { type: 'ERROR', message: '尚未加入任何房間。' });
        return;
      }

      if (msg.type === 'ADD_BOT') {
        const res = manager.addBot(roomCode, clientId);
        if (!res.ok) sendJsonWs(client, { type: 'ERROR', message: res.error });
        else broadcastRoom(res.room);
        return;
      }

      if (msg.type === 'REMOVE_BOT') {
        const res = manager.removeBot(roomCode, clientId);
        if (!res.ok) sendJsonWs(client, { type: 'ERROR', message: res.error });
        else broadcastRoom(res.room);
        return;
      }

      if (msg.type === 'SELECT_SCENARIO') {
        const res = manager.selectScenario(roomCode, clientId, msg.scenarioId, msg.customScenario);
        if (!res.ok) sendJsonWs(client, { type: 'ERROR', message: res.error });
        else broadcastRoom(res.room);
        return;
      }

      if (msg.type === 'START_MATCH') {
        const res = manager.startMatch(roomCode, clientId);
        if (!res.ok) sendJsonWs(client, { type: 'ERROR', message: res.error });
        else broadcastRoom(res.room);
        return;
      }

      if (msg.type === 'EXECUTE_ACTION') {
        const res = manager.executeAction(roomCode, clientId, {
          action: msg.action,
          targetNodeId: msg.targetNodeId,
          targetProxyId: msg.targetProxyId,
          targetLogId: msg.targetLogId,
        });
        sendJsonWs(client, { type: 'ACTION_FEEDBACK', ok: res.ok, message: res.message });
        const room = manager.rooms.get(roomCode);
        if (room) broadcastRoom(room);
        return;
      }

      if (msg.type === 'PIN_LOG') {
        const res = manager.pinLog(roomCode, clientId, msg.logId);
        if (res.ok && res.room) broadcastRoom(res.room);
        return;
      }

      if (msg.type === 'CALL_AUDIT') {
        const res = manager.callAudit(roomCode, clientId);
        if (!res.ok) sendJsonWs(client, { type: 'ERROR', message: res.error });
        else broadcastRoom(res.room);
        return;
      }

      if (msg.type === 'SEND_CHAT') {
        const res = manager.sendChat(roomCode, clientId, msg.text, msg.citedLogId);
        if (res.ok && res.room) broadcastRoom(res.room);
        return;
      }

      if (msg.type === 'CAST_VOTE') {
        const res = manager.castVote(roomCode, clientId, msg.voteTargetProxy);
        if (!res.ok) sendJsonWs(client, { type: 'ERROR', message: res.error });
        else broadcastRoom(res.room);
        return;
      }

      if (msg.type === 'RETURN_LOBBY') {
        const res = manager.returnToLobby(roomCode, clientId);
        if (res.ok && res.room) broadcastRoom(res.room);
      }
    });

    socket.on('data', decode);
    socket.on('close', () => {
      clientsById.delete(clientId);
      const prev = manager.leaveRoom(clientId);
      if (prev) broadcastRoom(prev);
    });
    socket.on('error', () => {
      clientsById.delete(clientId);
    });
  });

  return { manager, close: () => clearInterval(tickTimer) };
}

export async function startStandaloneServer() {
  const WS_PORT = Number(process.env.WS_TLS_PORT || process.env.WS_PORT || 8788);
  const HEALTH_PORT = Number(process.env.HEALTH_PORT || 8081);
  const TLS_CERT_PATH = process.env.TLS_CERT || '';
  const TLS_KEY_PATH = process.env.TLS_KEY || '';

  const useTls = Boolean(TLS_CERT_PATH && TLS_KEY_PATH && fs.existsSync(TLS_CERT_PATH) && fs.existsSync(TLS_KEY_PATH));
  const mainServer = useTls
    ? https.createServer({
        cert: fs.readFileSync(TLS_CERT_PATH),
        key: fs.readFileSync(TLS_KEY_PATH),
      })
    : http.createServer();

  const { close: stopTick } = attachBackendHandlers(mainServer, { wsPath: '/ws', apiPrefix: '/api' });

  await new Promise((resolve) => mainServer.listen(WS_PORT, '0.0.0.0', resolve));

  const healthServer = http.createServer((req, res) => {
    if (req.url === '/healthz') {
      res.writeHead(200, { 'Content-Type': 'text/plain' });
      res.end('OK');
      return;
    }
    res.writeHead(404);
    res.end('Not found');
  });

  await new Promise((resolve) => healthServer.listen(HEALTH_PORT, '0.0.0.0', resolve));
  console.log(`[hacker-deduct-ws] listening on ${useTls ? 'https' : 'http'}://0.0.0.0:${WS_PORT} (health :${HEALTH_PORT})`);

  return {
    port: WS_PORT,
    healthPort: HEALTH_PORT,
    stop: async () => {
      stopTick();
      await Promise.all([
        new Promise((r) => mainServer.close(r)),
        new Promise((r) => healthServer.close(r)),
      ]);
    },
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  startStandaloneServer();
}
