// Tidebound Lanterns — UI: renders engine state, handles mouse + keyboard,
// runs the rival's turn with pacing, and provides ?shot= states so the
// entry screenshots are real renders of this code in a browser.

import { CARDS, CARD_BY_ID, COURTS, ABILITY_LABEL } from './cards.js';
import {
  newGame, playCard, attack, endTurn, aiTakeTurn, legalAttacks,
  canPlay, finalScore, drawCard,
} from './engine.js';
import { cardArt, lanternSvg } from './art.js';
import { sfx, startPad, setMuted, isMuted } from './audio.js';

const $ = (sel) => document.querySelector(sel);
const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed')) || Math.floor(Math.random() * 1e9);
const shot = params.get('shot');

let state = null;
let rivalIndex = 1;
let selectedHand = -1;     // hand index awaiting a lane/target
let selectedLane = -1;     // own board lane awaiting an attack target
let busy = false;          // rival is acting; input locked
let lastPlayedUid = -1;

const els = {
  title: $('#title-screen'), game: $('#game-screen'), end: $('#end-screen'),
  foeBar: $('#foe-bar'), playerBar: $('#player-bar'),
  foeBoard: $('#foe-board'), playerBoard: $('#player-board'),
  hand: $('#hand'), hint: $('#hint'), banner: $('#turn-banner'),
  log: $('#log'), inspect: $('#inspect'), endTurn: $('#end-turn-btn'),
  sr: $('#sr-status'),
};

// ---------- Card faces ------------------------------------------------------

function cardFace(card, { inHand = false } = {}) {
  const base = CARD_BY_ID[card.cardId];
  const court = COURTS[card.court];
  const el = document.createElement('div');
  el.className = 'card';
  el.style.setProperty('--court', court.hue);
  el.style.setProperty('--deep', court.deep);
  el.dataset.uid = card.uid;
  const ability = ABILITY_LABEL[card.ability];
  const stats = card.kind === 'creature'
    ? `<span class="stat atk" title="Attack">${card.atk}</span>
       ${ability ? `<span class="ability-chip">${ability}</span>` : '<span></span>'}
       <span class="stat hp ${card.hp < card.maxHp ? 'hurt' : ''}" title="Health">${card.hp}</span>`
    : `<span class="ability-chip">Spell</span><span></span><span></span>`;
  el.innerHTML = `
    <div class="card-head">
      <span class="cost-gem" title="Energy cost">${card.cost}</span>
      <span class="card-name">${card.name}</span>
      <span class="court-icon" title="${court.name} court">${court.icon}</span>
    </div>
    <div class="card-art">${cardArt(base.art, court.hue, court.deep)}</div>
    <div class="card-type">${court.name} ${card.kind}${ability ? ` · ${ability}` : ''}</div>
    <div class="card-text">${base.text}</div>
    <div class="card-stats">${stats}</div>`;
  if (card.frozen) el.classList.add('frozen');
  if (card.poisoned > 0) el.classList.add('poisoned');
  if (card.uid === lastPlayedUid) el.classList.add('just-played');
  el.addEventListener('mouseenter', () => inspect(card));
  if (inHand) el.title = `${card.name} — cost ${card.cost}`;
  return el;
}

function inspect(card) {
  const base = CARD_BY_ID[card.cardId];
  const court = COURTS[card.court];
  els.inspect.innerHTML =
    `<strong>${card.name}</strong> · ${court.icon} ${court.name} ${card.kind} · cost ${card.cost}` +
    (card.kind === 'creature' ? ` · ${card.atk} ATK / ${card.hp} HP` : '') +
    `<br>${base.text}<br><span class="flavor">“${base.flavor}”</span>`;
}

function heroBar(el, sideKey) {
  const side = state[sideKey];
  const isFoe = sideKey === 'foe';
  const title = isFoe ? state.rival.title : 'Keeper of the near lantern';
  const color = isFoe ? state.rival.color : '#fbbf24';
  const pct = Math.max(0, Math.min(100, (side.hp / side.maxHp) * 100));
  el.innerHTML = `
    ${lanternSvg(color, side.hp > 0)}
    <div class="hero-meta">
      <div class="hero-name">${side.name}</div>
      <div class="hero-title">${title}</div>
    </div>
    <div class="hp-track"><div class="hp-fill" style="width:${pct}%"></div></div>
    <div class="hp-text">${Math.max(0, side.hp)} / ${side.maxHp} HP
      ${side.shield > 0 ? `<span class="shield">⛨ ${side.shield}</span>` : ''}</div>
    <div class="hero-stats">Hand <b>${side.hand.length}</b> · Deck <b>${side.deck.length}</b></div>`;
  el.classList.toggle('targetable', isTargetableHero(sideKey));
  el.onclick = () => onHeroClick(sideKey);
}

function isTargetableHero(sideKey) {
  if (!state || busy || state.phase === 'over' || state.active !== 'player') return false;
  if (selectedHand >= 0) {
    const card = state.player.hand[selectedHand];
    const base = card && CARD_BY_ID[card.cardId];
    return base && base.target === 'any';
  }
  if (selectedLane >= 0) {
    return sideKey === 'foe' && legalAttacks(state, 'player', selectedLane).some((t) => t.hero);
  }
  return false;
}

// ---------- Rendering ---------------------------------------------------------

function render() {
  if (!state) return;
  heroBar(els.foeBar, 'foe');
  heroBar(els.playerBar, 'player');
  renderBoard(els.foeBoard, 'foe');
  renderBoard(els.playerBoard, 'player');
  renderHand();
  const p = state.player;
  els.banner.innerHTML = state.phase === 'over'
    ? 'The duel is decided'
    : `Turn ${state.turn} · <span class="energy">⚡ ${p.energy}/${p.maxEnergy} energy</span>`;
  els.endTurn.disabled = busy || state.phase === 'over' || state.active !== 'player';
  els.endTurn.textContent = busy ? 'Rival is thinking…' : 'End turn ⏎';
  els.log.innerHTML = state.log.slice(-14).map((line) => `<div>${line}</div>`).join('');
  els.log.scrollTop = els.log.scrollHeight;
  els.sr.textContent = els.hint.textContent;
}

function renderBoard(el, sideKey) {
  el.innerHTML = '';
  const side = state[sideKey];
  side.board.forEach((creature, lane) => {
    const slot = document.createElement('div');
    slot.className = 'lane-slot';
    if (creature) {
      const face = cardFace(creature);
      if (sideKey === 'player' && creature.ready && !busy && state.active === 'player') {
        face.classList.add('ready');
      }
      if (sideKey === 'player' && lane === selectedLane) face.classList.add('selected');
      if (isTargetableCreature(sideKey, lane)) face.classList.add('targetable');
      face.onclick = () => onBoardClick(sideKey, lane);
      slot.appendChild(face);
    } else {
      slot.innerHTML = '<span class="slot-ghost">✦</span>';
      if (sideKey === 'player' && selectedHand >= 0 && !busy) {
        const card = state.player.hand[selectedHand];
        if (card && card.kind === 'creature') {
          slot.classList.add('droppable');
          slot.onclick = () => summonSelected(lane);
        }
      }
    }
    el.appendChild(slot);
  });
}

function isTargetableCreature(sideKey, lane) {
  if (!state || busy || state.phase === 'over' || state.active !== 'player') return false;
  if (selectedHand >= 0) {
    const card = state.player.hand[selectedHand];
    const base = card && CARD_BY_ID[card.cardId];
    if (!base) return false;
    if (base.target === 'any') return true;
    if (base.target === 'enemyCreature') return sideKey === 'foe';
    if (base.target === 'allyCreature') return sideKey === 'player';
    return false;
  }
  if (selectedLane >= 0 && sideKey === 'foe') {
    return legalAttacks(state, 'player', selectedLane).some((t) => t.lane === lane);
  }
  return false;
}

function renderHand() {
  els.hand.innerHTML = '';
  state.player.hand.forEach((card, i) => {
    const face = cardFace(card, { inHand: true });
    const playable = !busy && state.active === 'player' && canPlay(state, 'player', i);
    face.classList.toggle('playable', playable);
    face.classList.toggle('unaffordable', card.cost > state.player.energy);
    if (i === selectedHand) face.classList.add('selected');
    face.onclick = () => onHandClick(i);
    els.hand.appendChild(face);
  });
  if (state.player.hand.length === 0) {
    els.hand.innerHTML = '<p style="color:var(--muted)">Your hand is empty — the tide will bring more.</p>';
  }
}

function setHint(text) { els.hint.textContent = text; }

// ---------- Player actions ------------------------------------------------------

function clearSelection() { selectedHand = -1; selectedLane = -1; }

function onHandClick(i) {
  if (busy || state.phase === 'over' || state.active !== 'player') return;
  const card = state.player.hand[i];
  inspect(card);
  if (!canPlay(state, 'player', i)) {
    setHint(card.cost > state.player.energy
      ? `${card.name} costs ${card.cost} energy — you have ${state.player.energy}.`
      : `${card.name} cannot be played right now.`);
    sfx.hurt();
    return;
  }
  if (selectedHand === i) { clearSelection(); setHint(''); render(); return; }
  selectedHand = i;
  selectedLane = -1;
  sfx.select();
  const base = CARD_BY_ID[card.cardId];
  if (card.kind === 'creature') setHint(`Choose a causeway for ${card.name} (Q / W / E).`);
  else if (base.target === 'none') { castSelected({}); return; }
  else if (base.target === 'enemyCreature') setHint(`Choose an enemy creature for ${card.name}.`);
  else if (base.target === 'allyCreature') setHint(`Choose one of your creatures for ${card.name}.`);
  else setHint(`Choose a creature or a lantern for ${card.name}.`);
  render();
}

function summonSelected(lane) {
  const card = state.player.hand[selectedHand];
  const res = playCard(state, 'player', selectedHand, { lane });
  if (!res.ok) { setHint('That causeway is occupied.'); return; }
  lastPlayedUid = card.uid;
  clearSelection();
  setHint('');
  sfx.play();
  afterAction();
}

function castSelected(target) {
  const card = state.player.hand[selectedHand];
  const res = playCard(state, 'player', selectedHand, target);
  if (!res.ok) { setHint('That target will not do.'); return; }
  clearSelection();
  setHint('');
  if (card.cardId === 'starlight-mend' || card.cardId === 'second-dawn') sfx.heal();
  else if (card.cardId === 'undertow') sfx.freeze();
  else sfx.spell();
  afterAction();
}

function onBoardClick(sideKey, lane) {
  if (busy || state.phase === 'over' || state.active !== 'player') return;
  const creature = state[sideKey].board[lane];
  if (creature) inspect(creature);

  if (selectedHand >= 0) {
    if (isTargetableCreature(sideKey, lane)) {
      castSelected({ side: sideKey, lane });
    } else if (sideKey === 'player') {
      setHint('That causeway is occupied — pick an empty one.');
    }
    return;
  }
  if (sideKey === 'player') {
    if (creature && creature.ready) {
      selectedLane = selectedLane === lane ? -1 : lane;
      sfx.select();
      const targets = legalAttacks(state, 'player', lane);
      setHint(selectedLane >= 0
        ? (targets.some((t) => t.hero)
          ? `${creature.name} can strike the rival lantern — click it!`
          : `${creature.name} must answer the Guard opposite — click it.`)
        : '');
      render();
    } else if (creature) {
      setHint(creature.frozen
        ? `${creature.name} is frozen and must thaw.`
        : `${creature.name} is gathering its light — it attacks next turn.`);
    }
    return;
  }
  // Enemy creature clicked.
  if (selectedLane >= 0 && isTargetableCreature('foe', lane)) {
    const attacker = state.player.board[selectedLane];
    const res = attack(state, 'player', selectedLane, { lane });
    if (res.ok) {
      sfx.attack();
      floatDamage(els.foeBoard.children[lane], attacker.atk);
      clearSelection();
      setHint('');
      afterAction();
    }
  }
}

function onHeroClick(sideKey) {
  if (busy || !state || state.phase === 'over' || state.active !== 'player') return;
  if (selectedHand >= 0 && isTargetableHero(sideKey)) {
    castSelected({ side: sideKey, hero: true });
    return;
  }
  if (sideKey === 'foe' && selectedLane >= 0 && isTargetableHero('foe')) {
    const attacker = state.player.board[selectedLane];
    const res = attack(state, 'player', selectedLane, { hero: true });
    if (res.ok) {
      sfx.attack();
      setTimeout(() => sfx.hurt(), 120);
      clearSelection();
      setHint('');
      afterAction();
    }
  }
}

function floatDamage(slotEl, amount) {
  if (!slotEl) return;
  const tag = document.createElement('span');
  tag.className = 'damage-float';
  tag.textContent = `-${amount}`;
  slotEl.appendChild(tag);
  const card = slotEl.querySelector('.card');
  if (card) card.classList.add('shake');
}

function afterAction() {
  render();
  if (state.phase === 'over') setTimeout(showEnd, 700);
}

async function onEndTurn() {
  if (busy || state.phase === 'over' || state.active !== 'player') return;
  clearSelection();
  setHint('');
  busy = true;
  sfx.turn();
  endTurn(state, 'player');
  render();
  await wait(650);
  if (state.phase !== 'over') {
    aiTakeTurn(state);
    sfx.play();
    render();
    await wait(650);
  }
  busy = false;
  if (state.phase === 'over') { render(); setTimeout(showEnd, 500); return; }
  setHint(`Your turn — ${state.player.energy} energy. The tide is with you.`);
  sfx.turn();
  render();
}

function wait(ms) { return new Promise((resolve) => setTimeout(resolve, ms)); }

// ---------- Screens -------------------------------------------------------------

function startDuel(index = rivalIndex, gameSeed = seed) {
  rivalIndex = index;
  state = newGame({ seed: gameSeed, rivalIndex });
  clearSelection();
  busy = false;
  lastPlayedUid = -1;
  els.title.classList.add('hidden');
  els.end.classList.add('hidden');
  els.game.classList.remove('hidden');
  setHint(`Your move. Play a creature, then End turn. ${state.rival.taunt}`);
  els.inspect.innerHTML = '<strong>The table is set.</strong><br>Hover any card to read it. Glowing creatures can attack.';
  startPad();
  render();
}

function showEnd() {
  const won = state.winner === 'player';
  els.game.classList.add('hidden');
  els.end.classList.remove('hidden');
  const card = $('#end-card');
  card.className = won ? 'win' : 'lose';
  card.innerHTML = `
    ${lanternSvg(won ? '#fbbf24' : '#475569', won)}
    <h2>${won ? 'Victory' : 'Defeat'}</h2>
    <p>${won
      ? `${state.rival.name}'s lantern sinks beneath the tide. The causeways are yours, keeper.`
      : `Your lantern gutters out over dark water. ${state.rival.name} keeps the causeways — this time.`}</p>
    <div class="end-stats">
      <div class="end-stat"><b>${finalScore(state)}</b><span>Score</span></div>
      <div class="end-stat"><b>${state.turn}</b><span>Turns</span></div>
      <div class="end-stat"><b>${state.stats.cardsPlayed}</b><span>Cards played</span></div>
      <div class="end-stat"><b>${state.stats.damageDealt}</b><span>Lantern damage</span></div>
      <div class="end-stat"><b>${Math.max(0, state.player.hp)}</b><span>HP left</span></div>
    </div>
    <div class="end-buttons">
      <button class="primary-btn" id="rematch-btn">Rematch ${state.rival.name}</button>
      <button class="ghost-btn" id="title-btn">Choose another rival</button>
    </div>`;
  if (won) sfx.win(); else sfx.lose();
  $('#rematch-btn').onclick = () => startDuel(rivalIndex, Math.floor(Math.random() * 1e9));
  $('#title-btn').onclick = () => {
    els.end.classList.add('hidden');
    els.title.classList.remove('hidden');
  };
}

// ---------- Wiring ---------------------------------------------------------------

document.querySelectorAll('.rival-card').forEach((btn) => {
  btn.onclick = () => {
    document.querySelectorAll('.rival-card').forEach((b) => {
      b.classList.remove('selected');
      b.setAttribute('aria-checked', 'false');
    });
    btn.classList.add('selected');
    btn.setAttribute('aria-checked', 'true');
    rivalIndex = Number(btn.dataset.rival);
    sfx.select();
  };
});
$('#start-btn').onclick = () => { sfx.play(); startDuel(rivalIndex, seed); };
$('#how-btn').onclick = () => $('#help-overlay').classList.remove('hidden');
$('#help-btn').onclick = () => $('#help-overlay').classList.remove('hidden');
$('#help-close').onclick = () => $('#help-overlay').classList.add('hidden');
$('#help-overlay').addEventListener('click', (e) => {
  if (e.target.id === 'help-overlay') e.target.classList.add('hidden');
});
els.endTurn.onclick = onEndTurn;
$('#mute-btn').onclick = () => {
  setMuted(!isMuted());
  $('#mute-btn').textContent = isMuted() ? 'Muted (M)' : 'Sound (M)';
};
$('#concede-btn').onclick = () => {
  if (!state || state.phase === 'over') return;
  state.player.hp = 0;
  state.phase = 'over';
  state.winner = 'foe';
  render();
  showEnd();
};

document.addEventListener('keydown', (e) => {
  if (e.key === 'h' || e.key === 'H') { $('#help-overlay').classList.toggle('hidden'); return; }
  if (e.key === 'm' || e.key === 'M') { $('#mute-btn').click(); return; }
  if (!state || els.game.classList.contains('hidden') || busy) return;
  if (e.key === 'Enter') { onEndTurn(); return; }
  if (e.key === 'Escape') { clearSelection(); setHint(''); render(); return; }
  const num = Number(e.key);
  if (num >= 1 && num <= 7 && state.player.hand[num - 1]) { onHandClick(num - 1); return; }
  const laneKeys = { q: 0, w: 1, e: 2 };
  const lane = laneKeys[e.key.toLowerCase()];
  if (lane !== undefined) {
    if (selectedHand >= 0 && state.player.hand[selectedHand]?.kind === 'creature'
        && !state.player.board[lane]) summonSelected(lane);
    else onBoardClick('player', lane);
  }
});

// ---------- Ambient tide canvas ---------------------------------------------------

function ambient() {
  const canvas = $('#tide-canvas');
  const ctx = canvas.getContext('2d');
  let w; let h;
  const resize = () => { w = canvas.width = innerWidth; h = canvas.height = innerHeight; };
  resize();
  addEventListener('resize', resize);
  const motes = Array.from({ length: 70 }, () => ({
    x: Math.random(), y: Math.random(), r: 0.8 + Math.random() * 2.2,
    speed: 0.008 + Math.random() * 0.02, phase: Math.random() * Math.PI * 2,
  }));
  const frame = (t) => {
    ctx.clearRect(0, 0, w, h);
    for (const m of motes) {
      const y = ((m.y - t * 0.000004 * m.speed * 60) % 1 + 1) % 1;
      const x = m.x + Math.sin(t * 0.0004 + m.phase) * 0.012;
      const twinkle = 0.35 + 0.65 * Math.abs(Math.sin(t * 0.001 + m.phase));
      ctx.beginPath();
      ctx.arc(x * w, y * h, m.r, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(251, 191, 36, ${0.5 * twinkle})`;
      ctx.shadowColor = 'rgba(251,191,36,0.8)';
      ctx.shadowBlur = 9;
      ctx.fill();
    }
    // Two slow tide lines along the bottom.
    ctx.shadowBlur = 0;
    for (let layer = 0; layer < 2; layer++) {
      ctx.beginPath();
      for (let x = 0; x <= w; x += 14) {
        const y = h - 26 - layer * 20 + Math.sin(x * 0.008 + t * 0.0006 + layer * 1.7) * 7;
        if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = `rgba(45, 212, 191, ${0.16 - layer * 0.06})`;
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
ambient();

// ---------- Screenshot states (?shot=…) -------------------------------------------
// Real renders of the game in set positions, used for the entry screenshots.

function place(sideKey, lane, cardId, { ready = true, hp = null, frozen = false } = {}) {
  const base = CARD_BY_ID[cardId];
  state[sideKey].board[lane] = {
    uid: 9000 + lane + (sideKey === 'foe' ? 100 : 0),
    cardId, name: base.name, court: base.court, kind: 'creature', cost: base.cost,
    atk: base.atk, hp: hp ?? base.hp, maxHp: base.hp,
    ability: base.ability || 'none', ready, frozen, poisoned: 0, wardUsed: false,
  };
}

function setHand(cardIds) {
  state.player.hand = cardIds.map((cardId, i) => {
    const base = CARD_BY_ID[cardId];
    return {
      uid: 8000 + i, cardId, name: base.name, court: base.court, kind: base.kind,
      cost: base.cost, atk: base.atk || 0, hp: base.hp || 0, maxHp: base.hp || 0,
      ability: base.ability || 'none', ready: false, frozen: false, poisoned: 0, wardUsed: false,
    };
  });
}

if (shot === 'play') {
  startDuel(1, seed);
  state.turn = 5;
  state.player.hp = 24; state.player.shield = 3;
  state.player.energy = 5; state.player.maxEnergy = 7;
  state.foe.hp = 19;
  place('foe', 0, 'mossback-tortoise', { hp: 4 });
  place('foe', 1, 'cinder-fox');
  place('foe', 2, 'veil-priestess');
  place('player', 0, 'causeway-keeper');
  place('player', 1, 'ash-phoenix', { hp: 3 });
  place('player', 2, 'moon-moth');
  setHand(['lantern-flare', 'tidecaller', 'briar-bloom', 'comet-rider', 'starlight-mend']);
  state.log = [
    'Maren Voss summons Cinder Fox (3/2) to causeway 2.',
    'Ash Phoenix bursts for 2 on Cinder Fox.',
    'Moon Moth strikes Maren Voss\'s lantern for 1 and drains.',
    'Your turn — the Guard must be answered first.',
  ];
  setHint('Your turn — 5 energy. Glowing creatures can attack; answer the Guard!');
  inspect(state.player.hand[0]);
  render();
} else if (shot === 'win' || shot === 'loss') {
  startDuel(1, seed);
  state.turn = shot === 'win' ? 9 : 11;
  state.phase = 'over';
  state.winner = shot === 'win' ? 'player' : 'foe';
  state.player.hp = shot === 'win' ? 14 : 0;
  state.foe.hp = shot === 'win' ? 0 : 9;
  state.stats = { cardsPlayed: shot === 'win' ? 16 : 14, damageDealt: shot === 'win' ? 34 : 21, creaturesLost: 5 };
  showEnd();
} else if (shot === 'title') {
  // Title screen as-is.
}

// Expose a little for debugging in the console; harmless in play.
window.__tidebound = { get state() { return state; }, startDuel, CARDS, drawCard };
