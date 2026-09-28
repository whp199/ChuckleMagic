// EDHREC cluster 183 — combat and step payoffs: Sword of Forge and
// Frontier's impulse with its extra land, Alesha's "mana value less than or
// equal to Alesha's power", Proft's Eidetic Memory's "if you've drawn more
// than one card this turn" and "minus one", Replicating Ring's live eighth
// night counter, and Ghalta and Mavren's "other attacking creatures". Every
// oracle string is real Scryfall text (fixtures/edhrec-payoffs-183.json).
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-payoffs-183.json';
import { fourSeatState } from './deckd.fixture';
import { compileAbilities, toMutations, soleSelfImpulse } from '../abilities';
import { applyMutations } from '../mutations';
import { emitEvent } from '../events';
import { resolveScriptedItem } from '../resolution';
import { graveyardReturnTargetSpec } from '../graveyardReturns';
import { boardTriggerConditionHolds } from '../boardTriggerConditions';

let seq = 0;
const card = (name, side, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${side}_${name.replace(/\W+/g, '_')}_${++seq}`,
  owner: side, enteredAt: seq, counters: {}, tapped: false, summoningSickness: false, ...extra });
const ctx = { forceStackTriggers: true, tokensData: {} };
const trig = (c, re = /./) => compileAbilities(c).find(a => a.kind === 'triggered' && re.test(a.trigger || ''));
const stackedBy = (s, name) => s.stack.filter(i => i.card.isTrigger && i.card.originalCard?.name === name);
const live = (s, c) => s[`${c.owner}Battlefield`].find(x => x.instanceId === c.instanceId);

describe('combat payoffs', () => {
  it('Sword of Forge and Frontier exiles two, lets them be played, and grants an extra land', () => {
    const bears = card('Grizzly Bears', 'player');
    const sword = card('Sword of Forge and Frontier', 'player', { attachedTo: bears.instanceId });
    expect(soleSelfImpulse(trig(sword, /combat damage/))).toEqual(expect.objectContaining({ amount: 2, verb: 'play', extraLand: 1 }));
    const s = fourSeatState({ playerBattlefield: [bears, sword], playerLibrary: [card('Forest', 'player'), card('Island', 'player'), card('Forest', 'player')], activePlayer: 'player' });
    const hit = emitEvent(s, { type: 'combatDamageToPlayer', controller: 'player', subject: bears, payload: { damage: 4, defender: 'ai' } }, ctx).state;
    const item = stackedBy(hit, 'Sword of Forge and Frontier')[0];
    const r = resolveScriptedItem(hit, item, ctx);
    expect(r.handled).toBe(true);
    expect(r.state.playerExile).toHaveLength(2);
    expect(r.state.playerLibrary).toHaveLength(1);
    expect(r.state.extraLandDrops?.player).toBe((s.extraLandDrops?.player || 0) + 1);
  });
  it('Ghalta and Mavren: an X/X Dinosaur the greatest other attacker\'s power, tapped and attacking; or a Vampire per other attacker', () => {
    const ghalta = card('Ghalta and Mavren', 'player', { attacking: true, attackingPlayer: 'ai' });
    const angel = card('Serra Angel', 'player', { attacking: true, attackingPlayer: 'ai' }), bears = card('Grizzly Bears', 'player', { attacking: true, attackingPlayer: 'ai' });
    const s = fourSeatState({ playerBattlefield: [ghalta, angel, bears] });
    const [dino, vamps] = trig(ghalta, /attack/).modes;
    const dinoState = applyMutations(s, toMutations({ effects: dino.effects }, { state: s, controller: 'player', sourceCard: ghalta }), 'player', ctx);
    const token = dinoState.playerBattlefield.find(c => c.isToken);
    expect([token.power, token.toughness].map(Number)).toEqual([4, 4]);
    expect(token.tapped).toBe(true);
    const vampState = applyMutations(s, toMutations({ effects: vamps.effects }, { state: s, controller: 'player', sourceCard: ghalta }), 'player', ctx);
    expect(vampState.playerBattlefield.filter(c => c.isToken)).toHaveLength(2);
  });
});

describe('step payoffs', () => {
  it('Alesha returns a creature card of mana value up to its power, and nothing bigger', () => {
    const alesha = card('Alesha, Who Laughs at Fate', 'player');
    const raid = trig(alesha, /end step/);
    expect(raid.interveningIf).toEqual(expect.objectContaining({ kind: 'boardTrigger', condition: 'attacked' }));
    const bears = card('Grizzly Bears', 'player'), sphinx = card('Consecrated Sphinx', 'player');
    const spec = graveyardReturnTargetSpec(raid);
    const s = fourSeatState({ playerBattlefield: [alesha], playerGraveyard: [bears, sphinx] });
    expect([spec.legal(bears, null, s, 'player'), spec.legal(sphinx, null, s, 'player')]).toEqual([true, false]);
    const grown = fourSeatState({ playerBattlefield: [{ ...alesha, counters: { '+1/+1': 5 } }], playerGraveyard: [bears, sphinx] });
    expect(spec.legal(sphinx, null, grown, 'player')).toBe(true);
    expect(spec.legal(bears, null, fourSeatState({ playerGraveyard: [bears] }), 'player')).toBe(false);
  });
  it('Proft\'s Eidetic Memory: only after more than one draw, X counters for the draws minus one', () => {
    const proft = card('Proft\'s Eidetic Memory', 'player');
    const combat = trig(proft, /combat/);
    const drew = n => fourSeatState({ drawsThisTurn: { player: n, ai: 0, ai2: 0, ai3: 0 } });
    expect([boardTriggerConditionHolds('drawsAtLeast', { state: drew(1), controller: 'player' }, combat.interveningIf.params),
      boardTriggerConditionHolds('drawsAtLeast', { state: drew(3), controller: 'player' }, combat.interveningIf.params)]).toEqual([false, true]);
    const bears = card('Grizzly Bears', 'player');
    const s = { ...drew(4), playerBattlefield: [proft, bears] };
    const done = applyMutations(s, toMutations(combat, { state: s, controller: 'player', sourceCard: proft, targetId: bears.instanceId }), 'player', ctx);
    expect(live(done, bears).counters['+1/+1']).toBe(3);
  });
  it('Replicating Ring: the eighth night counter makes eight Replicated Rings and clears the counters', () => {
    const ring = card('Replicating Ring', 'player', { counters: { night: 7 } });
    const s = fourSeatState({ playerBattlefield: [ring] });
    const done = applyMutations(s, toMutations(trig(ring, /upkeep/), { state: s, controller: 'player', sourceCard: ring }), 'player', ctx);
    const rings = done.playerBattlefield.filter(c => c.name === 'Replicated Ring');
    expect(rings).toHaveLength(8);
    expect(rings[0].typeLine).toMatch(/Snow Artifact/);
    expect(live(done, ring).counters.night || 0).toBe(0);
    const early = card('Replicating Ring', 'player', { counters: { night: 3 } });
    const s2 = fourSeatState({ playerBattlefield: [early] });
    const quiet = applyMutations(s2, toMutations(trig(early, /upkeep/), { state: s2, controller: 'player', sourceCard: early }), 'player', ctx);
    expect(quiet.playerBattlefield.filter(c => c.name === 'Replicated Ring')).toHaveLength(0);
    expect(live(quiet, early).counters.night).toBe(4);
  });
});
