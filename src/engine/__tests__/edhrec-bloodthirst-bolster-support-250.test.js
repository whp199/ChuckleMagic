import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-bloodthirst-250.json';
import { fourSeatState, human, SEATS } from './deckd.fixture';
import { compileAbilities, fixedSpellTargetSpec, toMutations } from '../abilities';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';
import { resolveScriptedItem } from '../resolution';
import { applyMutations } from '../mutations';
import { resumeRequest } from '../requests';
import { validateCosts } from '../abilityCosts';
import { computeStatics } from '../statics';
import { blockPairError } from '../../services/combat';
import { normalizeCounters } from '../../services/rules';
import { announcedTriggerSpec, zoneTargetCandidates, chooseZoneTriggerTarget } from '../zoneTargets';

let seq = 0;
const card = (name, owner, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${owner}_bt_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, ...extra });
const act = (s, who, action) => fromView(applyAiAction(viewFor(s, who), swapAction(action, who, 'ai')).state, who);
const drain = s => { let n = s; for (let i = 0; i < 16 && n.stack.length && !n.pendingResolutionChoice; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const pool = over => ({ W: 0, U: 0, B: 0, R: 0, G: 0, C: 0, ...over });
const board = (who, over = {}) => ({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }),
  ...Object.fromEntries(SEATS.map(s => [s + 'Library', Array.from({ length: 6 }, () => card('Island', s))])), ...over });
const live = (s, who, id) => (s[who + 'Battlefield'] || []).find(c => c.instanceId === id);
const plus = c => normalizeCounters(c || {})['+1/+1'] || 0;
const ENGINE = SEATS.filter(s => s !== 'player');
const foeOf = who => who === 'ai' ? 'ai2' : 'ai';
const damaged = (over = {}) => ({ damageToPlayersThisTurn: { player: 0, ai: 0, ai2: 0, ai3: 0, ...over } });

describe('bloodthirst (EDHREC cluster 250)', () => {
  it('reads bloodthirst, bolster and support in their printed forms', () => {
    const effects = name => compileAbilities(card(name, 'ai')).flatMap(a => a.effects || []);
    expect(compileAbilities(card('Furyborn Hellkite', 'ai')).find(a => a.property === 'bloodthirst')).toBeTruthy();
    expect(compileAbilities(card('Petrified Wood-Kin', 'ai')).find(a => a.property === 'bloodthirst')).toBeTruthy();
    expect(effects('Bloodlord of Vaasgoth')).toContainEqual(expect.objectContaining({ kind: 'grantBloodthirstIt', amount: 3 }));
    expect(compileAbilities(card('Skarrgan Firebird', 'ai')).find(a => a.kind === 'activated').activationCondition).toEqual({ kind: 'opponentDamagedThisTurn' });
    expect(effects('Sandsteppe Mastodon')).toContainEqual(expect.objectContaining({ kind: 'bolster', amount: 5 }));
    expect(effects('Dragonscale General')).toContainEqual(expect.objectContaining({ kind: 'bolster', amount: 'X', xFrom: expect.objectContaining({ tapped: true }) }));
    expect(effects('Scale Blessing')[0]).toMatchObject({ kind: 'bolster', amount: 1, rider: { kind: 'counterEachWithCounter', withCounter: '+1/+1' } });
    expect(effects('Sunbringer\'s Touch')[1]).toMatchObject({ kind: 'massGrant', withCounter: '+1/+1', keywords: ['trample'] });
    expect(effects('Aerie Auxiliary')).toContainEqual(expect.objectContaining({ kind: 'fixedTargets', action: 'counter', min: 0, max: 2, excludeSelf: true }));
    expect(fixedSpellTargetSpec(card('Shoulder to Shoulder', 'ai'))).toMatchObject({ max: 2, rest: [expect.objectContaining({ kind: 'draw' })] });
    expect(fixedSpellTargetSpec(card('Unity of Purpose', 'ai')).rest).toEqual([expect.objectContaining({ kind: 'untapAll', withCounter: '+1/+1' })]);
    expect(effects('Rabble-Rouser')[0]).toMatchObject({ kind: 'massPump', filter: 'attacking', power: 'X', toughness: 0 });
  });

  it.each(ENGINE)('%s: a bloodthirst creature enters with its counters only once an opponent was dealt damage', who => {
    const berserker = card('Stormblood Berserker', who), foe = foeOf(who);
    const s = board(who, { [who + 'Hand']: [berserker], [who + 'ManaPool']: pool({ R: 1, C: 1 }), ...damaged() });
    const cast = state => drain(act(state, who, { type: 'CAST_SPELL', cardId: berserker.instanceId }));
    expect(plus(live(cast(s), who, berserker.instanceId))).toBe(0);
    expect(plus(live(cast({ ...s, ...damaged({ [who]: 5 }) }), who, berserker.instanceId))).toBe(0);
    expect(plus(live(cast({ ...s, ...damaged({ [foe]: 1 }) }), who, berserker.instanceId))).toBe(2);
    const woodKin = card('Petrified Wood-Kin', who);
    const others = SEATS.filter(x => x !== who);
    const t = board(who, { [who + 'Hand']: [woodKin], [who + 'ManaPool']: pool({ G: 1, C: 6 }), ...damaged({ [others[0]]: 3, [others[1]]: 2, [who]: 4 }) });
    expect(plus(live(drain(act(t, who, { type: 'CAST_SPELL', cardId: woodKin.instanceId })), who, woodKin.instanceId))).toBe(5);
  });

  it('a Shock to an opponent feeds it, and the creature need not be cast', () => {
    const shock = card('Shock', 'ai2'), minotaurs = card('Gorehorn Minotaurs', 'ai2');
    const s = board('ai2', { ai2Hand: [shock], ai2ManaPool: pool({ R: 1 }), ai2Graveyard: [minotaurs] });
    const shocked = drain(act(s, 'ai2', { type: 'CAST_SPELL', cardId: shock.instanceId, targetCardId: 'ai3' }));
    expect(shocked.ai3Life).toBe(38);
    const back = applyMutations(shocked, [{ type: 'MOVE_CARD', cardId: minotaurs.instanceId, to: 'battlefield', controller: 'ai2' }], 'ai2');
    expect(plus(live(back, 'ai2', minotaurs.instanceId))).toBe(2);
  });

  it('Bloodlord of Vaasgoth gives a Vampire spell bloodthirst 3, beside its own', () => {
    const lord = card('Bloodlord of Vaasgoth', 'ai3'), hawk = card('Vampire Nighthawk', 'ai3'), outcasts = card('Vampire Outcasts', 'ai3');
    const s = board('ai3', { ai3Battlefield: [lord], ai3Hand: [hawk, outcasts], ai3ManaPool: pool({ B: 6, C: 3 }), ...damaged({ ai: 2 }) });
    const one = drain(act(s, 'ai3', { type: 'CAST_SPELL', cardId: hawk.instanceId }));
    expect(plus(live(one, 'ai3', hawk.instanceId))).toBe(3);
    expect(live(one, 'ai3', hawk.instanceId)).not.toHaveProperty('grantedBloodthirst');
    const two = drain(act(one, 'ai3', { type: 'CAST_SPELL', cardId: outcasts.instanceId }));
    expect(plus(live(two, 'ai3', outcasts.instanceId))).toBe(5);
    const quiet = drain(act({ ...s, ...damaged() }, 'ai3', { type: 'CAST_SPELL', cardId: hawk.instanceId }));
    expect(plus(live(quiet, 'ai3', hawk.instanceId))).toBe(0);
  });

  it('Skarrgan Firebird returns from the graveyard only after an opponent was dealt damage; Battering Wurm cannot be blocked by smaller creatures', () => {
    const bird = card('Skarrgan Firebird', 'ai');
    const ability = compileAbilities(bird).find(a => a.kind === 'activated');
    const s = board('ai', { aiGraveyard: [bird], aiManaPool: pool({ R: 3 }), ...damaged() });
    expect(validateCosts(ability, bird, s, 'ai').ok).toBe(false);
    const hurt = { ...s, ...damaged({ ai3: 1 }) };
    expect(validateCosts(ability, bird, hurt, 'ai').ok).toBe(true);
    const back = drain(act(hurt, 'ai', { type: 'ACTIVATE_ABILITY', cardId: bird.instanceId, abilityId: ability.id }));
    expect(back.aiHand.map(c => c.instanceId)).toContain(bird.instanceId);

    const wurm = card('Battering Wurm', 'ai'), bears = card('Grizzly Bears', 'ai2'), angel = card('Serra Angel', 'ai2');
    const field = board('ai', { aiBattlefield: [wurm], ai2Battlefield: [bears, angel] });
    const statics = computeStatics(field);
    expect(blockPairError(wurm, bears, statics)).toMatch(/power is less than 4/);
    expect(blockPairError(wurm, angel, statics)).toBeNull();
  });

  it('Rabble-Rouser pumps the attackers by its power; Gristleback gains its power in life', () => {
    const rouser = card('Rabble-Rouser', 'ai', { counters: { '+1/+1': 1 } });
    const bears = card('Grizzly Bears', 'ai', { attacking: true, tapped: true }), angel = card('Serra Angel', 'ai');
    const s = board('ai', { aiBattlefield: [rouser, bears, angel], aiManaPool: pool({ R: 1 }), currentPhase: 'declareBlockers', blocksDeclared: true });
    const ability = compileAbilities(rouser).find(a => a.kind === 'activated');
    const pumped = drain(act(s, 'ai', { type: 'ACTIVATE_ABILITY', cardId: rouser.instanceId, abilityId: ability.id }));
    expect(live(pumped, 'ai', bears.instanceId).tempPower).toBe(2);
    expect(live(pumped, 'ai', angel.instanceId).tempPower || 0).toBe(0);

    const boar = card('Gristleback', 'ai2', { counters: { '+1/+1': 1 } });
    const t = board('ai2', { ai2Battlefield: [boar] });
    const gain = compileAbilities(boar).find(a => a.kind === 'activated');
    const eaten = drain(act(t, 'ai2', { type: 'ACTIVATE_ABILITY', cardId: boar.instanceId, abilityId: gain.id }));
    expect(eaten.ai2Life).toBe(43);
    expect(eaten.ai2Graveyard.map(c => c.instanceId)).toContain(boar.instanceId);
  });
});

describe('bolster (EDHREC cluster 250)', () => {
  it.each(ENGINE)('%s: the creature with the least toughness gets the counters; a tie goes to the one that hits hardest', who => {
    const mastodon = card('Sandsteppe Mastodon', who), wall = card('Wall of Omens', who);
    const vanguard = card('Elite Vanguard', who), memnite = card('Memnite', who);
    const s = board(who, { [who + 'Hand']: [mastodon], [who + 'Battlefield']: [wall, memnite, vanguard], [who + 'ManaPool']: pool({ G: 2, C: 5 }) });
    const done = drain(act(s, who, { type: 'CAST_SPELL', cardId: mastodon.instanceId }));
    expect(plus(live(done, who, vanguard.instanceId))).toBe(5);
    expect(plus(live(done, who, memnite.instanceId))).toBe(0);
    expect(plus(live(done, who, mastodon.instanceId))).toBe(0);
    const alone = drain(act({ ...s, [who + 'Battlefield']: [] }, who, { type: 'CAST_SPELL', cardId: mastodon.instanceId }));
    expect(plus(live(alone, who, mastodon.instanceId))).toBe(5);
  });

  it('a human chooses among tied creatures, and what the effect does next waits for the answer', () => {
    const vanguard = card('Elite Vanguard', 'player'), memnite = card('Memnite', 'player'), wall = card('Wall of Omens', 'player');
    const s = human(board('player', { playerBattlefield: [wall, vanguard, memnite] }), 'player');
    const handBefore = s.playerHand.length;
    const asked = applyMutations(s, [{ type: 'BOLSTER', controller: 'player', amount: 2, sourceName: 'Honor\'s Reward' },
      { type: 'DRAW_CARDS', controller: 'player', amount: 1 }], 'player');
    const req = asked.pendingResolutionChoice;
    expect(req).toMatchObject({ resumeKey: 'bolster', min: 1, max: 1 });
    expect(req.cards.map(c => c.instanceId).sort()).toEqual([vanguard.instanceId, memnite.instanceId].sort());
    expect(asked.playerHand.length).toBe(handBefore);
    const answered = resumeRequest(asked, req, [memnite.instanceId]).state;
    expect(plus(live(answered, 'player', memnite.instanceId))).toBe(2);
    expect(plus(live(answered, 'player', vanguard.instanceId))).toBe(0);
    expect(answered.playerHand.length).toBe(handBefore + 1);
    const lone = applyMutations(human(board('player', { playerBattlefield: [wall, memnite] }), 'player'), [{ type: 'BOLSTER', controller: 'player', amount: 1 }], 'player');
    expect(lone.pendingResolutionChoice).toBeFalsy();
    expect(plus(live(lone, 'player', memnite.instanceId))).toBe(1);
  });

  it('Scale Blessing counts the creatures with counters after its bolster; Sunbringer\'s Touch bolsters by its hand and grants trample; Dragonscale General counts its tapped creatures', () => {
    const blessing = card('Scale Blessing', 'ai2');
    const bears = card('Grizzly Bears', 'ai2', { counters: { '+1/+1': 1 } }), memnite = card('Memnite', 'ai2'), wall = card('Wall of Omens', 'ai2');
    const s = board('ai2', { ai2Hand: [blessing], ai2Battlefield: [bears, memnite, wall], ai2ManaPool: pool({ W: 1, C: 3 }) });
    const blessed = drain(act(s, 'ai2', { type: 'CAST_SPELL', cardId: blessing.instanceId }));
    expect([bears, memnite, wall].map(c => plus(live(blessed, 'ai2', c.instanceId)))).toEqual([2, 2, 0]);

    const touch = card('Sunbringer\'s Touch', 'ai3'), wall3 = card('Wall of Omens', 'ai3'), small = card('Memnite', 'ai3');
    const t = board('ai3', { ai3Hand: [touch, card('Island', 'ai3'), card('Island', 'ai3'), card('Island', 'ai3')], ai3Battlefield: [wall3, small],
      ai3ManaPool: pool({ G: 2, C: 2 }) });
    const touched = drain(act(t, 'ai3', { type: 'CAST_SPELL', cardId: touch.instanceId }));
    expect(plus(live(touched, 'ai3', small.instanceId))).toBe(3);
    expect(live(touched, 'ai3', small.instanceId).tempGrants).toContain('trample');
    expect(live(touched, 'ai3', wall3.instanceId).tempGrants || []).not.toContain('trample');

    const general = card('Dragonscale General', 'ai');
    const tapped = [card('Grizzly Bears', 'ai', { tapped: true }), card('Serra Angel', 'ai', { tapped: true })];
    const u = board('ai', { aiBattlefield: [general, ...tapped], currentPhase: 'end' });
    const trigger = compileAbilities(general).find(a => a.kind === 'triggered');
    const muts = toMutations(trigger, { controller: 'ai', sourceCard: general, state: u });
    expect(muts).toContainEqual(expect.objectContaining({ type: 'BOLSTER', amount: 2 }));
    expect(plus(live(applyMutations(u, muts, 'ai'), 'ai', tapped[0].instanceId))).toBe(2);
  });
});

describe('support (EDHREC cluster 250)', () => {
  it.each(ENGINE)('%s: Aerie Auxiliary puts a counter on two of its own other creatures', who => {
    const aerie = card('Aerie Auxiliary', who), bears = card('Grizzly Bears', who), angel = card('Serra Angel', who);
    const foe = foeOf(who), theirs = card('Hill Giant', foe);
    const s = board(who, { [who + 'Hand']: [aerie], [who + 'Battlefield']: [bears, angel], [foe + 'Battlefield']: [theirs], [who + 'ManaPool']: pool({ W: 1, C: 3 }) });
    const done = drain(act(s, who, { type: 'CAST_SPELL', cardId: aerie.instanceId }));
    expect([bears, angel].map(c => plus(live(done, who, c.instanceId)))).toEqual([1, 1]);
    expect(plus(live(done, who, aerie.instanceId))).toBe(0);
    expect(plus(live(done, foe, theirs.instanceId))).toBe(0);
  });

  it('a human aims a support trigger at up to two other creatures, any player\'s', () => {
    const lagac = card('Saddleback Lagac', 'player'), bears = card('Grizzly Bears', 'player'), giant = card('Hill Giant', 'ai2');
    const s = human(board('player', { playerHand: [lagac], playerBattlefield: [bears], ai2Battlefield: [giant] }), 'player');
    const entered = applyMutations(s, [{ type: 'MOVE_CARD', cardId: lagac.instanceId, to: 'battlefield', controller: 'player' }], 'player');
    const item = entered.stack.find(i => i.card?.isTrigger);
    expect(entered.pendingZoneTarget?.stackItemId).toBe(item.instanceId);
    const spec = announcedTriggerSpec(item);
    expect(spec).toMatchObject({ min: 0, max: 2 });
    expect(zoneTargetCandidates(entered, spec, 'player').map(c => c.instanceId).sort()).toEqual([bears.instanceId, giant.instanceId].sort());
    const done = drain(chooseZoneTriggerTarget(entered, [bears.instanceId, giant.instanceId]));
    expect(plus(live(done, 'player', bears.instanceId))).toBe(1);
    expect(plus(live(done, 'ai2', giant.instanceId))).toBe(1);
    expect(plus(live(done, 'player', lagac.instanceId))).toBe(0);
  });

  it('Shoulder to Shoulder draws after its counters; Unity of Purpose untaps each creature with a counter, the new ones too', () => {
    const shoulder = card('Shoulder to Shoulder', 'ai'), bears = card('Grizzly Bears', 'ai');
    const s = board('ai', { aiHand: [shoulder], aiBattlefield: [bears], aiManaPool: pool({ W: 1, C: 2 }) });
    const handBefore = s.aiHand.length;
    const done = drain(act(s, 'ai', { type: 'CAST_SPELL', cardId: shoulder.instanceId, targetCardIds: [bears.instanceId] }));
    expect(plus(live(done, 'ai', bears.instanceId))).toBe(1);
    expect(done.aiHand.length).toBe(handBefore);
    const none = drain(act(s, 'ai', { type: 'CAST_SPELL', cardId: shoulder.instanceId, targetCardIds: [] }));
    expect(none.aiHand.length).toBe(handBefore);

    const unity = card('Unity of Purpose', 'ai2');
    const tapped = card('Grizzly Bears', 'ai2', { tapped: true }), vet = card('Serra Angel', 'ai2', { tapped: true, counters: { '+1/+1': 1 } }), plain = card('Hill Giant', 'ai2', { tapped: true });
    const t = board('ai2', { ai2Hand: [unity], ai2Battlefield: [tapped, vet, plain], ai2ManaPool: pool({ U: 1, C: 3 }) });
    const untapped = drain(act(t, 'ai2', { type: 'CAST_SPELL', cardId: unity.instanceId, targetCardIds: [tapped.instanceId] }));
    expect([tapped, vet, plain].map(c => !!live(untapped, 'ai2', c.instanceId).tapped)).toEqual([false, false, true]);
    expect(plus(live(untapped, 'ai2', tapped.instanceId))).toBe(1);
  });
});
