// EDHREC cluster 186 — activated abilities: Ezuri's "Regenerate another
// target Elf", Sceptre of Eternal Glory's restricted three mana, Ainok Strike
// Leader's token grant, Endbringer's "can't attack or block this turn",
// Roiling Vortex's turn-long life-gain lock, Cranial Plating's and Bloodthirsty
// Blade's "Attach this Equipment to target creature …", and Assault
// Formation's defender waiver. Every oracle string is real Scryfall text
// (fixtures/edhrec-activations-186.json).
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-activations-186.json';
import { fourSeatState } from './deckd.fixture';
import { compileAbilities, toMutations, triggerTargetSpec } from '../abilities';
import { applyMutations } from '../mutations';
import { computeStatics } from '../statics';
import { cantGainLife } from '../lifeGain';
import { getManaProduction, hasKeywordWithStatics, canDeclareAttacker } from '../../services/rules';
import { blockPairError } from '../../services/combat';

let seq = 0;
const card = (name, side, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${side}_${name.replace(/\W+/g, '_')}_${++seq}`,
  owner: side, enteredAt: seq, counters: {}, tapped: false, summoningSickness: false, ...extra });
const ctx = { forceStackTriggers: true, tokensData: {} };
const activated = (c, re = /./) => compileAbilities(c).find(a => ['activated', 'mana'].includes(a.kind) && re.test(a.raw || ''));
const run = (s, c, re, extra = {}) => applyMutations(s, toMutations(activated(c, re), { state: s, controller: c.owner, sourceCard: c, ...extra }), c.owner, ctx);
const live = (s, c) => s[`${c.owner}Battlefield`].find(x => x.instanceId === c.instanceId);

describe('targets', () => {
  it('Ezuri regenerates another Elf — not itself, not a Bear', () => {
    const ezuri = card('Ezuri, Renegade Leader', 'player'), elf = card('Llanowar Elves', 'player'), bears = card('Grizzly Bears', 'player');
    const spec = triggerTargetSpec(activated(ezuri, /Regenerate/), ezuri);
    const st = computeStatics(fourSeatState({ playerBattlefield: [ezuri, elf, bears] }));
    expect([spec.legal(elf, st), spec.legal(ezuri, st), spec.legal(bears, st)]).toEqual([true, false, false]);
  });
  it('Endbringer: the target can\'t attack or block this turn', () => {
    const endbringer = card('Endbringer', 'player'), bears = card('Grizzly Bears', 'ai'), attacker = card('Grizzly Bears', 'player');
    const done = run(fourSeatState({ playerBattlefield: [endbringer, attacker], aiBattlefield: [bears] }), endbringer, /attack or block/, { targetId: bears.instanceId });
    const b = live(done, bears), st = computeStatics(done);
    expect(canDeclareAttacker(b, st).ok).toBe(false);
    expect(blockPairError(attacker, b, st)).toMatch(/can't block/);
  });
  it('Assault Formation lets a creature with defender attack this turn', () => {
    const formation = card('Assault Formation', 'player'), wall = card('Wall of Omens', 'player');
    const s = fourSeatState({ playerBattlefield: [formation, wall] });
    expect(canDeclareAttacker(wall, computeStatics(s)).ok).toBe(false);
    const done = run(s, formation, /defender/, { targetId: wall.instanceId });
    expect(canDeclareAttacker(live(done, wall), computeStatics(done)).ok).toBe(true);
  });
  it('Cranial Plating attaches to its controller\'s creature; Bloodthirsty Blade to an opponent\'s', () => {
    const plating = card('Cranial Plating', 'player'), mine = card('Grizzly Bears', 'player'), blade = card('Bloodthirsty Blade', 'player'), theirs = card('Grizzly Bears', 'ai');
    const s = fourSeatState({ playerBattlefield: [plating, mine, blade], aiBattlefield: [theirs] });
    const bladeSpec = triggerTargetSpec(activated(blade, /Attach/), blade);
    expect(bladeSpec.opponentOnly).toBe(true);
    const plated = run(s, plating, /Attach/, { targetId: mine.instanceId });
    expect(live(plated, plating).attachedTo).toBe(mine.instanceId);
    const bladed = run(s, blade, /Attach/, { targetId: theirs.instanceId });
    expect(live(bladed, blade).attachedTo).toBe(theirs.instanceId);
  });
});

describe('boards and players', () => {
  it('Sceptre of Eternal Glory makes three of one colour only beside three lands of one name', () => {
    const sceptre = card('Sceptre of Eternal Glory', 'player');
    const islands = [1, 2, 3].map(() => card('Island', 'player'));
    const three = getManaProduction({ ...sceptre, rulesText: sceptre.rulesText.split('\n')[1] }, { battlefield: [sceptre, ...islands] });
    expect(three.options.some(o => o.bundle.U === 3)).toBe(true);
    expect(getManaProduction({ ...sceptre, rulesText: sceptre.rulesText.split('\n')[1] }, { battlefield: [sceptre, islands[0], card('Forest', 'player'), islands[1]] })).toBeNull();
  });
  it('Ainok Strike Leader gives its controller\'s creature tokens indestructible', () => {
    const ainok = card('Ainok Strike Leader', 'player'), token = { ...card('Grizzly Bears', 'player'), isToken: true }, bears = card('Grizzly Bears', 'player');
    const done = run(fourSeatState({ playerBattlefield: [ainok, token, bears] }), ainok, /tokens you control/);
    const st = computeStatics(done);
    expect([hasKeywordWithStatics(live(done, token), 'indestructible', st), hasKeywordWithStatics(live(done, bears), 'indestructible', st)]).toEqual([true, false]);
  });
  it('Roiling Vortex stops its controller\'s opponents gaining life this turn', () => {
    const vortex = card('Roiling Vortex', 'player');
    const done = run(fourSeatState({ playerBattlefield: [vortex] }), vortex, /gain life/);
    expect([cantGainLife(done, 'ai'), cantGainLife(done, 'ai2'), cantGainLife(done, 'player')]).toEqual([true, true, false]);
    const healed = applyMutations(done, [{ type: 'CHANGE_LIFE', target: 'ai', amount: 5 }], 'ai', ctx);
    expect(healed.aiLife).toBe(done.aiLife);
  });
});
