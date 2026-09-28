// EDHREC cluster 171 — keyword mechanics: Outlast (the activated ability it
// abbreviates), Afflict (defending player loses life when it becomes
// blocked), Living weapon (a 0/0 Germ with this Equipment attached), Umbra
// armor (the Aura is destroyed instead: a destroy, a wipe, lethal damage) and
// Offspring (the squad cost paid at most once, a 1/1 token copy). Every
// oracle string is real Scryfall text (fixtures/edhrec-keywords-171.json).
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-keywords-171.json';
import { fourSeatState } from './deckd.fixture';
import { compileAbilities } from '../abilities';
import { applyMutations, finishEntryEvents } from '../mutations';
import { emitEvent } from '../events';
import { resolveScriptedItem } from '../resolution';
import { effectiveStats } from '../statics';
import { runStateBasedActions } from '../sba';
import { squadMaxOf, getSquadCost } from '../../services/rules';

let seq = 0;
const card = (name, side, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${side}_${name.replace(/\W+/g, '_')}_${++seq}`,
  owner: side, enteredAt: seq, counters: {}, tapped: false, summoningSickness: false, ...extra });
const ctx = { forceStackTriggers: true, tokensData: {} };
const stackedBy = (s, name) => s.stack.filter(i => i.card.isTrigger && i.card.originalCard?.name === name);
const resolve = (s, item) => { const r = resolveScriptedItem(s, item, ctx); expect(r.handled).toBe(true); return r.state; };
const live = (s, c) => s[`${c.owner}Battlefield`].find(x => x.instanceId === c.instanceId);

describe('keyword abilities', () => {
  it('Outlast {W}: {W}, {T}: a +1/+1 counter on it, as a sorcery', () => {
    const outlast = compileAbilities(card('Abzan Falconer', 'player')).find(a => a.keyword === 'outlast');
    expect(outlast).toMatchObject({ kind: 'activated', timing: 'sorcery' });
    expect(outlast.costs.map(c => c.kind).sort()).toEqual(['mana', 'tap']);
    expect(outlast.effects).toEqual([expect.objectContaining({ kind: 'counter', counterType: '+1/+1' })]);
  });
  it('Afflict 3: defending player loses 3 life when it becomes blocked', () => {
    const neheb = card('Neheb, the Eternal', 'player');
    const s = fourSeatState({ playerBattlefield: [neheb] });
    const blocked = emitEvent(s, { type: 'becomesBlocked', controller: 'player', subject: neheb, defender: 'ai', payload: { defender: 'ai' } }, ctx).state;
    const done = resolve(blocked, stackedBy(blocked, 'Neheb, the Eternal')[0]);
    expect(done.aiLife).toBe(s.aiLife - 3);
    expect(done.ai2Life).toBe(s.ai2Life);
  });
  it('Living weapon: Nettlecyst makes a Germ and attaches to it; Kaldra Compleat\'s Germ is 5/5', () => {
    const cyst = card('Nettlecyst', 'player');
    const s = applyMutations({ ...fourSeatState(), playerHand: [cyst] }, [{ type: 'MOVE_CARD', cardId: cyst.instanceId, to: 'battlefield' }], 'player', ctx);
    const done = resolve(s, stackedBy(s, 'Nettlecyst')[0]);
    const germ = done.playerBattlefield.find(c => /Germ/.test(c.name));
    expect(germ).toBeTruthy();
    expect(live(done, cyst).attachedTo).toBe(germ.instanceId);
    expect(effectiveStats(done, germ)).toEqual(expect.objectContaining({ power: 1, toughness: 1 }));
    const kaldra = card('Kaldra Compleat', 'player');
    const k = applyMutations({ ...fourSeatState(), playerHand: [kaldra] }, [{ type: 'MOVE_CARD', cardId: kaldra.instanceId, to: 'battlefield' }], 'player', ctx);
    const kdone = resolve(k, stackedBy(k, 'Kaldra Compleat')[0]);
    const kgerm = kdone.playerBattlefield.find(c => /Germ/.test(c.name));
    expect(effectiveStats(kdone, kgerm)).toEqual(expect.objectContaining({ power: 5, toughness: 5 }));
  });
});

describe('umbra armor', () => {
  const armored = () => {
    const bears = card('Grizzly Bears', 'player');
    const umbra = card('Bear Umbra', 'player', { attachedTo: bears.instanceId });
    return { bears, umbra, s: fourSeatState({ playerBattlefield: [bears, umbra] }) };
  };
  it('a destroy instruction destroys the Aura instead', () => {
    const { bears, umbra, s } = armored();
    const done = applyMutations(s, [{ type: 'MOVE_CARD', cardId: bears.instanceId, to: 'graveyard', destroy: true }], 'ai', ctx);
    expect(live(done, bears)).toBeTruthy();
    expect(done.playerGraveyard.map(c => c.instanceId)).toEqual([umbra.instanceId]);
  });
  it('a wipe leaves the creature and the Aura goes', () => {
    const { bears, umbra, s } = armored();
    const wiped = applyMutations(s, [{ type: 'DESTROY_ALL', filter: 'creature', side: 'both' }], 'ai', ctx);
    const settled = runStateBasedActions(wiped, ctx).state ?? runStateBasedActions(wiped, ctx);
    expect(live(settled, bears)).toBeTruthy();
    expect(settled.playerGraveyard.map(c => c.instanceId)).toContain(umbra.instanceId);
  });
  it('lethal damage is removed and the Aura goes', () => {
    const { bears, umbra, s } = armored();
    const hurt = { ...s, playerBattlefield: s.playerBattlefield.map(c => c.instanceId === bears.instanceId ? { ...c, damageMarked: 9 } : c) };
    const settled = runStateBasedActions(hurt, ctx).state ?? runStateBasedActions(hurt, ctx);
    expect(live(settled, bears)).toMatchObject({ damageMarked: 0 });
    expect(settled.playerGraveyard.map(c => c.instanceId)).toContain(umbra.instanceId);
  });
});

describe('offspring', () => {
  it('is paid at most once, and its copy is a 1/1', () => {
    const mage = card('Coruscation Mage', 'player', { squadCount: 1 });
    expect(squadMaxOf(mage)).toBe(1);
    expect(getSquadCost(mage)).toBeTruthy();
    const s = { ...fourSeatState({ playerBattlefield: [mage] }) };
    const done = finishEntryEvents(s, mage, 'player', null, false, ctx);
    const copy = done.playerBattlefield.find(c => c.isToken && c.name === 'Coruscation Mage');
    expect(copy).toBeTruthy();
    expect(effectiveStats(done, copy)).toEqual(expect.objectContaining({ power: 1, toughness: 1 }));
  });
});
