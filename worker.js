import HTML_CONTENT from './index.html';
import {
  GAME_CONFIG,
  createInitialRoom,
  addPlayer,
  removePlayer,
  reorderPlayers,
  startRound,
  handlePlayerAction,
  resolvePendingReaction,
  advanceTurn,
  finishRound,
  redactRoomForViewer,
  addLog,
} from './game-engine.js';

export class SultansRoom {
  constructor(ctx, env) {
    this.ctx = ctx;
    this.env = env;
  }

  async getOrCreateRoom(roomCode = 'KARAYA') {
    let room = await this.ctx.storage.get('roomState');
    if (!room) {
      room = createInitialRoom(roomCode);
      await this.ctx.storage.put('roomState', room);
    }
    return room;
  }

  async saveAndBroadcast(room) {
    if (room.phase === 'REACTION' && room.pendingReaction?.expiresAt) {
      await this.ctx.storage.setAlarm(room.pendingReaction.expiresAt);
    } else {
      await this.ctx.storage.deleteAlarm();
    }
    await this.ctx.storage.put('roomState', room);
    await this.broadcast(room);
  }

  async alarm() {
    const room = await this.ctx.storage.get('roomState');
    if (!room || room.phase !== 'REACTION' || !room.pendingReaction) return;
    if (Date.now() >= room.pendingReaction.expiresAt - 250) {
      addLog(room, '⏱️ 回應倒數結束，自動結算！', 'info');
      resolvePendingReaction(room);
      await this.saveAndBroadcast(room);
    } else {
      await this.ctx.storage.setAlarm(room.pendingReaction.expiresAt);
    }
  }

  async fetch(request) {
    const url = new URL(request.url);
    if (request.headers.get('Upgrade') !== 'websocket') {
      return new Response('Expected WebSocket', { status: 426 });
    }
    const roomCode = decodeURIComponent(url.pathname.slice('/api/room/'.length)).slice(0, 16) || 'KARAYA';
    await this.getOrCreateRoom(roomCode);

    const pair = new WebSocketPair();
    const [client, server] = Object.values(pair);
    this.ctx.acceptWebSocket(server);
    return new Response(null, { status: 101, webSocket: client });
  }

  sendError(ws, error) {
    try {
      ws.send(JSON.stringify({ type: 'ERROR', error: String(error || '操作失敗') }));
    } catch (_) {}
  }

  async sendOne(ws, room) {
    const att = ws.deserializeAttachment() || { kind: 'host', playerId: null };
    const payload = redactRoomForViewer(room, att.kind, att.playerId);
    try {
      ws.send(JSON.stringify({ type: 'SYNC_STATE', state: payload }));
    } catch (_) {}
  }

  async broadcast(room) {
    for (const ws of this.ctx.getWebSockets()) {
      await this.sendOne(ws, room);
    }
  }

  async webSocketMessage(ws, message) {
    let data;
    try {
      const text = typeof message === 'string' ? message : new TextDecoder().decode(message);
      data = JSON.parse(text);
    } catch (_) {
      this.sendError(ws, '無效的 JSON 訊息格式');
      return;
    }
    if (!data || typeof data !== 'object') return;

    if (data.type === 'PING') {
      try {
        ws.send(JSON.stringify({ type: 'PONG', now: Date.now() }));
      } catch (_) {}
      return;
    }

    const room = await this.getOrCreateRoom(data.roomCode || 'KARAYA');

    // Auto-resolve expired reaction if client pokes before alarm fires
    if (room.phase === 'REACTION' && room.pendingReaction && Date.now() >= room.pendingReaction.expiresAt) {
      addLog(room, '⏱️ 回應倒數結束，自動結算！', 'info');
      resolvePendingReaction(room);
      await this.saveAndBroadcast(room);
    }

    if (data.type === 'HELLO') {
      const kind = data.view === 'player' ? 'player' : 'host';
      const playerId = kind === 'player' && data.playerId ? String(data.playerId).slice(0, 40) : null;
      ws.serializeAttachment({ kind, playerId });
      await this.sendOne(ws, room);
      return;
    }

    const att = ws.deserializeAttachment() || { kind: 'host', playerId: null };

    // Player joins lobby or reclaims existing seat
    if (data.type === 'JOIN_PLAYER') {
      const requestedId = data.playerId ? String(data.playerId).slice(0, 40) : null;
      const existing = requestedId ? room.players.find((p) => p.id === requestedId) : null;
      if (existing) {
        ws.serializeAttachment({ kind: 'player', playerId: existing.id });
        await this.sendOne(ws, room);
        return;
      }
      // Also allow claiming by exact seat index in lobby or reconnecting by name
      if (Number.isInteger(data.claimIndex) && room.players[data.claimIndex]) {
        const claimed = room.players[data.claimIndex];
        ws.serializeAttachment({ kind: 'player', playerId: claimed.id });
        await this.sendOne(ws, room);
        return;
      }
      const res = addPlayer(room, data.name, requestedId);
      if (!res.ok) {
        this.sendError(ws, res.error);
        return;
      }
      ws.serializeAttachment({ kind: 'player', playerId: res.playerId });
      await this.saveAndBroadcast(room);
      return;
    }

    // Player gameplay actions
    if (data.type === 'ACTION') {
      if (att.kind !== 'player' || !att.playerId) {
        this.sendError(ws, '請先加入座位先可以操作');
        return;
      }
      const selfIndex = room.players.findIndex((p) => p.id === att.playerId);
      if (selfIndex < 0) {
        this.sendError(ws, '找不到你的玩家座位');
        return;
      }
      const res = handlePlayerAction(room, selfIndex, data.payload, Date.now());
      if (!res.ok) {
        this.sendError(ws, res.error);
        return;
      }
      await this.saveAndBroadcast(room);
      return;
    }

    // Host Controls
    if (att.kind !== 'host') {
      this.sendError(ws, '此操作只限主持大螢幕執行');
      return;
    }

    if (data.type === 'HOST_ADD_PLAYER') {
      const res = addPlayer(room, data.name);
      if (!res.ok) return this.sendError(ws, res.error);
      await this.saveAndBroadcast(room);
      return;
    }

    if (data.type === 'HOST_REMOVE_PLAYER') {
      const res = removePlayer(room, Number(data.index));
      if (!res.ok) return this.sendError(ws, res.error);
      await this.saveAndBroadcast(room);
      return;
    }

    if (data.type === 'HOST_REORDER') {
      const res = reorderPlayers(room, Number(data.fromIndex), Number(data.toIndex));
      if (!res.ok) return this.sendError(ws, res.error);
      await this.saveAndBroadcast(room);
      return;
    }

    if (data.type === 'HOST_SET_ROUNDS') {
      const rounds = Math.max(1, Math.min(15, Number(data.totalRounds) || GAME_CONFIG.DEFAULT_TOTAL_ROUNDS));
      room.totalRounds = rounds;
      room.version++;
      await this.saveAndBroadcast(room);
      return;
    }

    if (data.type === 'HOST_START_ROUND') {
      const res = startRound(room);
      if (!res.ok) return this.sendError(ws, res.error);
      await this.saveAndBroadcast(room);
      return;
    }

    if (data.type === 'HOST_RESOLVE_REACTION') {
      if (room.phase === 'REACTION' && room.pendingReaction) {
        addLog(room, '🛠️ 主持提前結束回應窗口。', 'info');
        resolvePendingReaction(room);
        await this.saveAndBroadcast(room);
      }
      return;
    }

    if (data.type === 'HOST_SKIP_TURN') {
      if (room.phase === 'PLAYING' || room.phase === 'FORCED_ACTION') {
        room.pendingForced = null;
        addLog(room, `🛠️ 主持跳過了 ${room.players[room.activeIndex]?.name || ''} 的回合。`, 'info');
        advanceTurn(room, false);
        await this.saveAndBroadcast(room);
      }
      return;
    }

    if (data.type === 'HOST_ADJUST_SCORE') {
      const idx = Number(data.index);
      const delta = Number(data.delta) || 0;
      if (room.players[idx]) {
        room.players[idx].score = Math.max(0, room.players[idx].score + delta);
        addLog(room, `🛠️ 主持調整 ${room.players[idx].name} 分數 (${delta >= 0 ? '+' : ''}${delta})。`, 'info');
        room.version++;
        await this.saveAndBroadcast(room);
      }
      return;
    }

    if (data.type === 'HOST_FORCE_END_ROUND') {
      const faction = data.winningFaction === 'REBEL' ? 'REBEL' : 'LOYALIST';
      if (room.phase !== 'LOBBY' && room.phase !== 'ROUND_OVER' && room.phase !== 'MATCH_OVER') {
        finishRound(room, faction, `🛠️ 主持裁定本局由${faction === 'LOYALIST' ? '保皇黨' : '革命軍'}獲勝。`);
        await this.saveAndBroadcast(room);
      }
      return;
    }

    if (data.type === 'HOST_RESET_MATCH') {
      const keepPlayers = Boolean(data.keepPlayers);
      const prevPlayers = keepPlayers ? room.players.map((p) => ({ id: p.id, name: p.name })) : [];
      const fresh = createInitialRoom(room.roomCode);
      fresh.totalRounds = room.totalRounds;
      for (const p of prevPlayers) {
        addPlayer(fresh, p.name, p.id);
      }
      await this.saveAndBroadcast(fresh);
      return;
    }
  }

  async webSocketClose(ws, code, reason) {
    try {
      ws.close(code || 1000, reason || 'closed');
    } catch (_) {}
  }

  async webSocketError(ws) {
    try {
      ws.close(1011, 'error');
    } catch (_) {}
  }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname.startsWith('/api/room/')) {
      const roomCode = decodeURIComponent(url.pathname.slice('/api/room/'.length)).slice(0, 16) || 'KARAYA';
      const id = env.SULTANS_ROOM.idFromName(roomCode.toUpperCase());
      return env.SULTANS_ROOM.get(id).fetch(request);
    }
    return new Response(HTML_CONTENT, {
      headers: {
        'Content-Type': 'text/html; charset=utf-8',
        'Cache-Control': 'no-cache',
      },
    });
  },
};
