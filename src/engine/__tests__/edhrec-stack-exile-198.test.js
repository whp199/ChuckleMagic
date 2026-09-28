import { describe, it, expect, vi } from 'vitest';
import fixture from './fixtures/edhrec-stack-exile-198.json';
import { fourSeatState, SEATS, human, spellItem } from './deckd.fixture';
import { applyAiAction } from '../aiExecutor';
import { validateAiAction, validateEnactorMutations } from '../../services/aiValidation';
import { generateDummyActions, generateDummyResponse } from '../../services/dummyAi';
import { viewFor, fromView, swapAction } from '../mirror';
import { resolveScriptedItem } from '../resolution';
import { fixedTargetCandidates, fixedTargetLegal } from '../fixedTargets';
import { copyTargetSlots, copyTargetCandidates } from '../copyTargets';
import { stackCopy } from '../stackCopies';
import { stackTargetsOf } from '../stackTargets';
import { pitchAvailable, compileAbilities } from '../abilities';
import { faceForCast } from '../castFaces';
import { toScenario, loadScenario } from '../../services/scenario';
import { canRestorePendingRequests } from '../../services/captureEligibility';
import { answerResolutionChoice } from '../resolutionChoices';
import { commanderReturnChoices, returnAiCommanders } from '../commanderReturn';

vi.mock('../../services/scryfall', () => ({ fetchCardDetails: async name => fixture.cards.find(c => c.name === name) }));
let seq = 0;
const card = (name, owner = 'ai2', extra = {}) => {
  const base = fixture.cards.find(c => c.name === name); expect(base, name).toBeTruthy();
  return { ...base, owner, instanceId: `${owner}_stack_exile_${++seq}`, enteredAt: seq, counters: {}, tapped: false, summoningSickness: false, ...extra };
};
const ctx = { forceStackTriggers: true, deferTriggerAnnouncement: true };
const setup = (side = 'ai', extra = {}) => fourSeatState({ priorityPlayer: side,
  ...Object.fromEntries(SEATS.map(s => [s + 'Library', Array.from({ length: 8 }, () => card('Forest', s))])),
  [side + 'Hand']: [card('Mindbreak Trap', side)], [side + 'ManaPool']: { U: 4 }, ...extra });
const action = (s, side, ids, extra = {}) => ({ type: 'CAST_SPELL', cardId: s[side + 'Hand'][0].instanceId, targetCardIds: ids, ...extra });
const validate = (s, side, a) => validateAiAction(viewFor(s, side), swapAction(a, side, 'ai'));
const act = (s, side, a) => fromView(applyAiAction(viewFor(s, side), swapAction(a, side, 'ai'), ctx).state, side);
const cast = (s, side, ids, extra) => { const a = action(s, side, ids, extra); expect(validate(s, side, a)).toMatchObject({ ok: true }); return act(s, side, a); };
const resolve = s => { const r = resolveScriptedItem(s, s.stack.at(-1), ctx); expect(r.handled).toBe(true); return r.state; };
const restore = async s => { expect(canRestorePendingRequests(s)).toBe(true); const r = await loadScenario(JSON.parse(JSON.stringify(toScenario(s, { mode: 'capture' })))); expect(r.warnings).toEqual([]); return r.state; };
const ability = (name = 'Elvish Visionary', side = 'ai3') => {
  const source = card(name, side), compiled = compileAbilities(source).find(a => a.kind === 'triggered');
  return { instanceId: 'trigger_' + source.instanceId, controller: side, isTrigger: true,
    triggerContext: { eventType: 'etb', subjectController: side, subject: source },
    card: { instanceId: 'ability_' + source.instanceId, name: source.name + ' Trigger', typeLine: 'Triggered Ability',
      isTrigger: true, deferredByResolution: true, originalCard: source, ability: compiled, rulesText: compiled.raw } };
};

describe('Mindbreak Trap exiles any number of announced spells', () => {
  it('resolves an explicitly stacked scenario trigger that survives the exile', async () => {
    const loaded = await loadScenario({ name: 'stacked-entry', phase: 'main1', activePlayer: 'player', priority: 'player',
      player: { library: ['Forest'] }, ai: { library: ['Forest'] },
      stack: [{ card: 'Elvish Visionary', controller: 'ai', etbTrigger: true }] });
    expect(loaded.warnings).toEqual([]);
    expect(resolve(loaded.state).aiHand.map(c => c.name)).toEqual(['Forest']);
  });
  it.each(SEATS)('%s exiles opposing and friendly spells before they resolve, leaving abilities alone', side => {
    const spells = SEATS.map(s => spellItem(card(s === side ? 'Sol Ring' : 'Grizzly Bears', s), s)), trigger = ability();
    const s = setup(side, { stack: [...spells, trigger] });
    const paid = cast(s, side, spells.map(i => i.instanceId));
    expect(paid[side + 'ManaPool'].U).toBe(0); expect(paid[side + 'Hand']).toEqual([]);
    expect(stackTargetsOf(paid.stack.at(-1), paid).map(t => [t.kind, t.verb, t.seat])).toEqual(SEATS.map(s => ['stack', 'Exiles', s]));
    const done = resolve(paid); expect(done.stack).toEqual([trigger]);
    for (const seat of SEATS) { expect(done[seat + 'Exile'].map(c => c.instanceId)).toEqual([spells.find(i => i.controller === seat).card.instanceId]); expect(done[seat + 'Battlefield']).toEqual([]); }
    expect(done[side + 'Graveyard'].map(c => c.name)).toEqual(['Mindbreak Trap']);
    expect(resolve(done).ai3Hand).toHaveLength(1);
  });
  it.each(['ability', 'duplicate', 'missing', 'physical card id', 'unspecified'])('refuses %s targets before payment', reason => {
    const item = spellItem(card('Sol Ring'), 'ai2'), trigger = ability(), s = setup('ai', { stack: [item, trigger] });
    const ids = reason === 'ability' ? [trigger.instanceId] : reason === 'duplicate' ? [item.instanceId, item.instanceId] :
      reason === 'missing' ? ['gone'] : reason === 'physical card id' ? [item.card.instanceId] : undefined;
    const a = action(s, 'ai', ids); expect(validate(s, 'ai', a).ok).toBe(false);
    const done = act(s, 'ai', a); expect(done.stack).toEqual(s.stack); expect(done.aiHand).toEqual(s.aiHand); expect(done.aiManaPool).toEqual(s.aiManaPool);
  });
  it.each([false, true])('allows zero targets with existing spells: %s', existing => {
    const s = setup('ai', { stack: existing ? [spellItem(card('Sol Ring'), 'ai2')] : [] });
    const done = resolve(cast(s, 'ai', [])); expect(done.stack).toEqual(s.stack); expect(done.ai2Exile).toEqual([]);
    expect(done.aiGraveyard.map(c => c.name)).toEqual(['Mindbreak Trap']); expect(done.logHistory.some(l => l.includes('No spells are exiled'))).toBe(true);
  });
  it('ignores permanent hexproof and counter shields, and does not trigger Baral', () => {
    const spells = ['Supreme Verdict', 'Carnage Tyrant'].map(n => spellItem(card(n), 'ai2'));
    const s = setup('ai', { stack: spells, aiBattlefield: [card('Baral, Chief of Compliance', 'ai')] });
    const done = resolve(cast(s, 'ai', spells.map(i => i.instanceId)));
    expect(done.stack).toEqual([]); expect(done.ai2Exile.map(c => c.name)).toEqual(['Supreme Verdict', 'Carnage Tyrant']); expect(done.aiLibrary).toHaveLength(8);
  });
  it('a copied spell disappears, while the physical card goes to its owner rather than its controller', () => {
    const borrowed = spellItem(card('Sol Ring', 'ai3'), 'ai2'), copy = stackCopy(borrowed, 'player', 'copied_ring');
    const done = resolve(cast(setup('ai', { stack: [borrowed, copy] }), 'ai', [borrowed.instanceId, copy.instanceId]));
    expect(done.stack).toEqual([]); expect(done.ai3Exile.map(c => c.name)).toEqual(['Sol Ring']); expect(done.playerExile).toEqual([]); expect(done.ai2Exile).toEqual([]);
  });
  it('restores an Adventure to its physical card without granting an Adventure cast permission', () => {
    const physical = card('Bonecrusher Giant // Stomp'), spell = spellItem(faceForCast(physical, 1), 'ai2');
    expect(spell.card.name).toBe('Stomp');
    const done = resolve(cast(setup('ai', { stack: [spell] }), 'ai', [spell.instanceId]));
    expect(done.ai2Exile[0].name).toBe(physical.name); expect(done.ai2Exile[0].castPermission).toBeUndefined();
  });
  it('exiles a commander before its owner can return it to the command zone', () => {
    const commander = card('Teferi, Mage of Zhalfir', 'ai3', { isCommander: true });
    const spell = spellItem(commander, 'ai2');
    const s = setup('ai', { stack: [spell], ai3CommandZone: { commander, inZone: false, taxCount: 2 } });
    const exiled = resolve(cast(s, 'ai', [spell.instanceId]));
    expect(exiled.ai3Exile.map(c => c.instanceId)).toEqual([commander.instanceId]);
    expect(commanderReturnChoices(exiled)).toMatchObject([{ controller: 'ai3', fromZone: 'exile' }]);
    const done = returnAiCommanders(exiled);
    expect(done.ai3Exile).toEqual([]); expect(done.ai3CommandZone).toMatchObject({ inZone: true, taxCount: 2 });
  });
  it('rejects enactor requests to forge a stack-exile instruction', () => {
    const item = spellItem(card('Sol Ring'), 'ai2');
    const result = validateEnactorMutations(setup('ai', { stack: [item] }),
      [{ type: 'EXILE_STACK_SPELLS', stackItemIds: [item.instanceId] }]);
    expect(result.accepted).toEqual([]); expect(result.rejected).toHaveLength(1);
  });
  it('resolves remaining targets, and does not retarget a departed spell or fizzle a zero-target cast', () => {
    const a = spellItem(card('Sol Ring'), 'ai2'), b = spellItem(card('Grizzly Bears', 'ai3'), 'ai3');
    const s = cast(setup('ai', { stack: [a, b] }), 'ai', [a.instanceId, b.instanceId]);
    const partial = resolve({ ...s, stack: s.stack.filter(i => i.instanceId !== a.instanceId) });
    expect(partial.ai3Exile.map(c => c.name)).toEqual(['Grizzly Bears']);
    const replacement = spellItem({ ...a.card }, 'ai2', { instanceId: 'new_stack_object' });
    const gone = resolve({ ...s, stack: [replacement, s.stack.at(-1)] });
    expect(gone.stack).toEqual([replacement]); expect(gone.logHistory.some(l => l.includes('no legal targets'))).toBe(true);
  });
  it('free casting requires three casts by one opponent, with normal payment still available', () => {
    const item = spellItem(card('Sol Ring'), 'ai2'), base = setup('ai', { stack: [item], aiManaPool: {} });
    const split = { ...base, spellsCastThisTurn: { player: { all: 1 }, ai2: { all: 1 }, ai3: { all: 1 } } };
    expect(pitchAvailable(base.aiHand[0], split, 'ai')).toBe(false);
    expect(validate(split, 'ai', action(split, 'ai', [item.instanceId], { pitched: true })).ok).toBe(false);
    const qualified = { ...base, spellsCastThisTurn: { ai2: { all: 3 } } };
    expect(resolve(cast(qualified, 'ai', [item.instanceId], { pitched: true })).ai2Exile).toHaveLength(1);
    const normal = cast({ ...qualified, aiManaPool: { U: 4 } }, 'ai', [item.instanceId]); expect(normal.aiManaPool.U).toBe(0); expect(normal.stack.at(-1).card.pitched).not.toBe(true);
  });
  it('capture and all four seat views preserve announced stack identities', async () => {
    const spells = SEATS.map(s => spellItem(card('Sol Ring', s), s));
    const paid = cast(setup('ai2', { stack: spells }), 'ai2', spells.map(i => i.instanceId));
    for (const side of SEATS) expect(fromView(viewFor(paid, side), side)).toEqual(paid);
    const saved = await restore(paid); expect(saved.stack.at(-1).targetCardIds).toEqual(spells.map(i => i.instanceId));
    expect(resolve(saved).stack).toEqual([]);
  });
  it.each([false, true])('Practice responds with valid targets and holds the spell on an empty stack; free: %s', free => {
    const own = spellItem(card('Sol Ring', 'ai'), 'ai'), opposing = spellItem(card('Supreme Verdict'), 'ai2');
    const s = setup('ai', { stack: [own, opposing], ...(free ? { aiManaPool: {}, spellsCastThisTurn: { ai2: { all: 3 } } } : {}) });
    const a = generateDummyResponse(s).actions[0]; expect(a?.targetCardIds).toEqual([opposing.instanceId]); expect(validate(s, 'ai', a).ok).toBe(true);
    expect(resolve(act(s, 'ai', a)).stack).toEqual([own]);
    expect(generateDummyActions({ ...s, activePlayer: 'ai', stack: [] }).actions.some(a => a.type === 'CAST_SPELL')).toBe(false);
    expect(generateDummyResponse({ ...s, stack: [own] }).actions).toEqual([]);
  });
  it('a copied Trap keeps its target count and can target the original, while retargeting the original cannot', async () => {
    const first = spellItem(card('Sol Ring'), 'ai2'), second = spellItem(card('Grizzly Bears', 'ai3'), 'ai3');
    let s = human(cast(setup('player', { stack: [first, second] }), 'player', [first.instanceId, second.instanceId]), 'player');
    const original = s.stack.at(-1), slot = copyTargetSlots(original)[0];
    expect(copyTargetSlots(original)).toHaveLength(2);
    expect(copyTargetCandidates(s, original, 'ai', slot).map(c => c.instanceId)).not.toContain(original.instanceId);
    const source = card('Lithoform Engine', 'player'), compiled = compileAbilities(source).find(a => a.raw.includes('instant or sorcery'));
    s.playerBattlefield = [source]; s.playerManaPool = { C: 3 }; s.priorityPlayer = 'player';
    const activation = { type: 'ACTIVATE_ABILITY', cardId: source.instanceId, abilityId: compiled.id, targetCardId: original.instanceId };
    expect(validate(s, 'player', activation).ok).toBe(true); s = act(s, 'player', activation);
    expect(fixedTargetLegal(s, original.card, 'player', original.instanceId)).toBe(false);
    expect(fixedTargetCandidates(s, original.card, 'player').map(c => c.instanceId)).not.toContain(s.stack.at(-1).instanceId);
    s = resolve(s); expect(s.pendingResolutionChoice?.labels.some(l => l.startsWith('Target Mindbreak Trap'))).toBe(true);
    s = await restore(s);
    const answer = prefix => { const req = s.pendingResolutionChoice; const index = req.labels.findIndex(l => l.startsWith(prefix)); expect(index).toBeGreaterThanOrEqual(0); s = answerResolutionChoice(s, index, ctx); };
    answer('Target Mindbreak Trap'); expect(s.pendingResolutionChoice.labels.filter(l => l.startsWith('Target Mindbreak Trap'))).toEqual([]);
    s = await restore(s);
    answer('Keep target 2: Grizzly Bears');
    const copy = s.stack.at(-1); expect(copy.isCopy).toBe(true); expect(copy.targetCardIds).toEqual([original.instanceId, second.instanceId]);
    s = resolve(s); expect(s.stack).toEqual([first]); expect(s.playerExile.map(c => c.name)).toEqual(['Mindbreak Trap']); expect(s.ai3Exile.map(c => c.name)).toEqual(['Grizzly Bears']); expect(s.playerGraveyard).toEqual([]);
  });
});
