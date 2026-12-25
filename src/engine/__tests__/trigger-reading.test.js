// 0.102 — a trigger phrase is read whole or not at all (CR 603.1, 603.2). The
// readers used to find the event in the middle of a phrase and step over the
// words they did not know, so "attacks while you control a creature with power
// 4 or greater" was every attack. engine/triggerReading.js claims each word,
// engine/triggerChecks.js enforces what it claimed, and anything left over makes
// the ability unread. Here: real phrases of every event the bus knows are read
// whole, and the same phrases with words nobody has seen are refused, wherever
// the words stand. The nonsense is the point: no list of bad words could pass.
import { describe, it, expect } from 'vitest';
import { compileAbilities } from '../abilities';
import { triggerEventsOf } from '../abilityTriggers';
import { EVENT_CATALOG } from '../events';
import { matchEffect } from '../effects';
import { readTriggerPhrase, readIfCondition } from '../triggerReading';
import { unenforcedParts } from '../triggerChecks';
import { perm } from './deckd.fixture';

// Printed phrases, by the event the bus delivers for them.
const PHRASES = {
  etb: ['When this creature enters', 'Whenever another creature you control enters', 'Whenever this creature or another Elf you control enters', 'Whenever a nontoken creature you control with power 3 or greater enters',
    'Whenever a creature with flying enters under your control', 'Whenever an artifact or enchantment an opponent controls enters', 'When this creature enters or dies', 'When you cast this spell and when this creature enters'],
  landfall: ['Whenever a land you control enters', 'Whenever a land you control enters tapped'],
  attack: ['Whenever this creature attacks', 'Whenever this creature attacks while you control a creature with power 4 or greater', 'Whenever a creature you control attacks alone', 'Whenever equipped creature attacks',
    'Whenever this creature attacks the player with the most life or tied for most life', 'Whenever a creature an opponent controls attacks you', "Whenever this creature attacks while you don't control another Dinosaur", 'Whenever a Zombie token you control attacks'],
  attackDeclared: ['Whenever you attack', 'Whenever you attack with two or more creatures', 'Whenever this creature and at least two other creatures attack', 'Whenever you attack while creatures you control have total power 8 or greater'],
  attackUnblocked: ["Whenever this creature attacks and isn't blocked"],
  playerAttack: ['Whenever you attack a player', 'Whenever enchanted player is attacked', 'Whenever two or more creatures you control attack a player'],
  unblockedOnYou: ["Whenever one or more creatures an opponent controls attack you and aren't blocked"],
  block: ['Whenever this creature blocks', 'Whenever a creature you control with defender blocks', 'Whenever this creature blocks a creature with flying', 'Whenever this creature becomes blocked by a green creature'],
  blocksThat: ['Whenever this creature blocks or becomes blocked by a creature', 'Whenever this creature blocks or becomes blocked by a nonblack creature'],
  becomesBlocked: ['Whenever this creature becomes blocked', 'Whenever this creature blocks or becomes blocked by one or more Orcs'],
  damageDealt: ['Whenever this creature deals damage', 'Whenever this creature deals combat damage to a creature', 'Whenever a source you control deals noncombat damage to an opponent', 'Whenever an opponent is dealt noncombat damage', 'Whenever equipped creature deals combat damage to an opponent'],
  combatDamageToPlayer: ['Whenever this creature deals combat damage to a player', 'Whenever a Ninja you control deals combat damage to a player'],
  combatDamageBatch: ['Whenever one or more creatures you control deal combat damage to a player', 'Whenever one or more creatures you control with flying deal combat damage to a player'],
  combatDamageBatchAll: ['Whenever one or more creatures you control deal combat damage to one or more players'],
  combatDamagedYou: ['Whenever one or more creatures deal combat damage to you'],
  damageReceived: ['Whenever this creature is dealt damage', 'Whenever this creature is dealt combat damage'],
  dies: ['When this creature dies', 'Whenever another creature you control dies', 'Whenever a nontoken creature dies', 'Whenever a creature an opponent controls with a +1/+1 counter on it dies', 'When enchanted creature dies'],
  leavesBattlefield: ['When this enchantment leaves the battlefield', 'Whenever a permanent you control leaves the battlefield during your turn'],
  leftBatch: ['Whenever one or more other creatures die', 'Whenever one or more permanents you control leave the battlefield'],
  enteredBatch: ['Whenever one or more other creatures you control with power 2 or less enter'],
  tokenEnters: ['Whenever one or more tokens you control enter'],
  tokenCreated: ['Whenever you create a token', 'Whenever you create a Blood token'],
  graveyardCardLeft: ['Whenever a creature card leaves your graveyard', 'Whenever a card leaves your graveyard during your turn'],
  graveyardCardArrived: ['Whenever a creature card is put into a graveyard from anywhere other than the battlefield', 'Whenever a land card is put into your graveyard from anywhere'],
  graveyardLeft: ['Whenever one or more creature cards leave your graveyard', 'Whenever one or more cards leave your graveyard during your turn'],
  cast: ['Whenever you cast a spell', 'Whenever you cast an instant or sorcery spell', 'Whenever you cast your second spell each turn', 'Whenever an opponent casts a noncreature spell', 'Whenever you cast a spell with mana value 5 or greater',
    'Whenever an opponent casts an instant spell other than the first instant spell that player casts each turn', 'Whenever you cast a red spell from your hand', 'Whenever a player casts a creature spell during your turn'],
  spellCopied: ['Whenever you cast or copy an instant or sorcery spell'],
  spellCountered: ['Whenever a spell or ability you control counters a spell'],
  becameTarget: ['Whenever this creature becomes the target of a spell or ability an opponent controls', 'Whenever this creature becomes the target of a spell you control for the first time each turn'],
  abilityActivated: ['Whenever you activate a loyalty ability'],
  boasted: ['Whenever you activate a boast ability'],
  draw: ['Whenever you draw a card', 'Whenever you draw your second card each turn', 'Whenever an opponent draws a card except the first one they draw in each of their draw steps'],
  discard: ['Whenever you discard a card', 'Whenever an opponent discards a land card'],
  cardsDiscarded: ['Whenever you discard one or more cards', 'Whenever you discard one or more land cards'],
  cycle: ['When you cycle this card'],
  milled: ['Whenever one or more nonland cards are milled'],
  cardsExiled: ['Whenever one or more cards are put into exile from your library and/or your graveyard'],
  lookedTop: ['Whenever you scry', 'Whenever you surveil'],
  explored: ['Whenever a creature you control explores'],
  exploited: ['When this creature exploits a creature'],
  librarySearched: ['Whenever an opponent searches their library'],
  collectEvidence: ['Whenever you collect evidence'],
  playFromExile: ['Whenever you play a card from exile'],
  landPlayed: ['Whenever an opponent plays a land'],
  lifeGained: ['Whenever you gain life', 'Whenever you gain life for the first time each turn', 'Whenever an opponent gains life'],
  lifeLost: ['Whenever you lose life', 'Whenever an opponent loses life'],
  damagePrevented: ['Whenever damage that would be dealt to you is prevented'],
  sacrificed: ['Whenever you sacrifice a permanent', 'Whenever you sacrifice another creature', 'Whenever a player sacrifices a Food'],
  countersPlaced: ['Whenever one or more +1/+1 counters are put on this creature', 'Whenever you put one or more +1/+1 counters on a creature you control'],
  playerCountersPlaced: ['Whenever you get one or more {E}'],
  proliferated: ['Whenever you proliferate'],
  untapped: ['Whenever this creature becomes untapped'],
  becameTapped: ['Whenever this creature becomes tapped', 'Whenever one or more nontoken creatures you control become tapped', 'Whenever a land an opponent controls becomes tapped'],
  untapStepUntaps: ['Whenever you untap one or more permanents during your untap step'],
  turnedFaceUp: ['When this creature is turned face up', 'Whenever a permanent you control is turned face up'],
  transformed: ['Whenever this creature enters or transforms into Plain Tester'],
  mutated: ['Whenever this creature mutates'],
  becameMonstrous: ['When this creature becomes monstrous'],
  becameRenowned: ['When this creature becomes renowned'],
  exerted: ['Whenever you exert a creature'],
  enlisted: ['Whenever this creature enlists a creature'],
  plotted: ['When this card becomes plotted'],
  unattached: ['Whenever this Equipment becomes unattached from a permanent'],
  completedDungeon: ['Whenever you complete a dungeon'],
  diceRolled: ['Whenever you roll one or more dice'],
  coinFlipWon: ['Whenever you win a coin flip'],
  clashWon: ['Whenever you win a clash'],
  crimeCommitted: ['Whenever you commit a crime'],
  expend: ['Whenever you expend 4'],
  ringTempts: ['Whenever the Ring tempts you'],
  ringBearerChosen: ['Whenever you choose a creature as your Ring-bearer'],
  dayNightChanged: ['Whenever day becomes night or night becomes day'],
  doorUnlocked: ['When you unlock this door'],
  roomUnlocked: ['Whenever you fully unlock a Room'],
  classLevel: ['When this Class becomes level 2'],
  upkeep: ['At the beginning of your upkeep', "At the beginning of each opponent's upkeep", 'At the beginning of each upkeep'],
  drawStep: ['At the beginning of your draw step'],
  firstMain: ['At the beginning of your first main phase'],
  secondMain: ['At the beginning of your second main phase'],
  beginCombat: ['At the beginning of combat on your turn', 'At the beginning of each combat'],
  endCombat: ['At end of combat'],
  endStep: ['At the beginning of your end step', 'At the beginning of each end step'],
  controlNone: ['When you control no Islands'],
  typeThreshold: ['When you control seven or more Thrulls'],
  counterThreshold: ['When this artifact has twenty or more charge counters on it'],
  noCounters: ['When this enchantment has no +1/+1 counters on it'],
  flipState: ['When you have 30 or more life'],
  nonOwnerControl: ["When a player other than this creature's owner controls it"]
};
const ALL = Object.entries(PHRASES).flatMap(([event, phrases]) => phrases.map(phrase => [event, phrase]));
const abilityOf = line => { const read = compileAbilities(perm('player', 'x', 'Plain Tester', 'Creature — Elf Warrior', { power: '2', toughness: '2', rulesText: line })).filter(a => a.kind === 'triggered'); return read; };
const refused = a => !!a.unreadTrigger && a.effects.every(e => e.kind === 'unparsed');
// Of a trigger with two events the half without the strange word may stand (hearing-halves.test.js).
const unread = line => { const read = abilityOf(line); return read.length > 0 && read.every(a => refused(a) || !/gribbled/.test(a.trigger) && read.some(b => b.otherHalfOf === a.id && refused(b))); };

const TAILS = ['while the moon is gribbled', 'with a gribbled hat', 'during a gribbled year', 'for the gribbled time this game', 'unless you own a gribbled cat', 'while you control a gribbled creature', 'gribbledly'];
const IFS = ['if the moon is gribbled', 'if you control a gribbled permanent', 'if it was gribbled', "if an opponent hasn't gribbled this turn"];
const RIDERS = ['This ability triggers only while the moon is gribbled.', 'Do this only twice each gribbled turn.'];

describe('a trigger phrase is read whole', () => {
  it('every event the bus knows has a phrase here, but for those the engine writes itself', () => {
    expect(Object.keys(EVENT_CATALOG).filter(e => !PHRASES[e])).toEqual(['sagaChapter', 'tappedForMana'].filter(e => EVENT_CATALOG[e] && !PHRASES[e]));
  });
  it.each(ALL)('%s: "%s"', (event, phrase) => {
    const [ability] = abilityOf(`${phrase}, draw a card.`);
    expect(ability.unreadTrigger ?? '').toBe('');
    expect(ability.effects.map(e => e.kind)).toEqual(['draw']);
    expect(triggerEventsOf(ability.trigger)).toContain(event);
    // Nothing the grammar claims goes without a check.
    expect(unenforcedParts(readTriggerPhrase(phrase))).toEqual([]);
  });
});

describe('a phrase with words nobody knows is refused', () => {
  it.each(ALL)('%s: "%s"', (event, phrase) => {
    const words = phrase.split(' '), told = [];
    for (let at = 1; at <= words.length; at++) told.push(`${[...words.slice(0, at), 'gribbled', ...words.slice(at)].join(' ')}, draw a card.`);
    for (const tail of TAILS) told.push(`${phrase} ${tail}, draw a card.`);
    for (const cond of IFS) told.push(`${phrase}, ${cond}, draw a card.`);
    for (const rider of RIDERS) told.push(`${phrase}, draw a card. ${rider}`);
    expect(told.filter(line => !unread(line))).toEqual([]);
  });

  it('the readers by rules text do not answer for an ability whose trigger is unread', () => {
    const card = line => { const base = perm('player', 'x', 'Plain Tester', 'Artifact', { rulesText: line }); return { name: 'Plain Tester Trigger', isTrigger: true, originalCard: base, ability: compileAbilities(base)[0], rulesText: base.rulesText }; };
    const back = 'At the beginning of your end step, return target creature card from your graveyard to the battlefield.';
    const odd = [card(back.replace('step,', 'step while the moon is gribbled,')), card(back.replace('step,', 'step, if the moon is gribbled,')), card(`${back} This ability triggers only twice each gribbled turn.`)];
    expect(card(back).ability.unreadTrigger).toBeUndefined();
    expect(matchEffect(card(back))).toBeTruthy();
    expect(odd.map(c => !!c.ability.unreadTrigger)).toEqual([true, true, true]);
    expect(odd.map(matchEffect)).toEqual([null, null, null]);
  });

  it('an ability word or a flavour name may stand before the phrase (CR 207.2c), a condition may not', () => {
    for (const word of ['Raid', 'Ferocious', 'A Name Nobody Printed Yet']) expect(unread(`${word} — Whenever this creature attacks, draw a card.`)).toBe(false);
    const before = compileAbilities(perm('player', 'x', 'Plain Tester', 'Creature — Elf', { rulesText: 'While the moon is gribbled, whenever this creature attacks, draw a card.' }));
    expect(before.flatMap(a => a.effects.map(e => e.kind))).toEqual(['unparsed']);
    // An ability word of several words is printed like this, a flavour name Like This.
    for (const word of ['Pack tactics', 'Will of the council', 'In You, All Things Are Possible']) expect(unread(`${word} — Whenever this creature attacks, draw a card.`), word).toBe(false);
    for (const word of ['Only on Tuesdays', 'While Nobody Looks', 'Moon and stars gribbled']) expect(unread(`${word} — Whenever this creature attacks, draw a card.`), word).toBe(true);
    for (const limit of ['As long as you control a Kraken', 'If you control a Kraken', 'Raid — As long as you control a Kraken']) expect(unread(`${limit}, whenever this creature attacks, draw a card.`), limit).toBe(true);
  });

  it('a comma after the event does not end what is said of it', () => {
    expect(unread('Whenever this creature attacks, except the first one each turn, draw a card.')).toBe(true);
    expect(unread("Whenever this creature attacks, draw a card. Ignore this ability unless you control a Kraken.")).toBe(true);
    expect(unread("Whenever this creature attacks, draw a card. It doesn't trigger unless you control a Kraken.")).toBe(true);
  });

  it('an "if" the ability does enforce is read, word for word', () => {
    expect(readIfCondition('if you control a creature with power 4 or greater')).toBeTruthy();
    expect(readIfCondition('if you control a gribbled creature with power 4 or greater')).toBeNull();
    expect(readIfCondition('if you control a creature with power 4 or greater and the moon is gribbled')).toBeNull();
  });
});
