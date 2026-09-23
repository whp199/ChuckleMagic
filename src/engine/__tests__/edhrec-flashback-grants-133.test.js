// EDHREC cluster 133 — flashback grants and flashback on every disposal
// path: the stack item's exileOnResolve honoured by every filing (so the old
// loop guard is retired), non-mana flashback costs (Deep Analysis, Dread
// Return), the granted flashback of Snapcaster Mage, Flashback and Past in
// Flames, Lier, Disciple of the Drowned (a standing grant and "Spells can't be
// countered."), and Torrential Gearhulk's free cast exiled only in place of
// the graveyard. Every oracle string is real Scryfall text.
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-flashback-133.json';
import { fourSeatState } from './deckd.fixture';
import { compileAbilities, graveyardCastOptions, ghostHandEntries, toMutations } from '../abilities';
import { applyMutations } from '../mutations';
import { resolveWithFallback, applyEnactorResolution, resolveScriptedItem } from '../resolution';
import { resolvedSpellFiling } from '../castFaces';
import { pushSpellToStack } from '../events';
import { graveyardTargetSpec } from '../zoneTargets';
import { spellCantBeCountered } from '../uncounterable';
import { applyAiAction } from '../aiExecutor';
import { validateAiAction } from '../../services/aiValidation';
import { generateDummyActions } from '../../services/dummyAi';
import { loadScenario, toScenario } from '../../services/scenario';
import { announceZoneTargets } from '../zoneTargets';
import precons from './fixtures/included-precons.json';

let seq = 0;
const card = (name, side = 'player', extra = {}) => {
  const printed = fixture.cards.find(c => c.name === name);
  if (!printed) throw new Error(`no fixture card ${name}`);
  return { ...printed, keywords: [...(printed.keywords || [])], instanceId: `${side}_${name.replace(/\W+/g, '_')}_${++seq}`, owner: side,
    enteredAt: seq, counters: {}, tapped: false, summoningSickness: false, ...extra };
};
const lands = (name, n, side = 'player') => Array.from({ length: n }, () => card(name, side));
const board = over => fourSeatState({ activePlayer: 'player', priorityPlayer: 'player', currentPhase: 'main1', ...over });
const ctx = { tokensData: [] };
const ids = cards => (cards || []).map(c => c.name);
const routes = (c, s, side = 'player') => graveyardCastOptions(c, s, side).map(o => o.id);

describe('every disposal path honours the exile', () => {
  const item = (c, side = 'player') => ({ instanceId: `st_${c.instanceId}`, controller: side, card: c, exileOnResolve: true });
  it('the fallback, the enactor and the resolved-spell filing exile a flashback spell', () => {
    const bolt = card('Lightning Bolt');
    const s = board({ stack: [item(bolt)] });
    expect(ids(resolveWithFallback(s, s.stack[0], ctx).playerExile)).toContain('Lightning Bolt');
    expect(ids(applyEnactorResolution(s, s.stack[0], [], ctx).playerExile)).toContain('Lightning Bolt');
    expect(resolvedSpellFiling(bolt, 'player', { exileOnResolve: true }).zone).toBe('Exile');
    expect(resolvedSpellFiling(bolt, 'player').zone).toBe('Graveyard');
  });
  it('a registry spell resolved with the marker is exiled (Momentary Blink)', () => {
    const blink = card('Momentary Blink'), bears = card('Grizzly Bears');
    const s = board({ playerBattlefield: [bears], stack: [{ ...item(blink), targetCardId: bears.instanceId }] });
    const out = resolveScriptedItem(s, s.stack[0], ctx);
    const next = out.state || s;
    expect(ids(next.playerExile)).toContain('Momentary Blink');
    expect(ids(next.playerGraveyard)).not.toContain('Momentary Blink');
  });
  it('a card leaving the graveyard loses its grant and its graveyard cast window', () => {
    const bolt = card('Lightning Bolt', 'player', { graveyardObjectId: 'g1', flashbackGrant: { by: 'player', objectId: 'g1', expiresAfterTurn: 99 },
      castPermission: { by: 'player', zone: 'graveyard' } });
    const moved = applyMutations(board({ playerGraveyard: [bolt] }), [{ type: 'MOVE_CARD', cardId: bolt.instanceId, to: 'hand' }], 'player', ctx);
    expect(moved.playerHand[0].flashbackGrant).toBeUndefined();
    expect(moved.playerHand[0].castPermission).toBeUndefined();
    const all = applyMutations(board({ playerGraveyard: [bolt] }), [{ type: 'RETURN_GRAVEYARD_TO_HAND', controller: 'player' }], 'player', ctx);
    expect(all.playerHand[0].flashbackGrant).toBeUndefined();
  });
});

describe('flashback on any instant or sorcery, and its non-mana costs', () => {
  it("Deep Analysis: {1}{U} and 3 life; the engine seat casts it, pays both, draws two, and exiles it", () => {
    const deep = card('Deep Analysis', 'ai');
    const fb = compileAbilities(deep).find(a => a.keyword === 'flashback');
    expect(fb.costs.map(c => c.kind)).toEqual(['mana', 'life']);
    const s = board({ activePlayer: 'ai', priorityPlayer: 'ai', aiGraveyard: [deep], aiBattlefield: lands('Island', 2, 'ai'), aiLibrary: lands('Island', 4, 'ai') });
    const option = graveyardCastOptions(deep, s, 'ai').find(o => o.id === 'printed-flashback');
    expect(option.additionalCosts).toEqual([{ kind: 'life', amount: 3 }]);
    const action = { type: 'CAST_SPELL', cardId: deep.instanceId, graveyardMode: 'printed-flashback', targetPlayer: 'ai' };
    expect(validateAiAction(s, action).ok).toBe(true);
    let out = applyAiAction(s, action).state;
    expect(out.aiLife).toBe(37);
    const onStack = out.stack.find(i => i.card.name === 'Deep Analysis');
    expect(onStack.exileOnResolve).toBe(true);
    out = (resolveScriptedItem(out, onStack, ctx).state) || resolveWithFallback(out, onStack, ctx);
    expect(ids(out.aiExile)).toContain('Deep Analysis');
    expect(out.aiHand.length).toBe(2);
  });
  it('Dread Return: sacrifice three creatures; with two the validator refuses', () => {
    const dread = card('Dread Return', 'ai');
    const option = graveyardCastOptions(dread, board({ aiGraveyard: [dread] }), 'ai').find(o => o.id === 'printed-flashback');
    expect(option.cost).toMatchObject({ generic: 0 });
    expect(option.additionalCosts).toEqual([expect.objectContaining({ kind: 'sacrifice', count: 3 })]);
    const two = board({ activePlayer: 'ai', priorityPlayer: 'ai', aiGraveyard: [dread, card('Serra Angel', 'ai')], aiBattlefield: [card('Grizzly Bears', 'ai'), card('Grizzly Bears', 'ai')] });
    expect(validateAiAction(two, { type: 'CAST_SPELL', cardId: dread.instanceId, graveyardMode: 'printed-flashback',
      sacrificeIds: two.aiBattlefield.map(c => c.instanceId), targetCardId: two.aiGraveyard[1].instanceId }).ok).toBe(false);
  });
  it('Past in Flames, Galvanic Iteration and Momentary Blink have their printed route', () => {
    for (const name of ['Past in Flames', 'Galvanic Iteration', 'Momentary Blink', 'Army of the Damned']) {
      const c = card(name);
      expect(routes(c, board({ playerGraveyard: [c] }))).toContain('printed-flashback');
    }
  });
});

describe('granted flashback', () => {
  it("Snapcaster Mage grants the target flashback until end of turn; it ends with the turn or a zone change", () => {
    const snap = card('Snapcaster Mage'), bolt = card('Lightning Bolt'), bears = card('Grizzly Bears');
    const trigger = compileAbilities(snap).find(a => a.kind === 'triggered');
    expect(trigger.effects).toEqual([expect.objectContaining({ kind: 'graveyardSpell', action: 'grantFlashback', audience: 'own' })]);
    const spec = graveyardTargetSpec(trigger);
    expect(spec.legal(bolt)).toBe(true);
    expect(spec.legal(bears)).toBe(false);
    let s = board({ playerBattlefield: [snap], playerGraveyard: [bolt, bears] });
    s = applyMutations(s, [{ type: 'GRANT_FLASHBACK', cardIds: [bolt.instanceId], controller: 'player', sourceName: 'Snapcaster Mage' }], 'player', ctx);
    const live = s.playerGraveyard.find(c => c.name === 'Lightning Bolt');
    expect(routes(live, s)).toEqual(['granted-flashback']);
    expect(graveyardCastOptions(live, s, 'player')[0].cost).toMatchObject({ pips: expect.objectContaining({ R: 1 }) });
    expect(ghostHandEntries(s, 'player').map(e => e.card.name)).toContain('Lightning Bolt');
    expect(routes(live, { ...s, turnNumber: s.turnNumber + 4 })).toEqual([]);
    expect(routes(live, s, 'ai')).toEqual([]);
  });
  it('the Flashback instant compiles to the same grant', () => {
    expect(compileAbilities(card('Flashback')).find(a => a.kind === 'spell' || a.effects?.length).effects)
      .toEqual([expect.objectContaining({ kind: 'graveyardSpell', action: 'grantFlashback' })]);
  });
  it("Think Twice keeps its printed route beside the granted one (the cheaper {1}{U})", () => {
    const think = card('Think Twice');
    let s = board({ playerGraveyard: [think] });
    s = applyMutations(s, [{ type: 'GRANT_FLASHBACK', cardIds: [think.instanceId], controller: 'player' }], 'player', ctx);
    expect(routes(s.playerGraveyard[0], s).sort()).toEqual(['granted-flashback', 'printed-flashback']);
  });
  it("Past in Flames stamps only its caster's instants and sorceries, not creatures, not other seats, not itself", () => {
    const pif = card('Past in Flames'), bolt = card('Lightning Bolt'), bears = card('Grizzly Bears'), theirs = card('Opt', 'ai');
    const effects = compileAbilities(pif).find(a => (a.effects || []).some(e => e.kind === 'grantFlashbackAll')).effects;
    let s = board({ playerGraveyard: [bolt, bears], aiGraveyard: [theirs], stack: [{ instanceId: 'pif', controller: 'player', card: pif }] });
    s = applyMutations(s, toMutations({ effects }, { controller: 'player', sourceCard: pif, state: s }), 'player', ctx);
    expect(s.playerGraveyard.find(c => c.name === 'Lightning Bolt').flashbackGrant).toBeTruthy();
    expect(s.playerGraveyard.find(c => c.name === 'Grizzly Bears').flashbackGrant).toBeUndefined();
    expect(s.aiGraveyard[0].flashbackGrant).toBeUndefined();
  });
  it('a split card has no granted route (Fire // Ice)', () => {
    const fire = card('Fire // Ice');
    let s = board({ playerGraveyard: [fire] });
    s = applyMutations(s, [{ type: 'GRANT_FLASHBACK', cardIds: [fire.instanceId], controller: 'player' }], 'player', ctx);
    expect(routes(s.playerGraveyard[0], s)).not.toContain('granted-flashback');
  });
});

describe('Lier, Disciple of the Drowned', () => {
  it('grants its controller flashback on instants and sorceries only, once, and not while phased out', () => {
    const bolt = card('Lightning Bolt'), bears = card('Grizzly Bears');
    const s = board({ playerBattlefield: [card('Lier, Disciple of the Drowned')], playerGraveyard: [bolt, bears] });
    expect(routes(bolt, s)).toEqual(['granted-flashback']);
    expect(routes(bears, s)).toEqual([]);
    expect(routes(bolt, { ...s, playerBattlefield: [{ ...s.playerBattlefield[0], phasedOut: true }] })).toEqual([]);
    const theirs = board({ aiBattlefield: [card('Lier, Disciple of the Drowned', 'ai')], playerGraveyard: [bolt] });
    expect(routes(bolt, theirs)).toEqual([]);
    const both = applyMutations(s, [{ type: 'GRANT_FLASHBACK', cardIds: [bolt.instanceId], controller: 'player' }], 'player', ctx);
    expect(routes(both.playerGraveyard[0], both)).toEqual(['granted-flashback']);
  });
  it("makes every player's spells uncounterable, whoever controls it", () => {
    const s = board({ aiBattlefield: [card('Lier, Disciple of the Drowned', 'ai')] });
    expect(spellCantBeCountered(s, { controller: 'player', card: card('Lightning Bolt') })).toMatchObject({ source: 'Lier, Disciple of the Drowned' });
  });
});

describe('Torrential Gearhulk', () => {
  it('targets an instant in your graveyard; its spell is exiled only in place of the graveyard', () => {
    const hulk = card('Torrential Gearhulk');
    const trigger = compileAbilities(hulk).find(a => a.kind === 'triggered');
    expect(trigger.effects[0]).toMatchObject({ kind: 'graveyardSpell', action: 'cast', audience: 'own', types: ['instant'], exileIfGraveyard: true });
    const spec = graveyardTargetSpec(trigger);
    expect(spec.legal(card('Lightning Bolt'))).toBe(true);
    expect(spec.legal(card('Faithless Looting'))).toBe(false);
    const bolt = card('Lightning Bolt');
    const s = board({ pendingResolutionCast: { controller: 'player', sourceItemId: 'hulk', sourceCardName: 'Torrential Gearhulk', cardIds: [bolt.instanceId],
      exiledIds: [], cleanup: 'stay', exileCast: true, sourceZone: 'Graveyard' } });
    const pushed = pushSpellToStack(s, { instanceId: 'st', controller: 'player', card: bolt }, ctx).state;
    expect(pushed.stack.find(i => i.instanceId === 'st')).toMatchObject({ exileOnResolve: true, exileScope: 'graveyard' });
    const toHand = applyMutations({ ...pushed, pendingResolutionCast: null }, [{ type: 'MOVE_CARD', cardId: bolt.instanceId, to: 'hand' }], 'player', ctx);
    expect(ids(toHand.playerHand)).toContain('Lightning Bolt');
    const toGrave = applyMutations({ ...pushed, pendingResolutionCast: null }, [{ type: 'MOVE_CARD', cardId: bolt.instanceId, to: 'graveyard' }], 'player', ctx);
    expect(ids(toGrave.playerExile)).toContain('Lightning Bolt');
  });
});

describe('found in review', () => {
  it('the exile rides the card on the stack, so a handler that only passes the resolving card still exiles it', () => {
    const ponder = { ...card('Opt'), name: 'Ponder' };
    const pushed = pushSpellToStack(board({}), { instanceId: 'st', controller: 'player', card: ponder, exileOnResolve: true }, ctx).state;
    const onStack = pushed.stack.find(i => i.instanceId === 'st').card;
    expect(onStack.castExile).toBe('any');
    const filed = applyMutations({ ...pushed, stack: [] }, [], 'player', { ...ctx, resolvingCard: onStack });
    expect(ids(filed.playerExile)).toContain('Ponder');
    expect(filed.playerExile[0].castExile).toBeUndefined();
    const scoped = { ...onStack, castExile: 'graveyard' };
    const bounced = applyMutations({ ...pushed, stack: [{ instanceId: 'st', controller: 'player', card: scoped }] },
      [{ type: 'MOVE_CARD', cardId: scoped.instanceId, to: 'hand' }], 'player', ctx);
    expect(ids(bounced.playerHand)).toContain('Ponder');
  });
  it("Torrential Gearhulk's cast is free even for a card with a flashback route", () => {
    const think = card('Think Twice', 'ai');
    const s = board({ activePlayer: 'ai', priorityPlayer: 'ai', aiGraveyard: [think], aiBattlefield: [],
      stack: [{ instanceId: 'hulk', controller: 'ai', isTrigger: true, card: { instanceId: 'ht', name: 'Torrential Gearhulk ETB Trigger', isTrigger: true } }],
      pendingResolutionCast: { controller: 'ai', sourceItemId: 'hulk', sourceCardName: 'Torrential Gearhulk', cardIds: [think.instanceId], exiledIds: [], cleanup: 'stay', exileCast: true, sourceZone: 'Graveyard' } });
    const out = applyAiAction(s, { type: 'CAST_SPELL', cardId: think.instanceId }).state;
    const item = out.stack.find(i => i.card.name === 'Think Twice');
    expect(item).toBeTruthy();
    expect(item.exileScope).toBe('graveyard');
  });
  it('a flashback cost with X or no count stays unparsed (no route)', () => {
    const flash = { ...card('Opt'), name: 'Flash of Insight', manaCost: '{X}{1}{U}',
      rulesText: 'Look at the top X cards of your library. Put one of them into your hand and the rest on the bottom of your library in any order.\nFlashback—{1}{U}, Exile X blue cards from your graveyard.' };
    expect(compileAbilities(flash).find(a => a.keyword === 'flashback').confidence).toBe('unparsed');
    expect(routes(flash, board({ playerGraveyard: [flash] }))).not.toContain('printed-flashback');
  });
  it('a named save keeps a granted flashback', async () => {
    const printed = precons.cards.find(c => c.name === 'Terminate');
    const terminate = { ...printed, instanceId: 'player_terminate', owner: 'player', counters: {}, tapped: false };
    let s = board({ playerGraveyard: [terminate] });
    s = applyMutations(s, [{ type: 'GRANT_FLASHBACK', cardIds: [terminate.instanceId], controller: 'player' }], 'player', ctx);
    const loaded = (await loadScenario(JSON.parse(JSON.stringify(toScenario(s))))).state;
    const back = loaded.playerGraveyard.find(c => c.name === 'Terminate');
    // The named form resolves card data by name (offline here); the stamp itself round-trips.
    expect(back.flashbackGrant).toMatchObject({ by: 'player', objectId: back.graveyardObjectId });
  });
  it('a creature sacrificed to cast Dread Return is not its return', () => {
    const dread = card('Dread Return'), bears = card('Grizzly Bears');
    const s = board({ playerGraveyard: [bears] });
    const item = { instanceId: 'st', controller: 'player', card: dread, costSacrificedIds: [bears.instanceId] };
    const resolved = resolveScriptedItem({ ...s, stack: [item] }, item, ctx);
    const next = resolved.state || s;
    expect(next.playerBattlefield.some(c => c.name === 'Grizzly Bears')).toBe(false);
    expect(resolved.requests?.[0]?.candidates || []).toEqual([]);
  });
  it("the practice seat keeps a granted Counterspell for a response and skips a Dread Return with nothing to return", () => {
    const counter = card('Counterspell', 'ai'), dread = card('Dread Return', 'ai');
    const s = board({ activePlayer: 'ai', priorityPlayer: 'ai', aiGraveyard: [counter, dread],
      aiBattlefield: [card('Lier, Disciple of the Drowned', 'ai'), ...lands('Island', 3, 'ai'), card('Grizzly Bears', 'ai'), card('Hill Giant', 'ai')] });
    const casts = (generateDummyActions(s).actions || []).filter(a => a.type === 'CAST_SPELL').map(a => a.cardId);
    expect(casts).not.toContain(counter.instanceId);
    expect(casts).not.toContain(dread.instanceId);
  });
  it("an engine seat's Snapcaster grants the card it can pay for", () => {
    const snap = card('Snapcaster Mage', 'ai'), bolt = card('Lightning Bolt', 'ai'), div = card('Divination', 'ai');
    const trigger = compileAbilities(snap).find(a => a.kind === 'triggered');
    const item = { instanceId: 'trig', controller: 'ai', isTrigger: true, card: { instanceId: 't1', name: 'Snapcaster Mage ETB Trigger', isTrigger: true, ability: trigger, originalCard: snap } };
    const s = board({ activePlayer: 'ai', priorityPlayer: 'ai', aiGraveyard: [div, bolt], aiBattlefield: [snap, card('Mountain', 'ai')], stack: [item] });
    const announced = announceZoneTargets(s);
    expect(announced.stack.find(i => i.instanceId === 'trig').targetCardId).toBe(bolt.instanceId);
  });
});
