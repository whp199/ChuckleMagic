import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-token-copies-299.json';
import { fourSeatState, SEATS } from './deckd.fixture';
import { compileAbilities } from '../abilities';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';
import { resolveScriptedItem } from '../resolution';
import { applyMutations, beginPhaseTriggers } from '../mutations';
import { emitEvent } from '../events';
import { turnOrdinal } from '../phases';
import { effectiveStats, computeStatics } from '../statics';
import { effectiveTypeLine } from '../replacements';

let seq = 0;
const card = (name, owner, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${owner}_tc_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, ...extra });
const token = (owner, name, type, power, toughness, extra = {}) => ({ name, typeLine: `Token Creature — ${type}`, power: String(power), toughness: String(toughness),
  rulesText: '', manaCost: '', cmc: 0, isToken: true, instanceId: `${owner}_tt_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, ...extra });
const act = (s, who, action) => fromView(applyAiAction(viewFor(s, who), swapAction(action, who, 'ai')).state, who);
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionChoice && !n.pendingResolutionCast && !n.pendingZoneTarget; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const pool = over => ({ W: 0, U: 0, B: 0, R: 0, G: 0, C: 0, ...over });
const board = (who, over = {}) => ({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }),
  ...Object.fromEntries(SEATS.map(s => [s + 'Library', Array.from({ length: 10 }, () => card('Island', s))])), ...over });
const ENGINE = SEATS.filter(s => s !== 'player');
const foeOf = who => who === 'ai' ? 'ai2' : 'ai';
const copiesOf = (s, who, name) => s[who + 'Battlefield'].filter(c => c.isToken && c.name === name);
const cast = (s, who, c, extra = {}) => drain(act({ ...s, priorityPlayer: who }, who, { type: 'CAST_SPELL', cardId: c.instanceId, ...extra }));
const endStep = s => drain(beginPhaseTriggers({ ...s, currentPhase: 'end', phaseTriggersFiredFor: null }));

describe('the reads (EDHREC cluster 299)', () => {
  it('reads each token copy and its exceptions', () => {
    const spell = name => compileAbilities(card(name, 'ai')).find(a => a.kind === 'spell').effects;
    expect(spell('Heat Shimmer')).toMatchObject([{ kind: 'tokenCopyOfTarget', target: 'creature', exceptKeywords: ['haste'], atNextEndStep: 'exile' }]);
    expect(spell("Relm's Sketching")).toMatchObject([{ kind: 'tokenCopyOfTarget', target: 'artifact or creature or land' }]);
    expect(spell('Clone Legion')).toMatchObject([{ kind: 'tokenCopyEachOfPlayer', who: 'target', scope: 'player' }]);
    const of = (name, re) => compileAbilities(card(name, 'ai')).find(a => re.test(a.raw || a.trigger || '')).effects;
    expect(of('City of Death', /II, III|non-Saga/)).toMatchObject([{ kind: 'tokenCopyOfTarget', target: 'non-saga token you control' }]);
    expect(of('Octomancer', /each end step/)).toMatchObject([{ kind: 'tokenCopyOfTarget', target: 'creature token', enteredThisTurn: true }]);
    expect(of('Urza, Prince of Kroog', /Soldier/)).toMatchObject([{ kind: 'tokenCopyOfTarget', exceptPT: { power: 1, toughness: 1 }, addTypes: ['Creature'], addSubtypes: ['Soldier'] }]);
    expect(of('Flamerush Rider', /attacks/)).toMatchObject([{ kind: 'tokenCopyOfTarget', tappedAttacking: true }, { kind: 'lastTokenAtNextEndStep', endOfCombat: true }]);
    expect(of('Hazel of the Rootbloom', /Squirrel/)).toMatchObject([{ kind: 'tokenCopyOfTarget', ifSubtype: { subtype: 'Squirrel', amount: 2 } }]);
    expect(of('Rhys the Redeemed', /For each creature token/)).toMatchObject([{ kind: 'tokenCopyEachToken', creatureOnly: true }]);
  });
});

describe('token copies (EDHREC cluster 299)', () => {
  it.each(ENGINE)("%s: Heat Shimmer copies the foe's Hill Giant with haste, exiled at the end step; Relm's Sketching copies a Sol Ring", who => {
    const foe = foeOf(who), giant = card('Hill Giant', foe), shimmer = card('Heat Shimmer', who);
    const s = cast(board(who, { [who + 'Hand']: [shimmer], [who + 'ManaPool']: pool({ R: 1, C: 2 }), [foe + 'Battlefield']: [giant] }), who, shimmer, { targetCardId: giant.instanceId });
    const [copy] = copiesOf(s, who, 'Hill Giant');
    expect(copy).toBeTruthy();
    expect(JSON.stringify(copy)).toMatch(/haste/i);
    expect(copiesOf(endStep(s), who, 'Hill Giant')).toHaveLength(0);
    const ring = card('Sol Ring', foe), sketch = card("Relm's Sketching", who);
    const r = cast(board(who, { [who + 'Hand']: [sketch], [who + 'ManaPool']: pool({ U: 2, C: 2 }), [foe + 'Battlefield']: [ring] }), who, sketch, { targetCardId: ring.instanceId });
    expect(copiesOf(r, who, 'Sol Ring')).toHaveLength(1);
  });

  it.each(ENGINE)("%s: Octomancer copies a creature token that entered this turn, not an older one; Hazel copies a Squirrel twice", who => {
    const octo = card('Octomancer', who), fresh = token(who, 'Bear Token', 'Bear', 2, 2), old = token(who, 'Elf Token', 'Elf', 1, 1);
    const s0 = board(who, { [who + 'Battlefield']: [octo, old] });
    const s1 = { ...s0, [who + 'Battlefield']: [...s0[who + 'Battlefield'], { ...fresh, enteredTurn: turnOrdinal(s0) }] };
    const s = endStep(s1);
    expect(copiesOf(s, who, 'Bear Token')).toHaveLength(2);
    expect(copiesOf(s, who, 'Elf Token')).toHaveLength(1);
    const hazel = card('Hazel of the Rootbloom', who), squirrel = token(who, 'Squirrel Token', 'Squirrel', 1, 1);
    const h = endStep(board(who, { [who + 'Battlefield']: [hazel, squirrel] }));
    expect(copiesOf(h, who, 'Squirrel Token')).toHaveLength(3);
  });

  it.each(ENGINE)("%s: Urza's copy of a Sol Ring is a 1/1 Soldier artifact creature; Rhys copies each creature token; Clone Legion copies a player's creatures", who => {
    const foe = foeOf(who), urza = card('Urza, Prince of Kroog', who), ring = card('Sol Ring', who);
    const urzaCopy = compileAbilities(urza).find(a => /Soldier/.test(a.raw || ''));
    const u = drain(act(board(who, { [who + 'Battlefield']: [urza, ring], [who + 'ManaPool']: pool({ C: 6 }) }), who, { type: 'ACTIVATE_ABILITY', cardId: urza.instanceId, abilityId: urzaCopy.id, targetCardId: ring.instanceId }));
    const [soldier] = copiesOf(u, who, 'Sol Ring');
    expect(effectiveTypeLine(soldier, computeStatics(u))).toMatch(/Artifact Creature.*Soldier/);
    // Urza's own +2/+2 to artifact creatures applies: 3/3.
    expect(effectiveStats(u, soldier)).toMatchObject({ power: 3, toughness: 3 });
    const rhys = card('Rhys the Redeemed', who), elf = token(who, 'Elf Warrior Token', 'Elf Warrior', 1, 1);
    const rhysAll = compileAbilities(rhys).find(a => /For each creature token/.test(a.raw || ''));
    const r = drain(act(board(who, { [who + 'Battlefield']: [rhys, elf], [who + 'ManaPool']: pool({ G: 3, C: 3 }) }), who, { type: 'ACTIVATE_ABILITY', cardId: rhys.instanceId, abilityId: rhysAll.id }));
    expect(copiesOf(r, who, 'Elf Warrior Token')).toHaveLength(2);
    const legion = card('Clone Legion', who);
    const c = cast(board(who, { [who + 'Hand']: [legion], [who + 'ManaPool']: pool({ U: 2, C: 7 }), [foe + 'Battlefield']: [card('Hill Giant', foe), card('Grizzly Bears', foe)] }), who, legion, { targetCardId: foe });
    expect(copiesOf(c, who, 'Hill Giant')).toHaveLength(1);
    expect(copiesOf(c, who, 'Grizzly Bears')).toHaveLength(1);
  });

  it.each(ENGINE)("%s: Flamerush Rider's attack copies another attacker, tapped and attacking, exiled at end of combat", who => {
    const foe = foeOf(who), rider = card('Flamerush Rider', who, { attacking: true, attackingPlayer: foe }), giant = card('Hill Giant', who, { attacking: true, attackingPlayer: foe });
    const s = drain(emitEvent(board(who, { [who + 'Battlefield']: [rider, giant], currentPhase: 'declareAttackers' }), { type: 'attack', controller: who, subject: rider, payload: { defender: foe } }, { forceStackTriggers: true }).state);
    const [copy] = copiesOf(s, who, 'Hill Giant');
    expect(copy).toMatchObject({ tapped: true, attacking: true });
    const after = drain(beginPhaseTriggers({ ...s, currentPhase: 'endCombat', phaseTriggersFiredFor: null }));
    expect(copiesOf(after, who, 'Hill Giant')).toHaveLength(0);
  });

  it.each(ENGINE)("%s: City of Death's chapter copies a non-Saga token", who => {
    const city = card('City of Death', who, { counters: { lore: 1 } }), treasure = { name: 'Treasure Token', typeLine: 'Token Artifact — Treasure', isToken: true, instanceId: `${who}_tr_${++seq}`, owner: who, counters: {}, enteredAt: seq, rulesText: '{T}, Sacrifice this token: Add one mana of any color.' };
    const s = drain(applyMutations(board(who, { [who + 'Battlefield']: [city, treasure] }), [{ type: 'ADD_COUNTER', cardId: city.instanceId, counterType: 'lore', amount: 1 }], who, { forceStackTriggers: true }));
    expect(copiesOf(s, who, 'Treasure Token')).toHaveLength(2);
  });
});
