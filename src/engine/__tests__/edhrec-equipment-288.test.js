import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-equipment-288.json';
import { fourSeatState, SEATS } from './deckd.fixture';
import { compileAbilities } from '../abilities';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';
import { resolveScriptedItem } from '../resolution';
import { beginPhaseTriggers } from '../mutations';
import { emitEvent } from '../events';
import { findPermanent } from '../seats';
import { effectiveStats, computeStatics } from '../statics';
import { hasKeywordWithStatics } from '../../services/rules';
import { stampReconfigured } from '../reconfigure';

let seq = 0;
const card = (name, owner, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${owner}_eq_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, ...extra });
const act = (s, who, action) => fromView(applyAiAction(viewFor(s, who), swapAction(action, who, 'ai')).state, who);
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionChoice && !n.pendingResolutionCast && !n.pendingZoneTarget; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const pool = over => ({ W: 0, U: 0, B: 0, R: 0, G: 0, C: 0, ...over });
const board = (who, over = {}) => ({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'declareAttackers' }),
  ...Object.fromEntries(SEATS.map(s => [s + 'Library', Array.from({ length: 10 }, () => card('Island', s))])), ...over });
const ENGINE = SEATS.filter(s => s !== 'player');
const foeOf = who => who === 'ai' ? 'ai2' : 'ai';
const on = (s, id) => findPermanent(s, id)?.card;
const equip = (name, host) => card(name, host.owner, { attachedTo: host.instanceId });
const attack = (s, who, ids, foe) => drain(act(s, who, { type: 'DECLARE_ATTACKERS', attackers: ids.map(cardId => ({ cardId, target: foe })) }));
const hit = (s, who, source, foe, amount) => drain(emitEvent({ ...s, currentPhase: 'combatDamage' }, { type: 'combatDamageToPlayer', controller: who, subject: source, payload: { defender: foe, damage: amount } }, { forceStackTriggers: true }).state);
const step = (s, phase, active) => drain(beginPhaseTriggers({ ...s, currentPhase: phase, activePlayer: active, priorityPlayer: active, stack: [], phaseTriggersFiredFor: null }, { forceStackTriggers: true }));
const tokens = (s, who, re) => s[who + 'Battlefield'].filter(c => c.isToken && re.test(`${c.name} ${c.typeLine}`));
const trigger = (name, re = /equipped creature|creature dies/) => compileAbilities(card(name, 'ai')).find(a => a.kind === 'triggered' && re.test(a.trigger || ''));

describe('the reads (EDHREC cluster 288)', () => {
  it('reads the Equipment payoffs', () => {
    expect(compileAbilities(card('Batterskull', 'ai')).filter(a => a.kind === 'activated').map(a => a.effects[0].kind)).toContain('returnSelfToHand');
    expect(trigger('Sword of Body and Mind').effects).toMatchObject([{ kind: 'token' }, { kind: 'millDamagedPlayer', amount: 10 }]);
    expect(trigger('Mage Slayer').effects).toMatchObject([{ kind: 'subjectPowerToDefender' }]);
    expect(trigger('Wand of Orcus', /attacks or blocks/).effects).toMatchObject([{ kind: 'grantKeywordsIt', keywords: ['deathtouch'] }, { kind: 'massGrant', subtypes: ['Zombie'] }]);
    expect(trigger('Andúril, Narsil Reforged').effects).toMatchObject([{ kind: 'conditional', condition: { kind: 'cityBlessing' } }]);
    expect(trigger('Andúril, Flame of the West').effects).toMatchObject([{ kind: 'conditional', condition: { kind: 'hostLegendary' }, then: [{ attacking: true, tapped: true }] }]);
    expect(trigger('Resurrection Orb').effects).toMatchObject([{ kind: 'returnSubjectNextEndStep' }]);
    expect(trigger('Komainu Battle Armor').effects).toMatchObject([{ kind: 'goad', damagedPlayer: true }]);
    expect(trigger('Mjölnir, Storm Hammer', /attacks/).effects.map(e => e.kind)).toEqual(['tapTarget', 'counter', 'damageEachOpponentTapped']);
    expect(trigger('Blade of the Bloodchief').effects).toMatchObject([{ kind: 'conditional', condition: { kind: 'hostSubtype', subtype: 'Vampire' } }]);
    expect(trigger('Hexplate Wallbreaker').effects.map(e => e.kind)).toEqual(['untapAll', 'extraCombat']);
  });
});

describe('Equipment payoffs (EDHREC cluster 288)', () => {
  it.each(ENGINE)("%s: Batterskull returns to its owner's hand; Sword of Body and Mind's Wolf and ten cards; Komainu goads", who => {
    const foe = foeOf(who), bears = card('Grizzly Bears', who), skull = equip('Batterskull', bears);
    const b0 = { ...board(who, { [who + 'Battlefield']: [bears, skull], [who + 'ManaPool']: pool({ C: 3 }) }), currentPhase: 'main1' };
    const bounce = compileAbilities(skull).find(a => a.kind === 'activated' && a.effects[0].kind === 'returnSelfToHand');
    const b1 = drain(act(b0, who, { type: 'ACTIVATE_ABILITY', cardId: skull.instanceId, abilityId: bounce.id }));
    expect(b1[who + 'Hand'].map(c => c.instanceId)).toContain(skull.instanceId);
    expect(on(b1, skull.instanceId)).toBeFalsy();
    // Sword of Body and Mind: a Wolf for its controller, ten cards milled from the player it hit.
    const giant = card('Hill Giant', who), sword = equip('Sword of Body and Mind', giant);
    const s1 = hit(board(who, { [who + 'Battlefield']: [giant, sword] }), who, giant, foe, 5);
    expect(tokens(s1, who, /Wolf/)).toHaveLength(1);
    expect(s1[foe + 'Library']).toHaveLength(0);
    expect(s1[foe + 'Graveyard']).toHaveLength(10);
    // Komainu Battle Armor: each creature the damaged player controls is goaded.
    const wurm = card('Craw Wurm', foe), other = card('Hill Giant', foe), armor = stampReconfigured(equip('Komainu Battle Armor', bears));
    const k1 = hit(board(who, { [who + 'Battlefield']: [bears, armor], [foe + 'Battlefield']: [wurm, other] }), who, bears, foe, 4);
    expect([wurm, other].map(c => (on(k1, c.instanceId).goads || []).length)).toEqual([1, 1]);
  });

  it.each(ENGINE)('%s: Mage Slayer, Wand of Orcus and Mjölnir when the equipped creature attacks', who => {
    const foe = foeOf(who), giant = card('Hill Giant', who), slayer = equip('Mage Slayer', giant);
    const m = attack(board(who, { [who + 'Battlefield']: [giant, slayer] }), who, [giant.instanceId], foe);
    expect(m[foe + 'Life']).toBe(37);
    // Wand of Orcus: the equipped creature and the Zombies gain deathtouch; nothing else does.
    const bears = card('Grizzly Bears', who), wand = equip('Wand of Orcus', bears), corpse = card('Walking Corpse', who), other = card('Hill Giant', who);
    const w = attack(board(who, { [who + 'Battlefield']: [bears, wand, corpse, other] }), who, [bears.instanceId], foe);
    const st = computeStatics(w);
    expect([bears, corpse, other].map(c => hasKeywordWithStatics(on(w, c.instanceId), 'deathtouch', st))).toEqual([true, true, false]);
    // Mjölnir: the defending player's creature is tapped and stunned, then each opponent takes their tapped creatures.
    const isamaru = card('Isamaru, Hound of Konda', who), hammer = equip('Mjölnir, Storm Hammer', isamaru), wurm = card('Craw Wurm', foe);
    const j = attack(board(who, { [who + 'Battlefield']: [isamaru, hammer], [foe + 'Battlefield']: [wurm] }), who, [isamaru.instanceId], foe);
    expect(on(j, wurm.instanceId)).toMatchObject({ tapped: true });
    expect(on(j, wurm.instanceId).counters?.stun).toBe(1);
    expect(j[foe + 'Life']).toBe(39);
  });

  it.each(ENGINE)("%s: both Andúrils, and Hexplate Wallbreaker's untapped attackers and extra combat", who => {
    const foe = foeOf(who), bears = card('Grizzly Bears', who), narsil = equip('Andúril, Narsil Reforged', bears), giant = card('Hill Giant', who);
    const n = attack(board(who, { [who + 'Battlefield']: [bears, narsil, giant] }), who, [bears.instanceId], foe);
    expect([bears, giant].map(c => on(n, c.instanceId).counters['+1/+1'])).toEqual([1, 1]);
    const blessed = attack(board(who, { [who + 'Battlefield']: [bears, narsil, giant], cityBlessing: { [who]: true } }), who, [bears.instanceId], foe);
    expect([bears, giant].map(c => on(blessed, c.instanceId).counters['+1/+1'])).toEqual([2, 2]);
    // Andúril, Flame of the West: a legendary creature's Spirits attack; another's only enter tapped.
    const isamaru = card('Isamaru, Hound of Konda', who), flame = equip('Andúril, Flame of the West', isamaru);
    const legend = attack(board(who, { [who + 'Battlefield']: [isamaru, flame] }), who, [isamaru.instanceId], foe);
    expect(tokens(legend, who, /Spirit/).map(c => [!!c.tapped, !!c.attacking])).toEqual([[true, true], [true, true]]);
    const flame2 = equip('Andúril, Flame of the West', bears);
    const plain = attack(board(who, { [who + 'Battlefield']: [bears, flame2] }), who, [bears.instanceId], foe);
    expect(tokens(plain, who, /Spirit/).map(c => [!!c.tapped, !!c.attacking])).toEqual([[true, false], [true, false]]);
    // Hexplate Wallbreaker: the attackers untap and an additional combat follows.
    const wall = equip('Hexplate Wallbreaker', bears), runner = card('Hill Giant', who);
    const x = attack(board(who, { [who + 'Battlefield']: [bears, wall, runner] }), who, [bears.instanceId, runner.instanceId], foe);
    expect([bears, runner].map(c => !!on(x, c.instanceId).tapped)).toEqual([false, false]);
    expect(x.logHistory.some(l => /additional combat/i.test(l))).toBe(true);
  });

  it.each(ENGINE)('%s: Resurrection Orb returns its creature at the end step; Blade of the Bloodchief counts a Vampire twice', who => {
    const foe = foeOf(who), bears = card('Grizzly Bears', who), orb = equip('Resurrection Orb', bears), bolt = card('Lightning Bolt', foe);
    const s0 = { ...board(who, { [who + 'Battlefield']: [bears, orb], [foe + 'Hand']: [bolt], [foe + 'ManaPool']: pool({ R: 1 }) }), currentPhase: 'main1', priorityPlayer: foe };
    const dead = drain(act(s0, foe, { type: 'CAST_SPELL', cardId: bolt.instanceId, targetCardId: bears.instanceId }));
    expect(on(dead, bears.instanceId)).toBeFalsy();
    const back = step(dead, 'end', who);
    expect(on(back, bears.instanceId)).toBeTruthy();
    // Blade of the Bloodchief: a creature dies — one counter on the Bears, two on a Vampire.
    const child = card('Child of Night', who), blade = equip('Blade of the Bloodchief', child), victim = card('Hill Giant', foe), bolt2 = card('Lightning Bolt', foe);
    const v0 = { ...board(who, { [who + 'Battlefield']: [child, blade], [foe + 'Battlefield']: [victim], [foe + 'Hand']: [bolt2], [foe + 'ManaPool']: pool({ R: 1 }) }), currentPhase: 'main1', priorityPlayer: foe };
    const v1 = drain(act(v0, foe, { type: 'CAST_SPELL', cardId: bolt2.instanceId, targetCardId: victim.instanceId }));
    expect(on(v1, child.instanceId).counters['+1/+1']).toBe(2);
    const blade2 = equip('Blade of the Bloodchief', bears), victim2 = card('Hill Giant', foe), bolt3 = card('Lightning Bolt', foe);
    const p0 = { ...board(who, { [who + 'Battlefield']: [bears, blade2], [foe + 'Battlefield']: [victim2], [foe + 'Hand']: [bolt3], [foe + 'ManaPool']: pool({ R: 1 }) }), currentPhase: 'main1', priorityPlayer: foe };
    const p1 = drain(act(p0, foe, { type: 'CAST_SPELL', cardId: bolt3.instanceId, targetCardId: victim2.instanceId }));
    expect(on(p1, bears.instanceId).counters['+1/+1']).toBe(1);
    expect(effectiveStats(p1, on(p1, bears.instanceId)).power).toBe(3);
  });
});
