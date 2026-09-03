// The boards seats-statics.test.js reads (the four-seat series, step 1B).
// Every oracle string below is real Scryfall text.

export const GLORIOUS_ANTHEM = 'Creatures you control get +1/+1.';
export const DWYNEN = 'Reach. Other Elf creatures you control get +1/+1.';
export const GREAVES = 'Equipped creature has haste and shroud.\nEquip {0}';
export const BONESPLITTER = 'Equipped creature gets +2/+0.\nEquip {1}';
export const ABERRATION = "Consuming Aberration's power and toughness are each equal to the number of cards in your opponents' graveyards.\nWhenever you cast a spell, each opponent reveals cards from the top of their library until they reveal a land card, then puts those cards into their graveyard.";
export const NIGHTHOWLER = "Bestow {2}{B}{B} (If you cast this card for its bestow cost, it's an Aura spell with enchant creature. It becomes a creature again if it's not attached.)\nThis creature and enchanted creature each get +X/+X, where X is the number of creature cards in all graveyards.";
export const PROPAGANDA = "Creatures can't attack you unless their controller pays {2} for each creature they control that's attacking you.";
export const DOUBLING_SEASON =
  'If an effect would create one or more tokens under your control, it creates twice that many of those tokens instead.\n' +
  'If an effect would put one or more counters on a permanent you control, it puts twice that many of those counters on that permanent instead.';
export const WINDFALL = 'Each player discards their hand, then draws cards equal to the greatest number of cards a player discarded this way.';
export const SWORDS = 'Exile target creature. Its controller gains life equal to its power.';

export const card = (instanceId, name, typeLine, over = {}) => ({
  instanceId, name, typeLine, rulesText: '', manaCost: '', counters: {},
  tapped: false, summoningSickness: false, ...over
});

export const bear = (id, owner) =>
  card(id, 'Grizzly Bears', 'Creature — Bear', { owner, power: '2', toughness: '2', manaCost: '{1}{G}' });
export const elf = (id, owner) =>
  card(id, 'Llanowar Elves', 'Creature — Elf Druid', { owner, power: '1', toughness: '1', manaCost: '{G}' });
export const anthem = (id, owner) =>
  card(id, 'Glorious Anthem', 'Enchantment', { owner, rulesText: GLORIOUS_ANTHEM, manaCost: '{1}{W}{W}' });
export const propaganda = (id, owner) =>
  card(id, 'Propaganda', 'Enchantment', { owner, rulesText: PROPAGANDA, manaCost: '{2}{U}' });
export const doublingSeason = (id, owner) =>
  card(id, 'Doubling Season', 'Enchantment', { owner, rulesText: DOUBLING_SEASON, manaCost: '{4}{G}' });
export const spellCard = (id, name, rulesText) =>
  card(id, name, 'Sorcery', { rulesText, manaCost: '{2}{U}' });

const emptyPool = () => ({ W: 0, U: 0, B: 0, R: 0, G: 0, C: 0 });

/** Every per-seat key `initializeGame` writes, empty, for one seat. */
export const emptySeat = (seat) => ({
  [`${seat}Library`]: [], [`${seat}Hand`]: [], [`${seat}Battlefield`]: [],
  [`${seat}Graveyard`]: [], [`${seat}Exile`]: [],
  [`${seat}CommandZone`]: { commander: null, taxCount: 0, inZone: false },
  [`${seat}Life`]: 40, [`${seat}ManaPool`]: emptyPool(),
  [`${seat}DeckedOut`]: false, [`${seat}MulliganCount`]: 0, [`${seat}MulliganState`]: 'kept'
});

/** A two-seat state exactly as the engine writes it (no `turnOrder`). */
export const twoSeatState = (over = {}) => ({
  ...emptySeat('player'), ...emptySeat('ai'),
  stack: [], logHistory: [], activePlayer: 'player', priorityPlayer: 'player',
  currentPhase: 'main1', turnNumber: 3, passedInSuccession: 0,
  lifeLostThisTurn: { player: 0, ai: 0 }, damageToPlayersThisTurn: { player: 0, ai: 0 },
  ...over
});

/** A four-seat state: `player`, `ai`, `ai2`, `ai3` in turn order; ai3 may be eliminated. */
export const fourSeatState = (over = {}, { eliminated = [] } = {}) => ({
  ...emptySeat('player'), ...emptySeat('ai'), ...emptySeat('ai2'), ...emptySeat('ai3'),
  turnOrder: ['player', 'ai', 'ai2', 'ai3'],
  seats: {
    player: { kind: 'human', personaId: null },
    ai: { kind: 'ai', personaId: 'jace' },
    ai2: { kind: 'ai', personaId: 'liliana', ...(eliminated.includes('ai2') ? { eliminated: { reason: 'life', turn: 9, sweep: 1, by: null } } : {}) },
    ai3: { kind: 'ai', personaId: 'chandra', ...(eliminated.includes('ai3') ? { eliminated: { reason: 'life', turn: 9, sweep: 1, by: null } } : {}) }
  },
  stack: [], logHistory: [], activePlayer: 'player', priorityPlayer: 'player',
  currentPhase: 'main1', turnNumber: 3, passedInSuccession: 0,
  lifeLostThisTurn: { player: 0, ai: 0, ai2: 0, ai3: 0 },
  damageToPlayersThisTurn: { player: 0, ai: 0, ai2: 0, ai3: 0 },
  ...over
});

/**
 * The two-seat board the regression pin serialises: a plain anthem, a lord, an
 * equipment with P/T, a keyword-only equipment, a CDA sized by the opponent's
 * graveyard, a count-scaled self boost sized by every graveyard, and an anthem
 * on the other side that must reach only that side's creatures.
 */
export const twoSeatRegressionBoard = () => {
  const dwynen = card('p_dwynen', 'Dwynen, Gilt-Leaf Daen', 'Legendary Creature — Elf Warrior',
    { owner: 'player', power: '3', toughness: '4', rulesText: DWYNEN, manaCost: '{2}{G}{G}' });
  const aberration = card('p_aberration', 'Consuming Aberration', 'Creature — Horror',
    { owner: 'player', power: '*', toughness: '*', rulesText: ABERRATION, manaCost: '{3}{U}{B}' });
  const howler = card('p_howler', 'Nighthowler', 'Enchantment Creature — Horror',
    { owner: 'player', power: '0', toughness: '0', rulesText: NIGHTHOWLER, manaCost: '{1}{B}{B}' });
  return twoSeatState({
    playerBattlefield: [
      anthem('p_anthem', 'player'), dwynen, elf('p_elf', 'player'), bear('p_bear', 'player'),
      aberration, howler,
      card('p_greaves', 'Lightning Greaves', 'Artifact — Equipment', { owner: 'player', rulesText: GREAVES, manaCost: '{2}', attachedTo: 'p_bear' }),
      card('p_splitter', 'Bonesplitter', 'Artifact — Equipment', { owner: 'player', rulesText: BONESPLITTER, manaCost: '{1}', attachedTo: 'p_elf' })
    ],
    aiBattlefield: [anthem('a_anthem', 'ai'), bear('a_bear', 'ai'), elf('a_elf', 'ai')],
    playerGraveyard: [bear('p_g1', 'player'), spellCard('p_g2', 'Windfall', WINDFALL)],
    aiGraveyard: [bear('a_g1', 'ai'), bear('a_g2', 'ai'), spellCard('a_g3', 'Swords to Plowshares', SWORDS)]
  });
};
