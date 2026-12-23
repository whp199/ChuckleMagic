// A small, well-stocked table to try a card on (0.101).
//
// "Does the engine read this card?" cannot be answered on the live table
// alone: Swords to Plowshares with no creature in play, a wrath on an empty
// board and a counterspell with nothing to counter all resolve to nothing,
// and none of them is a card the engine cannot read. So the question is asked
// a second time here, where every ordinary thing a card can point at or count
// exists: both players have lands, creatures (one of every creature type),
// an artifact, a Vehicle, an enchantment, a planeswalker, tokens, counters, a graveyard,
// a hand, a library and spells on the stack.
//
// Nothing here is ever shown or played. The cards are made up, the seats are
// the two a plain duel has, and `player` is always the one trying the card.

import { CREATURE_TYPES } from './creatureTypeEffects';
import { turnOrdinal } from './phases';
import { DEFAULT_ORDER } from './seats';

const card = (seat, id, name, typeLine, more = {}) => ({
  instanceId: `trial_${seat}_${id}`, name, typeLine, rulesText: '', manaCost: '', cmc: 0, colors: [],
  tapped: false, enteredAt: 1, owner: seat, controller: seat, ...more
});
const creature = (seat, id, name, types, size, colors, more = {}) => card(seat, id, name, `Creature — ${types}`, {
  power: String(size), toughness: String(size), manaCost: `{${Math.max(size - 1, 0)}}{${colors[0] || 1}}`, cmc: size, colors,
  color: colors.join(''), counters: {}, ...more
});

// The practice table's own turn, as an entry this turn records it.
const THIS_TURN = turnOrdinal({ turnNumber: 5, activePlayer: 'player' });

const HOME = { player: [['Forest', 'G'], ['Plains', 'W']], ai: [['Swamp', 'B'], ['Mountain', 'R'], ['Island', 'U']] };

// Kept to about a dozen permanents a side: every one of them is paid for each
// time a board wipe is tried.
const battlefield = (seat, foe) => [
  ...HOME[seat].map(([name, colour], i) => card(seat, `land${i}`, name, `Basic Land — ${name}`, { rulesText: `({T}: Add {${colour}}.)`, tapped: i === 0 })),
  card(seat, 'wastes', 'Trial Ruins', 'Land — Plains Island Swamp Mountain Forest Desert Cave Gate Town Locus', { rulesText: '{T}: Add {C}.' }),
  creature(seat, 'bear', 'Trial Bear', 'Human Bear Warrior', 2, [HOME[seat][0][1]]),
  // Every creature type at once, so "each Goblin you control" finds one; and
  // a commander that came in this turn.
  card(seat, 'changeling', 'Trial Changeling', `Legendary Creature — ${CREATURE_TYPES.join(' ')}`, { rulesText: 'Changeling', keywords: ['Changeling'],
    power: '3', toughness: '3', manaCost: '{2}{W}', cmc: 3, colors: ['W'], color: 'W', counters: { '+1/+1': 2 }, isCommander: true, enteredTurn: THIS_TURN }),
  // Attackers with and without flying and a blocker, for a card that names one.
  creature(seat, 'giant', 'Trial Giant', 'Giant', 6, [HOME[seat][1][1]], { rulesText: 'Flying', keywords: ['Flying'], tapped: true, attacking: true, attackTarget: foe, damageMarked: 1 }),
  creature(seat, 'guard', 'Trial Guard', 'Human Soldier', 2, ['U'], { blocking: `trial_${foe}_giant` }),
  card(seat, 'token', 'Soldier', 'Token Creature — Soldier', { power: '1', toughness: '1', isToken: true, colors: ['W'], counters: {}, enteredTurn: 2 }),
  // Taken from the other side, for a card that gives creatures back.
  card(seat, 'golem', 'Trial Golem', 'Artifact Creature — Golem', { power: '3', toughness: '3', manaCost: '{3}', cmc: 3, counters: {}, attacking: true, attackTarget: foe, owner: foe }),
  card(seat, 'treasure', 'Treasure', 'Token Artifact — Treasure', { rulesText: '{T}, Sacrifice this token: Add one mana of any color.', isToken: true, enteredTurn: 2 }),
  card(seat, 'blade', 'Trial Blade', 'Artifact — Equipment', { manaCost: '{2}', cmc: 2, rulesText: 'Equip {1}', tapped: true }),
  card(seat, 'barge', 'Trial Barge', 'Artifact — Vehicle Spacecraft', { power: '3', toughness: '3', manaCost: '{3}', cmc: 3, rulesText: 'Crew 1', counters: { charge: 1 } }),
  card(seat, 'rite', 'Trial Rite', 'Enchantment', { manaCost: '{1}{W}', cmc: 2, colors: ['W'] }),
  card(seat, 'halo', 'Trial Halo', 'Enchantment — Aura', { manaCost: '{W}', cmc: 1, colors: ['W'], rulesText: 'Enchant creature', attachedTo: `trial_${seat}_bear` }),
  card(seat, 'walker', 'Trial Walker', 'Legendary Planeswalker — Jace', { manaCost: '{2}{U}{U}', cmc: 4, colors: ['U'], loyalty: 4, counters: { loyalty: 4 } })
];

const stocked = (seat, where) => [
  creature(seat, `${where}Creature`, 'Trial Ogre', 'Ogre Zombie Dragon', 3, ['B']),
  creature(seat, `${where}Creature2`, 'Trial Shifter', CREATURE_TYPES.join(' '), 1, ['G']),
  card(seat, `${where}Instant`, 'Trial Trick', 'Instant', { manaCost: '{U}', cmc: 1, colors: ['U'], rulesText: 'Draw a card.' }),
  card(seat, `${where}Sorcery`, 'Trial Lesson', 'Sorcery — Lesson Arcane', { manaCost: '{1}{R}', cmc: 2, colors: ['R'], rulesText: 'Draw a card.' }),
  card(seat, `${where}Land`, 'Forest', 'Basic Land — Forest', { rulesText: '({T}: Add {G}.)' }),
  card(seat, `${where}Artifact`, 'Trial Trinket', 'Artifact — Equipment', { manaCost: '{1}', cmc: 1 }),
  card(seat, `${where}Enchantment`, 'Trial Oath', 'Enchantment — Aura', { manaCost: '{1}{G}', cmc: 2, colors: ['G'], rulesText: 'Enchant creature' }),
  card(seat, `${where}Walker`, 'Trial Traveller', 'Planeswalker — Chandra', { manaCost: '{3}{R}', cmc: 4, colors: ['R'], loyalty: 3 })
];

// A card in a graveyard is a new object there, and a spell aimed at it says which.
const pile = (seat, where) => stocked(seat, where).map(c => where === 'graveyard' ? { ...c, graveyardObjectId: `${c.instanceId}:object` } : c);

const onStack = (id, spell, more = {}) => ({ instanceId: `trial_stack_${id}`, card: spell, controller: 'ai', targetCardId: null, countered: false, manaSpent: 2, ...more });

const seatZones = (seat, foe) => ({
  // Not a starting total, so "life total becomes 20" changes it.
  [`${seat}Life`]: 27,
  [`${seat}Hand`]: pile(seat, 'hand'),
  [`${seat}Battlefield`]: battlefield(seat, foe),
  [`${seat}Graveyard`]: pile(seat, 'graveyard'),
  [`${seat}Exile`]: pile(seat, 'exile').slice(0, 2),
  [`${seat}Library`]: [...pile(seat, 'library'), ...pile(seat, 'deep').map(c => ({ ...c, name: `${c.name} the Second` }))],
  [`${seat}CommandZone`]: { commander: card(seat, 'commander', 'Trial Commander', 'Legendary Creature — Human Soldier', { power: '4', toughness: '4', manaCost: '{2}{G}{W}', cmc: 4, colors: ['G', 'W'] }), inZone: true, castCount: 0 },
  [`${seat}ManaPool`]: { W: 0, U: 0, B: 0, R: 0, G: 0, C: 0 }
});

let board = null;
/** The table itself: built once, never changed (the resolver copies what it changes). */
export const practiceBoard = () => {
  board ||= Object.freeze({
    ...seatZones('player', 'ai'), ...seatZones('ai', 'player'),
    activePlayer: 'player', priorityPlayer: 'player', currentPhase: 'main1', turnNumber: 5, passedInSuccession: 0,
    stack: [
      onStack('creature', creature('ai', 'castCreature', 'Trial Ogre Mage', 'Ogre Wizard', 3, ['R'])),
      onStack('sorcery', card('ai', 'castSorcery', 'Trial Lesson', 'Sorcery', { manaCost: '{X}{R}', xValue: 1, cmc: 2, colors: ['R'], rulesText: 'Draw a card.' })),
      onStack('instant', card('ai', 'castInstant', 'Trial Trick', 'Instant', { manaCost: '{U}', cmc: 1, colors: ['U'], rulesText: 'Target creature gets +1/+1 until end of turn.' }), { targetCardId: 'trial_player_bear' }),
      onStack('ownAbility', { name: 'Trial Bear Ability', typeLine: 'Triggered Ability', isTrigger: true, rulesText: 'When this creature enters, draw a card.',
        originalCard: { ...creature('player', 'abilitySource', 'Trial Bear', 'Bear', 2, ['G']), typeLine: 'Artifact Enchantment Creature — Bear' } }, { controller: 'player', isTrigger: true }),
      onStack('ownCreature', creature('player', 'castCreature', 'Trial Bear Mage', 'Bear Wizard', 3, ['G']), { controller: 'player' }),
      onStack('ownInstant', card('player', 'castInstant', 'Trial Answer', 'Instant', { manaCost: '{U}', cmc: 1, colors: ['U'], rulesText: 'Draw a card.' }), { controller: 'player' })
    ],
    // What a turn has seen so far, for a card that counts it.
    permanentLeftThisTurn: { player: true, ai: true },
    lifeLostThisTurn: { player: 3, ai: 3 },
    graveyardArrivalsThisTurn: { turn: THIS_TURN, ids: DEFAULT_ORDER.flatMap(seat => pile(seat, 'graveyard').map(c => c.instanceId)) },
    spellsCastThisTurn: { player: { all: 2, noncreature: 1 }, ai: { all: 1, noncreature: 1 } },
    logHistory: []
  });
  return board;
};
