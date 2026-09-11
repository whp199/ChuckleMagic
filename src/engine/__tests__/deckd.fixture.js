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

// ---- EDHREC batch: statics subject vocabulary, power-threshold wipes, edicts — real Scryfall text ----
export const ELESH_NORN_TEXT = 'Vigilance\nOther creatures you control get +2/+2.\nCreatures your opponents control get -2/-2.';
export const FORSAKEN_MONUMENT_TEXT = 'Colorless creatures you control get +2/+2.\nWhenever you tap a permanent for {C}, add an additional {C}.\nWhenever you cast a colorless spell, you gain 2 life.';
export const FLOWERING_TEXT = 'Legendary creatures you control get +2/+1 and have ward {1}.\nNonlegendary creatures you control get +1/+1.';
export const FROSTFANG_TEXT = 'Attacking creatures you control have deathtouch.\nWhenever a creature you control deals combat damage to a player, draw a card.';
export const VANQUISHERS_BANNER_TEXT = 'As this artifact enters, choose a creature type.\nCreatures you control of the chosen type get +1/+1.\nWhenever you cast a creature spell of the chosen type, draw a card.';
export const CAGED_SUN_TEXT = "As this artifact enters, choose a color.\nCreatures you control of the chosen color get +1/+1.\nWhenever a land's ability causes you to add one or more mana of the chosen color, add an additional one mana of that color.";
export const HERALDIC_BANNER_TEXT = 'As this artifact enters, choose a color.\nCreatures you control of the chosen color get +1/+0.\n{T}: Add one mana of the chosen color.';
export const DUSK_TEXT = 'Destroy all creatures with power 3 or greater.';
export const ELSPETH_TEXT = '+1: Create three 1/1 white Soldier creature tokens.\n−3: Destroy all creatures with power 4 or greater.\n−7: You get an emblem with "Creatures you control get +2/+2 and have flying."';
export const BLASPHEMOUS_EDICT_TEXT = "You may pay {B} rather than pay this spell's mana cost if there are thirteen or more creatures on the battlefield.\nEach player sacrifices thirteen creatures of their choice.";
export const ACCURSED_MARAUDER_TEXT = 'When this creature enters, each player sacrifices a nontoken creature of their choice.';
export const LILIANA_DREADHORDE_TEXT = 'Whenever a creature you control dies, draw a card.\n+1: Create a 2/2 black Zombie creature token.\n−4: Each player sacrifices two creatures of their choice.\n−9: Each opponent chooses a permanent they control of each permanent type and sacrifices the rest.';
export const MASSACRE_WURM_TEXT = 'When this creature enters, creatures your opponents control get -2/-2 until end of turn.\nWhenever a creature an opponent controls dies, that player loses 2 life.';
export const eleshNorn = (owner, over = {}) => perm(owner, 'norn', 'Elesh Norn, Grand Cenobite', 'Legendary Creature — Phyrexian Praetor', { rulesText: ELESH_NORN_TEXT, keywords: ['Vigilance'], manaCost: '{5}{W}{W}', cmc: 7, power: '4', toughness: '7', ...over });
export const forsakenMonument = (owner, over = {}) => perm(owner, 'monument', 'Forsaken Monument', 'Legendary Artifact', { rulesText: FORSAKEN_MONUMENT_TEXT, manaCost: '{5}', cmc: 5, ...over });
export const flowering = (owner, over = {}) => perm(owner, 'flowering', 'Flowering of the White Tree', 'Legendary Enchantment', { rulesText: FLOWERING_TEXT, manaCost: '{W}{W}', cmc: 2, ...over });
export const frostfang = (owner, over = {}) => perm(owner, 'frostfang', 'Ohran Frostfang', 'Snow Creature — Snake', { rulesText: FROSTFANG_TEXT, manaCost: '{3}{G}{G}', cmc: 5, power: '2', toughness: '6', ...over });
export const vanquishersBanner = (owner, over = {}) => perm(owner, 'vbanner', "Vanquisher's Banner", 'Artifact', { rulesText: VANQUISHERS_BANNER_TEXT, manaCost: '{5}', cmc: 5, ...over });
export const cagedSun = (owner, over = {}) => perm(owner, 'cagedsun', 'Caged Sun', 'Artifact', { rulesText: CAGED_SUN_TEXT, manaCost: '{6}', cmc: 6, ...over });
export const heraldicBanner = (owner, over = {}) => perm(owner, 'hbanner', 'Heraldic Banner', 'Artifact', { rulesText: HERALDIC_BANNER_TEXT, manaCost: '{3}', cmc: 3, ...over });
export const dusk = (owner, over = {}) => perm(owner, 'dusk', 'Dusk // Dawn', 'Sorcery', { rulesText: DUSK_TEXT, manaCost: '{2}{W}{W}', cmc: 4, ...over });
export const elspeth = (owner, over = {}) => perm(owner, 'elspeth', "Elspeth, Sun's Champion", 'Legendary Planeswalker — Elspeth', { rulesText: ELSPETH_TEXT, manaCost: '{4}{W}{W}', cmc: 6, loyalty: 4, ...over });
export const blasphemousEdict = (owner, over = {}) => perm(owner, 'edict', 'Blasphemous Edict', 'Sorcery', { rulesText: BLASPHEMOUS_EDICT_TEXT, manaCost: '{3}{B}{B}', cmc: 5, ...over });
export const accursedMarauder = (owner, over = {}) => perm(owner, 'marauder', 'Accursed Marauder', 'Creature — Zombie Warrior', { rulesText: ACCURSED_MARAUDER_TEXT, manaCost: '{1}{B}', cmc: 2, power: '2', toughness: '1', ...over });
export const lilianaDreadhorde = (owner, over = {}) => perm(owner, 'lilianadg', 'Liliana, Dreadhorde General', 'Legendary Planeswalker — Liliana', { rulesText: LILIANA_DREADHORDE_TEXT, manaCost: '{4}{B}{B}', cmc: 6, loyalty: 6, ...over });
export const massacreWurm = (owner, over = {}) => perm(owner, 'wurm', 'Massacre Wurm', 'Creature — Phyrexian Wurm', { rulesText: MASSACRE_WURM_TEXT, manaCost: '{3}{B}{B}{B}', cmc: 6, power: '6', toughness: '5', ...over });
/** A creature with an explicit colour, power and toughness; `over` may add a type line, flags or a token mark. */
export const critter = (owner, id, name, colors, power, toughness, over = {}) =>
  perm(owner, id, name, 'Creature — Beast', { colors, manaCost: colors.length ? `{1}${colors.map(c => `{${c}}`).join('')}` : '{2}', cmc: 2, power: String(power), toughness: String(toughness), ...over });
export const triggerItem = (source, ability, controller, eventType = 'etb', over = {}) => ({
  instanceId: `stack_${source.instanceId}_trigger`,
  card: { name: `${source.name} Trigger`, typeLine: 'Triggered Ability', manaCost: '', cmc: 0, rulesText: ability.effectText || ability.raw,
    instanceId: `${source.instanceId}_trigger`, isTrigger: true, originalCard: source, ability },
  controller, isTrigger: true, targetCardId: null, countered: false,
  triggerContext: { eventType, subjectName: source.name, subjectController: controller, payload: null, subject: null }, ...over
});

// ---- EDHREC batch: Channel and the from-hand activations — real Scryfall text ----
export const BOSEIJU_TEXT = '{T}: Add {G}.\nChannel — {1}{G}, Discard this card: Destroy target artifact, enchantment, or nonbasic land an opponent controls. That player may search their library for a land card with a basic land type, put it onto the battlefield, then shuffle. This ability costs {1} less to activate for each legendary creature you control.';
export const OTAWARA_TEXT = "{T}: Add {U}.\nChannel — {3}{U}, Discard this card: Return target artifact, creature, enchantment, or planeswalker to its owner's hand. This ability costs {1} less to activate for each legendary creature you control.";
export const EIGANJO_TEXT = '{T}: Add {W}.\nChannel — {2}{W}, Discard this card: It deals 4 damage to target attacking or blocking creature. This ability costs {1} less to activate for each legendary creature you control.';
export const SOKENZAN_TEXT = '{T}: Add {R}.\nChannel — {3}{R}, Discard this card: Create two 1/1 colorless Spirit creature tokens. They gain haste until end of turn. This ability costs {1} less to activate for each legendary creature you control.';
export const TAKENUMA_TEXT = '{T}: Add {B}.\nChannel — {3}{B}, Discard this card: Mill three cards, then return a creature or planeswalker card from your graveyard to your hand. This ability costs {1} less to activate for each legendary creature you control.';
export const SIMIAN_GUIDE_TEXT = 'Exile this card from your hand: Add {R}.';
export const TALON_GATES_TEXT = 'When this land enters, up to one target creature phases out.\n{T}: Add {C}.\n{1}, {T}: Add one mana of any color.\n{4}: Put this card from your hand onto the battlefield.';
export const boseiju = (owner, over = {}) => perm(owner, 'boseiju', 'Boseiju, Who Endures', 'Legendary Land', { rulesText: BOSEIJU_TEXT, manaCost: '', cmc: 0, ...over });
export const otawara = (owner, over = {}) => perm(owner, 'otawara', 'Otawara, Soaring City', 'Legendary Land', { rulesText: OTAWARA_TEXT, manaCost: '', cmc: 0, ...over });
export const eiganjo = (owner, over = {}) => perm(owner, 'eiganjo', 'Eiganjo, Seat of the Empire', 'Legendary Land', { rulesText: EIGANJO_TEXT, manaCost: '', cmc: 0, ...over });
export const sokenzan = (owner, over = {}) => perm(owner, 'sokenzan', 'Sokenzan, Crucible of Defiance', 'Legendary Land', { rulesText: SOKENZAN_TEXT, manaCost: '', cmc: 0, ...over });
export const takenuma = (owner, over = {}) => perm(owner, 'takenuma', 'Takenuma, Abandoned Mire', 'Legendary Land', { rulesText: TAKENUMA_TEXT, manaCost: '', cmc: 0, ...over });
export const simianGuide = (owner, over = {}) => perm(owner, 'simian', 'Simian Spirit Guide', 'Creature — Ape Spirit', { rulesText: SIMIAN_GUIDE_TEXT, manaCost: '{2}{R}', cmc: 3, power: '2', toughness: '2', ...over });
export const talonGates = (owner, over = {}) => perm(owner, 'talon', 'Talon Gates of Madara', 'Land — Gate', { rulesText: TALON_GATES_TEXT, manaCost: '', cmc: 0, ...over });
export const landCard = (owner, id, name, typeLine) => perm(owner, id, name, typeLine, { manaCost: '', cmc: 0 });

// ---- EDHREC batch: the change-the-target rung — real Scryfall text ----
export const DEFLECTING_SWAT_TEXT = 'If you control a commander, you may cast this spell without paying its mana cost.\nYou may choose new targets for target spell or ability.';
export const BOLT_BEND_TEXT = 'This spell costs {3} less to cast if you control a creature with power 4 or greater.\nChange the target of target spell or ability with a single target.';
export const REDIRECT_LIGHTNING_TEXT = 'As an additional cost to cast this spell, pay 5 life or pay {2}.\nChange the target of target spell or ability with a single target.';
export const IMPS_MISCHIEF_TEXT = "Change the target of target spell with a single target. You lose life equal to that spell's mana value.";
export const deflectingSwat = (owner, over = {}) => perm(owner, 'swat', 'Deflecting Swat', 'Instant', { rulesText: DEFLECTING_SWAT_TEXT, manaCost: '{2}{R}', cmc: 3, ...over });
export const boltBend = (owner, over = {}) => perm(owner, 'boltbend', 'Bolt Bend', 'Instant', { rulesText: BOLT_BEND_TEXT, manaCost: '{3}{R}', cmc: 4, ...over });
export const redirectLightning = (owner, over = {}) => perm(owner, 'redirectl', 'Redirect Lightning', 'Instant — Lesson', { rulesText: REDIRECT_LIGHTNING_TEXT, manaCost: '{R}', cmc: 1, ...over });
export const impsMischief = (owner, over = {}) => perm(owner, 'imps', "Imp's Mischief", 'Instant', { rulesText: IMPS_MISCHIEF_TEXT, manaCost: '{1}{B}', cmc: 2, ...over });
export const murder = (owner, over = {}) => perm(owner, 'murder', 'Murder', 'Instant', { rulesText: 'Destroy target creature.', manaCost: '{1}{B}{B}', cmc: 3, ...over });
export const giantGrowth = (owner, over = {}) => perm(owner, 'growth', 'Giant Growth', 'Instant', { rulesText: 'Target creature gets +3/+3 until end of turn.', manaCost: '{G}', cmc: 1, ...over });
export const wrath = (owner, over = {}) => perm(owner, 'wrath', 'Wrath of God', 'Sorcery', { rulesText: "Destroy all creatures. They can't be regenerated.", manaCost: '{2}{W}{W}', cmc: 4, ...over });

// ---- EDHREC batch: "can't be countered" statics — real Scryfall text ----
export const RHYTHM_TEXT = "Creature spells you control can't be countered.\nNontoken creatures you control have riot. (They enter with your choice of a +1/+1 counter or haste.)";
export const SQUELCHER_TEXT = "This spell can't be countered.\nWard—Pay 2 life.\nSpells you control can't be countered.\nOther creatures you control have \"Ward—Pay 2 life.\"";
export const CHIMIL_TEXT = "Spells you control can't be countered.\nAt the beginning of your end step, discover 5. (Exile cards from the top of your library until you exile a nonland card with mana value 5 or less. Cast it without paying its mana cost or put it into your hand. Put the rest on the bottom in a random order.)";
export const SPINNER_TEXT = "Creature and enchantment spells you control can't be countered.\n{3}{G}: Target land you control becomes an X/X Elemental creature with trample and haste until end of turn, where X is the number of enchantments you control. It's still a land.";
export const MISTRISE_TEXT = "This land enters tapped unless you control a Mountain or a Forest.\n{T}: Add {U}.\n{U}, {T}: The next spell you cast this turn can't be countered.";
export const rhythm = (owner, over = {}) => perm(owner, 'rhythm', 'Rhythm of the Wild', 'Enchantment', { rulesText: RHYTHM_TEXT, manaCost: '{1}{R}{G}', cmc: 3, ...over });
export const squelcher = (owner, over = {}) => perm(owner, 'squelcher', 'Hexing Squelcher', 'Creature — Goblin Sorcerer', { rulesText: SQUELCHER_TEXT, manaCost: '{1}{R}', cmc: 2, power: '2', toughness: '2', ...over });
export const chimil = (owner, over = {}) => perm(owner, 'chimil', 'Chimil, the Inner Sun', 'Legendary Artifact', { rulesText: CHIMIL_TEXT, manaCost: '{6}', cmc: 6, ...over });
export const spinner = (owner, over = {}) => perm(owner, 'spinner', 'Destiny Spinner', 'Enchantment Creature — Human', { rulesText: SPINNER_TEXT, manaCost: '{1}{G}', cmc: 2, power: '2', toughness: '3', ...over });
export const mistrise = (owner, over = {}) => perm(owner, 'mistrise', 'Mistrise Village', 'Land', { rulesText: MISTRISE_TEXT, manaCost: '', cmc: 0, ...over });
export const counterspell = (owner, over = {}) => perm(owner, 'counterspell', 'Counterspell', 'Instant', { rulesText: 'Counter target spell.', manaCost: '{U}{U}', cmc: 2, ...over });

// ---- EDHREC batch: counter-unless-pay taxes — real Scryfall text ----
export const SPELL_PIERCE_TEXT = 'Counter target noncreature spell unless its controller pays {2}.';
export const FLUSTERSTORM_TEXT = 'Counter target instant or sorcery spell unless its controller pays {1}.\nStorm (When you cast this spell, copy it for each spell cast before it this turn. You may choose new targets for the copies.)';
export const MENTAL_MISSTEP_TEXT = '({U/P} can be paid with either {U} or 2 life.)\nCounter target spell with mana value 1.';
export const FORCE_OF_NEGATION_TEXT = "If it's not your turn, you may exile a blue card from your hand rather than pay this spell's mana cost.\nCounter target noncreature spell. If that spell is countered this way, exile it instead of putting it into its owner's graveyard.";
export const MANA_LEAK_TEXT = 'Counter target spell unless its controller pays {3}.';
export const spellPierce = (owner, over = {}) => perm(owner, 'pierce', 'Spell Pierce', 'Instant', { rulesText: SPELL_PIERCE_TEXT, manaCost: '{U}', cmc: 1, ...over });
export const flusterstorm = (owner, over = {}) => perm(owner, 'fluster', 'Flusterstorm', 'Instant', { rulesText: FLUSTERSTORM_TEXT, manaCost: '{U}', cmc: 1, ...over });
export const mentalMisstep = (owner, over = {}) => perm(owner, 'misstep', 'Mental Misstep', 'Instant', { rulesText: MENTAL_MISSTEP_TEXT, manaCost: '{U/P}', cmc: 1, ...over });
export const forceOfNegation = (owner, over = {}) => perm(owner, 'fon', 'Force of Negation', 'Instant', { rulesText: FORCE_OF_NEGATION_TEXT, manaCost: '{1}{U}{U}', cmc: 3, ...over });
export const manaLeak = (owner, over = {}) => perm(owner, 'leak', 'Mana Leak', 'Instant', { rulesText: MANA_LEAK_TEXT, manaCost: '{1}{U}', cmc: 2, ...over });
export const islandLand = (owner, id) => perm(owner, id, 'Island', 'Basic Land — Island', { rulesText: '({T}: Add {U}.)', manaCost: '', cmc: 0 });
