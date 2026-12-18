// Tidebound Lanterns — pure game engine (no DOM).
// The UI in main.js renders this state; test/engine.test.mjs plays whole
// AI-vs-AI duels through the same functions to prove games terminate.

import { CARD_BY_ID, buildDeckList, RIVALS } from './cards.js';

export const LANES = 3;
export const HAND_LIMIT = 7;
export const START_HAND = 5;

// Deterministic RNG so ?seed= reproduces a duel and tests are stable.
export function makeRng(seed) {
  let s = (seed >>> 0) || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

let uidCounter = 1;
function instance(cardId) {
  const base = CARD_BY_ID[cardId];
  return {
    uid: uidCounter++,
    cardId,
    name: base.name,
    court: base.court,
    kind: base.kind,
    cost: base.cost,
    atk: base.atk || 0,
    hp: base.hp || 0,
    maxHp: base.hp || 0,
    ability: base.ability || 'none',
    ready: false,      // may attack this turn
    frozen: false,     // skips its next ready step
    poisoned: 0,       // venom stacks ticking at owner's turn start
    wardUsed: false,   // ward prevents one damage instance per turn
  };
}

function shuffledDeck(rng) {
  const ids = buildDeckList();
  for (let i = ids.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [ids[i], ids[j]] = [ids[j], ids[i]];
  }
  return ids;
}

function makeSide(name, hp, rng) {
  return {
    name,
    hp,
    maxHp: hp,
    shield: 0,
    energy: 0,
    maxEnergy: 0,
    deck: shuffledDeck(rng),
    hand: [],
    board: [null, null, null],
    discard: [],
    fatigue: 0,
  };
}

export function newGame({ seed = 1, rivalIndex = 1 } = {}) {
  uidCounter = 1;
  const rng = makeRng(seed);
  const rival = RIVALS[rivalIndex] || RIVALS[1];
  const state = {
    seed,
    rival,
    turn: 0,
    active: 'player',
    phase: 'play', // play | over
    winner: null,
    player: makeSide('You', 30, rng),
    foe: makeSide(rival.name, rival.hp, rng),
    log: [],
    stats: { cardsPlayed: 0, damageDealt: 0, creaturesLost: 0 },
    rngState: rng,
  };
  for (let i = 0; i < START_HAND; i++) { drawCard(state, 'player'); drawCard(state, 'foe'); }
  log(state, `The duel begins. ${rival.name} — ${rival.title} — lights the far lantern.`);
  beginTurn(state, 'player');
  return state;
}

export function log(state, text) {
  state.log.push(text);
  if (state.log.length > 60) state.log.shift();
}

export function other(side) { return side === 'player' ? 'foe' : 'player'; }

export function drawCard(state, sideKey) {
  const side = state[sideKey];
  if (side.deck.length === 0) {
    side.fatigue += 1;
    damageHero(state, sideKey, side.fatigue, 'the empty tide');
    log(state, `${side.name} reaches into an empty deck — fatigue ${side.fatigue}.`);
    return null;
  }
  const card = instance(side.deck.pop());
  if (side.hand.length >= HAND_LIMIT) {
    side.discard.push(card);
    log(state, `${side.name}'s hand is full; ${card.name} drifts away.`);
    return null;
  }
  side.hand.push(card);
  return card;
}

export function beginTurn(state, sideKey) {
  if (state.phase === 'over') return;
  const side = state[sideKey];
  state.active = sideKey;
  if (sideKey === 'player') state.turn += 1;
  side.maxEnergy = Math.min(3 + state.turn - 1 + (sideKey === 'foe' ? 0 : 0), 8);
  if (sideKey === 'foe') side.maxEnergy = Math.min(2 + state.turn, 8);
  side.energy = side.maxEnergy;
  for (const c of side.board) {
    if (!c) continue;
    c.wardUsed = false;
    if (c.poisoned > 0) {
      c.hp -= c.poisoned;
      log(state, `Venom bites ${c.name} for ${c.poisoned}.`);
      c.poisoned = 0;
    }
    if (c.frozen) { c.frozen = false; c.ready = false; }
    else c.ready = true;
  }
  sweepDead(state);
  // The player skips the first draw (they move first); the rival draws
  // every turn as compensation for going second.
  if (state.phase !== 'over' && (sideKey === 'foe' || state.turn > 1)) drawCard(state, sideKey);
  checkEnd(state);
}

function sweepDead(state) {
  for (const key of ['player', 'foe']) {
    const side = state[key];
    side.board = side.board.map((c) => {
      if (c && c.hp <= 0) {
        side.discard.push(c);
        if (key === 'player') state.stats.creaturesLost += 1;
        log(state, `${c.name} gutters out and sinks.`);
        return null;
      }
      return c;
    });
  }
}

export function damageHero(state, sideKey, amount, source = '') {
  const side = state[sideKey];
  let left = amount;
  const absorbed = Math.min(side.shield, left);
  side.shield -= absorbed;
  left -= absorbed;
  side.hp -= left;
  if (sideKey === 'foe') state.stats.damageDealt += amount;
  if (amount > 0) {
    log(state, `${side.name}'s lantern takes ${amount} damage${absorbed ? ` (${absorbed} soaked by shield)` : ''}${source ? ` from ${source}` : ''}.`);
  }
  checkEnd(state);
  return left;
}

export function healHero(state, sideKey, amount) {
  const side = state[sideKey];
  const healed = Math.min(amount, side.maxHp - side.hp);
  side.hp += healed;
  if (healed > 0) log(state, `${side.name}'s lantern mends for ${healed}.`);
  return healed;
}

function damageCreature(state, ownerKey, creature, amount, sourceAbility = 'none') {
  if (!creature || amount <= 0) return 0;
  if (creature.ability === 'ward' && !creature.wardUsed) {
    creature.wardUsed = true;
    log(state, `${creature.name}'s ward swallows the blow.`);
    return 0;
  }
  creature.hp -= amount;
  if (sourceAbility === 'venom' && creature.hp > 0) creature.poisoned += 1;
  sweepDead(state);
  return amount;
}

function checkEnd(state) {
  if (state.phase === 'over') return;
  const p = state.player.hp <= 0;
  const f = state.foe.hp <= 0;
  if (p || f) {
    state.phase = 'over';
    state.winner = f && !p ? 'player' : 'foe';
    log(state, state.winner === 'player'
      ? 'The far lantern sinks beneath the tide. You win!'
      : 'Your lantern gutters and goes dark.');
  }
}

// --- Playing cards -------------------------------------------------------

export function canPlay(state, sideKey, handIndex) {
  const side = state[sideKey];
  const card = side.hand[handIndex];
  if (!card || state.phase === 'over' || state.active !== sideKey) return false;
  if (card.cost > side.energy) return false;
  if (card.kind === 'creature') return side.board.some((slot) => slot === null);
  const base = CARD_BY_ID[card.cardId];
  if (base.target === 'enemyCreature') return state[other(sideKey)].board.some(Boolean);
  if (base.target === 'allyCreature') return side.board.some(Boolean);
  return true;
}

// target: { lane } for creatures, { side, lane } / { side, hero:true } for spells.
export function playCard(state, sideKey, handIndex, target = {}) {
  const side = state[sideKey];
  const foeKey = other(sideKey);
  const card = side.hand[handIndex];
  if (!card || !canPlay(state, sideKey, handIndex)) return { ok: false, reason: 'cannot play' };
  const base = CARD_BY_ID[card.cardId];

  if (card.kind === 'creature') {
    const lane = target.lane ?? side.board.findIndex((s) => s === null);
    if (lane < 0 || lane >= LANES || side.board[lane]) return { ok: false, reason: 'lane occupied' };
    side.energy -= card.cost;
    side.hand.splice(handIndex, 1);
    card.ready = card.ability === 'swift';
    side.board[lane] = card;
    if (sideKey === 'player') state.stats.cardsPlayed += 1;
    log(state, `${side.name} summons ${card.name} (${card.atk}/${card.hp}) to causeway ${lane + 1}.`);
    applyOnPlay(state, sideKey, card, lane);
    sweepDead(state);
    checkEnd(state);
    return { ok: true };
  }

  // Spells validate their target before any energy is spent.
  if (base.target === 'enemyCreature' && !state[foeKey].board[target.lane]) return { ok: false, reason: 'no target' };
  if (base.target === 'allyCreature' && !side.board[target.lane]) return { ok: false, reason: 'no target' };
  if (base.target === 'any' && !target.hero && !state[target.side]?.board[target.lane]) return { ok: false, reason: 'no target' };

  side.energy -= card.cost;
  side.hand.splice(handIndex, 1);
  side.discard.push(card);
  if (sideKey === 'player') state.stats.cardsPlayed += 1;
  log(state, `${side.name} casts ${card.name}.`);
  applySpell(state, sideKey, base, target);
  sweepDead(state);
  checkEnd(state);
  return { ok: true };
}

function applyOnPlay(state, sideKey, card, lane) {
  const base = CARD_BY_ID[card.cardId];
  const foeKey = other(sideKey);
  if (card.ability === 'blast') {
    const opposite = state[foeKey].board[lane];
    if (opposite) {
      log(state, `${card.name} bursts for 2 on ${opposite.name}.`);
      damageCreature(state, foeKey, opposite, 2);
    } else {
      damageHero(state, foeKey, 2, card.name);
    }
  }
  switch (base.onPlay) {
    case 'draw1': drawCard(state, sideKey); break;
    case 'freezeStrongest': {
      const foes = state[foeKey].board.filter(Boolean).sort((a, b) => b.atk - a.atk);
      if (foes[0]) { foes[0].frozen = true; foes[0].ready = false; log(state, `${foes[0].name} is frozen in black ice.`); }
      break;
    }
    case 'pingHero1': damageHero(state, foeKey, 1, card.name); break;
    case 'shield4': state[sideKey].shield += 4; log(state, `${state[sideKey].name} gains 4 shield.`); break;
    case 'heal3': healHero(state, sideKey, 3); break;
    default: break;
  }
}

function applySpell(state, sideKey, base, target) {
  const foeKey = other(sideKey);
  switch (base.effect) {
    case 'damage3':
      if (target.hero) damageHero(state, target.side, 3, base.name);
      else damageCreature(state, target.side, state[target.side].board[target.lane], 3);
      break;
    case 'freezeDraw': {
      const c = state[foeKey].board[target.lane];
      if (c) { c.frozen = true; c.ready = false; log(state, `${c.name} is frozen solid.`); }
      drawCard(state, sideKey);
      break;
    }
    case 'buffGuard': {
      const c = state[sideKey].board[target.lane];
      if (c) { c.atk += 2; c.hp += 3; c.maxHp += 3; c.ability = 'guard'; log(state, `${c.name} blooms into a ${c.atk}/${c.hp} Guard.`); }
      break;
    }
    case 'mend':
      healHero(state, sideKey, 5);
      state[sideKey].shield += 3;
      log(state, `${state[sideKey].name} gains 3 shield.`);
      break;
    case 'waveAll':
      for (const c of [...state[foeKey].board]) if (c) damageCreature(state, foeKey, c, 2);
      drawCard(state, sideKey);
      break;
    case 'dawn':
      drawCard(state, sideKey);
      drawCard(state, sideKey);
      state[sideKey].energy += 1;
      log(state, 'A second dawn grants 1 extra energy.');
      break;
    default: break;
  }
}

// --- Combat ---------------------------------------------------------------

export function legalAttacks(state, sideKey, lane) {
  const side = state[sideKey];
  const foe = state[other(sideKey)];
  const attacker = side.board[lane];
  if (!attacker || !attacker.ready || state.phase === 'over' || state.active !== sideKey) return [];
  const targets = [];
  const guards = foe.board.map((c, i) => (c && c.ability === 'guard' ? i : -1)).filter((i) => i >= 0);
  if (guards.length > 0) {
    // Guards must be answered first, wherever they stand.
    for (const i of guards) targets.push({ lane: i });
    return targets;
  }
  if (foe.board[lane]) targets.push({ lane });
  else targets.push({ hero: true });
  return targets;
}

export function attack(state, sideKey, lane, target) {
  const side = state[sideKey];
  const foeKey = other(sideKey);
  const foe = state[foeKey];
  const attacker = side.board[lane];
  const legal = legalAttacks(state, sideKey, lane);
  const allowed = legal.some((t) => (target.hero ? t.hero : t.lane === target.lane));
  if (!attacker || !allowed) return { ok: false, reason: 'illegal attack' };
  attacker.ready = false;

  if (target.hero) {
    log(state, `${attacker.name} strikes ${foe.name}'s lantern for ${attacker.atk}.`);
    damageHero(state, foeKey, attacker.atk, attacker.name);
    if (attacker.ability === 'drain') healHero(state, sideKey, attacker.atk);
  } else {
    const defender = foe.board[target.lane];
    log(state, `${attacker.name} (${attacker.atk}/${attacker.hp}) crashes into ${defender.name} (${defender.atk}/${defender.hp}).`);
    const dealt = damageCreature(state, foeKey, defender, attacker.atk, attacker.ability);
    if (attacker.ability === 'drain' && dealt > 0) healHero(state, sideKey, dealt);
    if (defender.hp > 0 || foe.board[target.lane] === defender) {
      damageCreature(state, sideKey, attacker, defender.atk, defender.ability);
    }
    sweepDead(state);
  }
  checkEnd(state);
  return { ok: true };
}

export function endTurn(state, sideKey) {
  if (state.phase === 'over') return;
  log(state, `${state[sideKey].name} ends the turn.`);
  beginTurn(state, other(sideKey));
}

// --- The rival's brain -----------------------------------------------------
// Greedy but not stupid: it values board presence, answers Guards, takes
// lethal when it sees it, and (at lower skill) sometimes plays loosely.

function creatureValue(c) {
  if (!c) return 0;
  let v = c.atk * 1.6 + c.hp;
  if (c.ability === 'guard') v += 2;
  if (c.ability === 'drain' || c.ability === 'venom') v += 1.5;
  if (c.ability === 'swift') v += 1;
  if (c.frozen) v -= 2;
  return v;
}

export function aiTakeTurn(state, rng = state.rngState) {
  const sideKey = 'foe';
  const side = state.foe;
  const skill = state.rival.skill;
  const actions = [];

  // Play cards while something sensible is affordable.
  for (let guard = 0; guard < 12 && state.phase !== 'over'; guard++) {
    let best = null;
    side.hand.forEach((card, i) => {
      if (!canPlay(state, sideKey, i)) return;
      const base = CARD_BY_ID[card.cardId];
      let score = card.cost * 2 + (rng() - 0.5) * (1 - skill) * 6;
      let target = {};
      if (card.kind === 'creature') {
        // Prefer a lane facing the weakest enemy, or an empty lane to race.
        let laneScore = -Infinity;
        for (let lane = 0; lane < LANES; lane++) {
          if (side.board[lane]) continue;
          const enemy = state.player.board[lane];
          let s = enemy ? creatureValue(card) - creatureValue(enemy) * 0.6 : 3 + card.atk;
          if (card.ability === 'blast' && enemy) s += 3;
          if (s > laneScore) { laneScore = s; target = { lane }; }
        }
        score += creatureValue(card) * 0.5 + laneScore * 0.3;
      } else if (base.effect === 'damage3') {
        const prey = state.player.board.map((c, lane) => ({ c, lane })).filter((x) => x.c && x.c.hp <= 3)
          .sort((a, b) => creatureValue(b.c) - creatureValue(a.c))[0];
        if (state.player.hp + state.player.shield <= 3) { target = { side: 'player', hero: true }; score += 30; }
        else if (prey) { target = { side: 'player', lane: prey.lane }; score += creatureValue(prey.c); }
        else { target = { side: 'player', hero: true }; score += 1; }
      } else if (base.effect === 'freezeDraw') {
        const prey = state.player.board.map((c, lane) => ({ c, lane })).filter((x) => x.c)
          .sort((a, b) => b.c.atk - a.c.atk)[0];
        if (!prey) return;
        target = { lane: prey.lane }; score += prey.c.atk;
      } else if (base.effect === 'buffGuard') {
        const ally = side.board.map((c, lane) => ({ c, lane })).filter((x) => x.c)
          .sort((a, b) => creatureValue(b.c) - creatureValue(a.c))[0];
        if (!ally) return;
        target = { lane: ally.lane }; score += 4;
      } else if (base.effect === 'mend') {
        if (side.hp > side.maxHp - 4 && skill > 0.6) return; // hold the mend
        score += 4;
      } else if (base.effect === 'waveAll') {
        const hits = state.player.board.filter(Boolean).length;
        if (hits === 0 && skill > 0.6) return;
        score += hits * 3;
      } else if (base.effect === 'dawn') {
        score += 3;
      }
      if (!best || score > best.score) best = { i, score, target, name: card.name };
    });
    if (!best) break;
    const res = playCard(state, sideKey, best.i, best.target);
    if (!res.ok) break;
    actions.push(`plays ${best.name}`);
  }

  // Attack with everything ready.
  for (let lane = 0; lane < LANES && state.phase !== 'over'; lane++) {
    const attacker = side.board[lane];
    if (!attacker || !attacker.ready) continue;
    const targets = legalAttacks(state, sideKey, lane);
    if (targets.length === 0) continue;
    let chosen = targets[0];
    if (targets.length > 1) {
      // Among Guards, kill the one we can finish cheapest.
      chosen = targets.slice().sort((a, b) => {
        const ca = state.player.board[a.lane];
        const cb = state.player.board[b.lane];
        const ka = ca.hp <= attacker.atk ? 0 : 1;
        const kb = cb.hp <= attacker.atk ? 0 : 1;
        return ka - kb || creatureValue(cb) - creatureValue(ca);
      })[0];
    }
    // A creature facing a much bigger enemy still must fight its lane —
    // unless it is a Guard-breaker decision the rules already made for it.
    const res = attack(state, sideKey, lane, chosen);
    if (res.ok) actions.push(`${attacker.name} attacks`);
  }

  if (state.phase !== 'over') endTurn(state, sideKey);
  return actions;
}

// Score shown on the end screen: winning fast and healthy scores most.
export function finalScore(state) {
  const base = state.winner === 'player' ? 1000 : 200;
  const health = Math.max(0, state.player.hp) * 15;
  const speed = Math.max(0, 30 - state.turn) * 20;
  const aggression = state.stats.damageDealt * 5;
  return base + health + (state.winner === 'player' ? speed : 0) + aggression;
}
