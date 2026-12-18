// Tidebound Lanterns — the card pool.
// Four lantern courts duel on three causeways over a night tide:
//   Tide  (teal)  — draw, freeze and patient control
//   Ember (amber) — blast damage and swift attackers
//   Thorn (green) — guards, venom and growing walls
//   Star  (violet)— shields, healing and drain
// Every card is original to this game: names, art motifs and numbers.

export const COURTS = {
  tide:  { name: 'Tide',  icon: '≋', hue: '#2dd4bf', deep: '#0f3d3a' },
  ember: { name: 'Ember', icon: '✦', hue: '#fbbf24', deep: '#4a2c07' },
  thorn: { name: 'Thorn', icon: '❧', hue: '#a3e635', deep: '#263d0a' },
  star:  { name: 'Star',  icon: '☾', hue: '#c4b5fd', deep: '#312154' },
};

// kind: 'creature' | 'spell'
// ability: guard | swift | venom | drain | ward | blast | none
// spell effect keys are interpreted by engine.js.
export const CARDS = [
  // ---- Tide creatures -------------------------------------------------
  { id: 'mist-minnow', court: 'tide', kind: 'creature', name: 'Mist Minnow', cost: 1, atk: 2, hp: 1, ability: 'swift', art: 'fish',
    text: 'Swift — can attack the turn it arrives.', flavor: 'It swims through fog as if fog were water.' },
  { id: 'lantern-eel', court: 'tide', kind: 'creature', name: 'Lantern Eel', cost: 2, atk: 2, hp: 3, ability: 'none', art: 'eel',
    text: 'On arrival: draw a card.', flavor: 'Its light shows the next card in the dark.', onPlay: 'draw1' },
  { id: 'causeway-keeper', court: 'tide', kind: 'creature', name: 'Causeway Keeper', cost: 3, atk: 2, hp: 5, ability: 'guard', art: 'keeper',
    text: 'Guard — enemies must attack Guards before your lantern.', flavor: 'No one crosses while the lamp is lit.' },
  { id: 'tidecaller', court: 'tide', kind: 'creature', name: 'Tidecaller of Vess', cost: 4, atk: 3, hp: 4, ability: 'none', art: 'caller',
    text: 'On arrival: freeze the strongest enemy creature.', flavor: 'She asks the sea to hold its breath.', onPlay: 'freezeStrongest' },
  { id: 'drowned-bell', court: 'tide', kind: 'creature', name: 'The Drowned Bell', cost: 5, atk: 4, hp: 7, ability: 'ward', art: 'bell',
    text: 'Ward — the first damage it takes each turn is prevented.', flavor: 'It tolls once, and the tide answers.' },

  // ---- Ember creatures ------------------------------------------------
  { id: 'spark-imp', court: 'ember', kind: 'creature', name: 'Spark Imp', cost: 1, atk: 3, hp: 1, ability: 'none', art: 'imp',
    text: 'A bright, brief argument.', flavor: 'It lives fast and lights the way.' },
  { id: 'cinder-fox', court: 'ember', kind: 'creature', name: 'Cinder Fox', cost: 2, atk: 3, hp: 2, ability: 'swift', art: 'fox',
    text: 'Swift — can attack the turn it arrives.', flavor: 'Nine tails, all of them smouldering.' },
  { id: 'kiln-brute', court: 'ember', kind: 'creature', name: 'Kiln Brute', cost: 3, atk: 4, hp: 3, ability: 'none', art: 'brute',
    text: 'On arrival: deal 1 damage to the enemy lantern.', flavor: 'Fired at a thousand degrees, still warm.', onPlay: 'pingHero1' },
  { id: 'ash-phoenix', court: 'ember', kind: 'creature', name: 'Ash Phoenix', cost: 4, atk: 4, hp: 4, ability: 'blast', art: 'phoenix',
    text: 'Blast — on arrival, deal 2 damage to the creature opposite.', flavor: 'Every ending is a warm beginning.' },
  { id: 'sunforge-titan', court: 'ember', kind: 'creature', name: 'Sunforge Titan', cost: 6, atk: 7, hp: 6, ability: 'none', art: 'titan',
    text: 'The last light on the causeway.', flavor: 'Forged from a noon that never ended.' },

  // ---- Thorn creatures ------------------------------------------------
  { id: 'briar-sprite', court: 'thorn', kind: 'creature', name: 'Briar Sprite', cost: 1, atk: 1, hp: 2, ability: 'venom', art: 'sprite',
    text: 'Venom — creatures it damages take 1 more at turn start.', flavor: 'Small thorns, long memories.' },
  { id: 'mossback-tortoise', court: 'thorn', kind: 'creature', name: 'Mossback Tortoise', cost: 2, atk: 1, hp: 6, ability: 'guard', art: 'tortoise',
    text: 'Guard — enemies must attack Guards before your lantern.', flavor: 'A garden that refuses to move.' },
  { id: 'thorn-archer', court: 'thorn', kind: 'creature', name: 'Thorn Archer', cost: 3, atk: 3, hp: 3, ability: 'venom', art: 'archer',
    text: 'Venom — creatures it damages take 1 more at turn start.', flavor: 'Her arrows root where they land.' },
  { id: 'elder-oakheart', court: 'thorn', kind: 'creature', name: 'Elder Oakheart', cost: 5, atk: 4, hp: 8, ability: 'guard', art: 'oak',
    text: 'Guard. On arrival: gain 4 shield.', flavor: 'The causeway grew around him, politely.', onPlay: 'shield4' },

  // ---- Star creatures -------------------------------------------------
  { id: 'moon-moth', court: 'star', kind: 'creature', name: 'Moon Moth', cost: 1, atk: 1, hp: 3, ability: 'drain', art: 'moth',
    text: 'Drain — damage it deals heals your lantern.', flavor: 'It drinks moonlight and shares.' },
  { id: 'comet-rider', court: 'star', kind: 'creature', name: 'Comet Rider', cost: 3, atk: 4, hp: 2, ability: 'swift', art: 'comet',
    text: 'Swift — can attack the turn it arrives.', flavor: 'Late for nothing, early for everything.' },
  { id: 'veil-priestess', court: 'star', kind: 'creature', name: 'Veil Priestess', cost: 3, atk: 2, hp: 4, ability: 'drain', art: 'priestess',
    text: 'Drain. On arrival: heal your lantern for 3.', flavor: 'She mends the night where it tore.', onPlay: 'heal3' },
  { id: 'eclipse-serpent', court: 'star', kind: 'creature', name: 'Eclipse Serpent', cost: 5, atk: 5, hp: 5, ability: 'drain', art: 'serpent',
    text: 'Drain — damage it deals heals your lantern.', flavor: 'It swallows the sun politely, in bites.' },

  // ---- Spells ----------------------------------------------------------
  { id: 'lantern-flare', court: 'ember', kind: 'spell', name: 'Lantern Flare', cost: 2, art: 'flare',
    text: 'Deal 3 damage to a creature or lantern.', flavor: 'A sudden noon, aimed.', effect: 'damage3', target: 'any' },
  { id: 'undertow', court: 'tide', kind: 'spell', name: 'Undertow', cost: 2, art: 'wave',
    text: 'Freeze an enemy creature and draw a card.', flavor: 'The tide takes, then explains.', effect: 'freezeDraw', target: 'enemyCreature' },
  { id: 'briar-bloom', court: 'thorn', kind: 'spell', name: 'Briar Bloom', cost: 2, art: 'bloom',
    text: 'Give a friendly creature +2/+3 and Guard.', flavor: 'Flowers first. Questions later.', effect: 'buffGuard', target: 'allyCreature' },
  { id: 'starlight-mend', court: 'star', kind: 'spell', name: 'Starlight Mend', cost: 2, art: 'mend',
    text: 'Heal your lantern for 5 and gain 3 shield.', flavor: 'Stitched with silver thread.', effect: 'mend', target: 'none' },
  { id: 'rising-tide', court: 'tide', kind: 'spell', name: 'Rising Tide', cost: 3, art: 'tide',
    text: 'Deal 2 damage to all enemy creatures. Draw a card.', flavor: 'Everyone gets their feet wet.', effect: 'waveAll', target: 'none' },
  { id: 'second-dawn', court: 'star', kind: 'spell', name: 'Second Dawn', cost: 3, art: 'dawn',
    text: 'Draw 2 cards and gain 1 energy this turn.', flavor: 'Morning, again, on purpose.', effect: 'dawn', target: 'none' },
];

export const CARD_BY_ID = Object.fromEntries(CARDS.map((c) => [c.id, c]));

// A 35-card duelling deck: two copies of the cheap spine, one of each legend.
export function buildDeckList() {
  const list = [];
  for (const card of CARDS) {
    const copies = card.cost <= 2 ? 2 : 1;
    for (let i = 0; i < copies; i++) list.push(card.id);
  }
  return list; // 35 cards
}

// The three rival lantern-keepers, weakest to fiercest.
export const RIVALS = [
  { id: 'apprentice', name: 'Pell, the Apprentice', title: 'Keeper of the First Lamp', hp: 24, skill: 0.55,
    taunt: 'I only just learned to trim a wick. Be gentle?', color: '#2dd4bf' },
  { id: 'keeper', name: 'Maren Voss', title: 'Warden of the Causeways', hp: 30, skill: 0.8,
    taunt: 'Three causeways, one tide. Show me your light.', color: '#fbbf24' },
  { id: 'tempest', name: 'The Tempest Keeper', title: 'Voice of the Drowned Bell', hp: 36, skill: 1,
    taunt: 'When my bell tolls, even the stars hold still.', color: '#c4b5fd' },
];

export const ABILITY_LABEL = {
  guard: 'Guard', swift: 'Swift', venom: 'Venom', drain: 'Drain', ward: 'Ward', blast: 'Blast', none: '',
};
