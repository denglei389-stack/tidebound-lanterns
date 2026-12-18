// Engine tests: rules invariants plus full AI-vs-AI duels.
// Run with: node test/engine.test.mjs
import assert from 'node:assert/strict';
import { CARDS, CARD_BY_ID, buildDeckList } from '../game/src/cards.js';
import {
  newGame, playCard, attack, endTurn, aiTakeTurn, legalAttacks, canPlay,
} from '../game/src/engine.js';

// Card pool sanity: unique ids, readable costs, every spell has a target rule.
assert.equal(new Set(CARDS.map((c) => c.id)).size, CARDS.length, 'card ids unique');
for (const card of CARDS) {
  assert.ok(card.cost >= 1 && card.cost <= 6, `${card.id} cost in range`);
  assert.ok(card.text.length > 8, `${card.id} has rules text`);
  if (card.kind === 'creature') assert.ok(card.atk >= 1 && card.hp >= 1, `${card.id} stats`);
  if (card.kind === 'spell') assert.ok(card.effect && card.target, `${card.id} spell shape`);
}
const deck = buildDeckList();
assert.ok(deck.length >= 30, `deck has ${deck.length} cards`);
assert.ok(deck.every((id) => CARD_BY_ID[id]), 'deck ids all exist');

// A fresh duel: hands dealt, player to move with 3 energy.
const g = newGame({ seed: 42, rivalIndex: 1 });
assert.equal(g.player.hand.length, 5);
assert.equal(g.foe.hand.length, 5);
assert.equal(g.player.hp, 30);
assert.equal(g.foe.hp, 30);
assert.equal(g.player.energy, 3);
assert.equal(g.active, 'player');

// Determinism: same seed, same opening hands.
const g2 = newGame({ seed: 42, rivalIndex: 1 });
assert.deepEqual(
  g.player.hand.map((c) => c.cardId),
  g2.player.hand.map((c) => c.cardId),
);

// Playing a creature spends energy and occupies exactly one lane.
{
  const game = newGame({ seed: 7, rivalIndex: 0 });
  const idx = game.player.hand.findIndex((c) => c.kind === 'creature' && canPlay(game, 'player', game.player.hand.indexOf(c)));
  if (idx >= 0) {
    const before = game.player.energy;
    const cost = game.player.hand[idx].cost;
    const res = playCard(game, 'player', idx, { lane: 1 });
    assert.equal(res.ok, true);
    assert.equal(game.player.energy, before - cost);
    assert.ok(game.player.board[1]);
    // Same lane again must refuse without spending.
    const idx2 = game.player.hand.findIndex((c) => c.kind === 'creature' && c.cost <= game.player.energy);
    if (idx2 >= 0) {
      const energy = game.player.energy;
      assert.equal(playCard(game, 'player', idx2, { lane: 1 }).ok, false);
      assert.equal(game.player.energy, energy);
    }
  }
}

// Guards block lantern attacks; empty lanes open them.
{
  const game = newGame({ seed: 11, rivalIndex: 1 });
  const mk = (id) => {
    const b = CARD_BY_ID[id];
    return { uid: Math.random(), cardId: id, name: b.name, court: b.court, kind: 'creature',
      cost: b.cost, atk: b.atk, hp: b.hp, maxHp: b.hp, ability: b.ability || 'none',
      ready: true, frozen: false, poisoned: 0, wardUsed: false };
  };
  game.player.board[0] = mk('cinder-fox');
  game.foe.board[2] = mk('mossback-tortoise'); // Guard in another lane
  let targets = legalAttacks(game, 'player', 0);
  assert.deepEqual(targets, [{ lane: 2 }], 'guard must be answered first');
  game.foe.board[2] = null;
  targets = legalAttacks(game, 'player', 0);
  assert.deepEqual(targets, [{ hero: true }], 'empty lane opens the lantern');
  const hpBefore = game.foe.hp;
  assert.equal(attack(game, 'player', 0, { hero: true }).ok, true);
  assert.equal(game.foe.hp, hpBefore - 3);
  assert.equal(game.player.board[0].ready, false, 'attacker exhausts');
}

// Full duels: the rival AI plays its turns, a greedy stand-in plays the
// player's, and every duel must end with a winner in bounded turns.
function greedyPlayerTurn(game) {
  for (let guard = 0; guard < 12 && game.phase !== 'over'; guard++) {
    const idx = game.player.hand.findIndex((c, i) => canPlay(game, 'player', i));
    if (idx < 0) break;
    const card = game.player.hand[idx];
    const base = CARD_BY_ID[card.cardId];
    let target = {};
    if (card.kind === 'creature') target = { lane: game.player.board.findIndex((s) => !s) };
    else if (base.target === 'enemyCreature') target = { lane: game.foe.board.findIndex(Boolean) };
    else if (base.target === 'allyCreature') target = { lane: game.player.board.findIndex(Boolean) };
    else if (base.target === 'any') target = { side: 'foe', hero: true };
    if (!playCard(game, 'player', idx, target).ok) break;
  }
  for (let lane = 0; lane < 3 && game.phase !== 'over'; lane++) {
    const targets = legalAttacks(game, 'player', lane);
    if (targets.length) attack(game, 'player', lane, targets[0]);
  }
  if (game.phase !== 'over') endTurn(game, 'player');
}

let playerWins = 0;
for (let seed = 1; seed <= 60; seed++) {
  const rivalIndex = seed % 3;
  const game = newGame({ seed: seed * 7919, rivalIndex });
  let rounds = 0;
  while (game.phase !== 'over' && rounds < 80) {
    greedyPlayerTurn(game);
    if (game.phase !== 'over') aiTakeTurn(game);
    rounds++;
    for (const side of [game.player, game.foe]) {
      assert.ok(side.hand.length <= 7, 'hand limit');
      assert.ok(side.energy >= 0, 'energy never negative');
      assert.ok(side.board.filter(Boolean).every((c) => c.hp > 0), 'dead swept');
    }
  }
  assert.equal(game.phase, 'over', `seed ${seed} duel terminates`);
  assert.ok(game.winner === 'player' || game.winner === 'foe');
  if (game.winner === 'player') playerWins++;
}
console.log(`60 AI duels finished; greedy player won ${playerWins}.`);
console.log('All engine tests passed.');
