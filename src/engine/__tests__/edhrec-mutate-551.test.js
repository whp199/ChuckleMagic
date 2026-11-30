// EDHREC cluster 551 — mutate (CR 702.140; 725, merged permanents) and the
// lines that answer it. A card cast for its mutate cost aims at a non-Human
// creature its owner owns; as it resolves it merges with that creature, on top
// or underneath as its controller chooses, and the two are ONE permanent: the
// top card's name, types, cost, power and toughness, every card's abilities,
// and the creature's counters, damage and status. "Whenever this creature
// mutates" triggers for every card in the pile; when the permanent leaves,
// each card goes to that zone on its own. Real Scryfall text.
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-mutate-551.json';
import { fourSeatState, SEATS, human } from './deckd.fixture';
import { compileAbilities } from '../abilities';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';
import { resolveScriptedItem } from '../resolution';
import { applyMutations } from '../mutations';
import { answerResolutionChoice } from '../resolutionChoices';
import { computeStatics, effectiveStats } from '../statics';
import { triggerReachable } from '../events';
import { mutateCostOf, mutateHosts, mutateOnTop, splitMerged, mergedPile, isMutateLine } from '../mutate';
import { commanderEntries } from '../commandZone';
import { commanderReturnChoices } from '../commanderReturn';
import { graveyardReturnTargetSpec } from '../graveyardReturns';
import { finishBlockDeclarations } from '../combatDeclarations';
import { resolveCombatDamageStep } from '../combatDamage';
import { restoreCastFace } from '../castFaces';
import { hasKeywordWithStatics, normalizeCounters } from '../../services/rules';
import { validateAiAction } from '../../services/aiValidation';
import { generateDummyActions } from '../../services/dummyAi';
import { toScenario, loadScenario } from '../../services/scenario';

let seq = 0;
const card = (name, owner, extra = {}) => {
  const base = fixture.cards.find(c => c.name === name); expect(base, name).toBeTruthy();
  return { ...base, instanceId: `${owner}_mu_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, tapped: false, ...extra };
};
const ctx = { forceStackTriggers: true };
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionChoice && !n.pendingResolutionCast && !n.pendingZoneTarget; i++) { const r = resolveScriptedItem(n, n.stack.at(-1), ctx); if (!r.state) break; n = r.state; } return n; };
const act = (s, who, action) => fromView(applyAiAction(viewFor(s, who), swapAction(action, who, 'ai'), ctx).state, who);
const valid = (s, who, action) => validateAiAction(viewFor(s, who), swapAction(action, who, 'ai'));
const practice = (s, who) => (generateDummyActions(viewFor(s, who)).actions || []).map(a => swapAction(a, who, 'ai')).find(a => a.type === 'CAST_SPELL');
const pool = over => ({ W: 0, U: 0, B: 0, R: 0, G: 0, C: 0, ...over });
const board = (who, over = {}) => ({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }),
  ...Object.fromEntries(SEATS.map(s => [s + 'Library', Array.from({ length: 8 }, () => card('Island', s))])), ...over });
const ENGINE = SEATS.filter(s => s !== 'player');
const foeOf = who => SEATS.find(s => s !== who);
const names = cards => (cards || []).map(c => c.name);
const on = (s, who, id) => (s[who + 'Battlefield'] || []).find(c => c.instanceId === id);
const plus = c => normalizeCounters(c || {})['+1/+1'] || 0;
const stats = (s, c) => { const e = effectiveStats(s, c); return [e.power, e.toughness]; };
const fallback = s => s.logHistory.some(l => /\[Enactor\]|\[Validator\]|Could not resolve/.test(l));
const mutateCast = (s, who, spell, host, extra = {}) => act(s, who, { type: 'CAST_SPELL', cardId: spell.instanceId, mutated: true, mutateTargetId: host.instanceId, ...extra });
// A human's mutating spell on the stack, as the cast flow pushes it.
const humanSpell = (spell, host) => ({ instanceId: `stack_${spell.instanceId}`, card: { ...spell, mutating: true, mutateTargetId: host.instanceId }, controller: 'player', targetCardId: null, countered: false });

describe('"Mutate {cost}" — a mutating creature spell merges with its creature (EDHREC cluster 551)', () => {
  it('reads the keyword as a way to cast, with its cost; the reminder text is set aside', () => {
    expect(isMutateLine('Mutate {1}{G}{G} (If you cast this spell for its mutate cost, put it over or under target non-Human creature you own.)')).toBe(true);
    expect(['Gemrazer', 'Sea-Dasher Octopus', 'Nethroi, Apex of Death', 'Dreamtail Heron', 'Glowstone Recluse', 'Snapdax, Apex of the Hunt']
      .map(n => mutateCostOf(card(n, 'ai')))).toEqual(['{1}{G}{G}', '{1}{U}', '{4}{G/W}{B}{B}', '{3}{U}', '{3}{G}', '{2}{B/R}{W}{W}']);
    for (const n of ['Gemrazer', 'Sea-Dasher Octopus', 'Dreamtail Heron']) {
      const abilities = compileAbilities(card(n, 'ai'));
      expect(abilities.find(a => a.kind === 'property')).toMatchObject({ property: 'mutate', confidence: 'exact' });
    }
    expect(mutateCostOf(card('Mysterious Egg', 'ai'))).toBeNull();
    expect(mutateCostOf(card('Grizzly Bears', 'ai'))).toBeNull();
  });

  it('aims only at a non-Human creature the caster owns that the spell can target, face up', () => {
    const gem = card('Gemrazer', 'ai'), bears = card('Grizzly Bears', 'ai'), vanguard = card('Elite Vanguard', 'ai'), outcast = card('Changeling Outcast', 'ai');
    const scout = card('Gladecover Scout', 'ai'), faceDown = card('Craw Wurm', 'ai', { faceDown: true }), theirs = card('Grizzly Bears', 'ai2'), sol = card('Sol Ring', 'ai');
    const stolen = card('Craw Wurm', 'ai', { controlSourceId: 'x' });
    const s = board('ai', { aiHand: [gem], aiBattlefield: [bears, vanguard, outcast, scout, faceDown, sol], ai2Battlefield: [theirs, stolen] });
    // Hexproof is no bar to its own controller's spell; a changeling is a Human; a creature it owns on another battlefield is legal.
    expect(mutateHosts(s, gem, 'ai').map(h => h.card.instanceId).sort()).toEqual([bears.instanceId, scout.instanceId, stolen.instanceId].sort());
    expect(valid({ ...s, aiManaPool: pool({ G: 2, C: 1 }) }, 'ai', { type: 'CAST_SPELL', cardId: gem.instanceId, mutated: true, mutateTargetId: bears.instanceId }).ok).toBe(true);
    expect(valid(s, 'ai', { type: 'CAST_SPELL', cardId: gem.instanceId, mutated: true, mutateTargetId: vanguard.instanceId })).toMatchObject({ ok: false });
    expect(valid(s, 'ai', { type: 'CAST_SPELL', cardId: gem.instanceId, mutated: true, mutateTargetId: theirs.instanceId }).reason).toMatch(/mutate needs "mutateTargetId", a non-Human creature you own/);
    const none = board('ai', { aiHand: [gem], aiBattlefield: [vanguard] });
    expect(applyAiAction({ ...none, aiManaPool: pool({ G: 2, C: 1 }) }, { type: 'CAST_SPELL', cardId: gem.instanceId, mutated: true }, ctx).notes)
      .toEqual(['[Validator] Blocked "Gemrazer": mutate needs a non-Human creature you own to target.']);
  });

  it.each(ENGINE)('%s: Gemrazer mutates on top of Grizzly Bears — one permanent, the same object, with both cards\' abilities, and it destroys an opponent\'s enchantment', who => {
    const gem = card('Gemrazer', who), bears = card('Grizzly Bears', who, { counters: { '+1/+1': 1 }, tapped: true, enteredAt: 1 }), anthem = card('Glorious Anthem', foeOf(who));
    const s = board(who, { [who + 'Hand']: [gem], [who + 'Battlefield']: [bears], [foeOf(who) + 'Battlefield']: [anthem], [who + 'ManaPool']: pool({ G: 2, C: 1 }) });
    const cast = mutateCast(s, who, gem, bears);
    expect(cast.stack.at(-1).card).toMatchObject({ name: 'Gemrazer', mutating: true, mutateTargetId: bears.instanceId });
    expect(cast.logHistory.join('\n')).toMatch(/casts "Gemrazer" onto the Stack \[Mutate\]/);
    const done = drain(cast);
    const merged = on(done, who, bears.instanceId);
    // On top: the top card's name, types, cost and power; the creature's counters and status (CR 725.2).
    expect([merged.name, merged.typeLine, merged.manaCost, names(merged.mergedCards), merged.mutateCount, plus(merged), merged.tapped, merged.enteredAt])
      .toEqual(['Gemrazer', 'Creature — Beast', '{3}{G}', ['Gemrazer', 'Grizzly Bears'], 1, 1, true, 1]);
    expect(stats(done, merged)).toEqual([5, 5]);
    const statics = computeStatics(done);
    expect(['reach', 'trample'].map(k => hasKeywordWithStatics(merged, k, statics))).toEqual([true, true]);
    expect(names(done[who + 'Battlefield'])).toEqual(['Gemrazer']);
    expect(names(done[who + 'Graveyard'])).toEqual([]);
    expect(names(done[foeOf(who) + 'Graveyard'])).toEqual(['Glorious Anthem']);
    expect(done.logHistory.join('\n')).toMatch(/\[Mutate\] "Gemrazer" merges with "Grizzly Bears", on top — "Gemrazer" is 2 cards and has mutated once\./);
    expect(fallback(done)).toBe(false);
  });

  it.each(ENGINE)('%s: Dreamtail Heron goes under the bigger Craw Wurm — it stays a 6/4, gains flying and draws a card', who => {
    const heron = card('Dreamtail Heron', who), wurm = card('Craw Wurm', who);
    const s = board(who, { [who + 'Hand']: [heron], [who + 'Battlefield']: [wurm], [who + 'ManaPool']: pool({ U: 1, C: 3 }) });
    expect(mutateOnTop(heron, wurm)).toBe(false);
    const hand = s[who + 'Hand'].length - 1;
    const done = drain(mutateCast(s, who, heron, wurm));
    const merged = on(done, who, wurm.instanceId);
    expect([merged.name, names(merged.mergedCards), stats(done, merged), hasKeywordWithStatics(merged, 'flying', computeStatics(done))])
      .toEqual(['Craw Wurm', ['Craw Wurm', 'Dreamtail Heron'], [6, 4], true]);
    expect(done[who + 'Hand'].length).toBe(hand + 1);
  });

  it('a creature that could attack still can: the merged permanent does not enter, so nothing about it is new', () => {
    const recluse = card('Glowstone Recluse', 'ai'), bears = card('Grizzly Bears', 'ai', { summoningSickness: false });
    const s = board('ai', { aiHand: [recluse], aiBattlefield: [bears], aiManaPool: pool({ G: 1, C: 3 }) });
    const done = drain(mutateCast(s, 'ai', recluse, bears));
    const merged = on(done, 'ai', bears.instanceId);
    expect([merged.summoningSickness, merged.enteredAt, done.logHistory.some(l => /enters the Battlefield/.test(l))]).toEqual([false, bears.enteredAt, false]);
  });

  it('the human chooses on top or underneath as the spell resolves; either way it is one creature', () => {
    const shark = card('Pouncing Shoreshark', 'player'), bears = card('Grizzly Bears', 'player');
    const s = { ...human(board('player'), 'player'), playerBattlefield: [bears], stack: [humanSpell(shark, bears)] };
    const asked = drain(s);
    expect(asked.pendingResolutionChoice).toMatchObject({ kind: 'options', who: 'player', resumeKey: 'mutateOrder', labels: ['Put it on top', 'Put it underneath'] });
    expect(asked.pendingResolutionChoice.choiceNote).toMatch(/^Mutate: put "Pouncing Shoreshark" on top of "Grizzly Bears" \(the creature becomes Pouncing Shoreshark, 4\/3\) or underneath it/);
    expect(asked.stack).toEqual([]);
    const under = answerResolutionChoice(asked, 1, {});
    const merged = on(under, 'player', bears.instanceId);
    expect([merged.name, names(merged.mergedCards), stats(under, merged)]).toEqual(['Grizzly Bears', ['Grizzly Bears', 'Pouncing Shoreshark'], [2, 2]]);
    // Its "Whenever this creature mutates" trigger — the merged permanent's, under its name — waits on the stack.
    expect(under.stack.map(i => i.card.name)).toEqual(['Grizzly Bears Mutate Trigger']);
    const top = on(answerResolutionChoice(asked, 0, {}), 'player', bears.instanceId);
    expect([top.name, names(top.mergedCards)]).toEqual(['Pouncing Shoreshark', ['Pouncing Shoreshark', 'Grizzly Bears']]);
    expect(answerResolutionChoice(asked, 2, {})).toEqual(asked);
  });

  it('a target gone or no longer legal makes it a creature spell that enters (CR 702.140b) — it is never countered for it', () => {
    const gem = card('Gemrazer', 'ai2'), bears = card('Grizzly Bears', 'ai2');
    const s = board('ai2', { ai2Hand: [gem], ai2Battlefield: [bears], ai2ManaPool: pool({ G: 2, C: 1 }) });
    const cast = mutateCast(s, 'ai2', gem, bears);
    const gone = drain(applyMutations(cast, [{ type: 'MOVE_CARD', cardId: bears.instanceId, to: 'hand' }], 'ai3'));
    expect(names(gone.ai2Battlefield)).toEqual(['Gemrazer']);
    expect([on(gone, 'ai2', gem.instanceId).mutating, on(gone, 'ai2', gem.instanceId).mutateTargetId]).toEqual([undefined, undefined]);
    expect(gone.logHistory.join('\n')).toMatch(/\[Mutate\] "Gemrazer": its target is no longer legal — it enters the battlefield as a creature\./);
    // No mutate trigger: it did not mutate.
    expect(gone.logHistory.some(l => /mutates —/.test(l))).toBe(false);
  });

  it('when the merged permanent leaves, each card goes to the zone on its own; a token in the pile ceases to exist', () => {
    const gem = card('Gemrazer', 'ai'), bears = card('Grizzly Bears', 'ai');
    const s = board('ai', { aiHand: [gem], aiBattlefield: [bears], aiManaPool: pool({ G: 2, C: 1 }) });
    const merged = drain(mutateCast(s, 'ai', gem, bears));
    const dead = applyMutations(merged, [{ type: 'MOVE_CARD', cardId: bears.instanceId, to: 'graveyard', destroy: true }], 'ai2');
    expect(names(dead.aiGraveyard)).toEqual(['Gemrazer', 'Grizzly Bears']);
    const filed = dead.aiGraveyard.find(c => c.instanceId === bears.instanceId);
    expect([filed.name, filed.power, filed.mergedCards, filed.rulesText]).toEqual(['Grizzly Bears', '2', undefined, '']);
    expect(dead.aiGraveyard.find(c => c.instanceId === gem.instanceId)).toMatchObject({ name: 'Gemrazer', manaCost: '{3}{G}' });
    expect(dead.logHistory.join('\n')).toMatch(/\[Mutate\] "Gemrazer" was 2 cards: "Gemrazer", "Grizzly Bears" are put into the graveyard separately\./);
    // Back to the hand, both.
    const bounced = applyMutations(merged, [{ type: 'MOVE_CARD', cardId: bears.instanceId, to: 'hand' }], 'ai2');
    expect(names(bounced.aiHand).slice(-2)).toEqual(['Gemrazer', 'Grizzly Bears']);
    // On a token: the token is gone, the card is in the graveyard.
    const token = { instanceId: 'ai_token_beast_1', owner: 'ai', name: 'Beast Token', typeLine: 'Token Creature — Beast', power: '3', toughness: '3', rulesText: '', keywords: [], isToken: true, counters: {}, summoningSickness: false, enteredAt: 0 };
    const onToken = drain(mutateCast(board('ai', { aiHand: [gem], aiBattlefield: [token], aiManaPool: pool({ G: 2, C: 1 }) }), 'ai', gem, token));
    expect([on(onToken, 'ai', token.instanceId).name, on(onToken, 'ai', token.instanceId).isToken]).toEqual(['Gemrazer', undefined]);
    const wiped = applyMutations(onToken, [{ type: 'DESTROY_ALL', filter: { cardIds: [token.instanceId] } }], 'ai2');
    expect(names(wiped.aiGraveyard)).toEqual(['Gemrazer']);
    expect(splitMerged({ ...on(onToken, 'ai', token.instanceId) }).map(c => c.name)).toEqual(['Gemrazer']);
  });

  it('a commander cast from the command zone for its mutate cost pays its tax; the merged permanent is a commander, and its card may go home', () => {
    const nethroi = card('Nethroi, Apex of Death', 'ai3', { isCommander: true }), wurm = card('Craw Wurm', 'ai3');
    const s = board('ai3', { ai3CommandZone: { commander: nethroi, inZone: true, taxCount: 1 }, ai3Battlefield: [wurm], ai3ManaPool: pool({ G: 1, B: 2, C: 6 }) });
    const cast = act(s, 'ai3', { type: 'CAST_SPELL', cardId: nethroi.instanceId, mutated: true, mutateTargetId: wurm.instanceId });
    expect(cast.stack.at(-1)?.card).toMatchObject({ name: 'Nethroi, Apex of Death', mutating: true });
    // {4}{G/W}{B}{B} and {2} of tax: all nine.
    expect(Object.values(cast.ai3ManaPool).reduce((n, v) => n + (Number(v) || 0), 0)).toBe(0);
    expect(commanderEntries(cast.ai3CommandZone)[0]).toMatchObject({ inZone: false, taxCount: 2 });
    const done = drain(cast);
    const merged = on(done, 'ai3', wurm.instanceId);
    expect([merged.name, merged.isCommander, names(merged.mergedCards)]).toEqual(['Craw Wurm', true, ['Craw Wurm', 'Nethroi, Apex of Death']]);
    // Its combat damage is Nethroi's commander damage (CR 903.10a), and it has Nethroi's lifelink.
    // (Nethroi's own mutate trigger is a row the engine does not read: it waits on the stack, set aside here.)
    expect(done.stack.map(i => i.card.name)).toEqual(['Craw Wurm Mutate Trigger']);
    const combat = { ...done, stack: [], activePlayer: 'ai3', currentPhase: 'declareBlockers', blocksDeclared: true,
      ai3Battlefield: done.ai3Battlefield.map(c => c.instanceId === wurm.instanceId ? { ...c, attacking: true, tapped: true, attackingPlayer: 'ai', blockedBy: [] } : c) };
    const hit = resolveCombatDamageStep(finishBlockDeclarations(combat), ctx);
    expect([hit.aiLife, hit.ai3Life, hit.commanderDamage?.ai?.[nethroi.instanceId]]).toEqual([34, 46, 6]);
    const dead = applyMutations({ ...done, activePlayer: 'ai' }, [{ type: 'MOVE_CARD', cardId: wurm.instanceId, to: 'graveyard', destroy: true }], 'ai');
    expect(names(dead.ai3Graveyard).sort()).toEqual(['Craw Wurm', 'Nethroi, Apex of Death']);
    expect(dead.ai3Graveyard.find(c => c.name === 'Craw Wurm').isCommander).toBeUndefined();
    expect(commanderReturnChoices(dead).map(c => c.card.name)).toEqual(['Nethroi, Apex of Death']);
  });

  // Review — a merged commander tucked by Chaos Warp: its commander card goes home, the other card is shuffled in.
  it('Chaos Warp on a merged commander sends the commander card home and shuffles the other card into the library, either order', () => {
    for (const onTop of [false, true]) {
      const nethroi = card('Nethroi, Apex of Death', 'ai3', { isCommander: true }), host = card(onTop ? 'Grizzly Bears' : 'Craw Wurm', 'ai3');
      const s = board('ai3', { ai3CommandZone: { commander: nethroi, inZone: true, taxCount: 0 }, ai3Battlefield: [host], ai3ManaPool: pool({ G: 1, B: 2, C: 4 }) });
      const merged = drain(act(s, 'ai3', { type: 'CAST_SPELL', cardId: nethroi.instanceId, mutated: true, mutateTargetId: host.instanceId }));
      expect(names(on(merged, 'ai3', host.instanceId).mergedCards)).toEqual(onTop ? ['Nethroi, Apex of Death', 'Grizzly Bears'] : ['Craw Wurm', 'Nethroi, Apex of Death']);
      const warp = card('Chaos Warp', 'ai');
      const t = { ...merged, stack: [], activePlayer: 'ai', priorityPlayer: 'ai', aiHand: [warp], aiManaPool: pool({ R: 1, C: 2 }), ai3Library: [] };
      const done = drain(act(t, 'ai', { type: 'CAST_SPELL', cardId: warp.instanceId, targetCardId: host.instanceId }));
      const zones = ['Battlefield', 'Library', 'Graveyard', 'Hand', 'Exile'].flatMap(z => names(done['ai3' + z]));
      expect([commanderEntries(done.ai3CommandZone)[0].inZone, zones.includes('Nethroi, Apex of Death'), zones.filter(n => n === host.name).length]).toEqual([true, false, 1]);
      // The other card was shuffled in and revealed: a permanent card, so it is on the battlefield, on its own.
      expect(names(done.ai3Battlefield)).toEqual([host.name]);
      expect(done.ai3Battlefield[0].mergedCards).toBeUndefined();
    }
  });

  // Review — a Clone that a card mutated onto is a Clone again in the graveyard.
  it('a host that was a copy is its own card again when the merged permanent dies', () => {
    const clone = card('Clone', 'ai'), wurm = card('Craw Wurm', 'ai'), gem = card('Gemrazer', 'ai');
    const cloned = applyMutations(board('ai', { aiHand: [clone, gem], aiBattlefield: [wurm] }), [{ type: 'MOVE_CARD', cardId: clone.instanceId, to: 'battlefield' }], 'ai');
    expect(on(cloned, 'ai', clone.instanceId).name).toBe('Craw Wurm');
    const merged = drain(mutateCast({ ...cloned, aiManaPool: pool({ G: 2, C: 1 }) }, 'ai', gem, on(cloned, 'ai', clone.instanceId)));
    expect(names(on(merged, 'ai', clone.instanceId).mergedCards)).toEqual(['Craw Wurm', 'Gemrazer']);
    const dead = applyMutations(merged, [{ type: 'MOVE_CARD', cardId: clone.instanceId, to: 'graveyard', destroy: true }], 'ai2');
    const filed = dead.aiGraveyard.find(c => c.instanceId === clone.instanceId);
    expect([filed.name, filed.rulesText, filed.copyOriginal, names(dead.aiGraveyard)]).toEqual(['Clone', clone.rulesText, undefined, ['Craw Wurm', 'Gemrazer'].map(n => n === 'Craw Wurm' ? 'Clone' : n)]);
  });

  // Review — the split happens as the permanent moves, so the same resolution reads the cards.
  it('Cloudshift returns each card as its own permanent; a tuck then a draw draws one card', () => {
    const gem = card('Gemrazer', 'ai'), bears = card('Grizzly Bears', 'ai'), shift = card('Cloudshift', 'ai');
    const merged = drain(mutateCast(board('ai', { aiHand: [gem, shift], aiBattlefield: [bears], aiManaPool: pool({ G: 2, W: 1, C: 1 }) }), 'ai', gem, bears));
    const flicked = drain(act(merged, 'ai', { type: 'CAST_SPELL', cardId: shift.instanceId, targetCardId: bears.instanceId }));
    expect(names(flicked.aiBattlefield).sort()).toEqual(['Gemrazer', 'Grizzly Bears']);
    expect(flicked.aiBattlefield.map(c => [c.mergedCards, c.mutateCount])).toEqual([[undefined, undefined], [undefined, undefined]]);
    expect(names(flicked.aiExile)).toEqual([]);
    const hand = merged.aiHand.length;
    const drawn = applyMutations({ ...merged, aiLibrary: [] }, [{ type: 'MOVE_CARD', cardId: bears.instanceId, to: 'library' }, { type: 'DRAW_CARDS', controller: 'ai', amount: 1 }], 'ai');
    expect([drawn.aiHand.length - hand, drawn.aiLibrary.length]).toEqual([1, 1]);
    // Chaos Warp with nothing else in the library: one of the two cards is revealed and enters on its own.
    const warp = card('Chaos Warp', 'ai2');
    const t = { ...merged, aiLibrary: [], activePlayer: 'ai2', priorityPlayer: 'ai2', ai2Hand: [warp], ai2ManaPool: pool({ R: 1, C: 2 }) };
    const warped = drain(act(t, 'ai2', { type: 'CAST_SPELL', cardId: warp.instanceId, targetCardId: bears.instanceId }));
    expect([warped.aiBattlefield.length, warped.aiLibrary.length, warped.aiBattlefield[0].mergedCards, [...names(warped.aiBattlefield), ...names(warped.aiLibrary)].sort()])
      .toEqual([1, 1, undefined, ['Gemrazer', 'Grizzly Bears']]);
  });

  // Review — exiled "until it leaves", every card of it comes back.
  it('Banishing Light exiles both cards; when it leaves, both return as permanents of their own', () => {
    const gem = card('Gemrazer', 'ai2'), bears = card('Grizzly Bears', 'ai2'), light = card('Banishing Light', 'ai');
    const merged = drain(mutateCast(board('ai2', { ai2Hand: [gem], ai2Battlefield: [bears], ai2ManaPool: pool({ G: 2, C: 1 }) }), 'ai2', gem, bears));
    const t = { ...merged, activePlayer: 'ai', priorityPlayer: 'ai', aiHand: [light], aiManaPool: pool({ W: 1, C: 2 }) };
    const exiled = drain(act(t, 'ai', { type: 'CAST_SPELL', cardId: light.instanceId, targetCardId: bears.instanceId }));
    expect(names(exiled.ai2Exile).sort()).toEqual(['Gemrazer', 'Grizzly Bears']);
    const back = drain(applyMutations(exiled, [{ type: 'MOVE_CARD', cardId: light.instanceId, to: 'graveyard', destroy: true }], 'ai3'));
    expect([names(back.ai2Battlefield).sort(), names(back.ai2Exile)]).toEqual([['Gemrazer', 'Grizzly Bears'], []]);
  });

  // Review — "return it" after it dies finds every card it was.
  it('Kaya\'s Ghostform on a merged permanent that dies returns each of its cards as a permanent of its own', () => {
    const gem = card('Gemrazer', 'ai'), bears = card('Grizzly Bears', 'ai');
    const merged = drain(mutateCast(board('ai', { aiHand: [gem], aiBattlefield: [bears], aiManaPool: pool({ G: 2, C: 1 }) }), 'ai', gem, bears));
    const ghost = card("Kaya's Ghostform", 'ai', { attachedTo: bears.instanceId });
    const dead = applyMutations({ ...merged, aiBattlefield: [...merged.aiBattlefield, ghost] }, [{ type: 'MOVE_CARD', cardId: bears.instanceId, to: 'graveyard', destroy: true }], 'ai2', ctx);
    expect(names(dead.aiGraveyard).sort()).toEqual(['Gemrazer', 'Grizzly Bears', "Kaya's Ghostform"].sort());
    const back = drain(dead);
    expect([names(back.aiBattlefield).sort(), names(back.aiGraveyard), back.aiBattlefield.map(c => c.mergedCards)]).toEqual([['Gemrazer', 'Grizzly Bears'], ["Kaya's Ghostform"], [undefined, undefined]]);
  });

  // Review — Double Major's copy of a mutating spell is mutating too, and merges as a token.
  it('a copy of a mutating Gemrazer merges as a token; both mutate triggers fire and the token is gone when it leaves', () => {
    const gem = card('Gemrazer', 'ai'), bears = card('Grizzly Bears', 'ai'), major = card('Double Major', 'ai'), anthem = card('Glorious Anthem', 'ai2'), sol = card('Sol Ring', 'ai2');
    const s = board('ai', { aiHand: [gem, major], aiBattlefield: [bears], ai2Battlefield: [anthem, sol], aiManaPool: pool({ G: 3, U: 1, C: 1 }) });
    const cast = mutateCast(s, 'ai', gem, bears);
    const copied = act(cast, 'ai', { type: 'CAST_SPELL', cardId: major.instanceId, targetCardId: cast.stack.at(-1).instanceId });
    const done = drain(copied);
    const merged = on(done, 'ai', bears.instanceId);
    // The copy resolves first and goes on top (4 power over 2); the card then goes under (4 is not greater than 4).
    expect([merged.name, merged.mutateCount, merged.mergedCards.map(c => [c.name, !!c.isToken])]).toEqual(['Gemrazer', 2, [['Gemrazer', true], ['Grizzly Bears', false], ['Gemrazer', false]]]);
    expect(names(done.ai2Graveyard).sort()).toEqual(['Glorious Anthem', 'Sol Ring']);
    const dead = applyMutations(done, [{ type: 'MOVE_CARD', cardId: bears.instanceId, to: 'graveyard', destroy: true }], 'ai2');
    expect(names(dead.aiGraveyard).sort()).toEqual(['Double Major', 'Gemrazer', 'Grizzly Bears']);
  });

  // Review — a target gone: it enters as cast from where it was cast; ability keys stay with their card.
  it('the creature that enters for a target gone was cast from where it was; a card merged on top renames no ability of the cards under it', () => {
    const nethroi = card('Nethroi, Apex of Death', 'ai3', { isCommander: true }), wurm = card('Craw Wurm', 'ai3');
    const s = board('ai3', { ai3CommandZone: { commander: nethroi, inZone: true, taxCount: 0 }, ai3Battlefield: [wurm], ai3ManaPool: pool({ G: 1, B: 2, C: 4 }) });
    const cast = act(s, 'ai3', { type: 'CAST_SPELL', cardId: nethroi.instanceId, mutated: true, mutateTargetId: wurm.instanceId });
    const gone = drain(applyMutations(cast, [{ type: 'MOVE_CARD', cardId: wurm.instanceId, to: 'hand' }], 'ai'));
    expect(on(gone, 'ai3', nethroi.instanceId)).toMatchObject({ wasCast: true, castFromZone: 'command' });
    const parrot = card('Porcuparrot', 'ai'), bears = card('Grizzly Bears', 'ai'), gem = card('Gemrazer', 'ai');
    const once = drain(mutateCast(board('ai', { aiHand: [parrot, gem], aiBattlefield: [bears], aiManaPool: pool({ R: 1, G: 2, C: 3 }) }), 'ai', parrot, bears));
    const tapId = c => compileAbilities(c).find(a => a.kind === 'activated').id;
    const before = tapId(on(once, 'ai', bears.instanceId));
    expect(before).toBe(`${bears.instanceId}#c.${parrot.instanceId}.1`);
    const twice = drain(mutateCast(once, 'ai', gem, on(once, 'ai', bears.instanceId)));
    expect([on(twice, 'ai', bears.instanceId).name, tapId(on(twice, 'ai', bears.instanceId))]).toEqual(['Gemrazer', before]);
  });

  it('the practice seat mutates onto its greatest non-Human creature when it can pay, and casts the card plainly when it has none', () => {
    const gem = card('Gemrazer', 'ai2'), bears = card('Grizzly Bears', 'ai2'), wurm = card('Craw Wurm', 'ai2');
    const rich = board('ai2', { ai2Hand: [gem], ai2Battlefield: [bears, wurm], ai2ManaPool: pool({ G: 2, C: 2 }) });
    const plan = practice(rich, 'ai2');
    expect(plan).toMatchObject({ cardId: gem.instanceId, mutated: true });
    const done = drain(act(rich, 'ai2', plan));
    // Onto the 6/4, underneath it (Gemrazer's 4 is less than its 6).
    expect([on(done, 'ai2', wurm.instanceId)?.name, names(on(done, 'ai2', wurm.instanceId)?.mergedCards)]).toEqual(['Craw Wurm', ['Craw Wurm', 'Gemrazer']]);
    const lonely = board('ai2', { ai2Hand: [gem], ai2Battlefield: [card('Elite Vanguard', 'ai2')], ai2ManaPool: pool({ G: 2, C: 2 }) });
    const plain = practice(lonely, 'ai2');
    expect(plain?.cardId).toBe(gem.instanceId);
    expect(plain?.mutated).toBeUndefined();
  });

  it('a merged permanent survives a save and a captured scenario as its cards; a copy of the spell is not stamped', async () => {
    const gem = card('Gemrazer', 'ai'), bears = card('Grizzly Bears', 'ai');
    const merged = drain(mutateCast(board('ai', { aiHand: [gem], aiBattlefield: [bears], aiManaPool: pool({ G: 2, C: 1 }) }), 'ai', gem, bears));
    const saved = JSON.parse(JSON.stringify(merged));
    expect(mergedPile(on(saved, 'ai', bears.instanceId)).map(c => c.name)).toEqual(['Gemrazer', 'Grizzly Bears']);
    expect(compileAbilities(on(saved, 'ai', bears.instanceId)).filter(a => a.kind === 'triggered').map(a => a.trigger)).toEqual(['Whenever this creature mutates']);
    const loaded = await loadScenario(JSON.parse(JSON.stringify(toScenario(merged, { mode: 'capture' }))));
    const restored = loaded.state.aiBattlefield.find(c => c.name === 'Gemrazer');
    expect([names(restored.mergedCards), restored.mutateCount, restored.mergedCards[1].instanceId]).toEqual([['Gemrazer', 'Grizzly Bears'], 1, restored.instanceId]);
    const filed = restoreCastFace({ ...gem, mutating: true, mutateTargetId: bears.instanceId });
    expect(['mutating', 'mutateTargetId'].map(k => k in filed)).toEqual([false, false]);
  });
});

describe('"Whenever this creature mutates", and the lines that count mutations (EDHREC cluster 551)', () => {
  it('reads each payoff as a trigger of the mutate event, reachable, its effect read', () => {
    for (const n of ['Gemrazer', 'Dreamtail Heron', 'Glowstone Recluse', 'Pouncing Shoreshark', 'Sawtusk Demolisher', 'Insatiable Hemophage', 'Vulpikeet', 'Mysterious Egg', 'Essence Symbiote']) {
      const c = card(n, 'ai'), trigger = compileAbilities(c).find(a => a.kind === 'triggered' && /mutates$/.test(a.trigger));
      expect(trigger, n).toBeTruthy();
      expect(triggerReachable(c, trigger), n).toBe(true);
      expect(trigger.effects.every(e => e.kind !== 'unparsed'), n).toBe(true);
    }
  });

  it.each(ENGINE)('%s: Glowstone Recluse on top of a Mysterious Egg — both cards\' triggers fire: two counters and one more', who => {
    const recluse = card('Glowstone Recluse', who), egg = card('Mysterious Egg', who);
    const s = board(who, { [who + 'Hand']: [recluse], [who + 'Battlefield']: [egg], [who + 'ManaPool']: pool({ G: 1, C: 3 }) });
    const done = drain(mutateCast(s, who, recluse, egg));
    const merged = on(done, who, egg.instanceId);
    expect([merged.name, plus(merged), stats(done, merged)]).toEqual(['Glowstone Recluse', 3, [5, 6]]);
    expect(done.logHistory.filter(l => /Mutate Trigger/.test(l) && /resolves/.test(l))).toHaveLength(2);
    expect(fallback(done)).toBe(false);
  });

  it.each(ENGINE)('%s: Insatiable Hemophage counts the times it has mutated — once, then twice', who => {
    const hemo = card('Insatiable Hemophage', who), bears = card('Grizzly Bears', who), vulpikeet = card('Vulpikeet', who);
    const s = board(who, { [who + 'Hand']: [hemo, vulpikeet], [who + 'Battlefield']: [bears], [who + 'ManaPool']: pool({ B: 1, W: 1, C: 4 }) });
    const once = drain(mutateCast(s, who, hemo, bears));
    const foes = SEATS.filter(x => x !== who);
    expect([once[who + 'Life'], ...foes.map(f => once[f + 'Life'])]).toEqual([41, 39, 39, 39]);
    const twice = drain(mutateCast(once, who, vulpikeet, on(once, who, bears.instanceId)));
    const merged = on(twice, who, bears.instanceId);
    expect([merged.mutateCount, names(merged.mergedCards).length, plus(merged)]).toEqual([2, 3, 1]);
    expect([twice[who + 'Life'], ...foes.map(f => twice[f + 'Life'])]).toEqual([43, 37, 37, 37]);
  });

  it.each(ENGINE)('%s: Huntmaster Liger pumps the others by the times it has mutated; Porcuparrot\'s tap deals that much', who => {
    const liger = card('Huntmaster Liger', who), bears = card('Grizzly Bears', who), wurm = card('Craw Wurm', who), parrot = card('Porcuparrot', who);
    const s = board(who, { [who + 'Hand']: [liger, parrot], [who + 'Battlefield']: [bears, wurm], [who + 'ManaPool']: pool({ W: 1, R: 1, C: 4 }) });
    const once = drain(mutateCast(s, who, liger, bears));
    // X is 1: the Wurm is a 7/5, the Liger itself stays a 3/4.
    expect([stats(once, on(once, who, wurm.instanceId)), stats(once, on(once, who, bears.instanceId))]).toEqual([[7, 5], [3, 4]]);
    const twice = drain(mutateCast(once, who, parrot, on(once, who, bears.instanceId)));
    const merged = on(twice, who, bears.instanceId);
    expect([merged.name, merged.mutateCount, stats(twice, on(twice, who, wurm.instanceId))]).toEqual(['Huntmaster Liger', 2, [9, 7]]);
    const tap = compileAbilities(merged).find(a => a.kind === 'activated' && a.costs.some(c => c.kind === 'tap'));
    const foe = foeOf(who);
    const shot = drain(act({ ...twice, [who + 'Battlefield']: twice[who + 'Battlefield'].map(c => c.instanceId === merged.instanceId ? { ...c, summoningSickness: false } : c) },
      who, { type: 'ACTIVATE_ABILITY', cardId: merged.instanceId, abilityId: tap.id, targetCardId: foe, targetPlayer: foe }));
    expect(shot[foe + 'Life']).toBe(38);
    expect(fallback(shot)).toBe(false);
  });

  it('Pollywog Symbiote: a creature spell that prints mutate costs {1} less, cast for mutate or not, and loots as it is cast', () => {
    const frog = card('Pollywog Symbiote', 'ai'), gem = card('Gemrazer', 'ai'), bears = card('Grizzly Bears', 'ai'), wurm = card('Craw Wurm', 'ai');
    const lib = Array.from({ length: 4 }, () => card('Island', 'ai'));
    const s = board('ai', { aiHand: [gem, wurm], aiBattlefield: [frog, bears], aiLibrary: lib, aiManaPool: pool({ G: 2 }) });
    // {1}{G}{G} less {1}: two green pay it.
    const cast = act(s, 'ai', { type: 'CAST_SPELL', cardId: gem.instanceId, mutated: true, mutateTargetId: bears.instanceId });
    expect(cast.stack.map(i => i.card.name)).toContain('Gemrazer');
    const looted = drain(cast);
    expect([looted.aiHand.length, looted.aiGraveyard.length, looted.aiLibrary.length]).toEqual([1, 1, 3]);
    expect(names(on(looted, 'ai', bears.instanceId).mergedCards)).toEqual(['Gemrazer', 'Grizzly Bears']);
    // A creature spell without mutate: the full cost, and no loot.
    expect(act({ ...s, aiHand: [wurm], aiManaPool: pool({ G: 2, C: 3 }) }, 'ai', { type: 'CAST_SPELL', cardId: wurm.instanceId }).stack).toEqual([]);
    const plain = act({ ...s, aiHand: [wurm], aiManaPool: pool({ G: 2, C: 4 }) }, 'ai', { type: 'CAST_SPELL', cardId: wurm.instanceId });
    expect(plain.stack.map(i => i.card.name)).toEqual(['Craw Wurm']);
    expect(drain(plain).aiHand).toHaveLength(0);
  });

  it.each(ENGINE)('%s: Otrimi, the Ever-Playful, mutated, hits a player and returns a creature card with mutate — never one without', who => {
    const otrimi = card('Otrimi, the Ever-Playful', who), bears = card('Grizzly Bears', who), gem = card('Gemrazer', who), wurm = card('Craw Wurm', who);
    const trigger = compileAbilities(otrimi).find(a => a.kind === 'triggered');
    const spec = graveyardReturnTargetSpec(trigger);
    expect([spec.hint, spec.legal(gem), spec.legal(wurm), spec.legal(card('Mysterious Egg', who))]).toEqual(['creature card with mutate in your graveyard', true, false, false]);
    const s = board(who, { [who + 'Hand']: [otrimi], [who + 'Battlefield']: [bears], [who + 'Graveyard']: [wurm, gem], [who + 'ManaPool']: pool({ B: 1, G: 1, U: 1, C: 1 }) });
    const merged = drain(mutateCast(s, who, otrimi, bears));
    expect(on(merged, who, bears.instanceId).name).toBe('Otrimi, the Ever-Playful');
    const foe = foeOf(who);
    const combat = { ...merged, activePlayer: who, currentPhase: 'declareBlockers', blocksDeclared: true,
      [who + 'Battlefield']: merged[who + 'Battlefield'].map(c => c.instanceId === bears.instanceId ? { ...c, attacking: true, tapped: true, attackingPlayer: foe, blockedBy: [] } : c) };
    const hit = drain(resolveCombatDamageStep(finishBlockDeclarations(combat), ctx));
    expect(hit[foe + 'Life']).toBe(34);
    expect([names(hit[who + 'Hand']), names(hit[who + 'Graveyard'])]).toEqual([['Gemrazer'], ['Craw Wurm']]);
    expect(fallback(hit)).toBe(false);
  });

  it('Essence Symbiote watches its controller\'s creatures mutate — its own too — and never an opponent\'s', () => {
    const symbiote = card('Essence Symbiote', 'ai'), gem = card('Gemrazer', 'ai'), bears = card('Grizzly Bears', 'ai');
    const s = board('ai', { aiHand: [gem], aiBattlefield: [symbiote, bears], aiManaPool: pool({ G: 2, C: 1 }) });
    const done = drain(mutateCast(s, 'ai', gem, bears));
    expect([plus(on(done, 'ai', bears.instanceId)), plus(on(done, 'ai', symbiote.instanceId)), done.aiLife]).toEqual([1, 0, 42]);
    const theirs = card('Gemrazer', 'ai2'), theirBears = card('Grizzly Bears', 'ai2');
    const t = board('ai2', { ai2Hand: [theirs], ai2Battlefield: [theirBears], aiBattlefield: [symbiote], ai2ManaPool: pool({ G: 2, C: 1 }) });
    const other = drain(mutateCast(t, 'ai2', theirs, theirBears));
    expect([plus(on(other, 'ai2', theirBears.instanceId)), other.aiLife]).toEqual([0, 40]);
    // Mutating onto the Symbiote itself is a creature it controls mutating.
    const own = card('Vulpikeet', 'ai');
    const u = board('ai', { aiHand: [own], aiBattlefield: [symbiote], aiManaPool: pool({ W: 1, C: 2 }) });
    const self = drain(mutateCast(u, 'ai', own, symbiote));
    expect([plus(on(self, 'ai', symbiote.instanceId)), self.aiLife]).toEqual([2, 42]);
  });

  it('the human\'s merged permanent asks its trigger\'s questions through the usual prompts: Sea-Dasher Octopus under an attacker draws on its hit', () => {
    const octopus = card('Sea-Dasher Octopus', 'player'), bears = card('Grizzly Bears', 'player');
    const asked = drain({ ...human(board('player'), 'player'), playerBattlefield: [bears], stack: [humanSpell(octopus, bears)] });
    const done = answerResolutionChoice(asked, 1, {});
    const merged = on(done, 'player', bears.instanceId);
    expect(compileAbilities(merged).filter(a => a.kind === 'triggered').map(a => a.trigger)).toEqual(['Whenever this creature deals combat damage to a player']);
    expect(hasKeywordWithStatics(merged, 'flash', computeStatics(done))).toBe(true);
    expect(done.pendingResolutionChoice ?? null).toBeNull();
  });
});
