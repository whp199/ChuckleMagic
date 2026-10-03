import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-cast-sized-285.json';
import { fourSeatState, SEATS } from './deckd.fixture';
import { compileAbilities } from '../abilities';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';
import { resolveScriptedItem } from '../resolution';
import { findPermanent } from '../seats';
import { effectiveStats, computeStatics } from '../statics';
import { zoneTargetCandidates, triggeredFlatDamageTargetSpec } from '../zoneTargets';
import { hasKeywordWithStatics } from '../../services/rules';
import { manaLifeWardCost } from '../wardShape';

let seq = 0;
const card = (name, owner, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${owner}_cs_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, ...extra });
const act = (s, who, action) => fromView(applyAiAction(viewFor(s, who), swapAction(action, who, 'ai')).state, who);
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionChoice && !n.pendingResolutionCast && !n.pendingZoneTarget; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const pool = over => ({ W: 0, U: 0, B: 0, R: 0, G: 0, C: 0, ...over });
const board = (who, over = {}) => ({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }),
  ...Object.fromEntries(SEATS.map(s => [s + 'Library', Array.from({ length: 10 }, () => card('Island', s))])), ...over });
const ENGINE = SEATS.filter(s => s !== 'player');
const foeOf = who => who === 'ai' ? 'ai2' : 'ai';
const on = (s, id) => findPermanent(s, id)?.card;
const cast = (s, who, c, extra = {}) => drain(act(s, who, { type: 'CAST_SPELL', cardId: c.instanceId, ...extra }));
const tokens = (s, who, re) => s[who + 'Battlefield'].filter(c => c.isToken && re.test(`${c.name} ${c.typeLine}`));
const triggers = name => compileAbilities(card(name, 'ai')).filter(a => a.kind === 'triggered');

describe('the reads (EDHREC cluster 285)', () => {
  it('reads the counts of the cast spell and the composite ward', () => {
    expect(triggers('Ovika, Enigma Goliath')[0].effects).toMatchObject([{ kind: 'token', amount: 'X', xFrom: { kind: 'subjectMv' }, temporaryKeywords: ['haste'] }]);
    expect(triggers('Saruman, the White Hand')[0].effects).toMatchObject([{ kind: 'amass', subtype: 'Orcs', amount: 'X', xFrom: { kind: 'subjectMv' } }]);
    expect(triggers('Skittering Cicada')[0].effects).toMatchObject([{ kind: 'selfPump', power: 'X', keywords: ['trample'] }]);
    expect(triggers("Lozhan, Dragons' Legacy")[0].effects).toMatchObject([{ kind: 'damage', xFrom: { kind: 'subjectMv' }, nonCommander: true }]);
    expect(triggers('Ramos, Dragon Engine')[0].effects).toMatchObject([{ kind: 'selfCountersX', xFrom: { kind: 'subjectColors' } }]);
    expect(triggers('Ardbert, Warrior of Darkness')[0].effects.map(e => e.kind)).toEqual(['counter', 'massGrant']);
    expect(triggers('Basim Ibn Ishaq')[0].effects.map(e => e.kind)).toEqual(['draw', 'selfUnblockable']);
    expect(manaLifeWardCost('Ward—{3}, Pay 3 life.')).toEqual({ mana: 3, life: 3 });
  });
});

describe('cast triggers sized by the spell (EDHREC cluster 285)', () => {
  it.each(ENGINE)("%s: Ovika's Goblins, Saruman's Orcs, Skittering Cicada and Ramos", who => {
    const ovika = card('Ovika, Enigma Goliath', who), saruman = card('Saruman, the White Hand', who), cicada = card('Skittering Cicada', who), ramos = card('Ramos, Dragon Engine', who);
    const divination = card('Divination', who);
    const s = board(who, { [who + 'Battlefield']: [ovika, saruman], [who + 'Hand']: [divination], [who + 'ManaPool']: pool({ U: 1, C: 2 }) });
    const drew = cast(s, who, divination);
    const goblins = tokens(drew, who, /Goblin/);
    expect(goblins).toHaveLength(3);
    expect(goblins.every(g => hasKeywordWithStatics(g, 'haste', computeStatics(drew)))).toBe(true);
    const army = tokens(drew, who, /Army/)[0];
    expect(army?.counters?.['+1/+1']).toBe(3);
    // The Cicada: a colorless spell's mana value, and trample.
    const ring = card('Sol Ring', who);
    const c0 = board(who, { [who + 'Battlefield']: [cicada], [who + 'Hand']: [ring], [who + 'ManaPool']: pool({ C: 1 }) });
    const c1 = cast(c0, who, ring);
    expect(effectiveStats(c1, on(c1, cicada.instanceId)).power).toBe(effectiveStats(c0, cicada).power + 1);
    expect(hasKeywordWithStatics(on(c1, cicada.instanceId), 'trample', computeStatics(c1))).toBe(true);
    // Ramos: a counter for each of the spell's colors, none for a colorless one.
    const helix = card('Lightning Helix', who), ring2 = card('Sol Ring', who);
    const r0 = board(who, { [who + 'Battlefield']: [ramos], [who + 'Hand']: [helix, ring2], [who + 'ManaPool']: pool({ R: 1, W: 1, C: 1 }), [foeOf(who) + 'Battlefield']: [card('Grizzly Bears', foeOf(who))] });
    const r1 = cast(r0, who, helix, { targetCardId: foeOf(who) });
    expect(on(r1, ramos.instanceId).counters['+1/+1']).toBe(2);
    const r2 = cast(r1, who, ring2);
    expect(on(r2, ramos.instanceId).counters['+1/+1']).toBe(2);
  });

  it.each(ENGINE)("%s: Lozhan never aims at a commander; Ardbert, Basim and Sorcerer Class", who => {
    const foe = foeOf(who), lozhan = card("Lozhan, Dragons' Legacy", who), commander = card('Hill Giant', foe, { isCommander: true }), bears = card('Grizzly Bears', foe);
    const l0 = board(who, { [who + 'Battlefield']: [lozhan], [foe + 'Battlefield']: [commander, bears] });
    const spec = triggeredFlatDamageTargetSpec(compileAbilities(lozhan).find(a => a.kind === 'triggered'), lozhan);
    const candidates = zoneTargetCandidates(l0, spec, who).map(c => c.instanceId);
    expect(candidates).toContain(bears.instanceId);
    expect(candidates).not.toContain(commander.instanceId);
    expect(candidates).toContain(foe);
    const dragon = card('Shivan Dragon', who);
    const l1 = cast({ ...l0, [who + 'Hand']: [dragon], [who + 'ManaPool']: pool({ R: 2, C: 4 }) }, who, dragon);
    expect(on(l1, commander.instanceId)?.damageMarked || 0).toBe(0);
    expect(l1[foe + 'Life'] < 40 || !on(l1, bears.instanceId) || SEATS.some(s => s !== who && l1[s + 'Life'] === 34)).toBe(true);
    // Ardbert: a white spell puts a counter on each legendary creature you control, and they gain vigilance.
    const ardbert = card('Ardbert, Warrior of Darkness', who), isamaru = card('Isamaru, Hound of Konda', who), giant = card('Hill Giant', who), disenchant = card('Disenchant', who), ring = card('Sol Ring', foe);
    const a0 = board(who, { [who + 'Battlefield']: [ardbert, isamaru, giant], [who + 'Hand']: [disenchant], [who + 'ManaPool']: pool({ W: 1, C: 1 }), [foe + 'Battlefield']: [ring] });
    const a1 = cast(a0, who, disenchant, { targetCardId: ring.instanceId });
    const st = computeStatics(a1);
    expect([ardbert, isamaru].map(c => on(a1, c.instanceId).counters['+1/+1'])).toEqual([1, 1]);
    expect(on(a1, giant.instanceId).counters['+1/+1'] || 0).toBe(0);
    expect(hasKeywordWithStatics(on(a1, isamaru.instanceId), 'vigilance', st)).toBe(true);
    expect(hasKeywordWithStatics(on(a1, giant.instanceId), 'vigilance', st)).toBe(false);
    // Basim: a historic spell draws a card and makes it unblockable this turn.
    const basim = card('Basim Ibn Ishaq', who), ring3 = card('Sol Ring', who);
    const b0 = board(who, { [who + 'Battlefield']: [basim], [who + 'Hand']: [ring3], [who + 'ManaPool']: pool({ C: 1 }) });
    const b1 = cast(b0, who, ring3);
    expect(b1[who + 'Hand']).toHaveLength(1);
    expect(on(b1, basim.instanceId).tempGrants).toContain('unblockable');
    // Sorcerer Class at level 3: each instant or sorcery deals the turn's count to each opponent.
    const sorcerer = card('Sorcerer Class', who, { classLevel: 3 }), bolt = card('Lightning Bolt', who), divination = card('Divination', who);
    const k0 = board(who, { [who + 'Battlefield']: [sorcerer], [who + 'Hand']: [bolt, divination], [who + 'ManaPool']: pool({ R: 1, U: 1, C: 2 }) });
    const k1 = cast(k0, who, bolt, { targetCardId: foe });
    const others = SEATS.filter(s => s !== who && s !== foe);
    expect(others.map(s => k1[s + 'Life'])).toEqual(others.map(() => 39));
    const k2 = cast(k1, who, divination);
    expect(others.map(s => k2[s + 'Life'])).toEqual(others.map(() => 37));
  });

  it.each(ENGINE)('%s: Ovika\'s ward asks {3} and 3 life of an opponent targeting it', who => {
    const foe = foeOf(who), ovika = card('Ovika, Enigma Goliath', who), bolt = card('Lightning Bolt', foe);
    const s = board(who, { [who + 'Battlefield']: [ovika], [foe + 'Hand']: [bolt], [foe + 'ManaPool']: pool({ R: 1 }), priorityPlayer: foe });
    // The opponent can't pay the {3}: the Bolt is countered.
    const broke = cast(s, foe, bolt, { targetCardId: ovika.instanceId });
    expect(on(broke, ovika.instanceId)?.damageMarked || 0).toBe(0);
    expect(broke.logHistory.some(l => /does not pay \{3\} and 3 life/.test(l))).toBe(true);
    // With the mana, it pays both.
    const bolt2 = card('Lightning Bolt', foe);
    const rich = { ...s, [foe + 'Hand']: [bolt2], [foe + 'ManaPool']: pool({ R: 1, C: 3 }) };
    const paid = cast(rich, foe, bolt2, { targetCardId: ovika.instanceId });
    expect(paid[foe + 'Life']).toBe(37);
    expect(paid.logHistory.some(l => /pays \{3\} and 3 life/.test(l))).toBe(true);
  });
});
