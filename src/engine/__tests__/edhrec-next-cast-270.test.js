import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-next-cast-270.json';
import { fourSeatState, SEATS } from './deckd.fixture';
import { compileAbilities, toMutations } from '../abilities';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';
import { resolveScriptedItem } from '../resolution';
import { applyMutations } from '../mutations';
import { finishBlockDeclarations } from '../combatDeclarations';
import { resolveCombatDamageStep } from '../combatDamage';
import { emitEvent } from '../events';
import { normalizeCounters } from '../../services/rules';

let seq = 0;
const card = (name, owner, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${owner}_nc_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, ...extra });
const act = (s, who, action) => fromView(applyAiAction(viewFor(s, who), swapAction(action, who, 'ai')).state, who);
const drain = s => { let n = s; for (let i = 0; i < 24 && n.stack.length && !n.pendingResolutionChoice && !n.pendingResolutionCast; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const pool = over => ({ W: 0, U: 0, B: 0, R: 0, G: 0, C: 0, ...over });
const board = (who, over = {}) => ({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }),
  ...Object.fromEntries(SEATS.map(s => [s + 'Library', Array.from({ length: 8 }, () => card('Island', s))])), ...over });
const live = (s, id) => SEATS.flatMap(seat => s[seat + 'Battlefield'] || []).find(c => c.instanceId === id);
const ENGINE = SEATS.filter(s => s !== 'player');
const foeOf = who => who === 'ai' ? 'ai2' : 'ai';
const record = (who, extra = {}) => ({ type: 'NEXT_CAST_DELAYED', controller: who, filter: 'instantSorcery', effect: 'copy', times: 1, mayRetarget: true, sourceName: 'Sword of Wealth and Power', ...extra });

describe('the reads (EDHREC cluster 270)', () => {
  it('reads the next-cast records, the named chapters and Delay', () => {
    const sword = compileAbilities(card('Sword of Wealth and Power', 'ai')).find(a => a.kind === 'triggered');
    expect(sword.effects.map(e => e.kind)).toEqual(['token', 'nextCastDelayed']);
    expect(sword.effects[1]).toMatchObject({ filter: 'instantSorcery', effect: 'copy', mayRetarget: true });
    expect(compileAbilities(card('Thunderclap Drake', 'ai')).find(a => a.kind === 'activated').effects[0]).toMatchObject({ kind: 'nextCastDelayed', times: 'commanderCasts' });
    const chapters = compileAbilities(card('Summon: Fenrir', 'ai')).filter(a => a.kind === 'triggered').map(a => a.effects[0].kind);
    expect(chapters).toEqual(['search', 'nextCastDelayed', 'conditional']);
    expect(compileAbilities(card('Delay', 'ai'))[0].effects[0]).toMatchObject({ kind: 'counterSpell', suspendInstead: 3 });
  });
});

describe('Sword of Wealth and Power (EDHREC cluster 270)', () => {
  it.each(ENGINE)('%s: a hit makes a Treasure, and the next Lightning Bolt that turn is copied once', who => {
    const foe = foeOf(who), bears = card('Grizzly Bears', who), sword = card('Sword of Wealth and Power', who, { attachedTo: bears.instanceId, attachedToName: 'Grizzly Bears' });
    const bolt = card('Lightning Bolt', who), bolt2 = card('Lightning Bolt', who), target = card('Hill Giant', foe);
    const s = board(who, { [who + 'Battlefield']: [bears, sword], [who + 'Hand']: [bolt, bolt2], [foe + 'Battlefield']: [target], [who + 'ManaPool']: pool({ R: 2 }) });
    const attacked = { ...s, currentPhase: 'declareBlockers', blocksDeclared: true,
      [who + 'Battlefield']: s[who + 'Battlefield'].map(c => c.instanceId === bears.instanceId ? { ...c, attacking: true, tapped: true, attackingPlayer: foe, blockedBy: [] } : c) };
    const hit = drain(resolveCombatDamageStep(finishBlockDeclarations(attacked)));
    expect(hit[who + 'Battlefield'].filter(c => c.isToken && /Treasure/.test(c.name))).toHaveLength(1);
    expect(hit.nextCastDelayed).toHaveLength(1);
    const main = { ...hit, currentPhase: 'main2', priorityPlayer: who };
    const cast = act(main, who, { type: 'CAST_SPELL', cardId: bolt.instanceId, targetCardId: target.instanceId });
    expect(cast.stack.filter(i => i.card.copyInstruction?.kind === 'nextCast')).toHaveLength(1);
    expect(cast.nextCastDelayed).toHaveLength(0);
    const done = drain(cast);
    const foeLife = 40 - 4;
    const dealt = (live(done, target.instanceId) ? 0 : 3) + (foeLife - done[foe + 'Life']) + SEATS.filter(x => x !== who && x !== foe).reduce((n, x) => n + (40 - done[x + 'Life']), 0);
    expect(dealt).toBeGreaterThanOrEqual(6);
    // Only the next spell: the second Bolt is not copied.
    const again = act({ ...done, priorityPlayer: who }, who, { type: 'CAST_SPELL', cardId: bolt2.instanceId, targetCardId: foe });
    expect(again.stack.some(i => i.card.copyInstruction?.kind === 'nextCast')).toBe(false);
  });

  it('a record from an earlier turn copies nothing', () => {
    const bolt = card('Lightning Bolt', 'ai2');
    const s = applyMutations(board('ai2', { ai2Hand: [bolt], ai2ManaPool: pool({ R: 1 }) }), [record('ai2')], 'ai2');
    const later = { ...s, turnNumber: (s.turnNumber || 1) + 4 };
    const cast = act(later, 'ai2', { type: 'CAST_SPELL', cardId: bolt.instanceId, targetCardId: 'ai' });
    expect(cast.stack.some(i => i.card.copyInstruction)).toBe(false);
  });
});

describe('Thunderclap Drake (EDHREC cluster 270)', () => {
  it.each(ENGINE)('%s: copies the next instant once for each commander cast from the command zone', who => {
    const foe = foeOf(who), drake = card('Thunderclap Drake', who), bolt = card('Lightning Bolt', who), commander = card('Serra Angel', who);
    const s = board(who, { [who + 'Battlefield']: [drake], [who + 'Hand']: [bolt], [who + 'ManaPool']: pool({ U: 1, C: 2, R: 1 }),
      [who + 'CommandZone']: { commander, inZone: false, taxCount: 2 } });
    const ability = compileAbilities(drake).find(a => a.kind === 'activated');
    const sacrificed = drain(act(s, who, { type: 'ACTIVATE_ABILITY', cardId: drake.instanceId, abilityId: ability.id }));
    expect(live(sacrificed, drake.instanceId)).toBeFalsy();
    const cast = act({ ...sacrificed, priorityPlayer: who, [who + 'ManaPool']: pool({ R: 1 }) }, who, { type: 'CAST_SPELL', cardId: bolt.instanceId, targetCardId: foe });
    expect(cast.stack.find(i => i.card.copyInstruction?.kind === 'nextCast')?.card.copyInstruction.count).toBe(2);
    const done = drain(cast);
    const total = SEATS.filter(x => x !== who).reduce((n, x) => n + (40 - done[x + 'Life']), 0);
    expect(total).toBe(9);
    const none = applyMutations(board(who, { [who + 'Hand']: [bolt], [who + 'ManaPool']: pool({ R: 1 }) }), [record(who, { times: 'commanderCasts', sourceName: 'Thunderclap Drake' })], who);
    const uncopied = act(none, who, { type: 'CAST_SPELL', cardId: bolt.instanceId, targetCardId: foe });
    expect(uncopied.stack.some(i => i.card.copyInstruction)).toBe(false);
  });
});

describe('Summon: Fenrir (EDHREC cluster 270)', () => {
  it.each(ENGINE)('%s: chapter II — the next creature spell enters with an additional +1/+1 counter; chapter III draws with the greatest power', who => {
    const fenrir = card('Summon: Fenrir', who), bears = card('Grizzly Bears', who);
    const [, two, three] = compileAbilities(fenrir).filter(a => a.kind === 'triggered');
    const s = board(who, { [who + 'Battlefield']: [fenrir], [who + 'Hand']: [bears], [who + 'ManaPool']: pool({ G: 1, C: 1 }) });
    const marked = applyMutations(s, toMutations(two, { controller: who, sourceCard: fenrir, state: s }), who);
    const done = drain(act(marked, who, { type: 'CAST_SPELL', cardId: bears.instanceId }));
    expect(normalizeCounters(live(done, bears.instanceId))['+1/+1']).toBe(1);
    const angel = card('Serra Angel', foeOf(who));
    const behind = { ...done, [foeOf(who) + 'Battlefield']: [angel] };
    const handBefore = behind[who + 'Hand'].length;
    expect(applyMutations(behind, toMutations(three, { controller: who, sourceCard: fenrir, state: behind }), who)[who + 'Hand']).toHaveLength(handBefore);
    const ahead = { ...done, [who + 'Battlefield']: [...done[who + 'Battlefield'], card('Shivan Dragon', who)] };
    expect(applyMutations(ahead, toMutations(three, { controller: who, sourceCard: fenrir, state: ahead }), who)[who + 'Hand']).toHaveLength(handBefore + 1);
  });
});

describe('Delay (EDHREC cluster 270)', () => {
  it.each(ENGINE)('%s: the countered spell is exiled with three time counters and gains suspend', who => {
    const foe = foeOf(who), divination = card('Divination', foe), delay = card('Delay', who);
    const s = board(foe, { [foe + 'Hand']: [divination], [foe + 'ManaPool']: pool({ U: 1, C: 2 }), [who + 'Hand']: [delay], [who + 'ManaPool']: pool({ U: 1, C: 1 }) });
    const cast = act(s, foe, { type: 'CAST_SPELL', cardId: divination.instanceId });
    const item = cast.stack.find(i => i.card.instanceId === divination.instanceId);
    const done = drain(act({ ...cast, priorityPlayer: who }, who, { type: 'CAST_SPELL', cardId: delay.instanceId, targetCardId: item.instanceId }));
    const exiled = done[foe + 'Exile'].find(c => c.instanceId === divination.instanceId);
    expect(normalizeCounters(exiled).time).toBe(3);
    expect(exiled.keywords.map(k => String(k).toLowerCase())).toContain('suspend');
    expect(done[foe + 'Graveyard'].map(c => c.instanceId)).not.toContain(divination.instanceId);
    // Suspended: its owner's upkeep removes a time counter.
    const ticked = drain(emitEvent({ ...done, activePlayer: foe, currentPhase: 'upkeep' }, { type: 'upkeep', controller: foe }, {}).state);
    expect(normalizeCounters(ticked[foe + 'Exile'].find(c => c.instanceId === divination.instanceId)).time).toBe(2);
  });
});
