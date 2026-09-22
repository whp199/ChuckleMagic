// EDHREC cluster 126 — ward paid other than with mana.
//
// "Ward—Sacrifice three nonland permanents." (Valgavoth, Terror Eater),
// "Ward—Sacrifice two permanents." (Ulamog, the Defiler), "Ward—Sacrifice a
// Food." (Ygra, Eater of All), "Ward—Sacrifice a creature." (Vein Ripper),
// "Ward—Discard a card." (Maha, Its Feathers Night); Gold-Forged Thopteryx's
// "Each legendary permanent you control has ward {2}"; and Nowhere to Run:
// "Creatures your opponents control can be the targets of spells and
// abilities as though they didn't have hexproof. Ward abilities of those
// creatures don't trigger." Every oracle string in the fixture is real
// Scryfall text.

import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-ward-costs.json';
import { fourSeatState, perm, human } from './deckd.fixture';
import { wardCosts, wardClauseServed, canTarget } from '../targeting';
import { sacrificeWardCost, discardWardCost } from '../wardShape';
import { observeTargetEvents } from '../targetEvents';
import { resolveScriptedItem } from '../resolution';
import { answerResolutionChoice } from '../resolutionChoices';
import { computeStatics, staticClauseServed } from '../statics';
import { aiMayAim } from '../sequencedTargets';
import { compileGameStatePrompt } from '../../services/gemini';

let seq = 0;
const card = (name, owner = 'ai2', over = {}) => {
  const printed = fixture.cards.find(c => c.name === name);
  if (!printed) throw new Error(`no fixture card ${name}`);
  return { ...printed, keywords: [...(printed.keywords || [])], owner, instanceId: `${owner}_${name.replace(/[^A-Za-z]/g, '')}_${++seq}`, enteredAt: seq, counters: {}, tapped: false, summoningSickness: false, ...over };
};
const token = (owner, name, typeLine, over = {}) => perm(owner, `t${++seq}`, name, typeLine, { isToken: true, enteredAt: seq, ...over });
// `who` targets `target` (controlled by `side`) with a Lightning Bolt; the ward trigger is put on the stack.
const targeted = (state, who, target) => {
  const bolt = { instanceId: `stack_bolt_${++seq}`, controller: who, card: card('Lightning Bolt', who), targetCardId: target.instanceId };
  return observeTargetEvents({ ...state, stack: [bolt] });
};
const wardItem = (s) => s.stack.find(i => i.ward);
const bolted = (s) => s.stack.find(i => i.card?.name === 'Lightning Bolt');

describe('the ward lines', () => {
  it('reads sacrifice and discard wards, and claims them', () => {
    expect(sacrificeWardCost('Ward—Sacrifice three nonland permanents.')).toEqual({ count: 3, filter: 'nonland permanent' });
    expect(sacrificeWardCost('Ward—Sacrifice a Food.')).toEqual({ count: 1, filter: 'Food' });
    expect(discardWardCost('Ward—Discard a card.')).toEqual({ count: 1 });
    expect(wardCosts(card('Valgavoth, Terror Eater'))).toEqual([{ sacrifice: { count: 3, filter: 'nonland permanent' } }]);
    expect(wardCosts(card('Ulamog, the Defiler'))).toEqual([{ sacrifice: { count: 2, filter: 'permanent' } }]);
    expect(wardCosts(card('Maha, Its Feathers Night'))).toEqual([{ discard: { count: 1 } }]);
    expect(wardClauseServed({ rulesText: 'Ward—Sacrifice a creature.' })).toBe(true);
  });
});

describe('the ward trigger', () => {
  it('an engine seat pays a sacrifice ward with its least valuable creature, and the spell stays', () => {
    const vein = card('Vein Ripper', 'ai2');
    const bear = card('Grizzly Bears', 'ai'), dragon = card('Shivan Dragon', 'ai');
    let s = targeted(fourSeatState({ activePlayer: 'ai', aiBattlefield: [dragon, bear], ai2Battlefield: [vein] }), 'ai', vein);
    const w = wardItem(s);
    expect(w.ward).toMatchObject({ sacrifice: { count: 1, filter: 'creature' }, who: 'ai' });
    const r = resolveScriptedItem(s, w);
    expect(r.handled).toBe(true);
    s = r.state;
    expect(s.aiBattlefield.map(c => c.name)).toEqual(['Shivan Dragon']);
    expect(bolted(s).countered).toBeFalsy();
    expect(s.logHistory.some(l => /\[Ward\] AI pays sacrifice 1 creature for "Lightning Bolt": "Grizzly Bears"\./.test(l))).toBe(true);
  });
  it('a seat that cannot pay has its spell countered', () => {
    const vein = card('Vein Ripper', 'ai2');
    let s = targeted(fourSeatState({ activePlayer: 'ai', aiBattlefield: [], ai2Battlefield: [vein] }), 'ai', vein);
    s = resolveScriptedItem(s, wardItem(s)).state;
    expect(s.stack.find(i => i.card?.name === 'Lightning Bolt')?.countered ?? true).toBe(true);
  });
  it('Maha’s discard ward: the engine seat discards its cheapest card', () => {
    const maha = card('Maha, Its Feathers Night', 'ai2');
    const cheap = card('Llanowar Elves', 'ai'), dear = card('Shivan Dragon', 'ai');
    let s = targeted(fourSeatState({ activePlayer: 'ai', aiHand: [dear, cheap], ai2Battlefield: [maha] }), 'ai', maha);
    s = resolveScriptedItem(s, wardItem(s)).state;
    expect(s.aiHand.map(c => c.name)).toEqual(['Shivan Dragon']);
    expect(s.aiGraveyard.map(c => c.name)).toContain('Llanowar Elves');
  });
  it('the human picks exactly the number the ward asks, or none', () => {
    const valgavoth = card('Valgavoth, Terror Eater', 'ai2');
    const mine = [card('Grizzly Bears', 'player'), card('Llanowar Elves', 'player'), card('Sol Ring', 'player'), card('Plains', 'player')];
    const base = human(fourSeatState({ activePlayer: 'player', playerBattlefield: mine, ai2Battlefield: [valgavoth] }), 'player');
    let s = targeted(base, 'player', valgavoth);
    s = resolveScriptedItem(s, wardItem(s)).state;
    const req = s.pendingResolutionChoice;
    expect(req).toMatchObject({ kind: 'cards', min: 0, max: 3, exactOrNone: true, resumeKey: 'wardPick' });
    expect(req.cards.map(c => c.name).sort()).toEqual(['Grizzly Bears', 'Llanowar Elves', 'Sol Ring']);
    const paid = answerResolutionChoice(s, req.cards.map(c => c.instanceId));
    expect(paid.playerBattlefield.map(c => c.name)).toEqual(['Plains']);
    expect(bolted(paid).countered).toBeFalsy();
    const declined = answerResolutionChoice(s, []);
    expect(declined.playerBattlefield).toHaveLength(4);
    expect(declined.stack.find(i => i.card?.name === 'Lightning Bolt')?.countered ?? true).toBe(true);
  });
  it('Ygra’s Food ward takes a Food', () => {
    const ygra = card('Ygra, Eater of All', 'ai2');
    const food = token('ai', 'Food', 'Token Artifact — Food'), bear = card('Grizzly Bears', 'ai');
    let s = targeted(fourSeatState({ activePlayer: 'ai', aiBattlefield: [bear, food], ai2Battlefield: [ygra] }), 'ai', ygra);
    s = resolveScriptedItem(s, wardItem(s)).state;
    expect(s.aiBattlefield.map(c => c.name)).toEqual(['Grizzly Bears']);
  });
  it('a model seat is told what targeting a warded permanent costs, and only then', () => {
    const vein = card('Vein Ripper', 'ai2');
    expect(compileGameStatePrompt(fourSeatState({ activePlayer: 'ai', priorityPlayer: 'ai', ai2Battlefield: [vein] })))
      .toMatch(/WARD: targeting "Vein Ripper" \(sacrifice 1 creature\(s\)\) makes you pay that cost/);
    expect(compileGameStatePrompt(fourSeatState({ activePlayer: 'ai', priorityPlayer: 'ai' }))).not.toMatch(/WARD:/);
  });
  it('the engine seat does not aim at a creature warded by permanents or cards', () => {
    const statics = computeStatics(fourSeatState());
    expect(aiMayAim(card('Vein Ripper', 'ai2'), 'ai2', 'ai', statics)).toBe(false);
    expect(aiMayAim(card('Grizzly Bears', 'ai2'), 'ai2', 'ai', statics)).toBe(true);
  });
});

describe('the ward grants', () => {
  it('Gold-Forged Thopteryx: each legendary permanent its controller controls has ward {2}', () => {
    const thop = card('Gold-Forged Thopteryx', 'ai2'), legend = card('Vein Ripper', 'ai2', { typeLine: 'Legendary Creature — Vampire Assassin' }), bear = card('Grizzly Bears', 'ai2');
    const statics = computeStatics(fourSeatState({ ai2Battlefield: [thop, legend, bear] }));
    expect(wardCosts(legend, statics)).toContain(2);
    expect(wardCosts(bear, statics)).toEqual([]);
    expect(staticClauseServed(thop, 'Each legendary permanent you control has ward {2}.')).toBe(true);
  });
  it('Nowhere to Run: hexproof is ignored and wards do not trigger', () => {
    const run = card('Nowhere to Run', 'ai');
    const hexy = perm('ai2', 'hexy', 'Hexy', 'Creature — Test', { rulesText: 'Hexproof', keywords: ['Hexproof'], power: '2', toughness: '2' });
    const vein = card('Vein Ripper', 'ai2');
    const s = fourSeatState({ activePlayer: 'ai', aiBattlefield: [run], ai2Battlefield: [hexy, vein] });
    const statics = computeStatics(s);
    expect(canTarget(run, 'ai', hexy, 'ai2', statics)).toBe(true);
    expect(canTarget(run, 'ai', hexy, 'ai2', computeStatics({ ...s, aiBattlefield: [] }))).toBe(false);
    expect(wardCosts(vein, statics)).toEqual([]);
    const t = targeted(s, 'ai', vein);
    expect(wardItem(t)).toBeUndefined();
    for (const line of ["Creatures your opponents control can be the targets of spells and abilities as though they didn't have hexproof.", "Ward abilities of those creatures don't trigger."])
      expect(staticClauseServed(run, line)).toBe(true);
  });
});
