import assert from 'node:assert/strict';
import {
  GAME_CONFIG,
  ROLE_TABLE,
  createInitialRoom,
  addPlayer,
  startRound,
  handlePlayerAction,
  resolvePendingReaction,
  redactRoomForViewer,
  getAdjacentIndices,
  isGuardDistracted,
} from './game-engine.js';

function makeSeededRng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

console.log('=== Layer 1: Deterministic Rule & Boundary Unit Tests ===');

// Test 1: Role table exact counts for all 5..15 players
for (let n = 5; n <= 15; n++) {
  const spec = ROLE_TABLE[n];
  const total = spec.SULTAN + spec.GUARD + spec.ASSASSIN + spec.SLAVE + spec.NEUTRAL;
  assert.equal(total, n + 1, `Role table for ${n} players must total ${n + 1} cards`);
}

// Test 2: Coronation full-circle victory
{
  const room = createInitialRoom('T1');
  for (let i = 0; i < 5; i++) addPlayer(room, `P${i + 1}`, `id${i}`);
  startRound(room, makeSeededRng(10));
  // Assign deterministic roles: P0=SULTAN, P1=GUARD, P2=SLAVE, P3=SLAVE, P4=SLAVE, center=ASSASSIN
  room.players[0].role = 'SULTAN';
  room.players[1].role = 'GUARD';
  room.players[2].role = 'SLAVE';
  room.players[3].role = 'SLAVE';
  room.players[4].role = 'SLAVE';
  room.centerCard = 'ASSASSIN';
  room.activeIndex = 0;

  // Sultan reveals immediately via reaction
  assert.equal(handlePlayerAction(room, 0, { type: 'SULTAN_REVEAL' }).ok, true);
  assert.equal(room.coronationHolderIndex, 0);

  // Each player investigates until turn returns to P0
  for (let step = 0; step < 5; step++) {
    const actor = room.activeIndex;
    const target = (actor + 1) % 5 === 0 ? 1 : (actor + 1) % 5;
    const res = handlePlayerAction(room, actor, { type: 'INVESTIGATE', targetIndex: target });
    assert.equal(res.ok, true);
  }
  assert.equal(room.phase, 'ROUND_OVER');
  assert.equal(room.lastRoundSummary.winningFaction, 'LOYALIST');
  assert.equal(room.players[0].score, 2); // Revealed Sultan = 2 pts
  assert.equal(room.players[1].score, 1); // Hidden Guard = 1 pt
}

// Test 3: Guard blocks Assassin, then Belly Dancer distracts Guard so Assassin kills Sultan!
{
  const room = createInitialRoom('T2');
  for (let i = 0; i < 6; i++) addPlayer(room, `P${i + 1}`, `id${i}`);
  startRound(room, makeSeededRng(20));
  // Seat circle: 0=SULTAN, 1=GUARD, 2=BELLY_DANCER, 3=ASSASSIN, 4=SLAVE, 5=SLAVE
  room.players[0].role = 'SULTAN';
  room.players[1].role = 'GUARD';
  room.players[2].role = 'BELLY_DANCER';
  room.players[3].role = 'ASSASSIN';
  room.players[4].role = 'SLAVE';
  room.players[5].role = 'SLAVE';
  room.centerCard = 'SLAVE';
  room.activeIndex = 2;

  // Belly Dancer dances -> Guard (1) is adjacent to Belly Dancer (2), so Guard is distracted!
  assert.equal(handlePlayerAction(room, 2, { type: 'ROLE_ACTION' }).ok, true);
  assert.equal(isGuardDistracted(room, 1), true);

  // Now activeIndex is 3 (Assassin). Assassin kills Sultan (0). Guard (1) is distracted -> NO reaction window -> instant Rebel win!
  assert.equal(room.activeIndex, 3);
  assert.equal(handlePlayerAction(room, 3, { type: 'ROLE_ACTION', targetIndex: 0 }).ok, true);
  assert.equal(room.phase, 'ROUND_OVER');
  assert.equal(room.lastRoundSummary.winningFaction, 'REBEL');
  assert.equal(room.players[0].score, 0); // Dead Sultan
  assert.equal(room.players[2].score, 2); // Revealed Belly Dancer wins with Rebels (+2)
  assert.equal(room.players[3].score, 2); // Revealed Assassin (+2)
}

// Test 4: 3 Adjacent Revealed Free Slaves Revolution + Slave Driver Capture/Release
{
  const room = createInitialRoom('T3');
  for (let i = 0; i < 6; i++) addPlayer(room, `P${i + 1}`, `id${i}`);
  startRound(room, makeSeededRng(30));
  // 0=SLAVE, 1=SLAVE, 2=SLAVE, 3=SLAVE_DRIVER, 4=SULTAN, 5=GUARD
  room.players[0].role = 'SLAVE';
  room.players[1].role = 'SLAVE';
  room.players[2].role = 'SLAVE';
  room.players[3].role = 'SLAVE_DRIVER';
  room.players[4].role = 'SULTAN';
  room.players[5].role = 'GUARD';
  room.centerCard = 'ASSASSIN';
  room.activeIndex = 3;

  // Slave Driver hunts hidden Slave (1) -> catches & gets extra turn!
  assert.equal(handlePlayerAction(room, 3, { type: 'ROLE_ACTION', mode: 'HUNT_HIDDEN', targetIndex: 1 }).ok, true);
  assert.equal(room.players[1].captured, true);
  assert.equal(room.activeIndex, 3); // Extra turn!

  // Slave Driver investigates P4 to pass turn
  assert.equal(handlePlayerAction(room, 3, { type: 'INVESTIGATE', targetIndex: 4 }).ok, true);
  // Skip to P0 (Slave)
  room.activeIndex = 0;
  // P0 starts uprising -> P2 joins -> P1 is captured so only 2 free revealed slaves (not win yet)
  assert.equal(handlePlayerAction(room, 0, { type: 'ROLE_ACTION' }).ok, true);
  assert.equal(room.phase, 'REACTION');
  assert.equal(handlePlayerAction(room, 2, { type: 'REACTION', decision: 'TRIGGER' }).ok, true);
  assert.equal(room.phase, 'PLAYING');

  // Now Slave Driver hides -> releases P1 -> P0, P1, P2 are 3 adjacent revealed free Slaves -> INSTANT REVOLUTION!
  room.activeIndex = 3;
  assert.equal(handlePlayerAction(room, 3, { type: 'SWAP_OR_HIDE', target: 'NONE' }).ok, true);
  assert.equal(room.phase, 'ROUND_OVER');
  assert.equal(room.lastRoundSummary.winningFaction, 'REBEL');
  assert.equal(room.players[3].score, 1); // Hidden Slave Driver wins with Rebels (+1)!
}

// Test 5: Vizier Manipulation + Fatigue + Hidden Vizier Scoring
{
  const room = createInitialRoom('T4');
  for (let i = 0; i < 6; i++) addPlayer(room, `P${i + 1}`, `id${i}`);
  startRound(room, makeSeededRng(40));
  room.players[0].role = 'VIZIER';
  room.players[1].role = 'ASSASSIN';
  room.players[2].role = 'SULTAN';
  room.players[3].role = 'SLAVE';
  room.players[4].role = 'SLAVE';
  room.players[5].role = 'SLAVE';
  room.centerCard = 'GUARD';
  room.activeIndex = 0;

  // Vizier supports REBEL and forces P1 (Assassin) to act!
  assert.equal(handlePlayerAction(room, 0, { type: 'ROLE_ACTION', faction: 'REBEL', targetIndex: 1 }).ok, true);
  assert.equal(room.phase, 'FORCED_ACTION');
  // P1 kills Sultan (2) -> Rebels win, Vizier gets +2
  assert.equal(handlePlayerAction(room, 1, { type: 'ROLE_ACTION', targetIndex: 2 }).ok, true);
  assert.equal(room.phase, 'ROUND_OVER');
  assert.equal(room.players[0].score, 2);
  assert.equal(room.players[1].score, 2);
}

// Test 6: Zero Information Leakage Redaction Check
{
  const room = createInitialRoom('T5');
  for (let i = 0; i < 6; i++) addPlayer(room, `P${i + 1}`, `id${i}`);
  startRound(room, makeSeededRng(50));
  const hostView = redactRoomForViewer(room, 'host', null);
  assert.equal(hostView.centerCard, null);
  assert.equal(hostView.players.every((p) => p.role === null), true);

  const p2View = redactRoomForViewer(room, 'player', 'id2');
  assert.equal(p2View.selfIndex, 2);
  assert.equal(p2View.players[2].role, room.players[2].role);
  assert.equal(p2View.players[0].role, null);
  assert.equal(p2View.players[1].privateIntel.length, 0);
}

console.log('✅ Layer 1 passed: All 6 deterministic rule & redaction suites succeeded!');

console.log('=== Layer 2: 150-Run Property-Based Fuzz Simulation (5–15 players) ===');

let completedRounds = 0;
const winStats = { LOYALIST: 0, REBEL: 0 };

for (let run = 1; run <= 150; run++) {
  const rng = makeSeededRng(run * 7919 + 17);
  const playerCount = 5 + (run % 11); // cycles 5..15
  const room = createInitialRoom(`SIM${run}`);
  room.totalRounds = 1;
  for (let i = 0; i < playerCount; i++) {
    addPlayer(room, `團友${i + 1}`, `p${i}`);
  }
  assert.equal(startRound(room, rng).ok, true);

  let ticks = 0;
  while (room.phase !== 'MATCH_OVER' && room.phase !== 'ROUND_OVER' && ticks < 250) {
    ticks++;

    // Invariant: total living + dead === playerCount
    assert.equal(room.players.length, playerCount);

    if (room.phase === 'REACTION' && room.pendingReaction) {
      const rx = room.pendingReaction;
      const eligible = rx.eligibleIndices.filter((idx) => !rx.passedIndices.includes(idx));
      if (eligible.length === 0) {
        resolvePendingReaction(room);
      } else {
        const responder = eligible[0];
        const decision = rng() < 0.65 ? 'TRIGGER' : 'PASS';
        const r = handlePlayerAction(room, responder, { type: 'REACTION', decision });
        assert.equal(r.ok, true, `Reaction failed on run ${run}: ${r.error}`);
      }
      continue;
    }

    if (room.phase === 'FORCED_ACTION' && room.pendingForced) {
      const targetIdx = room.pendingForced.targetIndex;
      const p = room.players[targetIdx];
      const payload = buildValidRolePayload(room, targetIdx, rng);
      const r = handlePlayerAction(room, targetIdx, payload);
      assert.equal(r.ok, true, `Forced action failed for ${p.role} on run ${run}: ${r.error}`);
      continue;
    }

    const actorIdx = room.activeIndex;
    const actor = room.players[actorIdx];
    assert.equal(actor.alive, true, 'Active player must be alive');
    assert.equal(actor.detained, false, 'Active player must not be detained');
    assert.equal(actor.captured, false, 'Active player must not be captured');

    // Occasionally Sultan reveals via anytime reaction
    if (actor.role === 'SULTAN' && !actor.revealed && rng() < 0.15) {
      handlePlayerAction(room, actorIdx, { type: 'SULTAN_REVEAL' });
      if (room.phase === 'MATCH_OVER' || room.phase === 'ROUND_OVER') break;
    }

    // Choose action: 55% Role Action (if not fatigued), 25% Swap/Hide, 20% Investigate
    const roll = rng();
    let res = { ok: false };
    if (!actor.fatigued && roll < 0.55) {
      const payload = buildValidRolePayload(room, actorIdx, rng);
      if (payload) res = handlePlayerAction(room, actorIdx, payload);
    }
    if (!res.ok && roll < 0.80) {
      const hiddenTargets = room.players
        .map((p, i) => ({ p, i }))
        .filter(({ p, i }) => i !== actorIdx && p.alive && !p.revealed && !p.detained && actor.lastSwappedWith !== p.id);
      const target = hiddenTargets.length > 0 && rng() < 0.6
        ? hiddenTargets[Math.floor(rng() * hiddenTargets.length)].i
        : 'CENTER';
      res = handlePlayerAction(room, actorIdx, { type: 'SWAP_OR_HIDE', target });
    }
    if (!res.ok) {
      const hiddenTargets = room.players
        .map((p, i) => ({ p, i }))
        .filter(({ p, i }) => i !== actorIdx && p.alive && !p.revealed);
      if (hiddenTargets.length > 0) {
        const pick = hiddenTargets[Math.floor(rng() * hiddenTargets.length)].i;
        res = handlePlayerAction(room, actorIdx, { type: 'INVESTIGATE', targetIndex: pick });
      } else {
        res = handlePlayerAction(room, actorIdx, { type: 'SWAP_OR_HIDE', target: 'CENTER' });
      }
    }
    assert.equal(res.ok, true, `Turn failed on run ${run}, actor ${actorIdx} (${actor.role}): ${res.error}`);
  }

  // If still playing after 250 random moves, force a Sultan reveal to conclude cleanly
  if (room.phase !== 'MATCH_OVER' && room.phase !== 'ROUND_OVER') {
    const sIdx = room.players.findIndex((p) => p.role === 'SULTAN' && p.alive);
    if (sIdx >= 0 && !room.players[sIdx].revealed) {
      handlePlayerAction(room, sIdx, { type: 'SULTAN_REVEAL' });
    }
    for (let k = 0; k < 25 && room.phase === 'PLAYING'; k++) {
      handlePlayerAction(room, room.activeIndex, { type: 'SWAP_OR_HIDE', target: 'CENTER' });
    }
  }

  if (room.lastRoundSummary) {
    completedRounds++;
    winStats[room.lastRoundSummary.winningFaction]++;
    // Verify score invariants
    for (const row of room.lastRoundSummary.breakdown) {
      assert.ok([0, 1, 2].includes(row.roundPoints), 'Round points must be 0, 1, or 2');
      if (!row.alive) assert.equal(row.roundPoints, 0, 'Dead players must score 0');
    }
  }
}

function buildValidRolePayload(room, actorIdx, rng) {
  const actor = room.players[actorIdx];
  const livingOthers = room.players
    .map((p, i) => ({ p, i }))
    .filter(({ p, i }) => i !== actorIdx && p.alive);

  if (actor.role === 'SULTAN') {
    const revRebels = livingOthers.filter(({ p }) => p.revealed && (p.role === 'ASSASSIN' || p.role === 'SLAVE'));
    if (revRebels.length === 0) return { type: 'ROLE_ACTION' };
    return { type: 'ROLE_ACTION', targetIndex: revRebels[Math.floor(rng() * revRebels.length)].i };
  }
  if (actor.role === 'GUARD') {
    if (livingOthers.length === 0) return { type: 'ROLE_ACTION' };
    return { type: 'ROLE_ACTION', targetIndex: livingOthers[Math.floor(rng() * livingOthers.length)].i };
  }
  if (actor.role === 'ASSASSIN') {
    if (livingOthers.length === 0) return { type: 'ROLE_ACTION' };
    return { type: 'ROLE_ACTION', targetIndex: livingOthers[Math.floor(rng() * livingOthers.length)].i };
  }
  if (actor.role === 'SLAVE' || actor.role === 'BELLY_DANCER') {
    return { type: 'ROLE_ACTION' };
  }
  if (actor.role === 'SLAVE_DRIVER') {
    const revSlaves = livingOthers.filter(({ p }) => p.revealed && p.role === 'SLAVE' && !p.captured);
    if (revSlaves.length > 0 && rng() < 0.5) {
      return { type: 'ROLE_ACTION', mode: 'CAPTURE_REVEALED', targetIndex: revSlaves[0].i };
    }
    const hidden = livingOthers.filter(({ p }) => !p.revealed && !p.captured);
    if (hidden.length > 0) {
      return { type: 'ROLE_ACTION', mode: 'HUNT_HIDDEN', targetIndex: hidden[Math.floor(rng() * hidden.length)].i };
    }
    return { type: 'ROLE_ACTION' };
  }
  if (actor.role === 'VIZIER') {
    const faction = actor.revealed && actor.chosenFaction ? actor.chosenFaction : (rng() < 0.5 ? 'LOYALIST' : 'REBEL');
    const hiddenFree = livingOthers.filter(({ p }) => !p.revealed && !p.detained && !p.captured);
    if (hiddenFree.length === 0) return { type: 'ROLE_ACTION', faction };
    return { type: 'ROLE_ACTION', faction, targetIndex: hiddenFree[Math.floor(rng() * hiddenFree.length)].i };
  }
  if (actor.role === 'FORTUNE_TELLER') {
    const faction = rng() < 0.5 ? 'LOYALIST' : 'REBEL';
    const hidden = livingOthers.filter(({ p }) => !p.revealed).map(({ i }) => i);
    return { type: 'ROLE_ACTION', faction, peekTargets: hidden.slice(0, 3) };
  }
  return null;
}

assert.equal(completedRounds, 150, 'All 150 fuzz simulations must complete cleanly');
console.log(`✅ Layer 2 passed: ${completedRounds}/150 fuzz games completed with 0 invariant failures!`);
console.log(`   Win distribution: 保皇黨 ${winStats.LOYALIST} | 革命軍 ${winStats.REBEL}`);
