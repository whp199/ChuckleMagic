// EDHREC cluster 555 — the dungeons (CR 309), as data. Four real cards of the
// type line 'Dungeon': the three of Adventures in the Forgotten Realms a
// player chooses among when they venture into the dungeon (CR 701.49a), and
// Undercity (Commander Legends: Battle for Baldur's Gate), entered ONLY by
// venturing into Undercity — the initiative's venture (CR 701.49d, 725.2).
//
// Each room is its printed name, its room ability's effect sentence and its
// exits (the "Leads to:" arrows, CR 309.4), and two notes for an engine
// seat's choice (engine/venture.js): `worth`, what the room's ability does
// for the player who enters it (3 a creature, counters on its own creature
// or life from its opponents; 2 a card, a land or a Treasure; 1 card
// selection, a point of life, or a hindrance to one opposing creature; 0 or
// less what costs every player, the venturer included), and `needs`, the
// creature its target asks for ('own' or 'foe'), without which it is worth
// nothing. A room ability is a triggered
// ability, "When you move your venture marker into this room, <effect>"
// (CR 309.4c): the compiler reads that sentence like any trigger's
// (abilities.js `dungeonRoomAbility`), and a dungeon one of whose rooms does
// not read is never entered — the venture that could reach it refuses.
//
// A LEAF: imports nothing. Real Scryfall text.

export const DUNGEONS = Object.freeze({
  'Lost Mine of Phandelver': [
    { name: 'Cave Entrance', effect: 'Scry 1.', exits: ['Goblin Lair', 'Mine Tunnels'], worth: 1 },
    { name: 'Goblin Lair', effect: 'Create a 1/1 red Goblin creature token.', exits: ['Storeroom', 'Dark Pool'], worth: 3 },
    { name: 'Mine Tunnels', effect: 'Create a Treasure token.', exits: ['Dark Pool', 'Fungi Cavern'], worth: 2 },
    { name: 'Storeroom', effect: 'Put a +1/+1 counter on target creature.', exits: ['Temple of Dumathoin'], worth: 3, needs: 'own' },
    { name: 'Dark Pool', effect: 'Each opponent loses 1 life and you gain 1 life.', exits: ['Temple of Dumathoin'], worth: 3 },
    { name: 'Fungi Cavern', effect: 'Target creature gets -4/-0 until your next turn.', exits: ['Temple of Dumathoin'], worth: 1, needs: 'foe' },
    { name: 'Temple of Dumathoin', effect: 'Draw a card.', exits: [], worth: 2 }
  ],
  'Dungeon of the Mad Mage': [
    { name: 'Yawning Portal', effect: 'You gain 1 life.', exits: ['Dungeon Level'], worth: 1 },
    { name: 'Dungeon Level', effect: 'Scry 1.', exits: ['Goblin Bazaar', 'Twisted Caverns'], worth: 1 },
    { name: 'Goblin Bazaar', effect: 'Create a Treasure token.', exits: ['Lost Level'], worth: 2 },
    { name: 'Twisted Caverns', effect: "Target creature can't attack until your next turn.", exits: ['Lost Level'], worth: 1, needs: 'foe' },
    { name: 'Lost Level', effect: 'Scry 2.', exits: ['Runestone Caverns', "Muiral's Graveyard"], worth: 1 },
    { name: 'Runestone Caverns', effect: 'Exile the top two cards of your library. You may play them.', exits: ['Deep Mines'], worth: 2 },
    { name: "Muiral's Graveyard", effect: 'Create two 1/1 black Skeleton creature tokens.', exits: ['Deep Mines'], worth: 3 },
    { name: 'Deep Mines', effect: 'Scry 3.', exits: ["Mad Wizard's Lair"], worth: 1 },
    { name: "Mad Wizard's Lair", effect: 'Draw three cards and reveal them. You may cast one of them without paying its mana cost.', exits: [], worth: 3 }
  ],
  'Tomb of Annihilation': [
    { name: 'Trapped Entry', effect: 'Each player loses 1 life.', exits: ['Veils of Fear', 'Oubliette'], worth: 0 },
    { name: 'Veils of Fear', effect: 'Each player loses 2 life unless they discard a card.', exits: ['Sandfall Cell'], worth: 0 },
    { name: 'Sandfall Cell', effect: 'Each player loses 2 life unless they sacrifice a creature, artifact, or land of their choice.', exits: ['Cradle of the Death God'], worth: 0 },
    { name: 'Oubliette', effect: 'Discard a card and sacrifice a creature, an artifact, and a land.', exits: ['Cradle of the Death God'], worth: -1 },
    { name: 'Cradle of the Death God', effect: 'Create The Atropal, a legendary 4/4 black God Horror creature token with deathtouch.', exits: [], worth: 3 }
  ],
  Undercity: [
    { name: 'Secret Entrance', effect: 'Search your library for a basic land card, reveal it, put it into your hand, then shuffle.', exits: ['Forge', 'Lost Well'], worth: 2 },
    { name: 'Forge', effect: 'Put two +1/+1 counters on target creature.', exits: ['Trap!', 'Arena'], worth: 3, needs: 'own' },
    { name: 'Lost Well', effect: 'Scry 2.', exits: ['Arena', 'Stash'], worth: 1 },
    { name: 'Trap!', effect: 'Target player loses 5 life.', exits: ['Archives'], worth: 3 },
    { name: 'Arena', effect: 'Goad target creature.', exits: ['Archives', 'Catacombs'], worth: 1, needs: 'foe' },
    { name: 'Stash', effect: 'Create a Treasure token.', exits: ['Catacombs'], worth: 2 },
    { name: 'Archives', effect: 'Draw a card.', exits: ['Throne of the Dead Three'], worth: 2 },
    { name: 'Catacombs', effect: 'Create a 4/1 black Skeleton creature token with menace.', exits: ['Throne of the Dead Three'], worth: 3 },
    { name: 'Throne of the Dead Three', effect: 'Reveal the top ten cards of your library. Put a creature card from among them onto the battlefield with three +1/+1 counters on it. It gains hexproof until your next turn. Then shuffle.', exits: [], worth: 3 }
  ]
});

/** The dungeons "venture into the dungeon" chooses among (CR 701.49a): never Undercity. */
export const VENTURE_DUNGEONS = Object.freeze(['Lost Mine of Phandelver', 'Dungeon of the Mad Mage', 'Tomb of Annihilation']);
export const UNDERCITY = 'Undercity';

/** CR 309.4c — the room ability's trigger condition. */
export const ROOM_TRIGGER = 'When you move your venture marker into this room';

export const roomsOf = dungeon => DUNGEONS[dungeon] || [];
export const roomOf = (dungeon, room) => roomsOf(dungeon).find(r => r.name === room) || null;
/** CR 309.4b — the topmost room is the first. */
export const firstRoomOf = dungeon => roomsOf(dungeon)[0]?.name || null;
/** CR 309.5b — the rooms an arrow leads to from `room`. */
export const exitsOf = (dungeon, room) => roomOf(dungeon, room)?.exits || [];
/** The bottommost room: no arrow leads out of it. */
export const isLastRoom = (dungeon, room) => !!roomOf(dungeon, room) && !exitsOf(dungeon, room).length;

/** A seat's record: the dungeon in its command zone, its marker's room, the dungeons it completed. */
export const dungeonRecordOf = (state, seat) => state?.dungeons?.[seat] || null;
export const completedDungeonsOf = (state, seat) => dungeonRecordOf(state, seat)?.completed || [];
export const hasCompletedDungeon = (state, seat, name = null) =>
  name ? completedDungeonsOf(state, seat).includes(name) : completedDungeonsOf(state, seat).length > 0;

/**
 * The dungeon as a card in no zone, its rules text the one room's ability:
 * the source of that room's trigger (CR 309.2c: its owner controls it).
 */
export const roomCard = (dungeon, room, seat) => {
  const found = roomOf(dungeon, room);
  if (!found) return null;
  const effect = found.effect.charAt(0).toLowerCase() + found.effect.slice(1);
  return { instanceId: `${seat}_dungeon`, name: dungeon, typeLine: 'Dungeon', manaCost: '', cmc: 0, keywords: [], counters: {},
    rulesText: `${ROOM_TRIGGER}, ${effect}`, owner: seat, controller: seat, isDungeon: true, room };
};

/** The map a hover shows: each room and where it leads. */
export const dungeonMapText = dungeon => roomsOf(dungeon)
  .map(r => `${r.name} — ${r.effect}${r.exits.length ? ` (→ ${r.exits.join(' or ')})` : ''}`).join('\n');
