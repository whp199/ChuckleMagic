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

// ---- batch 1: mill-then-return, counters-sized mill, the subtype wipe, Urborg ----
export const OUT_OF_THE_TOMBS_TEXT =
  "At the beginning of your upkeep, put two eon counters on this enchantment, then mill cards equal to the number of eon counters on it.\nIf you would draw a card while your library has no cards in it, instead return a creature card from your graveyard to the battlefield. If you can't, you lose the game.";
export const INCARNATION_TEXT =
  'Demonstrate (When you cast this spell, you may copy it. If you do, choose an opponent to also copy it.)\nMill five cards, then return a creature card from your graveyard to the battlefield.';
export const TOMB_FORTRESS_TEXT =
  'This land enters tapped.\n{T}: Add {B}.\n{2}{B}{B}{B}, {T}, Exile this land: Mill four cards, then return a creature card from your graveyard to the battlefield. Activate only as a sorcery.';
export const LILIANA_TEXT =
  "+1: Create a 2/2 black Zombie creature token. Mill two cards.\n−3: Return target creature card from your graveyard to the battlefield. That creature is a black Zombie in addition to its other colors and types.\n−7: Destroy all non-Zombie creatures.";
export const URBORG_TEXT = 'Each land is a Swamp in addition to its other land types.';
export const DOUBLING_SEASON_TEXT =
  'If an effect would create one or more tokens under your control, it creates twice that many of those tokens instead.\n' +
  'If an effect would put one or more counters on a permanent you control, it puts twice that many of those counters on that permanent instead.';

export const outOfTheTombs = (owner, over = {}) =>
  perm(owner, 'tombs', 'Out of the Tombs', 'Enchantment', { rulesText: OUT_OF_THE_TOMBS_TEXT, manaCost: '{2}{B}', cmc: 3, ...over });
export const incarnation = (owner, over = {}) =>
  perm(owner, 'incarnation', 'Incarnation Technique', 'Sorcery', { rulesText: INCARNATION_TEXT, manaCost: '{4}{B}', cmc: 5, ...over });
export const tombFortress = (owner, over = {}) =>
  perm(owner, 'fortress', 'Tomb Fortress', 'Land', { rulesText: TOMB_FORTRESS_TEXT, ...over });
export const liliana = (owner, over = {}) =>
  perm(owner, 'liliana', "Liliana, Death's Majesty", 'Legendary Planeswalker — Liliana', { rulesText: LILIANA_TEXT, manaCost: '{3}{B}{B}', cmc: 5, counters: { loyalty: 7 }, ...over });
export const urborg = (owner, over = {}) =>
  perm(owner, 'urborg', 'Urborg, Tomb of Yawgmoth', 'Legendary Land', { rulesText: URBORG_TEXT, ...over });
export const doublingSeason = (owner, over = {}) =>
  perm(owner, 'season', 'Doubling Season', 'Enchantment', { rulesText: DOUBLING_SEASON_TEXT, manaCost: '{4}{G}', cmc: 5, ...over });
export const zombie = (owner, id = 'zombie', over = {}) =>
  perm(owner, id, `Zombie ${id}`, 'Creature — Zombie', { manaCost: '{1}{B}', cmc: 2, power: '2', toughness: '2', ...over });
export const changeling = (owner, id = 'shape', over = {}) =>
  perm(owner, id, 'Mirror Entity', 'Creature — Shapeshifter', { rulesText: 'Changeling (This card is every creature type.)', keywords: ['Changeling'], manaCost: '{2}{W}', cmc: 3, power: '1', toughness: '1', ...over });
export const creatureCard = (owner, id, name, cmc, over = {}) =>
  perm(owner, id, name, 'Creature — Beast', { manaCost: `{${cmc}}`, cmc, power: String(cmc), toughness: String(cmc), ...over });
export const spellItem = (card, controller, over = {}) => ({ instanceId: `stack_${card.instanceId}`, card, controller, targetCardId: null, countered: false, ...over });
export const abilityItem = (source, ability, controller, over = {}) => ({
  instanceId: `stack_${source.instanceId}_${ability.id}`,
  card: { name: `${source.name} Ability`, typeLine: 'Activated Ability', manaCost: '', cmc: 0, rulesText: ability.effectText || ability.raw,
    instanceId: `${source.instanceId}_ability_${ability.id}`, isAbility: true, originalCard: source, ability },
  controller, costPaid: null, targetCardId: null, countered: false, isAbility: true, ...over
});

// ---- batch 2: draw replacements and life-gain doubling ----
export const PHIAL_TEXT = 'If you would draw a card while you have no cards in hand, draw two cards instead.\nIf you would gain life while you have 5 or less life, you gain twice that much life instead.\n{T}: Add one mana of any color.';
export const LAB_MAN_TEXT = 'If you would draw a card while your library has no cards in it, you win the game instead.';
export const FAITHMENDER_TEXT = 'Lifelink\nIf you would gain life, you gain twice that much life instead.';
export const phial = (owner, over = {}) => perm(owner, 'phial', 'Phial of Galadriel', 'Legendary Artifact', { rulesText: PHIAL_TEXT, manaCost: '{3}', cmc: 3, ...over });
export const labMan = (owner, over = {}) => perm(owner, 'labman', 'Laboratory Maniac', 'Creature — Human Wizard', { rulesText: LAB_MAN_TEXT, manaCost: '{2}{U}', cmc: 3, power: '2', toughness: '2', ...over });
export const faithmender = (owner, over = {}) => perm(owner, 'faithmender', 'Rhox Faithmender', 'Creature — Rhino Monk', { rulesText: FAITHMENDER_TEXT, keywords: ['Lifelink'], manaCost: '{3}{W}', cmc: 4, power: '1', toughness: '5', ...over });
export const handCard = (owner, id) => perm(owner, id, `Hand ${id}`, 'Instant', { manaCost: '{U}', cmc: 1 });

// ---- batch 3: Flayer of the Hatebound ----
export const FLAYER_TEXT = "Undying (When this creature dies, if it had no +1/+1 counters on it, return it to the battlefield under its owner's control with a +1/+1 counter on it.)\nWhenever this creature or another creature enters from your graveyard, that creature deals damage equal to its power to any target.";
export const flayer = (owner, over = {}) => perm(owner, 'flayer', 'Flayer of the Hatebound', 'Creature — Devil', { rulesText: FLAYER_TEXT, keywords: ['Undying'], manaCost: '{5}{R}', cmc: 6, power: '4', toughness: '2', ...over });

// ---- batch 4: impending ----
export const BALEMURK_TEXT = "Impending 5—{1}{B} (If you cast this spell for its impending cost, it enters with five time counters and isn't a creature until the last is removed. At the beginning of your end step, remove a time counter from it.)\nWhenever this permanent enters or attacks, mill four cards, then you may return a non-Avatar creature card or a planeswalker card from your graveyard to your hand.";
export const MISTMOORS_TEXT = "Impending 4—{2}{W}{W} (If you cast this spell for its impending cost, it enters with four time counters and isn't a creature until the last is removed. At the beginning of your end step, remove a time counter from it.)\nWhenever this permanent enters or attacks, create two 2/1 white Insect creature tokens with flying.";
export const balemurk = (owner, over = {}) => perm(owner, 'balemurk', 'Overlord of the Balemurk', 'Enchantment Creature — Avatar Horror', { rulesText: BALEMURK_TEXT, keywords: ['Impending'], manaCost: '{3}{B}{B}', cmc: 5, power: '5', toughness: '5', ...over });
export const mistmoors = (owner, over = {}) => perm(owner, 'mistmoors', 'Overlord of the Mistmoors', 'Enchantment Creature — Avatar Horror', { rulesText: MISTMOORS_TEXT, keywords: ['Impending'], manaCost: '{5}{W}{W}', cmc: 7, power: '6', toughness: '6', ...over });

// ---- EDHREC batch: life and draw events ("that much", "they") — real Scryfall text ----
export const SANGUINE_TEXT = 'Whenever you gain life, target opponent loses that much life.';
export const VITO_TEXT = 'Whenever you gain life, target opponent loses that much life.\n{3}{B}{B}: Creatures you control gain lifelink until end of turn.';
export const EXQUISITE_TEXT = 'Whenever an opponent loses life, you gain that much life.';
export const CONQUEROR_TEXT = 'Flying, deathtouch\nWhenever an opponent loses life, you gain that much life. (Damage causes loss of life.)';
export const TENACITY_TEXT = "Whenever you gain life, target opponent loses that much life.\nWhen Enduring Tenacity dies, if it was a creature, return it to the battlefield under its owner's control. It's an enchantment. (It's not a creature.)";
export const SHEOLDRED_TEXT = 'Deathtouch\nWhenever you draw a card, you gain 2 life.\nWhenever an opponent draws a card, they lose 2 life.';
export const PRIDEMATE_TEXT = 'Whenever you gain life, put a +1/+1 counter on this creature.';
export const sanguineBond = (owner, over = {}) => perm(owner, 'sanguine', 'Sanguine Bond', 'Enchantment', { rulesText: SANGUINE_TEXT, manaCost: '{3}{B}{B}', cmc: 5, ...over });
export const vito = (owner, over = {}) => perm(owner, 'vito', 'Vito, Thorn of the Dusk Rose', 'Legendary Creature — Vampire Cleric', { rulesText: VITO_TEXT, manaCost: '{2}{B}', cmc: 3, power: '1', toughness: '3', ...over });
export const exquisiteBlood = (owner, over = {}) => perm(owner, 'exquisite', 'Exquisite Blood', 'Enchantment', { rulesText: EXQUISITE_TEXT, manaCost: '{4}{B}', cmc: 5, ...over });
export const conqueror = (owner, over = {}) => perm(owner, 'conqueror', 'Bloodthirsty Conqueror', 'Creature — Vampire Knight', { rulesText: CONQUEROR_TEXT, keywords: ['Flying', 'Deathtouch'], manaCost: '{3}{B}{B}', cmc: 5, power: '5', toughness: '5', ...over });
export const tenacity = (owner, over = {}) => perm(owner, 'tenacity', 'Enduring Tenacity', 'Enchantment Creature — Snake Glimmer', { rulesText: TENACITY_TEXT, manaCost: '{2}{B}{B}', cmc: 4, power: '4', toughness: '3', ...over });
export const sheoldred = (owner, over = {}) => perm(owner, 'sheoldred', 'Sheoldred, the Apocalypse', 'Legendary Creature — Phyrexian Praetor', { rulesText: SHEOLDRED_TEXT, keywords: ['Deathtouch'], manaCost: '{2}{B}{B}', cmc: 4, power: '4', toughness: '5', ...over });
export const pridemate = (owner, over = {}) => perm(owner, 'pridemate', "Ajani's Pridemate", 'Creature — Cat Soldier', { rulesText: PRIDEMATE_TEXT, manaCost: '{1}{W}', cmc: 2, power: '2', toughness: '2', ...over });
