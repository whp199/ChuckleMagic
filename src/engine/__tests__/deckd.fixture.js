// Deck D fixtures — Archfiend of Despair and Piru, the Volatile, with the
// boards their tests read. Every oracle string below is real Scryfall text.

export const ARCHFIEND_TEXT =
  "Flying\nYour opponents can't gain life.\nAt the beginning of each end step, each opponent loses life equal to the life that player lost this turn. (Damage causes loss of life.)";
export const PIRU_TEXT =
  'Flying, lifelink\nAt the beginning of your upkeep, sacrifice Piru unless you pay {R}{W}{B}.\nWhen Piru dies, it deals 7 damage to each nonlegendary creature.';
export const EREBOS_TEXT =
  "Indestructible\nAs long as your devotion to black is less than five, Erebos isn't a creature.\nYour opponents can't gain life.\n{1}{B}, Pay 2 life: Draw a card.";
export const TORMENT_TEXT = "Players can't gain life.\nDamage can't be prevented.";
export const NIGHTHAWK_TEXT = 'Flying\nDeathtouch\nLifelink';

export const SEATS = ['player', 'ai', 'ai2', 'ai3'];

export const perm = (owner, id, name, typeLine, over = {}) => ({
  instanceId: `${owner}_${id}`, owner, name, typeLine, rulesText: '', keywords: [],
  counters: {}, tapped: false, summoningSickness: false, ...over
});
export const archfiend = (owner, over = {}) =>
  perm(owner, 'archfiend', 'Archfiend of Despair', 'Creature — Demon',
    { rulesText: ARCHFIEND_TEXT, keywords: ['Flying'], manaCost: '{6}{B}{B}', power: '6', toughness: '6', ...over });
export const piru = (owner, over = {}) =>
  perm(owner, 'piru', 'Piru, the Volatile', 'Legendary Creature — Elder Dragon',
    { rulesText: PIRU_TEXT, keywords: ['Flying', 'Lifelink'], manaCost: '{2}{R}{R}{W}{W}{B}{B}', power: '7', toughness: '7', ...over });
export const erebos = (owner, over = {}) =>
  perm(owner, 'erebos', 'Erebos, God of the Dead', 'Legendary Enchantment Creature — God',
    { rulesText: EREBOS_TEXT, keywords: ['Indestructible'], manaCost: '{3}{B}', power: '5', toughness: '7', ...over });
export const torment = (owner, over = {}) =>
  perm(owner, 'torment', 'Everlasting Torment', 'Enchantment', { rulesText: TORMENT_TEXT, manaCost: '{2}{B/R}', ...over });
export const nighthawk = (owner, id = 'nighthawk', over = {}) =>
  perm(owner, id, 'Vampire Nighthawk', 'Creature — Vampire Shaman',
    { rulesText: NIGHTHAWK_TEXT, keywords: ['Flying', 'Deathtouch', 'Lifelink'], manaCost: '{1}{B}{B}', power: '2', toughness: '3', ...over });
export const bear = (owner, id = 'bear', over = {}) =>
  perm(owner, id, `Bear ${id}`, 'Creature — Bear', { manaCost: '{1}{G}', power: '2', toughness: '2', ...over });
export const legend = (owner, id = 'legend', over = {}) =>
  perm(owner, id, `Legend ${id}`, 'Legendary Creature — Human Knight', { manaCost: '{1}{W}', power: '3', toughness: '3', ...over });
export const basic = (owner, id, name, colour) =>
  perm(owner, id, name, `Basic Land — ${name}`, { rulesText: `({T}: Add {${colour}}.)` });

const emptyPool = () => ({ W: 0, U: 0, B: 0, R: 0, G: 0, C: 0 });

/** A four-seat table, every seat live and AI-played (the practice pod), on ai2's main phase. */
export const fourSeatState = (over = {}) => {
  const s = {
    turnOrder: SEATS,
    seats: {
      player: { kind: 'ai', personaId: 'chandra' },
      ai: { kind: 'ai', personaId: 'jace' },
      ai2: { kind: 'ai', personaId: 'liliana' },
      ai3: { kind: 'ai', personaId: 'nissa' }
    },
    commanderDamage: { player: {}, ai: {}, ai2: {}, ai3: {} },
    lifeLostThisTurn: { player: 0, ai: 0, ai2: 0, ai3: 0 },
    lifeGainedThisTurn: { player: 0, ai: 0, ai2: 0, ai3: 0 },
    damageToPlayersThisTurn: { player: 0, ai: 0, ai2: 0, ai3: 0 },
    stack: [], logHistory: [], turnNumber: 5, activePlayer: 'ai2', priorityPlayer: 'ai2',
    currentPhase: 'main1', passedInSuccession: 0
  };
  SEATS.forEach(seat => {
    s[`${seat}Battlefield`] = []; s[`${seat}Graveyard`] = []; s[`${seat}Hand`] = []; s[`${seat}Exile`] = [];
    s[`${seat}Library`] = []; s[`${seat}Life`] = 40; s[`${seat}ManaPool`] = emptyPool();
    s[`${seat}CommandZone`] = { commander: null, taxCount: 0, inZone: false };
    s[`${seat}MulliganState`] = 'kept';
  });
  return { ...s, ...over };
};

/** The two-seat state the same fixtures make: no turnOrder, no extra keys, a human in the chair. */
export const twoSeatState = (over = {}) => {
  const s = fourSeatState();
  ['ai2', 'ai3'].forEach(seat => Object.keys(s).filter(k => k.startsWith(seat)).forEach(k => delete s[k]));
  delete s.turnOrder;
  s.seats = { player: { kind: 'human', personaId: null }, ai: { kind: 'ai', personaId: 'jace' } };
  s.commanderDamage = { player: {}, ai: {} };
  s.lifeLostThisTurn = { player: 0, ai: 0 };
  s.lifeGainedThisTurn = { player: 0, ai: 0 };
  s.damageToPlayersThisTurn = { player: 0, ai: 0 };
  s.activePlayer = 'ai'; s.priorityPlayer = 'ai';
  return { ...s, ...over };
};

export const human = (s, seat) => ({ ...s, seats: { ...s.seats, [seat]: { kind: 'human', personaId: null } } });
export const eliminated = (state, seat, reason = 'life') => ({
  ...state, seats: { ...state.seats, [seat]: { ...state.seats[seat], eliminated: { reason, turn: 4, sweep: 1, by: null } } }
});
export const lifeOf = (s) => Object.fromEntries(Object.keys(s).filter(k => /^(player|ai\d*)Life$/.test(k)).map(k => [k.replace(/Life$/, ''), s[k]]));
export const top = (s) => s.stack[s.stack.length - 1];
