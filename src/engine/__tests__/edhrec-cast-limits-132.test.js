// EDHREC cluster 132b — the cast limits: Archon of Emeria and Rule of Law
// (one spell a turn), Deafening Silence (one noncreature), Ethersworn
// Canonist (one nonartifact), Teferi, Time Raveler (sorcery timing for the
// opponents; its +1 and "up to one" −3), Void Winnower (even mana values,
// casting and blocking), and the lands that enter tapped under Archon of
// Emeria and Kismet. Every oracle string is real Scryfall text.
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-stax-132.json';
import { fourSeatState, human } from './deckd.fixture';
import { compileAbilities, toMutations } from '../abilities';
import { applyMutations, enterBattlefield } from '../mutations';
import { canCastNow } from '../../services/rules';
import { validateAiAction } from '../../services/aiValidation';
import { respondableOptions } from '../priority';
import { cheapestHeldInstant } from '../manaHold';
import { computeStatics, castRestrictionsFor } from '../statics';
import { blockPairError } from '../../services/combat';
import { progressPhase } from '../../services/gameEngine';
import { pushSpellToStack } from '../events';
import { generateDummyActions } from '../../services/dummyAi';
import { applyAiAction } from '../aiExecutor';
import { canRestorePendingRequests } from '../../services/captureEligibility';

let seq = 0;
const card = (name, side = 'player', extra = {}) => {
  const printed = fixture.cards.find(c => c.name === name);
  if (!printed) throw new Error(`no fixture card ${name}`);
  return { ...printed, keywords: [...(printed.keywords || [])], instanceId: `${side}_${name.replace(/\W+/g, '_')}_${++seq}`, owner: side,
    enteredAt: seq, counters: {}, tapped: false, summoningSickness: false, ...extra };
};
const lands = (name, n, side = 'player') => Array.from({ length: n }, () => card(name, side));
const board = over => fourSeatState({ activePlayer: 'player', priorityPlayer: 'player', currentPhase: 'main1', ...over });
const cast = (s, side, counts) => ({ ...s, spellsCastThisTurn: { ...(s.spellsCastThisTurn || {}), [side]: counts } });

describe('one spell a turn', () => {
  it("Archon of Emeria refuses a second spell for every seat, its controller's too", () => {
    const bolt = card('Lightning Bolt'), opt = card('Opt', 'ai');
    const s = cast(cast(board({ aiBattlefield: [card('Archon of Emeria', 'ai')], playerHand: [bolt], aiHand: [opt] }), 'player', { all: 1, noncreature: 1 }), 'ai', { all: 1, noncreature: 1 });
    expect(canCastNow(bolt, s, 'player').reason).toBe("AI's Archon of Emeria: you can't cast more than one spell each turn.");
    expect(canCastNow(opt, { ...s, activePlayer: 'ai', priorityPlayer: 'ai' }, 'ai').ok).toBe(false);
    const fresh = board({ aiBattlefield: [card('Archon of Emeria', 'ai')], playerHand: [bolt] });
    expect(canCastNow(bolt, fresh, 'player').ok).toBe(true);
  });
  it('the engine seat is refused by the validator and no response window offers the spell', () => {
    const bolt = card('Lightning Bolt', 'ai');
    const s = cast(board({ activePlayer: 'player', priorityPlayer: 'ai', playerBattlefield: [card('Rule of Law')], aiHand: [bolt],
      aiBattlefield: lands('Mountain', 2, 'ai'), stack: [{ instanceId: 'x', controller: 'player', card: card('Opt') }] }), 'ai', { all: 1, noncreature: 1 });
    expect(validateAiAction(s, { type: 'CAST_SPELL', cardId: bolt.instanceId, targetPlayer: 'player' }).ok).toBe(false);
    expect(respondableOptions(s, 'ai').spells.some(o => o.card.instanceId === bolt.instanceId)).toBe(false);
  });
  it('Deafening Silence counts noncreature spells only', () => {
    const bears = card('Grizzly Bears'), opt = card('Opt');
    const s = cast(board({ aiBattlefield: [card('Deafening Silence', 'ai')], playerHand: [bears, opt] }), 'player', { all: 1, noncreature: 1 });
    expect(canCastNow(bears, s, 'player').ok).toBe(true);
    expect(canCastNow(opt, s, 'player').reason).toContain('one noncreature spell each turn');
  });
  it('Ethersworn Canonist: after an artifact any spell; after a nonartifact only artifacts', () => {
    const opt = card('Opt'), ring = card('Sol Ring');
    const afterRing = cast(board({ aiBattlefield: [card('Ethersworn Canonist', 'ai')], playerHand: [opt, ring] }), 'player', { all: 1, noncreature: 1, artifact: 1 });
    expect(canCastNow(opt, afterRing, 'player').ok).toBe(true);
    const afterOpt = cast(afterRing, 'player', { all: 1, noncreature: 1 });
    expect(canCastNow(opt, afterOpt, 'player').reason).toContain("can't cast another");
    expect(canCastNow(ring, afterOpt, 'player').ok).toBe(true);
  });
  it('the spell count learns artifact spells', () => {
    const s = board({});
    const one = pushSpellToStack(s, { instanceId: 'st1', controller: 'player', card: card('Sol Ring') }, { tokensData: [] }).state;
    expect(one.spellsCastThisTurn.player).toMatchObject({ all: 1, noncreature: 1, artifact: 1 });
    const two = pushSpellToStack(one, { instanceId: 'st2', controller: 'player', card: card('Opt') }, { tokensData: [] }).state;
    expect(two.spellsCastThisTurn.player).toMatchObject({ all: 2, noncreature: 2, artifact: 1 });
  });
});

describe('the practice seat under one spell a turn', () => {
  it('proposes one spell, the bigger one', () => {
    const s = board({ activePlayer: 'ai', priorityPlayer: 'ai', playerBattlefield: [card('Archon of Emeria')],
      aiHand: [card('Grizzly Bears', 'ai'), card('Serra Angel', 'ai')], aiBattlefield: [...lands('Plains', 5, 'ai'), ...lands('Forest', 2, 'ai')], aiLibrary: lands('Plains', 5, 'ai') });
    const casts = (generateDummyActions(s).actions || []).filter(a => a.type === 'CAST_SPELL');
    expect(casts.length).toBe(1);
    expect(s.aiHand.find(c => c.instanceId === casts[0].cardId).name).toBe('Serra Angel');
  });
});

describe('Teferi, Time Raveler', () => {
  const teferiBoard = over => board({ aiBattlefield: [card('Teferi, Time Raveler', 'ai')], ...over });
  it("the opponents cast only at sorcery timing; Teferi's controller is free", () => {
    const bolt = card('Lightning Bolt');
    expect(canCastNow(bolt, teferiBoard({ activePlayer: 'ai', priorityPlayer: 'player' }), 'player').reason).toContain('only any time you could cast a sorcery');
    expect(canCastNow(bolt, teferiBoard({ currentPhase: 'upkeep' }), 'player').ok).toBe(false);
    expect(canCastNow(bolt, teferiBoard({ stack: [{ instanceId: 'x', controller: 'ai', card: card('Opt', 'ai') }] }), 'player').ok).toBe(false);
    expect(canCastNow(bolt, teferiBoard(), 'player').ok).toBe(true);
    const own = card('Lightning Bolt', 'ai');
    expect(canCastNow(own, teferiBoard({ activePlayer: 'player', priorityPlayer: 'ai', currentPhase: 'upkeep' }), 'ai').ok).toBe(true);
  });
  it('the engine seat holds no mana for an instant it cannot cast on another turn', () => {
    const s = board({ activePlayer: 'ai', priorityPlayer: 'ai', playerBattlefield: [card('Teferi, Time Raveler')], aiHand: [card('Lightning Bolt', 'ai')], aiBattlefield: lands('Mountain', 2, 'ai') });
    expect(castRestrictionsFor(s, 'ai').map(r => r.kind)).toEqual(['sorcery']);
    expect(cheapestHeldInstant(s, 'ai')).toBeNull();
  });
  it('+1: sorceries as though they had flash until the next turn; −3: up to one target, then draw', () => {
    const teferi = card('Teferi, Time Raveler');
    const [plus, minus] = compileAbilities(teferi).filter(a => a.kind === 'loyalty');
    expect(plus.effects).toEqual([expect.objectContaining({ kind: 'flashUntilNextTurn', scope: 'sorcery' })]);
    expect(minus.effects.map(e => e.kind)).toEqual(['bounce', 'draw']);
    expect(minus.effects[0].targetMin).toBe(0);
    let s = board({ playerBattlefield: [teferi], playerLibrary: lands('Island', 3) });
    s = applyMutations(s, toMutations({ effects: plus.effects }, { controller: 'player', sourceCard: teferi, state: s }), 'player', { tokensData: [] });
    expect(s.flashUntilNextTurn).toEqual([{ seat: 'player', scope: 'sorcery', source: 'Teferi, Time Raveler' }]);
    const divination = { ...card('Opt'), name: 'Divination', typeLine: 'Sorcery', manaCost: '{2}{U}', cmc: 3, rulesText: 'Draw two cards.' };
    const theirTurn = { ...s, activePlayer: 'ai', priorityPlayer: 'player', currentPhase: 'upkeep' };
    expect(canCastNow(divination, theirTurn, 'player').ok).toBe(true);
    expect(canCastNow(card('Grizzly Bears'), theirTurn, 'player').ok).toBe(false);
    let n = { ...theirTurn, currentPhase: 'cleanup', activePlayer: 'ai3' };
    for (let i = 0; i < 6 && n.activePlayer !== 'player'; i++) n = progressPhase(n);
    expect(n.activePlayer).toBe('player');
    expect(n.flashUntilNextTurn || []).toEqual([]);
  });
});

describe('Void Winnower', () => {
  const winnowerBoard = over => board({ aiBattlefield: [card('Void Winnower', 'ai')], ...over });
  it('refuses even mana values; an X spell is judged by its X', () => {
    const s = winnowerBoard();
    expect(canCastNow(card('Grizzly Bears'), s, 'player').reason).toBe("AI's Void Winnower: you can't cast spells with even mana value (this one is 2).");
    expect(canCastNow(card('Serra Angel'), s, 'player').ok).toBe(true);
    const fireball = card('Fireball');
    expect(canCastNow(fireball, s, 'player').ok).toBe(true);
    expect(canCastNow({ ...fireball, xValue: 1, xChosen: true }, s, 'player').ok).toBe(false);
    expect(canCastNow({ ...fireball, xValue: 2, xChosen: true }, s, 'player').ok).toBe(true);
    expect(canCastNow(card('Walking Ballista'), s, 'player').ok).toBe(false);
    expect(canCastNow(card('Grizzly Bears', 'ai'), { ...s, activePlayer: 'ai', priorityPlayer: 'ai' }, 'ai').ok).toBe(true);
  });
  it("the opponents' even creatures can't block, naming the Winnower; odd ones can", () => {
    const winnower = card('Void Winnower', 'ai'), bears = card('Grizzly Bears'), angel = card('Serra Angel');
    const s = board({ aiBattlefield: [{ ...winnower, attacking: 'player' }], playerBattlefield: [bears, angel] });
    const statics = computeStatics(s);
    expect(blockPairError(winnower, bears, statics)).toContain('Void Winnower');
    expect(blockPairError(winnower, angel, statics)).toBeFalsy();
  });
});

describe('lands that enter tapped', () => {
  const enter = (s, land, side = 'player') => applyMutations(s, [{ type: 'MOVE_CARD', cardId: land.instanceId, to: 'battlefield', controller: side }], side, { tokensData: [] });
  it("Archon of Emeria taps an opponent's nonbasic land (no shock-land choice) and not a basic", () => {
    const grave = card('Watery Grave'), tower = card('Command Tower'), forest = card('Forest');
    const s = board({ aiBattlefield: [card('Archon of Emeria', 'ai')], playerHand: [grave, tower, forest] });
    const a = enter(s, grave);
    expect(a.playerBattlefield.find(c => c.name === 'Watery Grave').tapped).toBe(true);
    expect(a.pendingLandRequests || []).toEqual([]);
    expect(enter(s, tower).playerBattlefield.find(c => c.name === 'Command Tower').tapped).toBe(true);
    expect(enter(s, forest).playerBattlefield.find(c => c.name === 'Forest').tapped).toBe(false);
  });
  it('Kismet taps every land an opponent plays', () => {
    const forest = card('Forest');
    const s = board({ aiBattlefield: [card('Kismet', 'ai')], playerHand: [forest] });
    expect(enter(s, forest).playerBattlefield.find(c => c.name === 'Forest').tapped).toBe(true);
  });
});

describe('found in review', () => {
  const winnower = over => board({ playerBattlefield: [card('Void Winnower')], activePlayer: 'ai', priorityPlayer: 'ai', ...over });
  it("an engine seat's free X cast at X=0 is asked about its even mana value", () => {
    const spring = card('Mind Spring', 'ai', { castPermission: { by: 'ai', free: true, zone: 'exile' } });
    const s = winnower({ aiExile: [spring] });
    const out = applyAiAction(s, { type: 'CAST_SPELL', cardId: spring.instanceId }).state;
    expect(out.stack.some(i => i.card?.name === 'Mind Spring')).toBe(false);
  });
  it('an xValue left from an earlier cast is not this cast\'s X', () => {
    const stale = card('Mind Spring', 'player', { xValue: 2 });
    const s = board({ aiBattlefield: [card('Void Winnower', 'ai')], playerHand: [stale] });
    expect(canCastNow(stale, s, 'player').ok).toBe(true);
    expect(canCastNow({ ...stale, xChosen: true }, s, 'player').ok).toBe(false);
  });
  it("the executor's X clamp steps down to an odd mana value instead of dropping the spell", () => {
    const spring = card('Mind Spring', 'ai');
    const s = winnower({ aiHand: [spring], aiBattlefield: lands('Island', 6, 'ai'), aiLibrary: lands('Island', 8, 'ai') });
    const out = applyAiAction(s, { type: 'CAST_SPELL', cardId: spring.instanceId, xValue: 7 }).state;
    const item = out.stack.find(i => i.card?.name === 'Mind Spring');
    expect(item).toBeTruthy();
    expect(item.card.xValue ?? item.xValue).toBe(3);
  });
  it('a block made before Void Winnower arrived stands at damage (CR 509.1b)', () => {
    const attacker = { ...card('Hill Giant', 'ai'), attacking: 'player' }, bears = card('Grizzly Bears');
    const s = board({ aiBattlefield: [card('Void Winnower', 'ai'), attacker], playerBattlefield: [bears] });
    const statics = computeStatics(s);
    expect(blockPairError(attacker, bears, statics)).toContain('Void Winnower');
    expect(blockPairError(attacker, bears, statics, { atDamage: true })).toBeFalsy();
  });
  it("a human's Pithing Needle name choice can be saved and restored, as Revoker's is", () => {
    for (const name of ['Pithing Needle', 'Phyrexian Revoker']) {
      const s = enterBattlefield(human(board({ aiBattlefield: [card('Mind Stone', 'ai')] }), 'player'), card(name), 'player');
      expect(s.pendingAsEntersChoice?.kind).toBe('cardName');
      expect(canRestorePendingRequests(s)).toBe(true);
    }
  });
  it("under an opponent's Teferi the practice seat spends its removal in its own main phase", () => {
    const murder = { ...card('Opt', 'ai'), name: 'Murder', typeLine: 'Instant', manaCost: '{1}{B}{B}', cmc: 3, colors: ['B'], rulesText: 'Destroy target creature.', keywords: [] };
    const s = board({ activePlayer: 'ai', priorityPlayer: 'ai', playerBattlefield: [card('Teferi, Time Raveler'), card('Serra Angel')],
      aiHand: [murder], aiBattlefield: lands('Swamp', 3, 'ai'), aiLibrary: lands('Swamp', 3, 'ai') });
    const acts = generateDummyActions(s).actions || [];
    expect(acts.some(a => a.type === 'CAST_SPELL' && a.cardId === murder.instanceId)).toBe(true);
  });
});
