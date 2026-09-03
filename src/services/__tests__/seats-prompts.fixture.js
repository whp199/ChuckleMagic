// The boards seats-prompts.test.js renders (the four-seat series, step 3C).
//
// The two-seat board below is the one whose prompts were CAPTURED BEFORE
// gemini.js learned about a third seat (`__snapshots__/seats-prompts.*.txt`,
// written from the unmodified builders) and must render byte-identically
// after: the actor prompt in the AI's own main phase and on the player's
// turn, the enactor prompt for a targeted spell, a search spell and a modal
// cast, the judge prompt, and the chat prompt. Every oracle string is real
// Scryfall text.

const JACE = "+2: Look at the top card of target player's library. You may put that card on the bottom of that player's library.\n0: Draw three cards, then put two cards from your hand on top of your library in any order.\n−1: Return target creature to its owner's hand.\n−12: Exile all cards from target player's library, then that player shuffles their hand into their library.";
const CHANDRA = "+1: Exile the top card of your library. You may cast that card. If you don't, Chandra, Torch of Defiance deals 2 damage to each opponent.\n+1: Add {R}{R}.\n−3: Chandra, Torch of Defiance deals 4 damage to target creature.\n−7: You get an emblem with \"Whenever you cast a spell, this emblem deals 5 damage to any target.\"";
const CULTIVATE = 'Search your library for up to two basic land cards, reveal those cards, put one onto the battlefield tapped and the other into your hand, then shuffle.';
const RHYS = "{2}{G/W}, {T}: Create a 1/1 green and white Elf Warrior creature token.\n{4}{G/W}{G/W}, {T}: For each creature token you control, create a token that's a copy of that creature.";
const RIP_APART = 'Choose one —\n• Rip Apart deals 3 damage to target creature or planeswalker.\n• Destroy target artifact or enchantment.';

export const emptyPool = () => ({ W: 0, U: 0, B: 0, R: 0, G: 0, C: 0 });

export const card = (instanceId, owner, name, typeLine, over = {}) => ({
  instanceId, owner, name, typeLine, rulesText: '', manaCost: '', cmc: 0, counters: {},
  tapped: false, summoningSickness: false, ...over
});

export const island = (id, owner, tapped = false) =>
  card(id, owner, 'Island', 'Basic Land — Island', { rulesText: '({T}: Add {U}.)', tapped });
export const forest = (id, owner, tapped = false) =>
  card(id, owner, 'Forest', 'Basic Land — Forest', { rulesText: '({T}: Add {G}.)', tapped });
export const plains = (id, owner, tapped = false) =>
  card(id, owner, 'Plains', 'Basic Land — Plains', { rulesText: '({T}: Add {W}.)', tapped });
export const swamp = (id, owner, tapped = false) =>
  card(id, owner, 'Swamp', 'Basic Land — Swamp', { rulesText: '({T}: Add {B}.)', tapped });
export const bears = (id, owner, over = {}) =>
  card(id, owner, 'Grizzly Bears', 'Creature — Bear', { manaCost: '{1}{G}', cmc: 2, power: '2', toughness: '2', ...over });
export const elves = (id, owner, over = {}) =>
  card(id, owner, 'Llanowar Elves', 'Creature — Elf Druid', { manaCost: '{G}', cmc: 1, power: '1', toughness: '1', rulesText: '{T}: Add {G}.', ...over });
export const serra = (id, owner, over = {}) =>
  card(id, owner, 'Serra Angel', 'Creature — Angel', { manaCost: '{3}{W}{W}', cmc: 5, power: '4', toughness: '4', rulesText: 'Flying, vigilance', ...over });
export const knight = (id, owner, over = {}) =>
  card(id, owner, 'Silverback Knight', 'Creature — Knight', { manaCost: '{2}{W}', cmc: 3, power: '3', toughness: '3', ...over });
export const anthem = (id, owner) =>
  card(id, owner, 'Glorious Anthem', 'Enchantment', { manaCost: '{1}{W}{W}', cmc: 3, rulesText: 'Creatures you control get +1/+1.' });
export const jaceWalker = (id, owner, loyalty) =>
  card(id, owner, 'Jace, the Mind Sculptor', 'Legendary Planeswalker — Jace',
    { manaCost: '{2}{U}{U}', cmc: 4, loyalty: '3', counters: { loyalty }, rulesText: JACE });
export const chandraWalker = (id, owner, loyalty) =>
  card(id, owner, 'Chandra, Torch of Defiance', 'Legendary Planeswalker — Chandra',
    { manaCost: '{2}{R}{R}', cmc: 4, loyalty: '4', counters: { loyalty }, rulesText: CHANDRA });
export const counterspell = (id, owner) =>
  card(id, owner, 'Counterspell', 'Instant', { manaCost: '{U}{U}', cmc: 2, rulesText: 'Counter target spell.' });
export const cultivate = (id, owner) =>
  card(id, owner, 'Cultivate', 'Sorcery', { manaCost: '{2}{G}', cmc: 3, rulesText: CULTIVATE });
export const bolt = (id, owner) =>
  card(id, owner, 'Lightning Bolt', 'Instant', { manaCost: '{R}', cmc: 1, rulesText: 'Lightning Bolt deals 3 damage to any target.' });
export const murder = (id, owner) =>
  card(id, owner, 'Murder', 'Instant', { manaCost: '{1}{B}{B}', cmc: 3, rulesText: 'Destroy target creature.' });
export const ripApart = (id, owner) =>
  card(id, owner, 'Rip Apart', 'Sorcery', { manaCost: '{R}{W}', cmc: 2, rulesText: RIP_APART });
export const bonesplitter = (id, owner, over = {}) =>
  card(id, owner, 'Bonesplitter', 'Artifact — Equipment', { manaCost: '{1}', cmc: 1, rulesText: 'Equipped creature gets +2/+0.\nEquip {1}', ...over });
export const rhys = (id, owner) =>
  card(id, owner, 'Rhys the Redeemed', 'Legendary Creature — Elf Warrior',
    { manaCost: '{G/W}', cmc: 1, power: '1', toughness: '1', rulesText: RHYS, isCommander: true });

/** Every per-seat key `initializeGame` writes, empty, for one seat. */
export const emptySeat = (seat) => ({
  [`${seat}Library`]: [], [`${seat}Hand`]: [], [`${seat}Battlefield`]: [],
  [`${seat}Graveyard`]: [], [`${seat}Exile`]: [],
  [`${seat}CommandZone`]: { commander: null, taxCount: 0, inZone: false },
  [`${seat}Life`]: 40, [`${seat}ManaPool`]: emptyPool(),
  [`${seat}DeckedOut`]: false, [`${seat}MulliganCount`]: 0, [`${seat}MulliganState`]: 'kept'
});

/**
 * The two-seat board (no `turnOrder`, no `seats` — exactly what a 0.8.x game
 * writes): the AI in its first main phase holding a creature and a counter,
 * a lord's anthem and a countered creature on its board, the player's spell
 * on the stack, a walker and an equipped angel across the table, and a card
 * in the player's exile the AI may cast for free.
 */
export const twoSeatState = (over = {}) => ({
  ...emptySeat('player'), ...emptySeat('ai'),
  playerLibrary: [island('player_lib1', 'player'), forest('player_lib2', 'player'), bears('player_lib3', 'player')],
  aiLibrary: [swamp('ai_lib1', 'ai')],
  playerHand: [bolt('player_h1', 'player')],
  aiHand: [bears('ai_h1', 'ai'), counterspell('ai_h2', 'ai')],
  playerBattlefield: [
    plains('player_l1', 'player'), plains('player_l2', 'player', true),
    serra('player_serra', 'player'),
    jaceWalker('player_jace', 'player', 3),
    bonesplitter('player_split', 'player', { attachedTo: 'player_serra', attachedToName: 'Serra Angel' })
  ],
  aiBattlefield: [
    island('ai_l1', 'ai'), island('ai_l2', 'ai', true), forest('ai_l3', 'ai'),
    elves('ai_elf', 'ai'), bears('ai_bear', 'ai', { counters: { '+1/+1': 1 } }), anthem('ai_anthem', 'ai')
  ],
  playerGraveyard: [cultivate('player_g1', 'player')],
  aiGraveyard: [murder('ai_g1', 'ai')],
  playerExile: [bears('player_x1', 'player', { castPermission: { by: 'ai', free: true } })],
  aiExile: [bolt('ai_x1', 'ai')],
  playerCommandZone: { commander: chandraWalker('player_cmd_1', 'player', 4), taxCount: 0, inZone: true },
  aiCommandZone: { commander: rhys('ai_cmd_1', 'ai'), taxCount: 1, inZone: true },
  playerLife: 31, aiLife: 40,
  aiManaPool: { ...emptyPool(), G: 1 },
  stack: [{ instanceId: 'stack_1', controller: 'player', card: cultivate('player_s1', 'player') }],
  logHistory: ['Turn 4: AI', 'AI plays "Island".', 'PLAYER casts "Cultivate".'],
  currentPhase: 'main1', activePlayer: 'ai', priorityPlayer: 'ai', passedInSuccession: 0,
  turnNumber: 4, hasPlayedLandThisTurn: false, landsPlayedThisTurn: 0,
  spellsCastThisTurn: { player: { all: 1, noncreature: 1 }, ai: { all: 0, noncreature: 0 } },
  lifeLostThisTurn: { player: 0, ai: 0 }, damageToPlayersThisTurn: { player: 0, ai: 0 },
  commanderDamage: { player: {}, ai: {} },
  ...over
});

const MULDROTHA = 'During each of your turns, you may play a land and cast a permanent spell of each permanent type from your graveyard. (If a card has multiple permanent types, choose one as you play it.)';
export const muldrotha = (id, owner) =>
  card(id, owner, 'Muldrotha, the Gravetide', 'Legendary Creature — Elemental Avatar',
    { manaCost: '{3}{B}{G}{U}', cmc: 6, power: '6', toughness: '6', rulesText: MULDROTHA, isCommander: true });

const gone = (seat, eliminated) =>
  (eliminated.includes(seat) ? { eliminated: { reason: 'life', turn: 9, sweep: 1, by: null } } : {});

/**
 * A four-seat table — `player` (human), `ai` (Jace), `ai2` (Liliana), `ai3`
 * (Chandra) in turn order — as `initializeGameFromSeats` writes it; `over`
 * lays boards on it and `eliminated` names the seats that have left.
 */
export const fourSeatState = (over = {}, { eliminated = [] } = {}) => ({
  ...emptySeat('player'), ...emptySeat('ai'), ...emptySeat('ai2'), ...emptySeat('ai3'),
  turnOrder: ['player', 'ai', 'ai2', 'ai3'],
  seats: {
    player: { kind: 'human', personaId: null },
    ai: { kind: 'ai', personaId: 'jace' },
    ai2: { kind: 'ai', personaId: 'liliana', ...gone('ai2', eliminated) },
    ai3: { kind: 'ai', personaId: 'chandra', ...gone('ai3', eliminated) }
  },
  opponentId: 'jace',
  stack: [], logHistory: ['Turn 5: AI', 'AI plays "Island".'],
  activePlayer: 'ai', priorityPlayer: 'ai', passedInSuccession: 0,
  currentPhase: 'main1', turnNumber: 5, hasPlayedLandThisTurn: false, landsPlayedThisTurn: 0,
  spellsCastThisTurn: {
    player: { all: 0, noncreature: 0 }, ai: { all: 0, noncreature: 0 },
    ai2: { all: 0, noncreature: 0 }, ai3: { all: 0, noncreature: 0 }
  },
  lifeLostThisTurn: { player: 0, ai: 0, ai2: 0, ai3: 0 },
  damageToPlayersThisTurn: { player: 0, ai: 0, ai2: 0, ai3: 0 },
  commanderDamage: { player: {}, ai: {}, ai2: {}, ai3: {} },
  ...over
});

/**
 * The pod the prompt tests render, seen from Jace's chair: the human at 31
 * with an angel, Liliana at 18 holding four cards, seven commander damage
 * from Jace and a free card of Jace's in her exile, Chandra with her walker.
 */
export const podState = (over = {}, opts = {}) => fourSeatState({
  aiHand: [bears('ai_h1', 'ai'), counterspell('ai_h2', 'ai')],
  aiBattlefield: [island('ai_l1', 'ai'), forest('ai_l2', 'ai'), bears('ai_bear', 'ai')],
  aiCommandZone: { commander: rhys('ai_cmd_1', 'ai'), taxCount: 0, inZone: true },
  playerHand: [bolt('player_h1', 'player')], playerLife: 31,
  playerBattlefield: [plains('player_l1', 'player'), serra('player_serra', 'player')],
  playerCommandZone: { commander: muldrotha('player_cmd_1', 'player'), taxCount: 1, inZone: true },
  ai2Hand: [bears('ai2_h1', 'ai2'), bears('ai2_h2', 'ai2'), bears('ai2_h3', 'ai2'), bears('ai2_h4', 'ai2')], ai2Life: 18,
  ai2Battlefield: [swamp('ai2_l1', 'ai2'), knight('ai2_knight', 'ai2')],
  ai2Graveyard: [murder('ai2_g1', 'ai2')],
  ai2Exile: [bears('ai2_x1', 'ai2', { castPermission: { by: 'ai', free: true } })],
  ai2Library: [forest('ai2_lib1', 'ai2')],
  ai3Battlefield: [plains('ai3_l1', 'ai3'), chandraWalker('ai3_chandra', 'ai3', 4)],
  commanderDamage: { player: {}, ai: {}, ai2: { ai_cmd_1: 7 }, ai3: {} },
  ...over
}, opts);

/** The player's spell on the stack, the AI's Murder aimed at the angel, and the AI's modal Rip Apart. */
export const twoSeatStackItems = () => ({
  search: { instanceId: 'stack_1', controller: 'player', card: cultivate('player_s1', 'player') },
  targeted: { instanceId: 'stack_2', controller: 'ai', card: murder('ai_s2', 'ai'), targetCardId: 'player_serra' },
  modal: {
    instanceId: 'stack_3', controller: 'ai', card: ripApart('ai_s3', 'ai'),
    chosenModes: [1], modeTargets: [{ mode: 1, targetId: 'player_split' }]
  }
});
