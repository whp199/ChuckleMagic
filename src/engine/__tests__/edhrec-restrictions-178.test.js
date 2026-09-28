// EDHREC cluster 178 — combat restrictions and small triggers: "This creature
// can't attack or block unless you have the city's blessing" (Wayward
// Swordtooth) and "… unless you control seven or more lands" (Topiary
// Stomper), "Skrelv can't block", "When you play another land" (City of
// Traitors), "Whenever you put one or more +1/+1 counters on this creature"
// (Exemplar of Light), "Whenever a Dwarf you control becomes tapped" and "an
// artifact or Dragon card" (Magda, Brazen Outlaw), "Whenever a spell or
// ability you control counters a spell" (Baral), "Other non-Human creatures
// you control get +1/+1 and have undying" (Mikaeus, the Unhallowed), "This
// creature can't be blocked this turn" (Ghostly Pilferer) and "Target
// commander gains lifelink" (Witch's Clinic). Every oracle string is real
// Scryfall text (fixtures/edhrec-restrictions-178.json).
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-restrictions-178.json';
import { fourSeatState } from './deckd.fixture';
import { compileAbilities, toMutations, triggerTargetSpec, matchesSearchFilter } from '../abilities';
import { applyMutations } from '../mutations';
import { emitEvent, stackPendingTappedTriggers } from '../events';
import { resolveScriptedItem } from '../resolution';
import { effectiveStats, computeStatics } from '../statics';
import { tappedTriggerRecords, queueTappedTriggers } from '../tappedTriggers';
import { hasKeywordWithStatics, canDeclareAttacker } from '../../services/rules';
import { blockPairError } from '../../services/combat';

let seq = 0;
const card = (name, side, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${side}_${name.replace(/\W+/g, '_')}_${++seq}`,
  owner: side, enteredAt: seq, counters: {}, tapped: false, summoningSickness: false, ...extra });
const ctx = { forceStackTriggers: true, tokensData: {} };
const stackedBy = (s, name) => s.stack.filter(i => i.card.isTrigger && i.card.originalCard?.name === name);
const resolve = (s, item) => { const r = resolveScriptedItem(s, item, ctx); expect(r.handled).toBe(true); return r.state; };
const live = (s, c) => s[`${c.owner}Battlefield`].find(x => x.instanceId === c.instanceId);
const activated = (c, re = /./) => compileAbilities(c).find(a => a.kind === 'activated' && re.test(a.raw || ''));

describe('combat restrictions', () => {
  it('Wayward Swordtooth attacks and blocks only with the city\'s blessing', () => {
    const tooth = card('Wayward Swordtooth', 'player'), bears = card('Grizzly Bears', 'ai');
    const s = fourSeatState({ playerBattlefield: [tooth], aiBattlefield: [bears] });
    const st = computeStatics(s);
    expect(canDeclareAttacker(tooth, st).ok).toBe(false);
    expect(blockPairError(bears, tooth, st)).toBeTruthy();
    const blessed = { ...s, cityBlessing: { player: true } };
    const bst = computeStatics(blessed);
    expect(canDeclareAttacker(tooth, bst).ok).toBe(true);
    expect(blockPairError(bears, tooth, bst)).toBeNull();
  });
  it('Topiary Stomper needs seven lands', () => {
    const stomper = card('Topiary Stomper', 'player');
    const lands = n => Array.from({ length: n }, () => card('Forest', 'player'));
    expect(canDeclareAttacker(stomper, computeStatics(fourSeatState({ playerBattlefield: [stomper, ...lands(6)] }))).ok).toBe(false);
    expect(canDeclareAttacker(stomper, computeStatics(fourSeatState({ playerBattlefield: [stomper, ...lands(7)] }))).ok).toBe(true);
  });
  it('Skrelv can\'t block — its own name reads as "this creature"', () => {
    const skrelv = card('Skrelv, Defector Mite', 'player'), bears = card('Grizzly Bears', 'ai');
    const s = fourSeatState({ playerBattlefield: [skrelv], aiBattlefield: [bears] });
    expect(blockPairError(bears, skrelv, computeStatics(s))).toMatch(/can't block/);
  });
  it('Ghostly Pilferer discards to become unblockable this turn', () => {
    const pilferer = card('Ghostly Pilferer', 'player');
    const s = fourSeatState({ playerBattlefield: [pilferer] });
    const done = applyMutations(s, toMutations(activated(pilferer, /Discard/), { state: s, controller: 'player', sourceCard: pilferer }), 'player', ctx);
    expect(hasKeywordWithStatics(live(done, pilferer), 'unblockable', computeStatics(done))).toBe(true);
  });
});

describe('triggers', () => {
  it('City of Traitors is sacrificed when its controller plays another land, not when it is played', () => {
    const city = card('City of Traitors', 'player'), forest = card('Forest', 'player');
    const s = fourSeatState({ playerBattlefield: [city, forest] });
    expect(stackedBy(emitEvent(s, { type: 'landPlayed', controller: 'player', subject: city }, ctx).state, 'City of Traitors')).toHaveLength(0);
    expect(stackedBy(emitEvent(s, { type: 'landPlayed', controller: 'ai', subject: card('Forest', 'ai') }, ctx).state, 'City of Traitors')).toHaveLength(0);
    const played = emitEvent(s, { type: 'landPlayed', controller: 'player', subject: forest }, ctx).state;
    const done = resolve(played, stackedBy(played, 'City of Traitors')[0]);
    expect(live(done, city)).toBeUndefined();
    expect(done.playerGraveyard.map(c => c.name)).toContain('City of Traitors');
  });
  it('Exemplar of Light draws when its controller puts +1/+1 counters on it, once each turn', () => {
    const exemplar = card('Exemplar of Light', 'player');
    const s = fourSeatState({ playerBattlefield: [exemplar], playerLibrary: [card('Forest', 'player'), card('Forest', 'player')] });
    const grown = applyMutations(s, [{ type: 'ADD_COUNTER', cardId: exemplar.instanceId, counterType: '+1/+1', amount: 1 }], 'player', ctx);
    const item = stackedBy(grown, 'Exemplar of Light').find(i => /counters on this creature/i.test(i.card.ability?.trigger || ''));
    expect(item).toBeTruthy();
    const drawn = resolve(grown, item);
    expect(drawn.playerHand).toHaveLength(1);
    const again = applyMutations({ ...drawn, stack: [] }, [{ type: 'ADD_COUNTER', cardId: exemplar.instanceId, counterType: '+1/+1', amount: 1 }], 'player', ctx);
    expect(stackedBy(again, 'Exemplar of Light')).toHaveLength(0);
    // Another seat's counters are not "you put".
    const theirs = applyMutations(s, [{ type: 'ADD_COUNTER', cardId: exemplar.instanceId, counterType: '+1/+1', amount: 1 }], 'ai', ctx);
    expect(stackedBy(theirs, 'Exemplar of Light')).toHaveLength(0);
  });
  it('Magda makes a Treasure when a Dwarf its controller controls becomes tapped, not a Bear', () => {
    const magda = card('Magda, Brazen Outlaw', 'player'), trader = card('Dwarven Trader', 'player', { tapped: true }), bears = card('Grizzly Bears', 'player', { tapped: true });
    const s = fourSeatState({ playerBattlefield: [magda, trader, bears] });
    expect(tappedTriggerRecords(s, [bears.instanceId])).toHaveLength(0);
    const queued = queueTappedTriggers(s, tappedTriggerRecords(s, [trader.instanceId]));
    const stacked = stackPendingTappedTriggers(queued, ctx);
    const item = stackedBy(stacked, 'Magda, Brazen Outlaw')[0];
    expect(item).toBeTruthy();
    expect(resolve(stacked, item).playerBattlefield.filter(c => /Treasure/.test(c.name))).toHaveLength(1);
  });
  it('Magda\'s search takes an artifact or a Dragon', () => {
    const search = activated(card('Magda, Brazen Outlaw', 'player'), /Search/).effects.find(e => e.kind === 'search');
    expect([card('Sol Ring', 'player'), card('Shivan Dragon', 'player'), card('Grizzly Bears', 'player')].map(c => matchesSearchFilter(c, search.filter))).toEqual([true, true, false]);
  });
  it('Baral loots when its controller counters a spell, not when someone else does', () => {
    const baral = card('Baral, Chief of Compliance', 'player');
    const bolt = { instanceId: 'stack_bolt', card: card('Lightning Bolt', 'ai'), controller: 'ai', targetCardId: 'player' };
    const s = fourSeatState({ playerBattlefield: [baral], stack: [bolt], playerLibrary: [card('Island', 'player')] });
    const countered = applyMutations(s, [{ type: 'COUNTER_STACK_ITEM', stackItemId: 'stack_bolt', filter: { any: true } }], 'player', ctx);
    expect(countered.stack.some(i => i.instanceId === 'stack_bolt')).toBe(false);
    expect(stackedBy(countered, 'Baral, Chief of Compliance')).toHaveLength(1);
    const theirs = applyMutations(s, [{ type: 'COUNTER_STACK_ITEM', stackItemId: 'stack_bolt', filter: { any: true } }], 'ai2', ctx);
    expect(stackedBy(theirs, 'Baral, Chief of Compliance')).toHaveLength(0);
  });
});

describe('grants', () => {
  it('Mikaeus gives other non-Human creatures +1/+1 and undying; Humans and itself are left out', () => {
    const mikaeus = card('Mikaeus, the Unhallowed', 'player'), bears = card('Grizzly Bears', 'player'), human = card('Elite Vanguard', 'player'), theirs = card('Grizzly Bears', 'ai');
    const s = fourSeatState({ playerBattlefield: [mikaeus, bears, human], aiBattlefield: [theirs] });
    const st = computeStatics(s);
    expect(effectiveStats(s, bears)).toEqual(expect.objectContaining({ power: 3, toughness: 3 }));
    expect(hasKeywordWithStatics(bears, 'undying', st)).toBe(true);
    expect(effectiveStats(s, human).power).toBe(2);
    expect(hasKeywordWithStatics(human, 'undying', st)).toBe(false);
    expect(effectiveStats(s, mikaeus).power).toBe(5);
    expect(effectiveStats(s, theirs).power).toBe(2);
  });
  it('Witch\'s Clinic aims only at a commander and gives it lifelink', () => {
    const clinic = card('Witch\'s Clinic', 'player'), commander = card('Grizzly Bears', 'ai', { isCommander: true }), bears = card('Grizzly Bears', 'ai');
    const ability = activated(clinic, /lifelink/);
    const spec = triggerTargetSpec(ability, clinic);
    const s = fourSeatState({ playerBattlefield: [clinic], aiBattlefield: [commander, bears] });
    const st = computeStatics(s);
    expect([spec.legal(commander, st, s), spec.legal(bears, st, s)]).toEqual([true, false]);
    const done = applyMutations(s, toMutations(ability, { state: s, controller: 'player', sourceCard: clinic, targetId: commander.instanceId }), 'player', ctx);
    expect(hasKeywordWithStatics(live(done, commander), 'lifelink', computeStatics(done))).toBe(true);
  });
});
