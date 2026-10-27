// EDHREC cluster 521 — Commit // Memory's Commit: "Put target spell or
// nonland permanent into its owner's library second from the top." One
// target, a spell on the stack or a permanent; a spell so put leaves the
// stack without being countered (a copy ceases to exist, CR 707.10a), a
// token reaches the library and ceases to exist (CR 111.7), and a commander
// goes to the command zone instead (CR 903.9b). Real Scryfall text.
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-commit-521.json';
import { fourSeatState, SEATS, human, spellItem } from './deckd.fixture';
import { compiledSpellEffects, fixedSpellTargetSpec, compileAbilities } from '../abilities';
import { splitFaceCard } from '../splitFaces';
import { resolveScriptedItem } from '../resolution';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';
import { zoneTargetCandidates } from '../zoneTargets';
import { fixedTargetCandidates } from '../fixedTargets';
import { copyTargetSlots, copyTargetCandidates } from '../copyTargets';
import { stackCopy } from '../stackCopies';
import { stackTargetsOf } from '../stackTargets';
import { validateAiAction } from '../../services/aiValidation';
import { generateDummyActions, generateDummyResponse } from '../../services/dummyAi';

let seq = 0;
const card = (name, owner, extra = {}) => {
  const base = fixture.cards.find(c => c.name === name); expect(base, name).toBeTruthy();
  return { ...base, instanceId: `${owner}_commit_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, tapped: false, ...extra };
};
const ctx = { forceStackTriggers: true, deferTriggerAnnouncement: true };
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionChoice; i++) { const r = resolveScriptedItem(n, n.stack.at(-1), ctx); if (!r.state) break; n = r.state; } return n; };
const ENGINE = SEATS.filter(s => s !== 'player');
const names = cards => (cards || []).map(c => c.name);
const forests = side => Array.from({ length: 4 }, () => card('Forest', side));
const commitFace = c => splitFaceCard(c, 0);
// `who` holds Commit with {3}{U} floating; `foe` has a Hill Giant, a Sol Ring and an Island out.
const table = (who, extra = {}) => {
  const [foe, other] = SEATS.filter(s => s !== who);
  const commit = card('Commit // Memory', who), giant = card('Hill Giant', foe), ring = card('Sol Ring', foe), island = card('Island', foe);
  return { foe, other, commit, giant, ring, island, s: { ...fourSeatState({ activePlayer: foe, priorityPlayer: who, currentPhase: 'main1' }),
    ...Object.fromEntries(SEATS.map(side => [side + 'Library', forests(side)])),
    [who + 'Hand']: [commit], [who + 'ManaPool']: { W: 0, U: 1, B: 0, R: 0, G: 0, C: 3 },
    [foe + 'Battlefield']: [giant, ring, island], ...extra } };
};
const respond = (s, who) => swapAction(generateDummyResponse(viewFor(s, who)).actions[0], who, 'ai');
const act = (s, who, action) => fromView(applyAiAction(viewFor(s, who), swapAction(action, who, 'ai'), ctx).state, who);
const validate = (s, who, action) => validateAiAction(viewFor(s, who), swapAction(action, who, 'ai'));
const cast = (s, who, ids) => ({ type: 'CAST_SPELL', cardId: s[who + 'Hand'].find(c => c.name === 'Commit // Memory').instanceId, targetCardIds: ids });
// The human's Commit on the stack, aimed as the table's picker aims it.
const humanCommit = (c, ids, over = {}) => ({ instanceId: 'stack_commit', controller: 'player', countered: false, targetCardId: ids[0], targetCardIds: ids,
  card: commitFace(c), fixedTargetRefs: ids.map(cardId => ({ cardId, enteredAt: null })), ...over });

describe('Commit // Memory (EDHREC cluster 521)', () => {
  it('reads Commit as one fixed target that may be a spell or a nonland permanent, second from the top', () => {
    const c = card('Commit // Memory', 'ai');
    const effects = [{ kind: 'fixedTargets', action: 'tuck', depth: 2, types: ['nonland permanent'], spells: true, min: 1, max: 1 }];
    expect(compiledSpellEffects(c)).toMatchObject([{ kind: 'spell', effects }]);
    expect(fixedSpellTargetSpec(commitFace(c))).toMatchObject(effects[0]);
    // Memory, the aftermath half, is untouched.
    expect(compileAbilities(splitFaceCard(c, 1)).some(a => a.kind === 'unparsed')).toBe(false);
  });

  it.each(ENGINE)("%s answers an opponent's Craw Wurm spell: it goes under the top card of its owner's library, not countered", who => {
    const { s: base, foe } = table(who);
    const wurm = spellItem(card('Craw Wurm', foe), foe);
    const s = { ...base, stack: [wurm], [who + 'Battlefield']: [card('Baral, Chief of Compliance', who)] };
    const action = respond(s, who);
    expect(action).toMatchObject({ type: 'CAST_SPELL', targetCardIds: [wurm.instanceId] });
    expect(validate(s, who, action).ok).toBe(true);
    const paid = act(s, who, action);
    expect(stackTargetsOf(paid.stack.at(-1), paid).map(t => [t.kind, t.verb, t.seat])).toEqual([['stack', 'Targets', foe]]);
    const done = drain(paid);
    expect([done.stack, names(done[foe + 'Library']).slice(0, 3), done[foe + 'Library'].length]).toEqual([[], ['Forest', 'Craw Wurm', 'Forest'], 5]);
    expect([names(done[foe + 'Battlefield']), names(done[foe + 'Graveyard']), names(done[who + 'Graveyard'])]).toEqual([['Hill Giant', 'Sol Ring', 'Island'], [], ['Commit // Memory']]);
    // Not countered: no counter line, and Baral's loot never triggers.
    expect(done.logHistory.some(l => /countered/i.test(l))).toBe(false);
    expect(done[who + 'Hand']).toEqual([]);
  });

  it.each(ENGINE)('%s puts the biggest creature attacking it second from the top of its library', who => {
    const { s: base, foe, giant } = table(who);
    const wurm = card('Craw Wurm', foe, { attacking: true, attackingPlayer: who, tapped: true });
    const s = { ...base, currentPhase: 'declareBlockers', blocksDeclared: true, [foe + 'Battlefield']: [...base[foe + 'Battlefield'], wurm, { ...card('Grizzly Bears', foe), attacking: true, attackingPlayer: who, tapped: true }] };
    const action = respond(s, who);
    expect(action).toMatchObject({ type: 'CAST_SPELL', targetCardIds: [wurm.instanceId] });
    const done = drain(act(s, who, action));
    expect([names(done[foe + 'Library']).indexOf('Craw Wurm'), names(done[foe + 'Battlefield'])]).toEqual([1, ['Hill Giant', 'Sol Ring', 'Island', 'Grizzly Bears']]);
    expect(done[foe + 'Battlefield'].some(c => c.instanceId === giant.instanceId)).toBe(true);
  });

  it.each(ENGINE)('%s holds Commit in its own main phase and never answers its own spell', who => {
    const { s: base } = table(who);
    const own = spellItem(card('Divination', who), who);
    expect(generateDummyActions(viewFor({ ...base, activePlayer: who }, who)).actions.some(a => a.type === 'CAST_SPELL')).toBe(false);
    expect(generateDummyResponse(viewFor({ ...base, stack: [own] }, who)).actions).toEqual([]);
  });

  it('the human is offered the spells on the stack and the nonland permanents — no land, ability or hexproof permanent — and Commits a Hill Giant', () => {
    const { s: base, commit, giant, ring } = table('player', { aiBattlefield: [] });
    const divination = spellItem(card('Divination', 'ai2'), 'ai2'), tyrant = spellItem(card('Carnage Tyrant', 'ai3'), 'ai3');
    const elves = card('Llanowar Elves', 'ai3');
    const trigger = { instanceId: 'stack_trigger', controller: 'ai2', isTrigger: true, countered: false, card: { instanceId: 'trigger_card', name: 'Some Trigger', typeLine: 'Triggered Ability', isTrigger: true } };
    const s = human({ ...base, stack: [divination, tyrant, trigger], aiBattlefield: [giant, ring, card('Island', 'ai'), card('Carnage Tyrant', 'ai')], ai3Battlefield: [elves] }, 'player');
    const spec = { zone: 'spellOrPermanent', min: 1, max: 1, types: ['nonland permanent'], hint: 'spell or nonland permanent', sourceCard: commitFace(commit) };
    const offered = zoneTargetCandidates(s, spec, 'player');
    expect(offered.map(c => [c.name, !!c.onStack])).toEqual([['Divination', true], ['Carnage Tyrant', true], ['Hill Giant', false], ['Sol Ring', false], ['Llanowar Elves', false]]);
    expect(fixedTargetCandidates(s, commitFace(commit), 'player').map(c => c.instanceId)).toEqual(offered.map(c => c.instanceId));
    const done = drain({ ...s, stack: [...s.stack.filter(i => i !== trigger), humanCommit(commit, [giant.instanceId], { fixedTargetRefs: [{ cardId: giant.instanceId, enteredAt: giant.enteredAt }] })] });
    expect([names(done.aiLibrary).slice(0, 2), names(done.aiBattlefield)]).toEqual([['Forest', 'Hill Giant'], ['Sol Ring', 'Island', 'Carnage Tyrant']]);
    expect(done.logHistory.some(l => /"Commit" puts "Hill Giant" into its owner's library second from the top/.test(l))).toBe(true);
  });

  it("Carnage Tyrant can't be countered, yet Commit takes the spell; the hexproof Tyrant on the battlefield is no target", () => {
    const { s: base } = table('ai');
    const spell = spellItem(card('Carnage Tyrant', 'ai2'), 'ai2'), onField = card('Carnage Tyrant', 'ai3');
    const s = { ...base, stack: [spell], ai3Battlefield: [onField] };
    expect(validate(s, 'ai', cast(s, 'ai', [onField.instanceId]))).toMatchObject({ ok: false });
    const action = cast(s, 'ai', [spell.instanceId]);
    expect(validate(s, 'ai', action).ok).toBe(true);
    const done = drain(act(s, 'ai', action));
    expect([done.stack, names(done.ai2Library).indexOf('Carnage Tyrant'), names(done.ai3Battlefield)]).toEqual([[], 1, ['Carnage Tyrant']]);
  });

  it('refuses a land, an ability, two targets and none before payment', () => {
    const { s: base, foe, island, giant, ring } = table('ai');
    const trigger = { instanceId: 'stack_trigger', controller: foe, isTrigger: true, countered: false, card: { instanceId: 'trigger_card', name: 'Some Trigger', typeLine: 'Triggered Ability', isTrigger: true } };
    const s = { ...base, stack: [trigger] };
    for (const ids of [[island.instanceId], [trigger.instanceId], [giant.instanceId, ring.instanceId], [], undefined])
      expect(validate(s, 'ai', cast(s, 'ai', ids)).ok).toBe(false);
  });

  it('into an empty library the spell is the only card; a borrowed spell goes to its owner, not its controller', () => {
    const { s: base } = table('ai');
    const borrowed = spellItem(card('Divination', 'ai3'), 'ai2');
    const s = { ...base, stack: [borrowed], ai3Library: [] };
    const done = drain(act(s, 'ai', cast(s, 'ai', [borrowed.instanceId])));
    expect([names(done.ai3Library), names(done.ai2Library).includes('Divination')]).toEqual([['Divination'], false]);
  });

  it('a token reaches the library and ceases to exist; a copy of a spell ceases to exist and its original stays', () => {
    const { s: base } = table('ai');
    const token = card('Grizzly Bears', 'ai2', { isToken: true });
    const tokenDone = drain(act({ ...base, ai2Battlefield: [token] }, 'ai', cast({ ...base, ai2Battlefield: [token] }, 'ai', [token.instanceId])));
    expect([tokenDone.ai2Battlefield, tokenDone.ai2Library.length, names(tokenDone.ai2Graveyard)]).toEqual([[], 4, []]);
    const original = spellItem(card('Lightning Bolt', 'ai3'), 'ai3'), copy = stackCopy(original, 'ai3', 'copied_bolt');
    const s = { ...base, stack: [original, copy] };
    const done = drain(act(s, 'ai', cast(s, 'ai', [copy.instanceId])));
    expect([done.ai3Library.length, names(done.ai3Graveyard)]).toEqual([4, ['Lightning Bolt']]);
    expect(done.logHistory.some(l => /The copy of "Lightning Bolt" leaves the Stack and ceases to exist/.test(l))).toBe(true);
  });

  it('a flashback spell is exiled instead; a commander spell goes to the command zone instead (CR 702.34a, 903.9b)', () => {
    const { s: base } = table('ai');
    const flashback = spellItem(card('Think Twice', 'ai2'), 'ai2', { exileOnResolve: true });
    const fbDone = drain(act({ ...base, stack: [flashback] }, 'ai', cast({ ...base, stack: [flashback] }, 'ai', [flashback.instanceId])));
    expect([names(fbDone.ai2Exile), fbDone.ai2Library.length]).toEqual([['Think Twice'], 4]);
    const commander = card('Teferi, Mage of Zhalfir', 'ai3', { isCommander: true });
    const s = { ...base, stack: [spellItem(commander, 'ai3')], ai3CommandZone: { commander, inZone: false, taxCount: 1 } };
    const done = drain(act(s, 'ai', cast(s, 'ai', [s.stack[0].instanceId])));
    expect([done.stack, done.ai3Library.length, done.ai3CommandZone]).toMatchObject([[], 4, { inZone: true, taxCount: 1 }]);
    expect(done.logHistory.some(l => /goes to the Command Zone instead of the library \(CR 903\.9b\)/.test(l))).toBe(true);
  });

  it('fizzles when its spell has already resolved, or its permanent has left and returned as a new object (CR 608.2b)', () => {
    const { s: base, commit, giant } = table('player');
    const s = human(base, 'player');
    const gone = drain({ ...s, stack: [humanCommit(commit, ['stack_gone'])] });
    expect([names(gone.playerGraveyard), gone.logHistory.some(l => /\[Fizzle\] "Commit" has no legal targets/.test(l))]).toEqual([['Commit // Memory'], true]);
    const blinked = { ...s, aiBattlefield: s.aiBattlefield.map(c => c.instanceId === giant.instanceId ? { ...c, enteredAt: 999 } : c) };
    const fizzled = drain({ ...blinked, stack: [humanCommit(commit, [giant.instanceId], { fixedTargetRefs: [{ cardId: giant.instanceId, enteredAt: giant.enteredAt }] })] });
    expect([names(fizzled.aiBattlefield).includes('Hill Giant'), fizzled.aiLibrary.length]).toEqual([true, 4]);
  });

  it("a copy of Commit may take a new target on the stack or the battlefield, the original Commit among them", () => {
    const { s: base, commit, giant } = table('player');
    const divination = spellItem(card('Divination', 'ai2'), 'ai2'), original = humanCommit(commit, [divination.instanceId]);
    const s = human({ ...base, stack: [divination, original] }, 'player');
    const slot = copyTargetSlots(original)[0];
    expect(slot.spec).toMatchObject({ zone: 'spellOrPermanent', types: ['nonland permanent'] });
    expect(copyTargetCandidates(s, original, 'ai', slot, { forCopy: true }).map(c => c.instanceId))
      .toEqual([divination.instanceId, original.instanceId, giant.instanceId, base.aiBattlefield[1].instanceId]);
    expect(copyTargetCandidates(s, original, 'player', slot).map(c => c.instanceId)).not.toContain(original.instanceId);
  });
});
