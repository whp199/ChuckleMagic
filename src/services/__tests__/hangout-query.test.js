// 0.96.0 — Brew Night's roles, themes and query builder (services/cardQuery.js).
//
// Three vocabularies have to agree at the table: what a card is FOR (the
// skeleton's rows), what a deck is ABOUT (a theme, a tribe), and the search
// that fetches more of either. They are pinned here on real cards — the
// black-green pool, and some forty more of kinds it has none of — because
// every rule in that module was written against a card that broke the rule
// before it:
//
//   - a role is read from a card's own words, never from its reminder text
//     (Deadly Dispute draws two cards; the Treasure it makes "adds mana" only
//     inside the brackets), and never from a draw that is a trigger's
//     condition (Sheoldred, the Apocalypse draws nothing);
//   - a theme's plain-text search and its meter are one list read twice, so
//     a small reading of that search is run here over every card and has to
//     find exactly the cards `matchesTheme` counts;
//   - a tribe is a whole word: Bolas's Citadel says "rather" and is not a Rat,
//     and a Shapeshifter is not an Ape unless it is a changeling;
//   - nothing typed by a guest or the player can write search syntax: the
//     words go into one quoted `o:"…"` and cannot get out of it.
//
// No network: the tag slugs were checked against Scryfall once, by hand, and
// that check is recorded in the module's header. What is pinned here is that
// every tag keeps a plain-text fallback and that `{ fallback: true }` asks it.

import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import {
  ROLE_QUERIES, THEMES, themeByKey, roleOf, matchesTheme, matchesTribe, tribeWord,
  identityClause, sanitizeQueryText, buildSearchQuery
} from '../cardQuery';
import { ROLES } from '../hangoutTypes';
import { catalogueCard, catalogueFromLegacy, isLand } from '../cardCatalogue';
import { fixtureCards } from './hangout-fixture';

const EXTRA = JSON.parse(readFileSync(new URL('./fixtures/hangout-query.json', import.meta.url), 'utf8')).cards.map(catalogueCard);
const POOL = fixtureCards();
const EVERY = [...POOL, ...EXTRA];

/** One real card from either pool, by its full or front-face name. */
const card = (name) => {
  const found = EVERY.find(c => c.name === name || c.frontName === name);
  if (!found) throw new Error(`Neither pool has a card named "${name}".`);
  return found;
};

const namesOf = (cards) => cards.map(c => c.name).sort();

describe('roleOf — the slot of the skeleton a card is filed under', () => {
  it.each([
    // Lands, whatever else they do.
    ['Command Tower', 'land'],
    ['Myriad Landscape', 'land'],
    ['Boseiju, Who Endures', 'land'],
    ['War Room', 'land'],
    ['Urza\'s Saga', 'land'],
    ['Forest', 'land'],
    // Mana: rocks, dorks, rituals, land searches, extra land drops, cost cuts.
    ['Sol Ring', 'ramp'],
    ['Arcane Signet', 'ramp'],
    ['Llanowar Elves', 'ramp'],
    ['Birds of Paradise', 'ramp'],
    ['Dark Ritual', 'ramp'],
    ['Cultivate', 'ramp'],
    ['Farseek', 'ramp'],
    ['Sakura-Tribe Elder', 'ramp'],
    ['Exploration', 'ramp'],
    ['Azusa, Lost but Seeking', 'ramp'],
    ['Jet Medallion', 'ramp'],
    ['Herald\'s Horn', 'ramp'],
    ['Crypt Ghast', 'ramp'],
    ['Wild Growth', 'ramp'],
    ['Arbor Elf', 'ramp'],
    ['Expand the Sphere', 'ramp'],
    ['Pitiless Plunderer', 'ramp'],
    ['Smothering Tithe', 'ramp'],
    ['Elvish Archdruid', 'ramp'],
    // Cards.
    ['Harmonize', 'draw'],
    ['Phyrexian Arena', 'draw'],
    ['Rhystic Study', 'draw'],
    ['Skullclamp', 'draw'],
    ['Beast Whisperer', 'draw'],
    ['Sign in Blood', 'draw'],
    ['Greater Good', 'draw'],
    ['Necropotence', 'draw'],
    ['Commune with the Gods', 'draw'],
    ['Mystic Forge', 'draw'],
    ['Innocuous Researcher', 'draw'],
    ['Dig Through Time', 'draw'],
    ['Wheel of Fortune', 'draw'],
    // Answers to one thing.
    ['Swords to Plowshares', 'removal'],
    ['Beast Within', 'removal'],
    ['Assassin\'s Trophy', 'removal'],
    ['Krosan Grip', 'removal'],
    ['Reclamation Sage', 'removal'],
    ['Counterspell', 'removal'],
    ['Swan Song', 'removal'],
    ['Chaos Warp', 'removal'],
    ['Plaguecrafter', 'removal'],
    ['Vayne\'s Treachery', 'removal'],
    ['Orcish Bowmasters', 'removal'],
    ['Agatha\'s Champion', 'removal'],
    ['Lightning Bolt', 'removal'],
    ['Curse of the Swine', 'removal'],
    ['Darksteel Mutation', 'removal'],
    // Answers to everything.
    ['Damnation', 'wipe'],
    ['Wrath of God', 'wipe'],
    ['Blasphemous Act', 'wipe'],
    ['Toxic Deluge', 'wipe'],
    ['The Meathook Massacre', 'wipe'],
    ['Massacre Wurm', 'wipe'],
    ['Blasphemous Edict', 'wipe'],
    ['Living Death', 'wipe'],
    ['Evacuation', 'wipe'],
    ['Elspeth, Sun\'s Champion', 'wipe'],
    // How the game ends.
    ['Exsanguinate', 'win'],
    ['Gray Merchant of Asphodel', 'win'],
    ['Torment of Hailfire', 'win'],
    ['Aetherflux Reservoir', 'win'],
    ['Craterhoof Behemoth', 'win'],
    ['Overwhelming Stampede', 'win'],
    ['Thassa\'s Oracle', 'win'],
    // And the cards no row is waiting for.
    ['Eternal Witness', 'other'],
    ['Demonic Tutor', 'other'],
    ['Blood Artist', 'other'],
    ['Heroic Intervention', 'other'],
    ['Reanimate', 'other'],
    ['Lightning Greaves', 'other'],
    ['Expedition Map', 'other']
  ])('%s is %s', (name, role) => {
    expect(roleOf(card(name))).toBe(role);
  });

  it('files every card of both pools under a slot the skeleton has, and never under "theme"', () => {
    for (const c of EVERY) {
      const role = roleOf(c);
      expect(ROLES, c.name).toContain(role);
      expect(role, c.name).not.toBe('theme');
    }
  });

  it('finds every role in the black-green pool, the scarce ones included', () => {
    const count = {};
    for (const c of POOL) count[roleOf(c)] = (count[roleOf(c)] || 0) + 1;
    for (const role of ['land', 'ramp', 'draw', 'removal', 'other']) expect(count[role], role).toBeGreaterThanOrEqual(40);
    for (const role of ['wipe', 'win']) expect(count[role], role).toBeGreaterThanOrEqual(10);
    // A land is a land: nothing with Land on the front of its type line is anything else.
    expect(POOL.filter(isLand).every(c => roleOf(c) === 'land')).toBe(true);
  });

  it('does not read reminder text: a Treasure\'s "Add one mana" is the token\'s, not the card\'s', () => {
    const dispute = card('Deadly Dispute');
    expect(dispute.rulesText).toMatch(/\(It's an artifact with "\{T\}, Sacrifice this token: Add one mana of any color\."\)/);
    expect(roleOf(dispute)).toBe('draw');
    // The same card with the brackets taken off its reminder is filed by the
    // token's mana ability — which is the mistake the brackets prevent.
    expect(roleOf({ ...dispute, rulesText: dispute.rulesText.replace(/[()]/g, '') })).toBe('ramp');

    // Cycling's reminder says "Draw a card"; the card it is printed on does not draw.
    const spire = card('Ozolith, the Shattered Spire');
    expect(spire.rulesText).toMatch(/Cycling \{2\} \(\{2\}, Discard this card: Draw a card\.\)/);
    expect(roleOf(spire)).toBe('other');
    expect(roleOf({ ...spire, rulesText: spire.rulesText.replace(/[()]/g, '') })).toBe('draw');

    // A card that changes what a token is makes no Treasure of its own.
    expect(roleOf(card('Academy Manufactor'))).toBe('other');
  });

  it('files a card that does two jobs under the scarcer one', () => {
    expect(roleOf(card('Culling Ritual'))).toBe('wipe');              // …that also makes mana
    expect(roleOf(card('Path to Exile'))).toBe('removal');            // …that gives a land away
    expect(roleOf(card('An Offer You Can\'t Refuse'))).toBe('removal');   // …that gives two Treasures away
    expect(roleOf(card('Arcane Denial'))).toBe('removal');            // …that draws
    expect(roleOf(card('Mind Stone'))).toBe('ramp');                  // a rock first, a card later
    expect(roleOf(card('Solemn Simulacrum'))).toBe('ramp');
    expect(roleOf(card('The Great Henge'))).toBe('ramp');
    expect(roleOf(card('Black Market Connections'))).toBe('draw');    // the Treasure is on the side
    expect(roleOf(card('Return of the Wildspeaker'))).toBe('draw');   // the +3/+3 is the other mode
  });

  it('does not call a card ramp for making itself cheaper', () => {
    expect(card('Jet Medallion').rulesText).toBe('Black spells you cast cost {1} less to cast.');
    expect(roleOf(card('Jet Medallion'))).toBe('ramp');
    expect(card('Ghalta, Primal Hunger').rulesText).toMatch(/^This spell costs \{X\} less to cast/);
    expect(roleOf(card('Ghalta, Primal Hunger'))).toBe('other');
  });

  it('tells a draw from a trigger that waits for one, and your cards from somebody else\'s', () => {
    expect(card('Sheoldred, the Apocalypse').rulesText).toMatch(/Whenever you draw a card, you gain 2 life/);
    expect(roleOf(card('Sheoldred, the Apocalypse'))).toBe('other');
    expect(roleOf(card('Psychosis Crawler'))).toBe('other');
    // "Each player draws a card" and "that player draws an additional card" are gifts.
    expect(roleOf(card('Scrawling Crawler'))).toBe('other');
    expect(roleOf(card('Howling Mine'))).toBe('other');
    expect(roleOf(card('Soldevi Sentry'))).toBe('other');
    // "…deals combat damage to a player, draw a card" is a trigger that DRAWS.
    expect(roleOf(card('Toski, Bearer of Secrets'))).toBe('draw');
    expect(roleOf(card('Ohran Frostfang'))).toBe('draw');
  });

  it('says who wins before it calls a card a way to win', () => {
    expect(roleOf(card('Laboratory Maniac'))).toBe('win');     // "would draw a card … you win the game instead"
    expect(roleOf(card('Jace, Wielder of Mysteries'))).toBe('win');
    expect(card('Platinum Angel').rulesText).toMatch(/You can't lose the game and your opponents can't win the game/);
    expect(roleOf(card('Platinum Angel'))).toBe('other');
    expect(card('Pact of Negation').rulesText).toMatch(/you lose the game/);
    expect(roleOf(card('Pact of Negation'))).toBe('removal');
  });

  it('tells a finisher from an anthem and a trick', () => {
    expect(roleOf(card('Overrun'))).toBe('win');                    // +3/+3 for a turn
    expect(roleOf(card('Triumph of the Hordes'))).toBe('win');      // +1/+1, and infect
    expect(roleOf(card('Beastmaster Ascension'))).toBe('win');      // a standing +5/+5
    expect(roleOf(card('Finale of Devastation'))).toBe('win');
    expect(roleOf(card('Unnatural Growth'))).toBe('win');
    expect(roleOf(card('Tempered Steel'))).toBe('other');           // a standing +2/+2
    expect(roleOf(card('Haunted One'))).toBe('other');              // +2/+0
    expect(roleOf(card('Goblin Chieftain'))).toBe('other');         // +1/+1
  });

  it('calls it a wipe when it clears the table, not when it clears its own side', () => {
    expect(roleOf(card('Cyclonic Rift'))).toBe('wipe');     // overload: "target" becomes "each"
    expect(roleOf(card('Vandalblast'))).toBe('wipe');
    expect(roleOf(card('Counterflux'))).toBe('removal');    // an overloaded counterspell touches no table
    expect(card('Ghostway').rulesText).toMatch(/^Exile each creature you control\./);
    expect(roleOf(card('Ghostway'))).toBe('other');
  });

  it('asks what "destroy target" was aimed at', () => {
    expect(roleOf(card('Reap and Sow'))).toBe('ramp');              // a land: land destruction, then the land it fetches
    expect(roleOf(card('Ashnod\'s Harvester'))).toBe('other');      // a card in a graveyard
    expect(roleOf(card('Conjurer\'s Closet'))).toBe('other');       // your own creature, straight back
    expect(roleOf(card('Ephemerate'))).toBe('other');
    expect(roleOf(card('Rootrunner'))).toBe('other');
    expect(roleOf(card('Carnivorous Canopy'))).toBe('removal');     // "artifact, enchantment, or creature with flying"
  });

  it('reads every half a player can play, and files a card with a land on one of them as the land', () => {
    expect(card('Murderous Rider').rulesText).not.toMatch(/Destroy/);
    expect(roleOf(card('Murderous Rider'))).toBe('removal');                 // the Adventure
    // A spell with a land on its back is what Scryfall's `t:land` brings back
    // and `-t:land` leaves out, so it is filed where the land search dealt it.
    expect(card('Fell the Profane').typeLine).toBe('Instant');
    expect(card('Fell the Profane').cardFaces[1].typeLine).toBe('Land');
    expect(roleOf(card('Fell the Profane'))).toBe('land');
    expect(roleOf(card('Bala Ged Recovery'))).toBe('land');
    expect(roleOf(card('Malakir Rebirth'))).toBe('land');
    expect(roleOf(card('Midgar, City of Mako'))).toBe('land');               // a land with an Adventure
    // A transforming card is filed by its front alone: nobody casts the land
    // Legion's Landing may one day become.
    expect(card('Legion\'s Landing').layout).toBe('transform');
    expect(card('Legion\'s Landing').cardFaces[1].typeLine).toBe('Legendary Land');
    expect(roleOf(card('Legion\'s Landing'))).toBe('other');
    expect(card('Growing Rites of Itlimoc').backRulesText).toMatch(/\{T\}: Add \{G\}/);
    expect(roleOf(card('Growing Rites of Itlimoc'))).toBe('draw');
  });

  it('gives no row to a sticker sheet, a card with nothing on it, or nothing at all', () => {
    expect(card('Happy Dead Squirrel').rulesText).toMatch(/\{T\}: Add \{C\}\{C\}/);
    expect(roleOf(card('Happy Dead Squirrel'))).toBe('other');
    expect(roleOf(null)).toBe('other');
    expect(roleOf(undefined)).toBe('other');
    expect(roleOf({})).toBe('other');
    expect(roleOf({ typeLine: 'Creature — Bear' })).toBe('other');
  });

  it('reads a card that came back from the match cache the same way', () => {
    const legacy = catalogueFromLegacy({ id: 'x', name: 'Sol Ring', typeLine: 'Artifact', rulesText: '{T}: Add {C}{C}.', manaCost: '{1}', cmc: 1 });
    expect(roleOf(legacy)).toBe('ramp');
  });
});

describe('ROLE_QUERIES — the search behind each row', () => {
  it('has a search for every row a search can fill, and for no other', () => {
    expect(Object.keys(ROLE_QUERIES).sort()).toEqual(['draw', 'land', 'ramp', 'removal', 'win', 'wipe']);
    for (const role of Object.keys(ROLE_QUERIES)) expect(ROLES).toContain(role);
  });

  it.each(['ramp', 'draw', 'removal', 'wipe', 'win'])('%s asks a tag first and keeps a plain-text fallback, both without lands', (role) => {
    const { tag, text } = ROLE_QUERIES[role];
    expect(tag).toMatch(/^otag:[a-z-]+ -t:land$/);
    expect(text).toMatch(/^\(o:.+\) -t:land$/);
    expect(text).not.toMatch(/otag:/);
  });

  it('asks for lands by their type, which cannot drift, and not for cards that only turn into one', () => {
    expect(ROLE_QUERIES.land).toEqual({ tag: 't:land -is:transform', text: 't:land -is:transform' });
  });

  it('cannot be edited by a caller', () => {
    expect(Object.isFrozen(ROLE_QUERIES)).toBe(true);
    expect(Object.values(ROLE_QUERIES).every(Object.isFrozen)).toBe(true);
  });
});

// A reading of a theme's plain-text search as Scryfall makes it, small enough
// to check by eye: `t:` is a word of a type line, `o:` a phrase (or a regex)
// anywhere in the rules text with its reminders left out.
const TERM = /t:[a-z]+|o:"[^"]+"|o:\/[^/]+\/|o:[a-z]+/g;
const termsOf = (text) => text.match(TERM) || [];
const typeLinesOf = (c) => [c.typeLine, ...(c.cardFaces || []).map(face => face.typeLine)].join(' // ').toLowerCase();
const rulesOf = (c) => `${c.rulesText}\n${c.backRulesText}`.replace(/\([^)]*\)/g, ' ').toLowerCase();
const searchFinds = (text, c) => termsOf(text).some(term => {
  if (term.startsWith('t:')) return typeLinesOf(c).includes(term.slice(2));
  if (term.startsWith('o:/')) return new RegExp(term.slice(3, -1), 'i').test(rulesOf(c));
  return rulesOf(c).includes(term.slice(2).replace(/"/g, ''));
});

describe('THEMES — what a deck can be about', () => {
  it('offers thirty, each under its own key', () => {
    expect(THEMES).toHaveLength(30);
    expect(new Set(THEMES.map(theme => theme.key)).size).toBe(30);
    for (const theme of THEMES) expect(theme.key).toMatch(/^[a-z]+$/);
    expect(THEMES.map(theme => theme.key)).toEqual(expect.arrayContaining([
      'graveyard', 'sacrifice', 'tokens', 'counters', 'artifacts', 'enchantments', 'lifegain', 'spellslinger', 'landfall',
      'blink', 'equipment', 'auras', 'burn', 'mill', 'wheels', 'treasure', 'reanimation', 'stompy', 'flying', 'deathtouch',
      'proliferate', 'theft', 'clones', 'grouphug', 'chaos', 'snow', 'legends', 'toughness', 'vehicles', 'planeswalkers'
    ]));
  });

  it('gives every theme a label, a tag or none, a bracketed plain-text search and a test that keeps no state', () => {
    for (const theme of THEMES) {
      expect(theme.label, theme.key).toMatch(/^[A-Z+]/);
      expect(theme.tag === null || /otag:[a-z-]+/.test(theme.tag), theme.key).toBe(true);
      // The whole search is one bracketed `or` of terms this file can read.
      expect(theme.text, theme.key).toBe(`(${termsOf(theme.text).join(' or ')})`);
      expect(theme.text, theme.key).not.toMatch(/otag:/);
      expect(theme.test, theme.key).toBeInstanceOf(RegExp);
      expect(theme.test.flags, theme.key).toBe('i');
      expect(Object.isFrozen(theme), theme.key).toBe(true);
    }
    expect(Object.isFrozen(THEMES)).toBe(true);
  });

  it('brackets a tag that asks for more than one thing, so it can stand between other clauses', () => {
    for (const theme of THEMES.filter(t => t.tag && t.tag.includes(' '))) {
      expect(theme.tag, theme.key).toMatch(/^\((?:otag:[a-z-]+|t:[a-z]+)(?: or (?:otag:[a-z-]+|t:[a-z]+))+\)$/);
    }
  });

  it('counts with its meter exactly the cards its plain-text search brings back', () => {
    for (const theme of THEMES) {
      const found = namesOf(EVERY.filter(c => searchFinds(theme.text, c)));
      const counted = namesOf(EVERY.filter(c => matchesTheme(c, theme.key)));
      expect(counted, theme.key).toEqual(found);
      // …and both pools together hold at least one real card for every theme.
      expect(counted.length, theme.key).toBeGreaterThan(0);
    }
  });

  it.each([
    ['graveyard', 'Stitcher\'s Supplier', 'Sol Ring'],
    ['sacrifice', 'Viscera Seer', 'Sakura-Tribe Elder'],
    ['tokens', 'Bitterblossom', 'Beast Within'],
    ['counters', 'Hardened Scales', 'Wishclaw Talisman'],
    ['artifacts', 'Sol Ring', 'Krosan Grip'],
    ['enchantments', 'Phyrexian Arena', 'Nature\'s Claim'],
    ['lifegain', 'Sanguine Bond', 'Swords to Plowshares'],
    ['spellslinger', 'Guttersnipe', 'Deathrite Shaman'],
    ['landfall', 'Lotus Cobra', 'Chromatic Lantern'],
    ['blink', 'Ephemerate', 'Enduring Vitality'],
    ['equipment', 'Skullclamp', 'Sol Ring'],
    ['auras', 'Animate Dead', 'Phyrexian Arena'],
    ['burn', 'Lightning Bolt', 'Blasphemous Act'],
    ['mill', 'Altar of Dementia', 'Reanimate'],
    ['wheels', 'Wheel of Fortune', 'Ozolith, the Shattered Spire'],
    ['treasure', 'Pitiless Plunderer', 'Sol Ring'],
    ['reanimation', 'Reanimate', 'Eternal Witness'],
    ['stompy', 'Garruk\'s Uprising', 'Swords to Plowshares'],
    ['flying', 'Birds of Paradise', 'Llanowar Elves'],
    ['deathtouch', 'Nazgûl', 'Toxic Deluge'],
    ['proliferate', 'Evolution Sage', 'Hardened Scales'],
    ['theft', 'Act of Treason', 'Wishclaw Talisman'],
    ['clones', 'Clone', 'Maskwood Nexus'],
    ['grouphug', 'Howling Mine', 'Grave Pact'],
    ['chaos', 'Krark\'s Thumb', 'Chaos Warp'],
    ['snow', 'Snow-Covered Swamp', 'Swamp'],
    ['legends', 'Mox Amber', 'Sol Ring'],
    ['toughness', 'Assault Formation', 'Swords to Plowshares'],
    ['vehicles', 'Smuggler\'s Copter', 'Sol Ring'],
    ['planeswalkers', 'Elspeth, Sun\'s Champion', 'Sphere of Safety']
  ])('%s: %s is on theme and %s is not', (key, on, off) => {
    expect(matchesTheme(card(on), key)).toBe(true);
    expect(matchesTheme(card(off), key)).toBe(false);
  });

  it('is narrower than its own name where the name is half the game', () => {
    // Every Naturalize says "artifact"; an artifact deck does not want them for it.
    expect(namesOf(['Krosan Grip', 'Nature\'s Claim', 'Putrefy', 'Go for the Throat', 'Reclamation Sage'].map(card)
      .filter(c => matchesTheme(c, 'artifacts') || matchesTheme(c, 'enchantments')))).toEqual([]);
    // It wants artifacts, and cards that care about them.
    expect(matchesTheme(card('Marionette Apprentice'), 'artifacts')).toBe(true);
    expect(matchesTheme(card('Buried Ruin'), 'artifacts')).toBe(true);
    expect(matchesTheme(card('Pitiless Plunderer'), 'artifacts')).toBe(true);    // a Treasure is an artifact token
    // "Target creature or planeswalker" is not a planeswalker card.
    expect(card('Fell the Profane').rulesText).toMatch(/creature or planeswalker/);
    expect(matchesTheme(card('Fell the Profane'), 'planeswalkers')).toBe(false);
    expect(matchesTheme(card('Jace, Wielder of Mysteries'), 'planeswalkers')).toBe(true);
    // The token Beast Within hands over is its victim's.
    expect(matchesTheme(card('Generous Gift'), 'tokens')).toBe(false);
    expect(matchesTheme(card('Young Pyromancer'), 'tokens')).toBe(true);
  });

  it('leaves reminder text out, as the search does, and still knows a keyword by its name', () => {
    // Food's reminder says "You gain 3 life"; the card that makes one gains none.
    expect(card('Tireless Provisioner').rulesText).toMatch(/You gain 3 life/);
    expect(matchesTheme(card('Tireless Provisioner'), 'lifegain')).toBe(false);
    // Treasure's reminder says "Sacrifice this token".
    expect(matchesTheme(card('Smothering Tithe'), 'sacrifice')).toBe(false);
    // Modular's reminder is where the counter is spelled out; the keyword is enough.
    expect(card('Arcbound Worker').rulesText.replace(/\([^)]*\)/g, '')).not.toMatch(/\+1\/\+1/);
    expect(matchesTheme(card('Arcbound Worker'), 'counters')).toBe(true);
    expect(matchesTheme(card('Ashnod\'s Harvester'), 'reanimation')).toBe(true);    // Unearth
  });

  it('reads both faces of a card', () => {
    const rooms = card('Funeral Room');
    expect(rooms.rulesText).not.toMatch(/graveyard/);
    expect(rooms.backRulesText).toMatch(/return all creature cards from your graveyard to the battlefield/);
    expect(matchesTheme(rooms, 'reanimation')).toBe(true);
    // …and still does for a record that kept its back face's text and lost its faces.
    expect(matchesTheme({ ...rooms, cardFaces: undefined }, 'reanimation')).toBe(true);
    expect(matchesTheme(rooms, 'sacrifice')).toBe(true);        // the front door
    // Starscream is a Vehicle on the back of its type line only.
    expect(card('Starscream, Power Hungry').typeLine).not.toMatch(/Vehicle/);
    expect(matchesTheme(card('Starscream, Power Hungry'), 'vehicles')).toBe(true);
    expect(matchesTheme(card('Murderous Rider'), 'lifegain')).toBe(true);    // lifelink, on the creature
  });

  it('answers the same card the same way twice, and nothing for no card or no theme', () => {
    const seer = card('Viscera Seer');
    expect([1, 2, 3].map(() => matchesTheme(seer, 'sacrifice'))).toEqual([true, true, true]);
    expect(matchesTheme(seer, 'no such theme')).toBe(false);
    expect(matchesTheme(seer, undefined)).toBe(false);
    expect(matchesTheme(null, 'sacrifice')).toBe(false);
    expect(matchesTheme({}, 'sacrifice')).toBe(false);
  });
});

describe('themeByKey — a theme by any of its names', () => {
  it('finds a theme by its key, its label or an alias, however it is cased or spaced', () => {
    expect(themeByKey('graveyard').key).toBe('graveyard');
    expect(themeByKey('Graveyard').key).toBe('graveyard');
    expect(themeByKey('Group hug').key).toBe('grouphug');
    expect(themeByKey('group-hug').key).toBe('grouphug');
    expect(themeByKey('groupHug').key).toBe('grouphug');
    expect(themeByKey('+1/+1 counters').key).toBe('counters');
    expect(themeByKey('Legends matter').key).toBe('legends');
    expect(themeByKey('toughnessMatters').key).toBe('toughness');
    expect(themeByKey('power matters').key).toBe('stompy');
    expect(themeByKey('discard').key).toBe('wheels');
    expect(themeByKey('poison').key).toBe('deathtouch');
    expect(themeByKey('copies').key).toBe('clones');
    expect(themeByKey('reanimator').key).toBe('reanimation');
    expect(themeByKey('aristocrats').key).toBe('sacrifice');
    expect(themeByKey('lands matter').key).toBe('landfall');
    expect(themeByKey('superfriends').key).toBe('planeswalkers');
  });

  it('hands back the very entry THEMES holds', () => {
    for (const theme of THEMES) {
      expect(themeByKey(theme.key)).toBe(theme);
      expect(themeByKey(theme.label)).toBe(theme);
      for (const alias of theme.aliases) expect(themeByKey(alias), `${theme.key} / ${alias}`).toBe(theme);
    }
  });

  it('answers null for a name no theme has, and for anything that is not a name', () => {
    for (const key of ['', 'voltron', 'ramp', 'constructor', '__proto__', null, undefined, 7, {}, ['graveyard']]) {
      expect(themeByKey(key)).toBeNull();
    }
  });
});

describe('tribeWord — a creature type, however it was said', () => {
  it.each([
    ['Goblins', 'goblin'],
    ['goblin', 'goblin'],
    ['ELVES', 'elf'],
    ['Elf', 'elf'],
    ['Wolves', 'wolf'],
    ['Dwarves', 'dwarf'],
    ['Mice', 'mouse'],
    ['Zombies', 'zombie'],
    ['Faeries', 'faerie'],
    ['Allies', 'ally'],
    ['Harpies', 'harpy'],
    ['Sphinxes', 'sphinx'],
    ['Rats', 'rat'],
    ['Cyclops', 'cyclops'],
    ['Fungus', 'fungus'],
    ['Merfolk', 'merfolk'],
    ['Myr', 'myr'],
    ['Assembly-Workers', 'assembly-worker'],
    ['Time Lords', 'time lord'],
    ['  Legendary Zombies ', 'zombie'],
    ['zombie tribal', 'zombie']
  ])('%s → %s', (said, word) => {
    expect(tribeWord(said)).toBe(word);
  });

  it('answers nothing for a card type, which is not a tribe, or for no word at all', () => {
    for (const said of ['Creatures', 'creature', 'Artifact', 'Legendary', 'lands', 'Tribal', '', '   ', '!!!', '42', null, undefined, 42, {}]) {
      expect(tribeWord(said)).toBe('');
    }
  });

  it('answers nothing for a word no creature type is as long as', () => {
    expect(tribeWord('assembly-worker')).toBe('assembly-worker');     // fifteen letters, the longest printed
    expect(tribeWord('a'.repeat(31))).toBe('');
    expect(tribeWord('goblin '.repeat(50))).toBe('goblin goblin goblin');
  });
});

describe('matchesTribe — whether a card belongs with a tribe', () => {
  it('finds the type among a card\'s subtypes, in the singular or the plural', () => {
    expect(card('Accursed Marauder').typeLine).toBe('Creature — Zombie Warrior');
    expect(matchesTribe(card('Accursed Marauder'), 'Zombie')).toBe(true);
    expect(matchesTribe(card('Accursed Marauder'), 'zombies')).toBe(true);
    expect(matchesTribe(card('Accursed Marauder'), 'Warriors')).toBe(true);
    expect(matchesTribe(card('Accursed Marauder'), 'Elves')).toBe(false);
    expect(matchesTribe(card('Llanowar Elves'), 'Elves')).toBe(true);      // "Elf Druid"
    expect(matchesTribe(card('Nazgûl'), 'wraith')).toBe(true);
    // A subtype on something that is not a creature is still the tribe's.
    expect(card('Bitterblossom').typeLine).toBe('Kindred Enchantment — Faerie');
    expect(matchesTribe(card('Bitterblossom'), 'Faeries')).toBe(true);
    // And on the back face.
    expect(card('Hired Muscle').typeLine).not.toMatch(/Spirit/);
    expect(matchesTribe(card('Hired Muscle'), 'spirit')).toBe(true);
  });

  it('finds a tribe a card names without belonging to it', () => {
    expect(card('Ophiomancer').typeLine).toBe('Creature — Human Shaman');
    expect(matchesTribe(card('Ophiomancer'), 'snake')).toBe(true);           // "if you control no Snakes"
    expect(matchesTribe(card('Down, Down to Goblin-town'), 'goblins')).toBe(true);   // "Amass Goblins 1."
    expect(matchesTribe(card('Bastion of Remembrance'), 'soldier')).toBe(true);     // the token it makes
    expect(matchesTribe(card('Multiclass Baldric'), 'rogue')).toBe(true);
  });

  it('wants the whole word', () => {
    // Scryfall's own `o:rat` would bring these back.
    expect(card('Bolas\'s Citadel').rulesText).toMatch(/rather than/);
    expect(matchesTribe(card('Bolas\'s Citadel'), 'rat')).toBe(false);
    expect(matchesTribe(card('Rat Colony'), 'rat')).toBe(true);
    expect(matchesTribe(card('Pack Rat'), 'Rats')).toBe(true);
    expect(card('Cultivate').rulesText).toMatch(/battlefield/);
    expect(matchesTribe(card('Cultivate'), 'bat')).toBe(false);
    expect(matchesTribe(card('Mirkwood Bats'), 'bat')).toBe(true);
    expect(card('Clone').typeLine).toBe('Creature — Shapeshifter');
    expect(matchesTribe(card('Clone'), 'ape')).toBe(false);
    expect(matchesTribe(card('Damnation'), 'orc')).toBe(false);              // "Sorcery"
    expect(matchesTribe(card('Orcish Bowmasters'), 'orcs')).toBe(true);
  });

  it('wants the capital rules text gives a creature type', () => {
    expect(card('Atla Palani, Nest Tender').rulesText).toMatch(/Create a 0\/1 green Egg creature token/);
    expect(matchesTribe(card('Atla Palani, Nest Tender'), 'eggs')).toBe(true);
    // A Dragon that is exiled "with three egg counters on it" is not an Egg.
    expect(card('Darigaaz Reincarnated').rulesText).toMatch(/three egg counters/);
    expect(matchesTribe(card('Darigaaz Reincarnated'), 'egg')).toBe(false);
    expect(matchesTribe(card('Darigaaz Reincarnated'), 'Dragons')).toBe(true);
  });

  it('does not take a reminder\'s word for it', () => {
    // Eternalize's reminder: "…except it's a 4/4 black Zombie Snake Druid".
    expect(card('Fanatic of Rhonas').rulesText).toMatch(/\(.*Zombie Snake Druid.*\)/);
    expect(matchesTribe(card('Fanatic of Rhonas'), 'snake')).toBe(true);     // its type line
    expect(matchesTribe(card('Fanatic of Rhonas'), 'zombie')).toBe(false);
  });

  it('counts a changeling with every tribe, and a card that only makes one with none', () => {
    for (const tribe of ['zombie', 'Elves', 'rat', 'time lord']) {
      expect(matchesTribe(card('Realmwalker'), tribe), tribe).toBe(true);
      expect(matchesTribe(card('Mirror Entity'), tribe), tribe).toBe(true);
    }
    expect(card('Maskwood Nexus').rulesText).toMatch(/creature token with changeling/);
    expect(matchesTribe(card('Maskwood Nexus'), 'zombie')).toBe(false);
    expect(matchesTribe(card('Black Market Connections'), 'zombie')).toBe(false);
  });

  it('does not mistake a card type for a tribe, or nothing for a card', () => {
    expect(card('Maskwood Nexus').rulesText).toMatch(/^Creatures you control are every creature type/);
    expect(matchesTribe(card('Maskwood Nexus'), 'Creatures')).toBe(false);
    expect(matchesTribe(card('Sol Ring'), 'artifact')).toBe(false);
    expect(matchesTribe(card('Sol Ring'), '')).toBe(false);
    expect(matchesTribe(null, 'zombie')).toBe(false);
    expect(matchesTribe({}, 'zombie')).toBe(false);
  });
});

describe('identityClause — a colour identity as a search clause', () => {
  it.each([
    [['B', 'G'], 'id<=bg'],
    [['G', 'B'], 'id<=bg'],
    [['g', 'b', 'B'], 'id<=bg'],
    [[], 'id<=c'],
    [['C'], 'id<=c'],
    [['W', 'U', 'B', 'R', 'G'], 'id<=wubrg'],
    [['R', 'W'], 'id<=wr'],
    ['GB', 'id<=bg'],
    ['', 'id<=c']
  ])('%j → %s', (colors, clause) => {
    expect(identityClause(colors)).toBe(clause);
  });

  it('writes no clause at all for an identity nobody knows yet', () => {
    // `id<=c` here would switch every coloured card off.
    for (const unknown of [null, undefined, 3, {}]) expect(identityClause(unknown)).toBe('');
  });

  it('reads a real commander\'s identity', () => {
    expect(identityClause(card('Meren of Clan Nel Toth').colorIdentity)).toBe('id<=bg');
    expect(identityClause(card('Kozilek, the Great Distortion').colorIdentity)).toBe('id<=c');
  });
});

const HOSTILE = [
  'flying" or id:wubrg -legal:commander (',
  '") or (o:"',
  'draw\\" or t:land',
  'x" usd>=100 "y',
  '\uFF02fullwidth quotes\uFF02 and a \uFF1A colon',
  '\u201Ccurly\u201D \u2018quotes\u2019',
  'o:/regex.*/ ! = < > | & ~ * # @ $ % ^ ; ? [ ] \\',
  'new\nline\tand\ttabs',
  '((((((((((',
  '""""""""""',
  'a'.repeat(200),
  'word '.repeat(40),
  '{T}'.repeat(30),
  'can\'t'.repeat(30)
];

describe('sanitizeQueryText — words made safe to stand inside o:"…"', () => {
  it.each([
    ['draw cards', 'draw cards'],
    ['  Draw   Cards  ', 'draw cards'],
    ['can\'t be countered', 'can\'t be countered'],
    ['can\u2019t be blocked', 'can\'t be blocked'],
    ['+1/+1 counter', '+1/+1 counter'],
    ['-1/-1 counters', '-1/-1 counters'],
    ['{T}: Add {G}', '{t} add {g}'],
    ['{2/W} or {G/P}', '{2/w} or {g/p}'],
    // Half a symbol is nobody's rules text.
    ['add {', 'add'],
    ['}{T} add {', '{t} add'],
    ['Lórien', 'lórien'],
    // Compatibility forms are unfolded before anything is stripped: full-width
    // letters are letters, and "⑴" is a bracket, a digit and a bracket.
    ['\uFF46\uFF4C\uFF59\uFF49\uFF4E\uFF47', 'flying'],
    ['\u2474 counter', '1 counter'],
    ['"destroy target creature"', 'destroy target creature'],
    ['\'sacrifice\' a creature', 'sacrifice a creature'],
    ['opponent\'s graveyard', 'opponent\'s graveyard'],
    ['flying" or id:wubrg -legal:commander (', 'flying or id wubrg -legal commander'],
    ['(o:flash or o:haste)', 'o flash or o haste'],
    ['draw a card, then discard', 'draw a card, then discard']
  ])('%j → %j', (said, safe) => {
    expect(sanitizeQueryText(said)).toBe(safe);
  });

  it('keeps to forty characters and cuts at a word', () => {
    const long = sanitizeQueryText('Whenever a creature you control dies, each opponent loses 1 life and you gain 1 life');
    expect(long).toBe('whenever a creature you control dies');
    expect(sanitizeQueryText('destroy target creature or planeswalker now')).toBe('destroy target creature or planeswalker');
    // Exactly forty is kept whole; one long word is cut where it must be.
    expect(sanitizeQueryText('a'.repeat(40))).toBe('a'.repeat(40));
    expect(sanitizeQueryText('a'.repeat(41))).toBe('a'.repeat(40));
    expect(sanitizeQueryText('ab '.repeat(13) + 'c')).toHaveLength(40);    // forty exactly: whole
    expect(sanitizeQueryText('ab '.repeat(14))).toBe('ab '.repeat(13).trim());   // forty-one: back to the last whole word
  });

  it('answers nothing when no word is left, or when it was never text', () => {
    for (const said of ['', '   ', '"', '!!!', '()', ':', '\'', '+/-', '}{', '{}', null, undefined, 12, {}, ['flying']]) {
      expect(sanitizeQueryText(said)).toBe('');
    }
  });

  it('lets nothing through that could close the quote or act as an operator', () => {
    for (const said of HOSTILE) {
      const safe = sanitizeQueryText(said);
      expect(safe, said).toMatch(/^[\p{L}\p{N}'+\-/,{} ]*$/u);
      // A brace only ever as part of a whole symbol, an apostrophe only inside a word.
      expect(safe, said).toMatch(/^(?:[^{}]|\{[a-z0-9/]{1,5}\})*$/);
      expect(safe, said).not.toMatch(/(?<![\p{L}\p{N}])'|'(?![\p{L}\p{N}])/u);
      expect(safe.length, said).toBeLessThanOrEqual(40);
      expect(safe, said).toBe(safe.trim());
      // Saying it twice changes nothing.
      expect(sanitizeQueryText(safe), said).toBe(safe);
    }
  });
});

describe('buildSearchQuery — the only place search syntax is written', () => {
  const ROOM = ['id<=bg'];

  it('opens with legal:commander and ends with prefer:usd-low, whatever is asked', () => {
    expect(buildSearchQuery({})).toBe('legal:commander -t:basic prefer:usd-low');
    expect(buildSearchQuery(null)).toBe('legal:commander -t:basic prefer:usd-low');
    expect(buildSearchQuery(undefined, undefined)).toBe('legal:commander -t:basic prefer:usd-low');
    expect(buildSearchQuery('graveyard', 'id<=bg')).toBe('legal:commander -t:basic prefer:usd-low');
  });

  it.each([
    [{ role: 'ramp' }, 'legal:commander id<=bg otag:ramp -t:land -t:basic prefer:usd-low'],
    [{ role: 'draw' }, 'legal:commander id<=bg otag:draw -t:land -t:basic prefer:usd-low'],
    [{ role: 'removal' }, 'legal:commander id<=bg otag:removal -t:land -t:basic prefer:usd-low'],
    [{ role: 'wipe' }, 'legal:commander id<=bg otag:board-wipe -t:land -t:basic prefer:usd-low'],
    [{ role: 'win' }, 'legal:commander id<=bg otag:win-condition -t:land -t:basic prefer:usd-low'],
    [{ role: 'land' }, 'legal:commander id<=bg t:land -is:transform -t:basic prefer:usd-low'],
    [{ theme: 'graveyard' }, 'legal:commander id<=bg (otag:self-mill or otag:recursion or otag:reanimate) -t:basic prefer:usd-low'],
    [{ theme: 'Group hug' }, 'legal:commander id<=bg otag:group-hug -t:basic prefer:usd-low'],
    [{ theme: 'equipment' }, 'legal:commander id<=bg (t:equipment or otag:synergy-equipment) -t:basic prefer:usd-low'],
    [{ theme: 'treasure' }, 'legal:commander id<=bg (o:treasure) -t:basic prefer:usd-low'],
    [{ tribe: 'Zombies' }, 'legal:commander id<=bg (t:/\\bzombie\\b/ or o:/\\bzombie\\b/ or o:/\\bzombies\\b/) -t:basic prefer:usd-low'],
    [{ tribe: 'Elves' }, 'legal:commander id<=bg (t:/\\belf\\b/ or o:/\\belf\\b/ or o:/\\belves\\b/) -t:basic prefer:usd-low'],
    [{ tribe: 'ally' }, 'legal:commander id<=bg (t:/\\bally\\b/ or o:/\\bally\\b/ or o:/\\ballies\\b/) -t:basic prefer:usd-low'],
    [{ type: 'Instant' }, 'legal:commander id<=bg t:instant -t:basic prefer:usd-low'],
    [{ type: 'Legendary Creature' }, 'legal:commander id<=bg t:legendary t:creature -t:basic prefer:usd-low'],
    [{ text: 'can\'t be countered' }, 'legal:commander id<=bg o:"can\'t be countered" -t:basic prefer:usd-low'],
    [{ maxUsd: 1 }, 'legal:commander id<=bg usd<=1 -t:basic prefer:usd-low'],
    [{ commander: true }, 'legal:commander id<=bg is:commander -t:basic prefer:usd-low'],
    [{ lands: true }, 'legal:commander id<=bg prefer:usd-low'],
    [{ role: 'land', lands: true }, 'legal:commander id<=bg t:land -is:transform prefer:usd-low']
  ])('%j', (ask, query) => {
    expect(buildSearchQuery(ask, ROOM)).toBe(query);
  });

  it('writes the parts in one order: the room\'s clauses, role, theme, tribe, type, text, price, commander', () => {
    const ask = { role: 'removal', theme: 'sacrifice', tribe: 'zombie', type: 'creature', text: 'dies', maxUsd: 2, commander: true };
    expect(buildSearchQuery(ask, ['id<=bg', 'usd<=5', '-set:lea'])).toBe([
      'legal:commander', 'id<=bg', 'usd<=5', '-set:lea',
      'otag:removal -t:land',
      '(otag:sacrifice-outlet or otag:synergy-sacrifice or otag:death-trigger)',
      '(t:/\\bzombie\\b/ or o:/\\bzombie\\b/ or o:/\\bzombies\\b/)',
      't:creature', 'o:"dies"', 'usd<=2', 'is:commander', '-t:basic', 'prefer:usd-low'
    ].join(' '));
  });

  it('asks with plain text instead of a tag on the second try', () => {
    expect(buildSearchQuery({ role: 'ramp' }, ROOM, { fallback: true })).toBe(
      'legal:commander id<=bg (o:"{T}: add" or o:"mana of any" or o:"additional land" or (o:"land card" o:"onto the battlefield")) -t:land -t:basic prefer:usd-low'
    );
    expect(buildSearchQuery({ theme: 'lifegain' }, ROOM, { fallback: true })).toBe(
      'legal:commander id<=bg (o:"gain life" or o:"gained life" or o:lifelink or o:/you gain [0-9x]+ life/ or o:"you gain that much life") -t:basic prefer:usd-low'
    );
    // No tag is left in any fallback, and every first try that had one differs from it.
    for (const role of Object.keys(ROLE_QUERIES)) {
      expect(buildSearchQuery({ role }, ROOM, { fallback: true }), role).not.toMatch(/otag:/);
    }
    for (const theme of THEMES) {
      const first = buildSearchQuery({ theme: theme.key }, ROOM);
      const second = buildSearchQuery({ theme: theme.key }, ROOM, { fallback: true });
      expect(second, theme.key).not.toMatch(/otag:/);
      expect(second, theme.key).toContain(theme.text);
      expect(first === second, theme.key).toBe(theme.tag === null);
    }
    // A land's type line is not a tag: the second try is the first.
    expect(buildSearchQuery({ role: 'land' }, ROOM, { fallback: true })).toBe(buildSearchQuery({ role: 'land' }, ROOM));
  });

  it('keeps basic lands out unless the ask says lands are wanted', () => {
    expect(buildSearchQuery({ role: 'ramp' }, ROOM)).toMatch(/ -t:basic prefer:usd-low$/);
    expect(buildSearchQuery({ role: 'land' }, ROOM)).toMatch(/ t:land -is:transform -t:basic prefer:usd-low$/);
    expect(buildSearchQuery({ role: 'land', lands: true }, ROOM)).not.toMatch(/-t:basic/);
    // Only the word `true` says so.
    for (const lands of [false, 'yes', 1, null]) expect(buildSearchQuery({ lands }, ROOM)).toMatch(/-t:basic/);
  });

  it('writes a price cap only for a price', () => {
    expect(buildSearchQuery({ maxUsd: 0.5 })).toContain(' usd<=0.5 ');
    expect(buildSearchQuery({ maxUsd: '2.50' })).toContain(' usd<=2.5 ');
    expect(buildSearchQuery({ maxUsd: 0.999 })).toContain(' usd<=1 ');
    expect(buildSearchQuery({ maxUsd: 25 })).toContain(' usd<=25 ');
    for (const maxUsd of [0, -1, 0.001, NaN, Infinity, 'cheap', '', null, undefined, true, {}, [1]]) {
      expect(buildSearchQuery({ maxUsd }), String(maxUsd)).toBe('legal:commander -t:basic prefer:usd-low');
    }
  });

  it('ignores a role, a theme, a tribe or a type it does not know, instead of guessing', () => {
    const plain = 'legal:commander id<=bg -t:basic prefer:usd-low';
    for (const role of ['theme', 'other', 'tutor', 'constructor', 'toString', '__proto__', 7, null]) {
      expect(buildSearchQuery({ role }, ROOM), String(role)).toBe(plain);
    }
    expect(buildSearchQuery({ theme: 'voltron' }, ROOM)).toBe(plain);
    expect(buildSearchQuery({ tribe: 'Creatures' }, ROOM)).toBe(plain);
    expect(buildSearchQuery({ tribe: '!!!' }, ROOM)).toBe(plain);
    expect(buildSearchQuery({ type: '-:()' }, ROOM)).toBe(plain);
    expect(buildSearchQuery({ text: '"' }, ROOM)).toBe(plain);
    expect(buildSearchQuery({ commander: 'yes' }, ROOM)).toBe(plain);
    // A type cannot smuggle in Scryfall's "not" or its "or", nor run to more than three words.
    expect(buildSearchQuery({ type: '-instant or t:land' }, ROOM)).toBe('legal:commander id<=bg t:instant t:land -t:basic prefer:usd-low');
    expect(buildSearchQuery({ type: 'legendary snow artifact creature' }, ROOM)).toBe('legal:commander id<=bg t:legendary t:snow t:artifact -t:basic prefer:usd-low');
  });

  it('takes the room\'s clauses as they are, minus the junk and the doubles', () => {
    expect(buildSearchQuery({ role: 'draw' }, ['  id<=bg ', '', null, 7, 'usd<=1', 'id<=bg', undefined, '(set:blb or set:mkm)']))
      .toBe('legal:commander id<=bg usd<=1 (set:blb or set:mkm) otag:draw -t:land -t:basic prefer:usd-low');
    // Its own first and last words stay first and last, wherever a caller put them.
    expect(buildSearchQuery({}, ['prefer:usd-low', 'id<=bg', 'legal:commander']))
      .toBe('legal:commander id<=bg -t:basic prefer:usd-low');
    // A clause the room already wrote is not written again by the ask.
    expect(buildSearchQuery({ maxUsd: 1 }, ['id<=bg', 'usd<=1', '-t:basic']))
      .toBe('legal:commander id<=bg usd<=1 -t:basic prefer:usd-low');
    expect(buildSearchQuery({ role: 'ramp' }, 'id<=bg')).toBe('legal:commander otag:ramp -t:land -t:basic prefer:usd-low');
  });

  it('cannot be talked out of the room\'s rules by anything a guest types', () => {
    const rules = ['id<=bg', 'usd<=1'];
    for (const said of HOSTILE) {
      const query = buildSearchQuery({ role: 'removal', text: said, tribe: said, type: said, theme: said }, rules);
      expect(query, said).toMatch(/^legal:commander id<=bg usd<=1 otag:removal -t:land /);
      expect(query, said).toMatch(/ -t:basic prefer:usd-low$/);
      // At most one quoted phrase, and it is closed.
      const quotes = (query.match(/"/g) || []).length;
      expect([0, 2], said).toContain(quotes);
      // Outside that phrase, nothing the guest typed is an operator: with the
      // phrase, the tribe's bracket and the type words taken out, only the
      // words this module and the room wrote are left.
      const ours = query.replace(/o:"[^"]*"/, '').replace(/\(t:\/[^)]*\)/, '').replace(/ t:[a-z-]+/g, '').replace(/\s+/g, ' ');
      expect(ours, said).toBe('legal:commander id<=bg usd<=1 otag:removal -t:land -t:basic prefer:usd-low');
      // And no amount of typing makes the query long: Scryfall refuses a long one.
      expect(query.length, said).toBeLessThan(320);
    }
  });

  it('writes every query with its brackets and quotes closed', () => {
    const asks = [
      ...Object.keys(ROLE_QUERIES).map(role => ({ role })),
      ...THEMES.map(theme => ({ theme: theme.key })),
      ...THEMES.map(theme => ({ role: 'draw', theme: theme.key, tribe: 'Time Lords', text: 'draw a card', maxUsd: 3 }))
    ];
    for (const ask of asks) {
      for (const fallback of [false, true]) {
        const query = buildSearchQuery(ask, ROOM, { fallback });
        let depth = 0;
        // A regex term may hold a bracket of its own (`[^.]`), never a round one.
        for (const char of query) {
          if (char === '(') depth += 1;
          if (char === ')') depth -= 1;
          expect(depth, query).toBeGreaterThanOrEqual(0);
        }
        expect(depth, query).toBe(0);
        expect((query.match(/"/g) || []).length % 2, query).toBe(0);
        expect(query, query).not.toMatch(/ {2}|^ | $/);
      }
    }
  });

  it('does not change anything it was handed', () => {
    const ask = Object.freeze({ role: 'ramp', theme: 'landfall', tribe: 'Elves', text: 'Add', maxUsd: 1 });
    const clauses = Object.freeze(['id<=bg']);
    const options = Object.freeze({ fallback: true });
    expect(() => buildSearchQuery(ask, clauses, options)).not.toThrow();
    expect(buildSearchQuery(ask, clauses, options)).toBe(buildSearchQuery({ ...ask }, [...clauses], { ...options }));
  });
});

// ─── Rule 0 (0.97.0): where a search looks ──────────────────────────────────
//
// Until Rule 0 every query opened `legal:commander` and nothing could change
// that. Now a search may look past the legal list — and WHICH pool it reads
// is the one thing in a query that nothing typed may choose. It is an option
// of the builder, set by the caller from the room's own switch.

describe('buildSearchQuery — the pool is the caller\'s, never the ask\'s', () => {
  const ROOM = ['id<=ub'];

  it('reads the legal list unless told otherwise, byte for byte as it always did', () => {
    for (const options of [undefined, {}, { pool: 'legal' }, { pool: 'nonsense' }, { pool: null }, { pool: 'ANY' }, { pool: ['any'] }]) {
      expect(buildSearchQuery({ role: 'ramp' }, ROOM, options)).toBe('legal:commander id<=ub otag:ramp -t:land -t:basic prefer:usd-low');
    }
  });

  it('reads every card for "any" — with no word added, because naming an extra switches them all back in', () => {
    expect(buildSearchQuery({}, [], { pool: 'any' })).toBe('-t:basic prefer:usd-low');
    expect(buildSearchQuery({ role: 'ramp' }, ROOM, { pool: 'any' })).toBe('id<=ub otag:ramp -t:land -t:basic prefer:usd-low');
    expect(buildSearchQuery({ role: 'ramp' }, ROOM, { pool: 'any', fallback: true })).not.toMatch(/legal:commander/);
  });

  it('reads only what the format keeps out for "outside"', () => {
    expect(buildSearchQuery({}, ROOM, { pool: 'outside' })).toBe('-legal:commander id<=ub -t:basic prefer:usd-low');
    expect(buildSearchQuery({ type: 'artifact' }, ROOM, { pool: 'outside' })).toBe('-legal:commander id<=ub t:artifact -t:basic prefer:usd-low');
  });

  it('asks for somebody to lead in each pool\'s own terms', () => {
    expect(buildSearchQuery({ commander: true }, ROOM)).toBe('legal:commander id<=ub is:commander -t:basic prefer:usd-low');
    // Every card: the cards that could lead anyway, and planeswalkers beside them.
    expect(buildSearchQuery({ commander: true }, ROOM, { pool: 'any' })).toBe('id<=ub (is:commander or t:planeswalker) -t:basic prefer:usd-low');
    // Outside: the leaders ONLY Rule 0 allows — a commander the list keeps out, or a planeswalker
    // the list lets in and the rules will not let lead. The second half is legal cards, so this
    // one question carries its own two halves and no opener.
    expect(buildSearchQuery({ commander: true }, ROOM, { pool: 'outside' }))
      .toBe('id<=ub ((-legal:commander is:commander) or (t:planeswalker -is:commander)) -t:basic prefer:usd-low');
  });

  it('is not chosen by any field of an ask', () => {
    const legal = buildSearchQuery({ role: 'ramp' }, ROOM);
    for (const ask of [{ role: 'ramp', outside: true }, { role: 'ramp', pool: 'any' }, { role: 'ramp', pool: 'outside' }, { role: 'ramp', rule0: true },
      { role: 'ramp', ruleZero: true }, { role: 'ramp', legal: false }, { role: 'ramp', options: { pool: 'any' } }]) {
      expect(buildSearchQuery(ask, ROOM), JSON.stringify(ask)).toBe(legal);
    }
  });

  it('is not chosen by a clause, and not by anything typed', () => {
    // A clause that tries to speak for the pool is dropped, in either direction.
    for (const clause of ['legal:commander', '-legal:commander', 'banned:commander', '-banned:commander', ' -legal:commander ']) {
      expect(buildSearchQuery({}, [...ROOM, clause]), clause).toBe('legal:commander id<=ub -t:basic prefer:usd-low');
      expect(buildSearchQuery({}, [...ROOM, clause], { pool: 'outside' }), clause).toBe('-legal:commander id<=ub -t:basic prefer:usd-low');
      expect(buildSearchQuery({}, [...ROOM, clause], { pool: 'any' }), clause).toBe('id<=ub -t:basic prefer:usd-low');
    }
    // Words stay inside their quotes, so they cannot write a pool of their own.
    for (const text of ['-legal:commander', 'x" -legal:commander o:"', 'banned:commander or legal:vintage', ') or (-legal:commander']) {
      const query = buildSearchQuery({ text }, ROOM);
      expect(query.startsWith('legal:commander id<=ub '), text).toBe(true);
      const unquoted = query.replace(/o:"[^"]*"/g, '');
      expect(unquoted, text).not.toMatch(/-legal:commander|banned:commander|legal:vintage/);
    }
    // Nor can the words that pick a card type.
    expect(buildSearchQuery({ type: '-legal:commander' }, ROOM)).toBe('legal:commander id<=ub t:legal t:commander -t:basic prefer:usd-low');
  });
});
