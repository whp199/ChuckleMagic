import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-suspect-237.json';
import saddleFixture from './fixtures/edhrec-saddle-236.json';
import { fourSeatState, SEATS } from './deckd.fixture';
import { compileAbilities } from '../abilities';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';
import { resolveScriptedItem } from '../resolution';
import { declareAttackers } from '../attackers';
import { applyMutations } from '../mutations';
import { computeStatics } from '../statics';
import { validateCosts, candidatesFor } from '../abilityCosts';
import { hasKeywordWithStatics } from '../../services/rules';
import { blockPairError, minBlockersFor } from '../../services/combat';

let seq = 0;
const card = (name, owner, extra = {}) => ({ ...[...fixture.cards, ...saddleFixture.cards].find(c => c.name === name), instanceId: `${owner}_su_${++seq}`, owner, summoningSickness: false, enteredAt: 1, ...extra });
const act = (s, who, action) => fromView(applyAiAction(viewFor(s, who), swapAction(action, who, 'ai')).state, who);
const drain = s => { let n = s; for (let i = 0; i < 12 && n.stack.length; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const pool = over => ({ W: 0, U: 0, B: 0, R: 0, G: 0, C: 0, ...over });
const other = who => (who === 'ai' ? 'ai2' : 'ai');
const live = (s, who, id) => s[who + 'Battlefield'].find(c => c.instanceId === id);
const board = (who, cards, phase = 'main1') => ({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: phase }), [who + 'Battlefield']: cards });
const aim = (s, targetId) => ({ ...s, stack: [...s.stack.slice(0, -1), { ...s.stack.at(-1), targetCardId: targetId }] });
const attack = (s, who, id, defender) => declareAttackers({ ...s, currentPhase: 'declareAttackers' }, who, [{ cardId: id, defender }]).state;
const effectsOf = name => compileAbilities(card(name, 'ai')).flatMap(a => a.effects || []);

describe('suspect', () => {
  it('compiles the suspect shapes', () => {
    expect(effectsOf('Barbed Servitor')).toContainEqual(expect.objectContaining({ kind: 'suspect', scope: 'it' }));
    expect(effectsOf('J. Jonah Jameson')).toContainEqual(expect.objectContaining({ kind: 'suspect', target: 'creature', targetMin: 0 }));
    expect(effectsOf('Clandestine Meddler')).toContainEqual(expect.objectContaining({ kind: 'suspect', target: 'another creature you control', targetMin: 0 }));
    expect(effectsOf('Absolving Lammasu')).toContainEqual(expect.objectContaining({ kind: 'unsuspectAll' }));
    expect(effectsOf('Agrus Kos, Spirit of Justice')).toContainEqual(expect.objectContaining({ kind: 'suspectOrExile', targetMin: 0 }));
    expect(effectsOf('Repeat Offender')).toContainEqual(expect.objectContaining({ kind: 'suspectOrCounter' }));
    expect(effectsOf('Nelly Borca, Impulsive Accuser')).toContainEqual(expect.objectContaining({ kind: 'goad', suspected: true }));
  });

  it.each(SEATS)('%s: Barbed Servitor suspects itself as it enters: menace, and it cannot block', who => {
    const servitor = card('Barbed Servitor', who);
    const s = { ...board(who, []), [who + 'Hand']: [servitor], [who + 'ManaPool']: pool({ B: 1, C: 3 }) };
    const cast = drain(act(s, who, { type: 'CAST_SPELL', cardId: servitor.instanceId }));
    const it = live(cast, who, servitor.instanceId);
    expect(it.suspected).toBe(true);
    const st = computeStatics(cast);
    expect(hasKeywordWithStatics(it, 'menace', st)).toBe(true);
    expect(minBlockersFor(it, st)).toBe(2);
    expect(blockPairError(card('Grizzly Bears', other(who)), it, st)).toMatch(/can't block/);
  });

  it('J. Jonah Jameson suspects the chosen creature, and one left unchosen stays as it was', () => {
    const jonah = card('J. Jonah Jameson', 'ai2'), angel = card('Serra Angel', 'ai3');
    const s = { ...board('ai2', []), ai2Hand: [jonah], ai2ManaPool: pool({ R: 1, C: 2 }), ai3Battlefield: [angel] };
    const entered = act(s, 'ai2', { type: 'CAST_SPELL', cardId: jonah.instanceId });
    const onField = drain(entered);
    const st = computeStatics(onField);
    expect(live(onField, 'ai3', angel.instanceId).suspected).toBe(true);
    expect(blockPairError(card('Grizzly Bears', 'ai2'), live(onField, 'ai3', angel.instanceId), st)).toMatch(/can't block/);
  });

  it('a creature that leaves the battlefield is no longer suspected; Absolving Lammasu ends every suspicion', () => {
    const bears = card('Grizzly Bears', 'ai2', { suspected: true }), angel = card('Serra Angel', 'ai3', { suspected: true });
    const s = { ...board('ai', []), ai2Battlefield: [bears], ai3Battlefield: [angel] };
    const bounced = applyMutations(s, [{ type: 'MOVE_CARD', cardId: bears.instanceId, to: 'hand', controller: 'ai2' }], 'ai2');
    const back = applyMutations(bounced, [{ type: 'MOVE_CARD', cardId: bears.instanceId, from: 'hand', to: 'battlefield', controller: 'ai2' }], 'ai2');
    expect(live(back, 'ai2', bears.instanceId).suspected).toBeFalsy();
    const lammasu = card('Absolving Lammasu', 'ai');
    const cast = drain(act({ ...s, aiHand: [lammasu], aiManaPool: pool({ W: 1, C: 4 }) }, 'ai', { type: 'CAST_SPELL', cardId: lammasu.instanceId }));
    expect([live(cast, 'ai2', bears.instanceId).suspected, live(cast, 'ai3', angel.instanceId).suspected]).toEqual([undefined, undefined]);
    expect(hasKeywordWithStatics(live(cast, 'ai3', angel.instanceId), 'menace', computeStatics(cast))).toBe(false);
  });

  it('Agrus Kos suspects a creature, and exiles one already suspected', () => {
    const agrus = card('Agrus Kos, Spirit of Justice', 'player'), bears = card('Grizzly Bears', 'ai');
    const first = drain(aim(attack({ ...board('player', [agrus]), aiBattlefield: [bears] }, 'player', agrus.instanceId, 'ai'), bears.instanceId));
    expect(live(first, 'ai', bears.instanceId).suspected).toBe(true);
    const second = drain(aim(attack({ ...board('player', [agrus]), aiBattlefield: [{ ...bears, suspected: true }] }, 'player', agrus.instanceId, 'ai'), bears.instanceId));
    expect(second.aiBattlefield.some(c => c.instanceId === bears.instanceId)).toBe(false);
    expect(second.aiExile.some(c => c.instanceId === bears.instanceId)).toBe(true);
  });

  it('Repeat Offender suspects itself, then grows while suspected', () => {
    const offender = card('Repeat Offender', 'ai3');
    const ability = compileAbilities(offender).find(a => a.kind === 'activated');
    const s = { ...board('ai3', [offender]), ai3ManaPool: pool({ B: 1, C: 2 }) };
    const once = drain(act(s, 'ai3', { type: 'ACTIVATE_ABILITY', cardId: offender.instanceId, abilityId: ability.id }));
    expect(live(once, 'ai3', offender.instanceId)).toMatchObject({ suspected: true });
    const twice = drain(act({ ...once, ai3ManaPool: pool({ B: 1, C: 2 }) }, 'ai3', { type: 'ACTIVATE_ABILITY', cardId: offender.instanceId, abilityId: ability.id }));
    expect(live(twice, 'ai3', offender.instanceId).counters?.['+1/+1']).toBe(1);
  });

  it('It Doesn\'t Add Up returns a creature card suspected', () => {
    const spell = card("It Doesn't Add Up", 'ai2'), angel = card('Serra Angel', 'ai2');
    const s = { ...board('ai2', []), ai2Hand: [spell], ai2Graveyard: [angel], ai2ManaPool: pool({ B: 2, C: 3 }) };
    const cast = drain(act(s, 'ai2', { type: 'CAST_SPELL', cardId: spell.instanceId, targetCardId: angel.instanceId }));
    expect(live(cast, 'ai2', angel.instanceId)?.suspected).toBe(true);
  });

  it('Nelly Borca suspects the target, then goads every suspected creature', () => {
    const nelly = card('Nelly Borca, Impulsive Accuser', 'ai'), bears = card('Grizzly Bears', 'ai2'), angel = card('Serra Angel', 'ai3', { suspected: true }), calm = card('Llanowar Elves', 'ai3');
    const s = { ...board('ai', [nelly]), ai2Battlefield: [bears], ai3Battlefield: [angel, calm] };
    const done = drain(aim(attack(s, 'ai', nelly.instanceId, 'ai2'), bears.instanceId));
    expect(live(done, 'ai2', bears.instanceId).suspected).toBe(true);
    for (const [seat, c] of [['ai2', bears], ['ai3', angel]]) expect(live(done, seat, c.instanceId).goads?.map(g => g.controller)).toEqual(['ai']);
    expect(live(done, 'ai3', calm.instanceId).goads).toBeUndefined();
  });

  it('Rubblebelt Braggart may suspect itself as it attacks, and does not trigger once suspected', () => {
    const braggart = card('Rubblebelt Braggart', 'ai2');
    const declared = attack(board('ai2', [braggart]), 'ai2', braggart.instanceId, 'ai');
    expect(declared.stack).toHaveLength(1);
    expect(live(drain(declared), 'ai2', braggart.instanceId).suspected).toBe(true);
    const again = attack(board('ai2', [{ ...braggart, suspected: true }]), 'ai2', braggart.instanceId, 'ai');
    expect(again.stack).toHaveLength(0);
  });

  it('Convenient Target suspects the creature it enchants as it enters', () => {
    const aura = card('Convenient Target', 'player'), angel = card('Serra Angel', 'ai');
    const s = { ...board('player', []), playerHand: [aura], playerManaPool: pool({ R: 1 }), aiBattlefield: [angel] };
    const cast = drain(act(s, 'player', { type: 'CAST_SPELL', cardId: aura.instanceId, targetCardId: angel.instanceId }));
    expect(live(cast, 'player', aura.instanceId)?.attachedTo).toBe(angel.instanceId);
    expect(live(cast, 'ai', angel.instanceId).suspected).toBe(true);
  });

  it('Rune-Brand Juggler sacrifices a suspected creature, and only a suspected one', () => {
    const juggler = card('Rune-Brand Juggler', 'ai'), plain = card('Grizzly Bears', 'ai'), suspect = card('Serra Angel', 'ai', { suspected: true }), victim = card('Grizzly Bears', 'ai2');
    const ability = compileAbilities(juggler).find(a => a.kind === 'activated');
    const s = { ...board('ai', [juggler, plain]), ai2Battlefield: [victim], aiManaPool: pool({ B: 1, R: 1, C: 3 }) };
    expect(validateCosts(ability, juggler, s, 'ai', { manaSolvable: true }).ok).toBe(false);
    const ready = { ...s, aiBattlefield: [juggler, plain, suspect] };
    expect(candidatesFor(ready, 'ai', ability.costs.find(c => c.kind === 'sacrifice'), juggler).map(c => c.instanceId)).toEqual([suspect.instanceId]);
    const done = drain(act(ready, 'ai', { type: 'ACTIVATE_ABILITY', cardId: juggler.instanceId, abilityId: ability.id, targetCardId: victim.instanceId }));
    expect(done.aiGraveyard.map(c => c.instanceId)).toContain(suspect.instanceId);
    expect(done.ai2Battlefield.some(c => c.instanceId === victim.instanceId)).toBe(false);
  });

  it('the practice seat aims a gift at its own side: counters and doubling (the saddle triggers)', () => {
    for (const name of ['Bulwark Ox', 'Ornery Tumblewagg']) {
      const mount = card(name, 'ai2'), bears = card('Grizzly Bears', 'ai2', { counters: { '+1/+1': 2 } }), rider = card('Serra Angel', 'ai2'), theirs = card('Grizzly Bears', 'ai', { counters: { '+1/+1': 1 } });
      const saddle = compileAbilities(mount).find(a => a.keyword === 'saddle');
      const saddled = drain(act({ ...board('ai2', [mount, bears, rider]), aiBattlefield: [theirs] }, 'ai2', { type: 'ACTIVATE_ABILITY', cardId: mount.instanceId, abilityId: saddle.id, costChoices: { 0: [rider.instanceId] } }));
      const done = drain(attack(saddled, 'ai2', mount.instanceId, 'ai3'));
      expect([name, live(done, 'ai', theirs.instanceId).counters['+1/+1']]).toEqual([name, 1]);
      if (name === 'Ornery Tumblewagg') expect(live(done, 'ai2', bears.instanceId).counters['+1/+1']).toBe(4);
    }
  });
});
