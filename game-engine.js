// ============================================================================
// Sultans of Karaya (刺殺蘇丹 / 推翻蘇丹) — Pure Deterministic Game Engine
// Shared by Cloudflare Worker Durable Object (worker.js) & Node.js test suite
// ============================================================================

export const GAME_CONFIG = {
  MIN_PLAYERS: 5,
  MAX_PLAYERS: 15,
  DEFAULT_TOTAL_ROUNDS: 5,
  REACTION_TIMEOUT_SEC: 15,
  MAX_LOG_ENTRIES: 80,
  POINTS_WIN_REVEALED: 2,
  POINTS_WIN_HIDDEN: 1,
  REVOLUTION_ADJACENT_SLAVES: 3,
  MIN_FREE_SLAVES_FOR_REBELS: 3,
  FORTUNE_TELLER_PEEK_COUNT: 3,
};

export const ROLES = {
  SULTAN: {
    id: 'SULTAN',
    name: '蘇丹',
    emoji: '👑',
    faction: 'LOYALIST',
    actionName: '處決',
    actionDesc: '殺死一位已公開的革命軍（刺客或奴隸）。不可處決隱藏或中立角色。',
    reactionDesc: '隨時《宣示王權》公開身分；或被守衛拘留時《禁止拘留》。',
    winDesc: '保皇黨陣營。公開後加冕牌繞場一圈仍存活且公開即勝。',
  },
  GUARD: {
    id: 'GUARD',
    name: '守衛',
    emoji: '🛡️',
    faction: 'LOYALIST',
    actionName: '拘留',
    actionDesc: '指定任何一位在場玩家放上監獄卡，令其跳過下一個回合。',
    reactionDesc: '刺客行刺時若在刺客或目標隔壁，可《阻止刺客》並反殺；或《禁止拘留》。',
    winDesc: '保皇黨陣營。保護蘇丹成功加冕，或消滅革命威脅。',
  },
  ASSASSIN: {
    id: 'ASSASSIN',
    name: '刺客',
    emoji: '🗡️',
    faction: 'REBEL',
    actionName: '行刺',
    actionDesc: '殺死任何一位在場玩家（公開或隱藏）。若鄰座或目標鄰座有自由守衛會被反殺！',
    reactionDesc: '無主動回應技能。',
    winDesc: '革命軍陣營。成功刺殺蘇丹或協助奴隸發動革命即勝。',
  },
  SLAVE: {
    id: 'SLAVE',
    name: '奴隸',
    emoji: '⛓️',
    faction: 'REBEL',
    actionName: '登高一呼',
    actionDesc: '公開身分高呼「我要革命！」，讓其他隱藏自由奴隸有機會即時響應公開。',
    reactionDesc: '當有奴隸登高一呼時，可立即《投身革命》公開身分。',
    winDesc: '革命軍陣營。3位公開自由奴隸相鄰即革命成功！',
  },
  SLAVE_DRIVER: {
    id: 'SLAVE_DRIVER',
    name: '奴隸販子',
    emoji: '🪢',
    faction: 'NEUTRAL',
    actionName: '捕捉奴隸',
    actionDesc: '捕捉公開奴隸（失去自由）；或搜捕隱藏玩家，若是奴隸則強制公開捕捉並獲額外回合！',
    reactionDesc: '無主動回應技能。被殺或隱藏時，所有捕捉卡即時移除。',
    winDesc: '雙面人：隱藏時跟革命軍贏；公開時跟保皇黨贏。',
  },
  BELLY_DANCER: {
    id: 'BELLY_DANCER',
    name: '肚皮舞孃',
    emoji: '💃',
    faction: 'NEUTRAL',
    actionName: '肚皮舞',
    actionDesc: '公開並持續跳舞，迷住左右相鄰的守衛，令他們無法拘留亦無法阻止刺客！',
    reactionDesc: '無主動回應技能。被殺、隱藏或拘留時效果立即中斷。',
    winDesc: '雙面人：隱藏時跟保皇黨贏；公開時跟革命軍贏。',
  },
  VIZIER: {
    id: 'VIZIER',
    name: '大官',
    emoji: '🎭',
    faction: 'NEUTRAL',
    actionName: '操弄',
    actionDesc: '選定支持陣營（公開期間鎖定），強制一位隱藏自由玩家公開並立即執行其角色行動（隨後疲勞）。',
    reactionDesc: '無主動回應技能。',
    winDesc: '騎牆派：隱藏時若鄰座有任何得2分者則得1分；公開時跟選定陣營贏。',
  },
  FORTUNE_TELLER: {
    id: 'FORTUNE_TELLER',
    name: '占卜師',
    emoji: '🔮',
    faction: 'NEUTRAL',
    actionName: '預言',
    actionDesc: '暗中調查最多3位隱藏玩家身分，並公開預測勝方陣營。下回合輪到你時必須自動隱藏。',
    reactionDesc: '無主動回應技能。',
    winDesc: '預言家：隱藏時不得分；公開且預測陣營獲勝則得2分。',
  },
};

export const NEUTRAL_ROLE_IDS = ['SLAVE_DRIVER', 'BELLY_DANCER', 'VIZIER', 'FORTUNE_TELLER'];

export const ROLE_TABLE = {
  5:  { SULTAN: 1, GUARD: 1, ASSASSIN: 1, SLAVE: 3, NEUTRAL: 0 },
  6:  { SULTAN: 1, GUARD: 1, ASSASSIN: 1, SLAVE: 3, NEUTRAL: 1 },
  7:  { SULTAN: 1, GUARD: 1, ASSASSIN: 1, SLAVE: 3, NEUTRAL: 2 },
  8:  { SULTAN: 1, GUARD: 2, ASSASSIN: 2, SLAVE: 3, NEUTRAL: 1 },
  9:  { SULTAN: 1, GUARD: 2, ASSASSIN: 2, SLAVE: 3, NEUTRAL: 2 },
  10: { SULTAN: 1, GUARD: 2, ASSASSIN: 2, SLAVE: 3, NEUTRAL: 3 },
  11: { SULTAN: 1, GUARD: 2, ASSASSIN: 2, SLAVE: 4, NEUTRAL: 3 },
  12: { SULTAN: 1, GUARD: 3, ASSASSIN: 3, SLAVE: 4, NEUTRAL: 2 },
  13: { SULTAN: 1, GUARD: 3, ASSASSIN: 3, SLAVE: 4, NEUTRAL: 3 },
  14: { SULTAN: 1, GUARD: 3, ASSASSIN: 3, SLAVE: 4, NEUTRAL: 4 },
  15: { SULTAN: 1, GUARD: 3, ASSASSIN: 3, SLAVE: 5, NEUTRAL: 4 },
};

export function shuffle(arr, rng = Math.random) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function createInitialRoom(roomCode = 'KARAYA') {
  return {
    roomCode: String(roomCode || 'KARAYA').toUpperCase().slice(0, 16),
    phase: 'LOBBY',
    roundNumber: 0,
    totalRounds: GAME_CONFIG.DEFAULT_TOTAL_ROUNDS,
    players: [],
    centerCard: null,
    activeIndex: 0,
    lastRoundEndActiveIndex: -1,
    coronationHolderIndex: null,
    pendingReaction: null,
    pendingForced: null,
    logs: [],
    lastRoundSummary: null,
    winnerBanner: null,
    version: 1,
  };
}

export function addLog(room, text, tone = 'info') {
  room.logs = Array.isArray(room.logs) ? room.logs : [];
  room.logs.unshift({
    id: `${room.roundNumber}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    round: room.roundNumber,
    text,
    tone,
  });
  if (room.logs.length > GAME_CONFIG.MAX_LOG_ENTRIES) {
    room.logs.length = GAME_CONFIG.MAX_LOG_ENTRIES;
  }
}

export function addPrivateIntel(player, text) {
  player.privateIntel = Array.isArray(player.privateIntel) ? player.privateIntel : [];
  player.privateIntel.unshift(text);
  if (player.privateIntel.length > 20) {
    player.privateIntel.length = 20;
  }
}

export function isFree(player) {
  return Boolean(player && player.alive && !player.detained && !player.captured);
}

export function getLivingIndices(room) {
  const res = [];
  for (let i = 0; i < room.players.length; i++) {
    if (room.players[i].alive) res.push(i);
  }
  return res;
}

export function getAdjacentIndices(room, playerIndex) {
  const living = getLivingIndices(room);
  const pos = living.indexOf(playerIndex);
  if (pos === -1 || living.length <= 1) return [];
  if (living.length === 2) {
    return [living[(pos + 1) % 2]];
  }
  const left = living[(pos - 1 + living.length) % living.length];
  const right = living[(pos + 1) % living.length];
  return [left, right];
}

export function areAdjacent(room, idxA, idxB) {
  if (idxA === idxB) return false;
  return getAdjacentIndices(room, idxA).includes(idxB);
}

export function isGuardDistracted(room, guardIndex) {
  const p = room.players[guardIndex];
  if (!p || !p.alive || p.role !== 'GUARD') return false;
  const adj = getAdjacentIndices(room, guardIndex);
  return adj.some((idx) => {
    const neighbor = room.players[idx];
    return neighbor && neighbor.role === 'BELLY_DANCER' && neighbor.revealed && isFree(neighbor);
  });
}

export function buildDeck(playerCount, rng = Math.random) {
  const spec = ROLE_TABLE[playerCount];
  if (!spec) {
    throw new Error(`Unsupported player count: ${playerCount} (must be 5-15)`);
  }
  const deck = [];
  for (let i = 0; i < spec.SULTAN; i++) deck.push('SULTAN');
  for (let i = 0; i < spec.GUARD; i++) deck.push('GUARD');
  for (let i = 0; i < spec.ASSASSIN; i++) deck.push('ASSASSIN');
  for (let i = 0; i < spec.SLAVE; i++) deck.push('SLAVE');
  const neutrals = shuffle(NEUTRAL_ROLE_IDS, rng).slice(0, spec.NEUTRAL);
  deck.push(...neutrals);
  return shuffle(deck, rng);
}

export function addPlayer(room, name, playerId = null) {
  if (room.phase !== 'LOBBY') return { ok: false, error: '遊戲進行中無法加入新玩家' };
  if (room.players.length >= GAME_CONFIG.MAX_PLAYERS) {
    return { ok: false, error: `人數已達上限 (${GAME_CONFIG.MAX_PLAYERS}人)` };
  }
  const cleanName = String(name || '').trim().slice(0, 20);
  if (!cleanName) return { ok: false, error: '請輸入玩家名稱' };
  const id = playerId || `p_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
  if (room.players.some((p) => p.id === id)) {
    return { ok: false, error: '玩家已存在' };
  }
  room.players.push({
    id,
    name: cleanName,
    score: 0,
    lastTwoPtRound: 0,
    role: null,
    revealed: false,
    alive: true,
    detained: false,
    captured: false,
    fatigued: false,
    chosenFaction: null,
    lastSwappedWith: null,
    privateIntel: [],
  });
  room.version++;
  return { ok: true, playerIndex: room.players.length - 1, playerId: id };
}

export function removePlayer(room, playerIndex) {
  if (room.phase !== 'LOBBY') return { ok: false, error: '只可在大廳移除玩家' };
  if (playerIndex < 0 || playerIndex >= room.players.length) return { ok: false, error: '無效玩家' };
  room.players.splice(playerIndex, 1);
  room.version++;
  return { ok: true };
}

export function reorderPlayers(room, fromIndex, toIndex) {
  if (room.phase !== 'LOBBY') return { ok: false, error: '只可在大廳調整座位' };
  if (
    fromIndex < 0 || fromIndex >= room.players.length ||
    toIndex < 0 || toIndex >= room.players.length
  ) {
    return { ok: false, error: '無效座位順序' };
  }
  const [moved] = room.players.splice(fromIndex, 1);
  room.players.splice(toIndex, 0, moved);
  room.version++;
  return { ok: true };
}

export function startRound(room, rng = Math.random) {
  const n = room.players.length;
  if (n < GAME_CONFIG.MIN_PLAYERS || n > GAME_CONFIG.MAX_PLAYERS) {
    return { ok: false, error: `需要 ${GAME_CONFIG.MIN_PLAYERS} 至 ${GAME_CONFIG.MAX_PLAYERS} 位玩家先可以開局` };
  }
  room.roundNumber += 1;
  const deck = buildDeck(n, rng);

  for (let i = 0; i < n; i++) {
    const p = room.players[i];
    p.role = deck[i];
    p.revealed = false;
    p.alive = true;
    p.detained = false;
    p.captured = false;
    p.fatigued = false;
    p.chosenFaction = null;
    p.lastSwappedWith = null;
    p.privateIntel = [`第 ${room.roundNumber} 局起始身分：${ROLES[p.role].emoji} ${ROLES[p.role].name}`];
  }
  room.centerCard = deck[n];
  room.coronationHolderIndex = null;
  room.pendingReaction = null;
  room.pendingForced = null;
  room.lastRoundSummary = null;
  room.phase = 'PLAYING';

  if (room.roundNumber === 1 || room.lastRoundEndActiveIndex < 0) {
    room.activeIndex = Math.floor(rng() * n);
  } else {
    room.activeIndex = (room.lastRoundEndActiveIndex + 1) % n;
  }

  addLog(room, `═══ 第 ${room.roundNumber} 局開始！由 ${room.players[room.activeIndex].name} 先行 ═══`, 'win');
  room.version++;
  return { ok: true };
}

function revealPlayer(room, playerIndex, reasonText = '') {
  const p = room.players[playerIndex];
  if (!p || !p.alive) return;
  const wasHidden = !p.revealed;
  p.revealed = true;
  if (wasHidden && p.role === 'SULTAN' && room.coronationHolderIndex === null) {
    room.coronationHolderIndex = room.activeIndex;
    addLog(
      room,
      `👑 蘇丹（${p.name}）公開身分！白色【加冕牌】放在主動玩家 ${room.players[room.activeIndex].name} 面前！`,
      'alert'
    );
  } else if (wasHidden && reasonText) {
    addLog(room, reasonText, 'action');
  }
}

function hidePlayer(room, playerIndex) {
  const p = room.players[playerIndex];
  if (!p) return;
  p.revealed = false;
  p.chosenFaction = null;
  if (p.role === 'SULTAN' && room.coronationHolderIndex !== null) {
    room.coronationHolderIndex = null;
    addLog(room, `👑 蘇丹隱藏了身分，【加冕牌】收回桌面中央。`, 'info');
  }
  if (p.role === 'SLAVE_DRIVER') {
    releaseCapturedSlaves(room, '奴隸販子隱藏身分，所有被捕捉的奴隸重獲自由！');
  }
}

function releaseCapturedSlaves(room, msg) {
  let released = 0;
  for (const pl of room.players) {
    if (pl.captured) {
      pl.captured = false;
      released++;
    }
  }
  if (released > 0) {
    addLog(room, `⛓️‍💥 ${msg}`, 'alert');
  }
}

function killPlayer(room, targetIndex, killerText) {
  const target = room.players[targetIndex];
  if (!target || !target.alive) return;
  target.alive = false;
  target.revealed = true;
  target.detained = false;
  target.captured = false;
  target.fatigued = false;
  addLog(room, `💀 ${killerText}（${target.name} 出局，身分為 ${ROLES[target.role].emoji} ${ROLES[target.role].name}）`, 'alert');
  if (target.role === 'SLAVE_DRIVER') {
    releaseCapturedSlaves(room, '奴隸販子已死，所有被捕捉的奴隸重獲自由！');
  }
  if (target.role === 'SULTAN') {
    room.coronationHolderIndex = null;
  }
}

export function checkVictory(room) {
  if (room.phase === 'ROUND_OVER' || room.phase === 'MATCH_OVER' || room.phase === 'LOBBY') {
    return null;
  }

  const deadSultan = room.players.find((p) => p.role === 'SULTAN' && !p.alive);
  if (deadSultan) {
    return finishRound(room, 'REBEL', `🗡️ 蘇丹（${deadSultan.name}）遇刺身亡！革命軍獲勝！`);
  }

  const living = getLivingIndices(room);
  if (living.length >= 3) {
    for (let i = 0; i < living.length; i++) {
      const a = room.players[living[i]];
      const b = room.players[living[(i + 1) % living.length]];
      const c = room.players[living[(i + 2) % living.length]];
      if (
        a.role === 'SLAVE' && a.revealed && isFree(a) &&
        b.role === 'SLAVE' && b.revealed && isFree(b) &&
        c.role === 'SLAVE' && c.revealed && isFree(c)
      ) {
        return finishRound(
          room,
          'REBEL',
          `🔥 三位公開自由奴隸（${a.name}、${b.name}、${c.name}）相鄰集結，革命成功！革命軍獲勝！`
        );
      }
    }
  }

  let remainingAssassins = room.centerCard === 'ASSASSIN' ? 1 : 0;
  let freeSlaves = room.centerCard === 'SLAVE' ? 1 : 0;
  for (const p of room.players) {
    if (p.alive && p.role === 'ASSASSIN') remainingAssassins++;
    if (p.alive && p.role === 'SLAVE' && !p.captured) freeSlaves++;
  }
  if (remainingAssassins === 0 && freeSlaves < GAME_CONFIG.MIN_FREE_SLAVES_FOR_REBELS) {
    return finishRound(
      room,
      'LOYALIST',
      `🛡️ 所有刺客已被消滅，且自由奴隸不足 3 位，革命無望！保皇黨獲勝！`
    );
  }

  return null;
}

export function finishRound(room, winningFaction, reason) {
  room.lastRoundEndActiveIndex = room.activeIndex;
  room.pendingReaction = null;
  room.pendingForced = null;

  const roundPoints = new Array(room.players.length).fill(0);
  const reasons = new Array(room.players.length).fill('');

  for (let i = 0; i < room.players.length; i++) {
    const p = room.players[i];
    if (!p.alive) {
      roundPoints[i] = 0;
      reasons[i] = '已出局';
      continue;
    }
    let wins = false;
    if (p.role === 'SULTAN' || p.role === 'GUARD') {
      wins = winningFaction === 'LOYALIST';
    } else if (p.role === 'ASSASSIN' || p.role === 'SLAVE') {
      wins = winningFaction === 'REBEL';
    } else if (p.role === 'SLAVE_DRIVER') {
      wins = p.revealed ? winningFaction === 'LOYALIST' : winningFaction === 'REBEL';
    } else if (p.role === 'BELLY_DANCER') {
      wins = p.revealed ? winningFaction === 'REBEL' : winningFaction === 'LOYALIST';
    } else if (p.role === 'FORTUNE_TELLER') {
      wins = p.revealed && p.chosenFaction === winningFaction;
    } else if (p.role === 'VIZIER') {
      if (p.revealed) {
        wins = p.chosenFaction === winningFaction;
      } else {
        wins = false;
      }
    }

    if (wins) {
      const pts = p.revealed ? GAME_CONFIG.POINTS_WIN_REVEALED : GAME_CONFIG.POINTS_WIN_HIDDEN;
      roundPoints[i] = pts;
      reasons[i] = p.revealed ? '勝方公開 (+2)' : '勝方隱藏 (+1)';
    } else if (p.role !== 'VIZIER' || p.revealed) {
      roundPoints[i] = 0;
      reasons[i] = p.role === 'FORTUNE_TELLER' && !p.revealed ? '隱藏無法得分' : '戰敗陣營';
    }
  }

  for (let i = 0; i < room.players.length; i++) {
    const p = room.players[i];
    if (p.alive && p.role === 'VIZIER' && !p.revealed) {
      const adj = getAdjacentIndices(room, i);
      const adjTwoPt = adj.find((idx) => roundPoints[idx] === GAME_CONFIG.POINTS_WIN_REVEALED);
      if (adjTwoPt !== undefined) {
        roundPoints[i] = GAME_CONFIG.POINTS_WIN_HIDDEN;
        reasons[i] = `隱藏鄰近2分贏家 ${room.players[adjTwoPt].name} (+1)`;
      } else {
        roundPoints[i] = 0;
        reasons[i] = '隱藏但鄰座無2分贏家';
      }
    }
  }

  const breakdown = room.players.map((p, i) => {
    const pts = roundPoints[i];
    p.score += pts;
    if (pts === GAME_CONFIG.POINTS_WIN_REVEALED) {
      p.lastTwoPtRound = room.roundNumber;
    }
    return {
      index: i,
      name: p.name,
      role: p.role,
      revealed: p.revealed,
      alive: p.alive,
      chosenFaction: p.chosenFaction,
      roundPoints: pts,
      totalScore: p.score,
      reason: reasons[i],
    };
  });

  room.lastRoundSummary = {
    roundNumber: room.roundNumber,
    winningFaction,
    reason,
    centerCard: room.centerCard,
    breakdown,
  };

  addLog(room, `🏆 ${reason}`, 'win');

  if (room.roundNumber >= room.totalRounds) {
    room.phase = 'MATCH_OVER';
    const sorted = [...room.players].sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      return b.lastTwoPtRound - a.lastTwoPtRound;
    });
    const topScore = sorted[0].score;
    const topTwoPt = sorted[0].lastTwoPtRound;
    const winners = sorted.filter((p) => p.score === topScore && p.lastTwoPtRound === topTwoPt);
    room.winnerBanner = {
      emoji: '👑',
      title: winners.length === 1 ? `全場總冠軍：${winners[0].name}！` : `共享總冠軍：${winners.map((w) => w.name).join('、')}！`,
      subtitle: `總積分 ${topScore} 分（完成 ${room.totalRounds} 局）`,
    };
  } else {
    room.phase = 'ROUND_OVER';
  }
  room.version++;
  return room.lastRoundSummary;
}

export function advanceTurn(room, keepSamePlayer = false) {
  if (checkVictory(room)) return;

  const n = room.players.length;
  if (!keepSamePlayer) {
    const prev = room.players[room.activeIndex];
    if (prev && prev.fatigued) {
      prev.fatigued = false;
    }
  }

  if (keepSamePlayer) {
    room.phase = 'PLAYING';
    room.version++;
    return;
  }

  let current = room.activeIndex;
  let steps = 0;

  while (steps < n) {
    current = (current + 1) % n;
    steps++;

    if (room.coronationHolderIndex !== null && current === room.coronationHolderIndex) {
      const sultan = room.players.find((p) => p.role === 'SULTAN' && p.alive && p.revealed);
      if (sultan) {
        finishRound(
          room,
          'LOYALIST',
          `👑 蘇丹（${sultan.name}）公開加冕成功撐過完整一輪！保皇黨獲勝！`
        );
        return;
      } else {
        room.coronationHolderIndex = null;
      }
    }

    const p = room.players[current];
    if (!p.alive) continue;
    if (p.captured) {
      addLog(room, `⛓️ ${p.name} 被奴隸販子捕捉，跳過回合。`, 'info');
      continue;
    }
    if (p.detained) {
      p.detained = false;
      addLog(room, `🔒 ${p.name} 被守衛拘留，跳過本回合並移除監獄卡。`, 'info');
      continue;
    }

    room.activeIndex = current;

    if (p.role === 'FORTUNE_TELLER' && p.revealed) {
      hidePlayer(room, current);
      addLog(room, `🔮 占卜師（${p.name}）預言期限屆滿，自動隱藏身分並收回陣營卡。`, 'info');
    }

    room.phase = 'PLAYING';
    room.version++;
    return;
  }

  checkVictory(room);
}

export function handlePlayerAction(room, actorIndex, payload, nowMs = Date.now()) {
  if (!room || actorIndex < 0 || actorIndex >= room.players.length) {
    return { ok: false, error: '無效玩家' };
  }
  const actor = room.players[actorIndex];
  const type = payload?.type;

  if (type === 'SULTAN_REVEAL') {
    if (room.phase !== 'PLAYING' && room.phase !== 'REACTION' && room.phase !== 'FORCED_ACTION') {
      return { ok: false, error: '目前階段無法宣示王權' };
    }
    if (!actor.alive || actor.role !== 'SULTAN' || actor.revealed) {
      return { ok: false, error: '只有隱藏且存活的蘇丹可以宣示王權' };
    }
    revealPlayer(room, actorIndex);
    checkVictory(room);
    room.version++;
    return { ok: true };
  }

  if (room.phase === 'REACTION' && room.pendingReaction) {
    return handleReactionResponse(room, actorIndex, payload, nowMs);
  }

  if (room.phase === 'FORCED_ACTION' && room.pendingForced) {
    if (actorIndex !== room.pendingForced.targetIndex) {
      return { ok: false, error: '等待被大官操弄的玩家執行角色行動' };
    }
    if (type !== 'ROLE_ACTION') {
      return { ok: false, error: '你被大官操弄，必須執行角色行動' };
    }
    return executeRoleAction(room, actorIndex, payload, true, nowMs);
  }

  if (room.phase !== 'PLAYING') {
    return { ok: false, error: '目前非行動階段' };
  }
  if (actorIndex !== room.activeIndex) {
    return { ok: false, error: '未輪到你行動' };
  }

  if (type === 'INVESTIGATE') {
    const targetIndex = Number(payload.targetIndex);
    if (!Number.isInteger(targetIndex) || targetIndex < 0 || targetIndex >= room.players.length || targetIndex === actorIndex) {
      return { ok: false, error: '請選擇另一位玩家調查' };
    }
    const target = room.players[targetIndex];
    if (!target.alive || target.revealed) {
      return { ok: false, error: '只能調查存活且處於隱藏狀態的玩家' };
    }
    addPrivateIntel(actor, `🔍 調查了 ${target.name}：對方是 ${ROLES[target.role].emoji} ${ROLES[target.role].name}`);
    addLog(room, `🔍 ${actor.name} 暗中調查了 ${target.name} 的身分。`, 'info');
    advanceTurn(room);
    return { ok: true, peeked: { targetIndex, role: target.role } };
  }

  if (type === 'SWAP_OR_HIDE') {
    const swapTarget = payload.target;
    const wasRevealed = actor.revealed;

    if (!wasRevealed && swapTarget === 'NONE') {
      return { ok: false, error: '隱藏狀態下必須與其他隱藏玩家或中央卡交換' };
    }

    if (wasRevealed) {
      hidePlayer(room, actorIndex);
      if (checkVictory(room)) return { ok: true };
    }

    if (swapTarget === 'NONE') {
      actor.lastSwappedWith = null;
      addPrivateIntel(actor, `🙈 躲藏並保留原角色：${ROLES[actor.role].emoji} ${ROLES[actor.role].name}`);
      addLog(room, `🙈 ${actor.name} 隱藏了身分並秘密完成躲藏行動。`, 'info');
      advanceTurn(room);
      return { ok: true };
    }

    if (swapTarget === 'CENTER') {
      const oldRole = actor.role;
      actor.role = room.centerCard;
      room.centerCard = oldRole;
      actor.lastSwappedWith = 'CENTER';
      addPrivateIntel(actor, `🔄 與中央角色卡交換，你現在是 ${ROLES[actor.role].emoji} ${ROLES[actor.role].name}`);
      if (wasRevealed) {
        addLog(room, `🙈 ${actor.name} 隱藏了身分並秘密完成躲藏行動。`, 'info');
      } else {
        addLog(room, `🔄 ${actor.name} 與桌面中央角色卡交換了身分。`, 'info');
      }
      advanceTurn(room);
      return { ok: true };
    }

    const targetIndex = Number(swapTarget);
    if (!Number.isInteger(targetIndex) || targetIndex < 0 || targetIndex >= room.players.length || targetIndex === actorIndex) {
      return { ok: false, error: '無效交換目標' };
    }
    const target = room.players[targetIndex];
    if (!target.alive || target.revealed) {
      return { ok: false, error: '只能與存活且處於隱藏狀態的玩家交換' };
    }
    if (target.detained) {
      return { ok: false, error: '不能與被守衛拘留的玩家交換' };
    }
    if (actor.lastSwappedWith === target.id) {
      return { ok: false, error: '不能連續兩回合與同一位玩家交換' };
    }

    const oldActorRole = actor.role;
    actor.role = target.role;
    target.role = oldActorRole;
    actor.lastSwappedWith = target.id;
    target.lastSwappedWith = actor.id;

    addPrivateIntel(actor, `🔄 與 ${target.name} 交換，你現在是 ${ROLES[actor.role].emoji} ${ROLES[actor.role].name}`);
    addPrivateIntel(target, `🔄 ${actor.name} 與你交換了角色，你現在是 ${ROLES[target.role].emoji} ${ROLES[target.role].name}`);

    if (wasRevealed) {
      addLog(room, `🙈 ${actor.name} 隱藏了身分並秘密完成躲藏行動。`, 'info');
    } else {
      addLog(room, `🔄 ${actor.name} 與 ${target.name} 交換了角色卡。`, 'info');
    }
    advanceTurn(room);
    return { ok: true };
  }

  if (type === 'ROLE_ACTION') {
    if (actor.fatigued) {
      return { ok: false, error: '你正處於疲勞狀態，本回合不能執行角色行動（只能調查或交換/躲藏）' };
    }
    return executeRoleAction(room, actorIndex, payload, false, nowMs);
  }

  return { ok: false, error: '未知行動類型' };
}

function finishForcedOrNormalTurn(room, actorIndex, fromForced, extraTurn = false) {
  if (fromForced && room.pendingForced) {
    const target = room.players[actorIndex];
    if (target && target.alive) {
      target.fatigued = true;
      addLog(room, `😓 ${target.name} 執行完被操弄的行動，獲得【疲勞卡】（下回合不能使用角色行動）。`, 'info');
    }
    room.pendingForced = null;
    advanceTurn(room, false);
  } else {
    advanceTurn(room, extraTurn);
  }
}

function executeRoleAction(room, actorIndex, payload, fromForced, nowMs) {
  const actor = room.players[actorIndex];
  const role = actor.role;

  if (role === 'SULTAN') {
    const targetIndex = Number(payload.targetIndex);
    const validTargets = room.players
      .map((p, i) => ({ p, i }))
      .filter(({ p, i }) => i !== actorIndex && p.alive && p.revealed && (p.role === 'ASSASSIN' || p.role === 'SLAVE'));

    if (validTargets.length === 0) {
      if (fromForced) {
        revealPlayer(room, actorIndex);
        addLog(room, `👑 蘇丹（${actor.name}）公開身分，場上沒有已公開的革命軍可處決。`, 'action');
        finishForcedOrNormalTurn(room, actorIndex, true);
        return { ok: true };
      }
      return { ok: false, error: '場上沒有已公開的革命軍（刺客或奴隸）可以處決' };
    }
    const chosen = validTargets.find((x) => x.i === targetIndex);
    if (!chosen) return { ok: false, error: '只能處決已公開的革命軍（刺客或奴隸）' };

    revealPlayer(room, actorIndex);
    killPlayer(room, chosen.i, `👑 蘇丹（${actor.name}）下令處決了 ${chosen.p.name}`);
    finishForcedOrNormalTurn(room, actorIndex, fromForced);
    return { ok: true };
  }

  if (role === 'GUARD') {
    if (isGuardDistracted(room, actorIndex)) {
      if (fromForced) {
        revealPlayer(room, actorIndex, `🛡️ 守衛（${actor.name}）被相鄰的肚皮舞孃迷住，無法執行拘留！`);
        finishForcedOrNormalTurn(room, actorIndex, true);
        return { ok: true };
      }
      return { ok: false, error: '你被鄰座的肚皮舞孃迷住了，無法執行拘留！' };
    }
    const targetIndex = Number(payload.targetIndex);
    if (!Number.isInteger(targetIndex) || targetIndex < 0 || targetIndex >= room.players.length || targetIndex === actorIndex) {
      return { ok: false, error: '請選擇一位拘留目標' };
    }
    const target = room.players[targetIndex];
    if (!target.alive) return { ok: false, error: '目標已出局' };

    revealPlayer(room, actorIndex, `🛡️ 守衛（${actor.name}）公開身分，準備拘留 ${target.name}！`);

    if (target.role === 'SULTAN' || target.role === 'GUARD') {
      room.phase = 'REACTION';
      room.pendingReaction = {
        type: 'BLOCK_DETAIN',
        actorIndex,
        targetIndex,
        eligibleIndices: [targetIndex],
        passedIndices: [],
        createdAt: nowMs,
        expiresAt: nowMs + GAME_CONFIG.REACTION_TIMEOUT_SEC * 1000,
        fromForced,
      };
      addLog(room, `⏳ 等待回應窗口：目標可決定是否發動《禁止拘留》…`, 'alert');
      room.version++;
      return { ok: true, reactionOpened: true };
    }

    target.detained = true;
    addLog(room, `🔒 ${target.name} 被守衛拘留，放上【監獄卡】（跳過下回合）。`, 'action');
    finishForcedOrNormalTurn(room, actorIndex, fromForced);
    return { ok: true };
  }

  if (role === 'ASSASSIN') {
    const targetIndex = Number(payload.targetIndex);
    if (!Number.isInteger(targetIndex) || targetIndex < 0 || targetIndex >= room.players.length || targetIndex === actorIndex) {
      return { ok: false, error: '請選擇行刺目標' };
    }
    const target = room.players[targetIndex];
    if (!target.alive) return { ok: false, error: '目標已出局' };

    revealPlayer(room, actorIndex, `🗡️ 刺客（${actor.name}）現身，向 ${target.name} 發動行刺！`);

    const eligibleGuards = [];
    for (let i = 0; i < room.players.length; i++) {
      const p = room.players[i];
      if (!isFree(p) || p.role !== 'GUARD') continue;
      if (isGuardDistracted(room, i)) continue;
      if (areAdjacent(room, i, actorIndex) || areAdjacent(room, i, targetIndex)) {
        eligibleGuards.push(i);
      }
    }

    if (eligibleGuards.length > 0) {
      room.phase = 'REACTION';
      room.pendingReaction = {
        type: 'BLOCK_ASSASSIN',
        actorIndex,
        targetIndex,
        eligibleIndices: eligibleGuards,
        passedIndices: [],
        createdAt: nowMs,
        expiresAt: nowMs + GAME_CONFIG.REACTION_TIMEOUT_SEC * 1000,
        fromForced,
      };
      addLog(room, `⚡ 刺殺進行中！鄰近的自由守衛可即時挺身而出《阻止刺客》！`, 'alert');
      room.version++;
      return { ok: true, reactionOpened: true };
    }

    killPlayer(room, targetIndex, `🗡️ 刺客（${actor.name}）成功刺殺了 ${target.name}`);
    finishForcedOrNormalTurn(room, actorIndex, fromForced);
    return { ok: true };
  }

  if (role === 'SLAVE') {
    revealPlayer(room, actorIndex, `⛓️ 奴隸（${actor.name}）登高一呼：「我要革命！」`);
    if (checkVictory(room)) return { ok: true };

    const eligibleSlaves = [];
    for (let i = 0; i < room.players.length; i++) {
      const p = room.players[i];
      if (i !== actorIndex && p.role === 'SLAVE' && !p.revealed && isFree(p)) {
        eligibleSlaves.push(i);
      }
    }

    if (eligibleSlaves.length > 0) {
      room.phase = 'REACTION';
      room.pendingReaction = {
        type: 'JOIN_UPRISING',
        actorIndex,
        targetIndex: null,
        eligibleIndices: eligibleSlaves,
        passedIndices: [],
        createdAt: nowMs,
        expiresAt: nowMs + GAME_CONFIG.REACTION_TIMEOUT_SEC * 1000,
        fromForced,
      };
      addLog(room, `🔥 其他隱藏奴隸可即時《投身革命》公開身分！`, 'alert');
      room.version++;
      return { ok: true, reactionOpened: true };
    }

    finishForcedOrNormalTurn(room, actorIndex, fromForced);
    return { ok: true };
  }

  if (role === 'SLAVE_DRIVER') {
    const mode = payload.mode || 'HUNT';
    const targetIndex = Number(payload.targetIndex);
    if (!Number.isInteger(targetIndex) || targetIndex < 0 || targetIndex >= room.players.length || targetIndex === actorIndex) {
      if (fromForced) {
        revealPlayer(room, actorIndex, `🪢 奴隸販子（${actor.name}）公開身分，沒有選擇捕捉目標。`);
        finishForcedOrNormalTurn(room, actorIndex, true);
        return { ok: true };
      }
      return { ok: false, error: '請選擇捕捉目標' };
    }
    const target = room.players[targetIndex];
    if (!target.alive || target.captured) return { ok: false, error: '目標已出局或已被捕捉' };

    revealPlayer(room, actorIndex, `🪢 奴隸販子（${actor.name}）公開身分！`);

    if (mode === 'CAPTURE_REVEALED' || target.revealed) {
      if (!target.revealed || target.role !== 'SLAVE') {
        return { ok: false, error: '捕捉公開奴隸只能指定已公開的奴隸' };
      }
      target.captured = true;
      addLog(room, `🪢 奴隸販子（${actor.name}）捕捉了公開奴隸 ${target.name}！`, 'action');
      finishForcedOrNormalTurn(room, actorIndex, fromForced, false);
      return { ok: true };
    } else {
      if (target.role === 'SLAVE') {
        target.revealed = true;
        target.captured = true;
        addLog(room, `🪢 奴隸販子（${actor.name}）成功搜捕隱藏奴隸 ${target.name}！${fromForced ? '' : '獲得額外一回合！'}`, 'alert');
        finishForcedOrNormalTurn(room, actorIndex, fromForced, !fromForced);
        return { ok: true };
      } else {
        addLog(room, `🪢 奴隸販子（${actor.name}）搜查了 ${target.name}，但對方並非奴隸（保持隱藏）。`, 'info');
        finishForcedOrNormalTurn(room, actorIndex, fromForced, false);
        return { ok: true };
      }
    }
  }

  if (role === 'BELLY_DANCER') {
    revealPlayer(room, actorIndex, `💃 肚皮舞孃（${actor.name}）公開身分跳起肚皮舞！鄰座守衛全被迷住！`);
    finishForcedOrNormalTurn(room, actorIndex, fromForced);
    return { ok: true };
  }

  if (role === 'VIZIER') {
    const faction = actor.revealed && actor.chosenFaction ? actor.chosenFaction : payload.faction;
    if (faction !== 'LOYALIST' && faction !== 'REBEL') {
      return { ok: false, error: '大官必須選定支持「保皇黨」或「革命軍」' };
    }
    const hiddenTargets = room.players
      .map((p, i) => ({ p, i }))
      .filter(({ p, i }) => i !== actorIndex && p.alive && !p.revealed && isFree(p));

    revealPlayer(room, actorIndex);
    actor.chosenFaction = faction;
    const fLabel = faction === 'LOYALIST' ? '🔵 保皇黨' : '🔴 革命軍';

    if (hiddenTargets.length === 0) {
      addLog(room, `🎭 大官（${actor.name}）表態支持 ${fLabel}，場上無隱藏自由玩家可操弄。`, 'action');
      finishForcedOrNormalTurn(room, actorIndex, fromForced);
      return { ok: true };
    }

    const targetIndex = Number(payload.targetIndex);
    const chosen = hiddenTargets.find((x) => x.i === targetIndex);
    if (!chosen) return { ok: false, error: '請選擇一位隱藏且自由的玩家進行操弄' };

    addLog(room, `🎭 大官（${actor.name}）表態支持 ${fLabel}，並操弄 ${chosen.p.name} 公開身分強制執行行動！`, 'alert');
    revealPlayer(room, chosen.i);
    if (checkVictory(room)) return { ok: true };

    room.phase = 'FORCED_ACTION';
    room.pendingForced = {
      vizierIndex: actorIndex,
      targetIndex: chosen.i,
    };
    room.version++;
    return { ok: true, forcedOpened: true };
  }

  if (role === 'FORTUNE_TELLER') {
    const faction = payload.faction;
    if (faction !== 'LOYALIST' && faction !== 'REBEL') {
      return { ok: false, error: '占卜師必須預測「保皇黨」或「革命軍」獲勝' };
    }
    const hiddenIndices = [];
    for (let i = 0; i < room.players.length; i++) {
      if (i !== actorIndex && room.players[i].alive && !room.players[i].revealed) {
        hiddenIndices.push(i);
      }
    }
    let peekTargets = Array.isArray(payload.peekTargets)
      ? payload.peekTargets.map(Number).filter((idx) => hiddenIndices.includes(idx))
      : [];
    peekTargets = [...new Set(peekTargets)].slice(0, GAME_CONFIG.FORTUNE_TELLER_PEEK_COUNT);
    if (peekTargets.length === 0 && hiddenIndices.length > 0) {
      peekTargets = hiddenIndices.slice(0, GAME_CONFIG.FORTUNE_TELLER_PEEK_COUNT);
    }

    revealPlayer(room, actorIndex);
    actor.chosenFaction = faction;
    const fLabel = faction === 'LOYALIST' ? '🔵 保皇黨' : '🔴 革命軍';

    const peekSummary = peekTargets.map((idx) => {
      const t = room.players[idx];
      return `${t.name}=${ROLES[t.role].emoji}${ROLES[t.role].name}`;
    });
    if (peekSummary.length > 0) {
      addPrivateIntel(actor, `🔮 預言暗查：${peekSummary.join('、')}`);
    }
    addLog(
      room,
      `🔮 占卜師（${actor.name}）暗中調查了 ${peekTargets.length} 位隱藏玩家，並預言 ${fLabel} 將會獲勝！`,
      'action'
    );
    finishForcedOrNormalTurn(room, actorIndex, fromForced);
    return { ok: true };
  }

  return { ok: false, error: '無法執行此角色行動' };
}

function handleReactionResponse(room, actorIndex, payload, nowMs) {
  const rx = room.pendingReaction;
  if (!rx) return { ok: false, error: '目前沒有待處理的回應窗口' };

  const decision = payload?.decision;

  if (decision === 'HOST_RESOLVE') {
    return resolvePendingReaction(room);
  }

  if (!rx.eligibleIndices.includes(actorIndex)) {
    return { ok: false, error: '你不屬於此回應窗口的合資格角色' };
  }

  if (decision === 'PASS') {
    if (!rx.passedIndices.includes(actorIndex)) {
      rx.passedIndices.push(actorIndex);
    }
    if (rx.passedIndices.length >= rx.eligibleIndices.length) {
      return resolvePendingReaction(room);
    }
    room.version++;
    return { ok: true };
  }

  if (decision === 'TRIGGER') {
    if (rx.type === 'BLOCK_ASSASSIN') {
      const guard = room.players[actorIndex];
      const assassin = room.players[rx.actorIndex];
      const fromForced = rx.fromForced;
      const aIdx = rx.actorIndex;
      room.pendingReaction = null;

      revealPlayer(room, actorIndex, `🛡️ 守衛（${guard.name}）挺身而出《阻止刺客》！`);
      killPlayer(room, aIdx, `🛡️ 守衛（${guard.name}）攔截並反殺了刺客 ${assassin.name}`);
      finishForcedOrNormalTurn(room, aIdx, fromForced);
      return { ok: true };
    }

    if (rx.type === 'BLOCK_DETAIN') {
      const responder = room.players[actorIndex];
      const guard = room.players[rx.actorIndex];
      const fromForced = rx.fromForced;
      const gIdx = rx.actorIndex;
      room.pendingReaction = null;

      revealPlayer(room, actorIndex, `✋ ${responder.name}（${ROLES[responder.role].emoji} ${ROLES[responder.role].name}）公開身分發動《禁止拘留》！${guard.name} 的拘留失敗！`);
      finishForcedOrNormalTurn(room, gIdx, fromForced);
      return { ok: true };
    }

    if (rx.type === 'JOIN_UPRISING') {
      const slave = room.players[actorIndex];
      revealPlayer(room, actorIndex, `🔥 奴隸（${slave.name}）響應號召《投身革命》公開身分！`);
      if (!rx.passedIndices.includes(actorIndex)) {
        rx.passedIndices.push(actorIndex);
      }
      if (checkVictory(room)) return { ok: true };
      if (rx.passedIndices.length >= rx.eligibleIndices.length) {
        return resolvePendingReaction(room);
      }
      room.version++;
      return { ok: true };
    }
  }

  return { ok: false, error: '無效回應指令' };
}

export function resolvePendingReaction(room) {
  const rx = room.pendingReaction;
  if (!rx) return { ok: true };

  const { type, actorIndex, targetIndex, fromForced } = rx;
  room.pendingReaction = null;

  if (type === 'BLOCK_ASSASSIN') {
    const assassin = room.players[actorIndex];
    const target = room.players[targetIndex];
    killPlayer(room, targetIndex, `🗡️ 無守衛攔截！刺客（${assassin.name}）成功刺殺了 ${target.name}`);
    finishForcedOrNormalTurn(room, actorIndex, fromForced);
    return { ok: true };
  }

  if (type === 'BLOCK_DETAIN') {
    const target = room.players[targetIndex];
    target.detained = true;
    addLog(room, `🔒 ${target.name} 沒有反抗，被守衛拘留放上【監獄卡】。`, 'action');
    finishForcedOrNormalTurn(room, actorIndex, fromForced);
    return { ok: true };
  }

  if (type === 'JOIN_UPRISING') {
    finishForcedOrNormalTurn(room, actorIndex, fromForced);
    return { ok: true };
  }

  return { ok: true };
}

export function redactRoomForViewer(room, viewerKind, viewerPlayerId) {
  const revealAll = room.phase === 'ROUND_OVER' || room.phase === 'MATCH_OVER';
  const selfIndex = viewerKind === 'player'
    ? room.players.findIndex((p) => p.id === viewerPlayerId)
    : -1;

  const players = room.players.map((p, idx) => {
    const canSeeRole = revealAll || p.revealed || !p.alive || idx === selfIndex;
    return {
      id: p.id,
      name: p.name,
      score: p.score,
      lastTwoPtRound: p.lastTwoPtRound,
      role: canSeeRole ? p.role : null,
      revealed: p.revealed,
      alive: p.alive,
      detained: p.detained,
      captured: p.captured,
      fatigued: p.fatigued,
      chosenFaction: p.chosenFaction,
      lastSwappedWith: idx === selfIndex ? p.lastSwappedWith : null,
      privateIntel: idx === selfIndex ? p.privateIntel : [],
      distracted: p.role === 'GUARD' && p.revealed ? isGuardDistracted(room, idx) : false,
    };
  });

  let publicReaction = null;
  if (room.pendingReaction) {
    const rx = room.pendingReaction;
    const isEligible = selfIndex >= 0 && rx.eligibleIndices.includes(selfIndex) && !rx.passedIndices.includes(selfIndex);
    publicReaction = {
      type: rx.type,
      actorIndex: rx.actorIndex,
      targetIndex: rx.targetIndex,
      expiresAt: rx.expiresAt,
      canRespond: isEligible,
      pendingCount: rx.eligibleIndices.length - rx.passedIndices.length,
    };
  }

  return {
    roomCode: room.roomCode,
    phase: room.phase,
    roundNumber: room.roundNumber,
    totalRounds: room.totalRounds,
    players,
    centerCard: revealAll ? room.centerCard : null,
    activeIndex: room.activeIndex,
    coronationHolderIndex: room.coronationHolderIndex,
    pendingReaction: publicReaction,
    pendingForced: room.pendingForced,
    logs: room.logs,
    lastRoundSummary: room.lastRoundSummary,
    winnerBanner: room.winnerBanner,
    selfIndex,
    version: room.version,
  };
}
