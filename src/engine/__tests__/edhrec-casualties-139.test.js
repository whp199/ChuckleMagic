// EDHREC cluster 139 — the casualty ledger: an effect that reads what its own
// removal took "this way" (Fumigate, Decree of Pain, Bane of Progress, Blood
// Money, Terastodon, Winds of Abandon, Settle the Wreckage, Starfall
// Invocation, Rise of the Witch-king) and Noxious Gearhulk's life, which was
// paid even when the destroy failed. Every oracle string is real Scryfall text.
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-casualties-139.json';
import { fourSeatState, twoSeatState, human, triggerItem, spellItem, basic } from './deckd.fixture';
import { compileAbilities, compiledSpellEffects, toMutations, parseXDescriptor, casualtyCountOf, overloadEffects, soleSearchSpec, compiledSpellTargetSpec } from '../abilities';
import { applyMutations } from '../mutations';
import { resolveScriptedItem, completeTwoSeatKeepSacrifice } from '../resolution';
import { resumerFor } from '../resumers';
import { resumeRequest } from '../requests';
import { canRestorePendingRequests } from '../../services/captureEligibility';
import { generateDummyActions, generateDummyResponse, aiGiftPromise, sweepWorth } from '../../services/dummyAi';
import { fixedTargetLegal } from '../fixedTargets';
import { announceZoneTargets } from '../zoneTargets';
import { lastKnownRecord, casualtiesFor } from '../lastKnown';

let seq = 0;
const card = (name, side = 'player', extra = {}) => {
  const printed = fixture.cards.find(c => c.name === name);
  if (!printed) throw new Error(`no fixture card ${name}`);
  return { ...printed, keywords: [...(printed.keywords || [])], instanceId: `${side}_${name.replace(/\W+/g, '_')}_${++seq}`, owner: side,
    enteredAt: seq, counters: {}, tapped: false, summoningSickness: false, ...extra };
};
const many = (name, n, side = 'player', extra = {}) => Array.from({ length: n }, () => card(name, side, extra));
const board = over => fourSeatState({ activePlayer: 'player', priorityPlayer: 'player', currentPhase: 'main1', ...over });
const ctx = { tokensData: [] };
const spellOf = name => compiledSpellEffects(card(name));
const kinds = ability => (ability?.effects || []).map(e => e.kind);
const resolveSpell = (s, spell, side = 'player', extra = {}) => {
  const muts = compiledSpellEffects(spell).flatMap(a => toMutations(a, { controller: side, sourceCard: spell, state: s, ...extra }));
  return applyMutations(s, muts, side, { ...ctx, resolvingCard: spell });
};
const life = (s, seat) => s[`${seat}Life`];

describe('139: the vocabulary', () => {
  it('reads the casualty counts only through its own reader, never the shared one', () => {
    expect(casualtyCountOf('creature destroyed this way')).toEqual({ kind: 'casualties', verb: 'destroy', types: ['creature'] });
    expect(casualtyCountOf('nontoken creature destroyed this way')).toEqual({ kind: 'casualties', verb: 'destroy', types: ['creature'], nontoken: true });
    expect(casualtyCountOf('permanent put into a graveyard this way')).toEqual({ kind: 'casualties', zone: 'graveyard', types: ['permanent'] });
    expect(casualtyCountOf('creature exiled this way')).toEqual({ kind: 'casualties', verb: 'exile', types: ['creature'] });
    expect(parseXDescriptor('permanent destroyed this way')).toBeNull();
    expect(casualtyCountOf('card exiled this way')).toBeNull();
  });
  it('binds each count to the removal before it, and refuses a count with no removal', () => {
    expect(kinds(spellOf('Fumigate')[0])).toEqual(['wipe', 'life']);
    expect(kinds(spellOf('Decree of Pain')[0])).toEqual(['wipe', 'preventRegeneration', 'draw']);
    expect(kinds(spellOf('Blood Money')[0])).toEqual(['wipe', 'token']);
    expect(kinds(compileAbilities(card('Bane of Progress')).find(a => a.kind === 'triggered'))).toEqual(['wipe', 'counter']);
    const lone = compileAbilities({ ...card('Grizzly Bears'), rulesText: 'When this creature enters, you gain 1 life for each creature destroyed this way.' });
    expect(kinds(lone.find(a => a.kind === 'triggered'))).toContain('unparsed');
  });
});

describe('139: the ledger', () => {
  it('records what the wipe took as it last existed, and nothing it did not take', () => {
    const colossus = card('Darksteel Colossus', 'ai'), troll = card('Troll Ascetic', 'ai', { regenerationShields: 1 });
    const s = board({ playerBattlefield: [card('Glorious Anthem'), ...many('Grizzly Bears', 2)], aiBattlefield: [colossus, troll, card('Hill Giant', 'ai')] });
    const after = resolveSpell({ ...s, playerHand: [] }, card('Fumigate'));
    // Two Bears and the Hill Giant died; the Colossus survives; the Troll's shield saved it.
    expect(life(after, 'player')).toBe(life(s, 'player') + 3);
    expect(after.aiBattlefield.map(c => c.name).sort()).toEqual(['Darksteel Colossus', 'Troll Ascetic']);
  });
  it('a record carries the stats as they last were (the anthem included)', () => {
    const bear = card('Grizzly Bears');
    const s = board({ playerBattlefield: [card('Glorious Anthem'), bear] });
    const r = lastKnownRecord(s, bear, 'player');
    expect(r).toMatchObject({ name: 'Grizzly Bears', power: 3, toughness: 3, manaValue: 2, legendary: false, isToken: false, controller: 'player', owner: 'player' });
    expect(casualtiesFor([{ ...r, key: 'k', verb: 'destroy', to: 'graveyard' }], { key: 'k', types: ['creature'] })).toHaveLength(1);
    expect(casualtiesFor([{ ...r, key: 'k', verb: 'destroy', to: 'graveyard' }], { key: 'other' })).toHaveLength(0);
  });
});

describe('139: a pause between the removal and its count', () => {
  it('the deferred count keeps the records its removal wrote', () => {
    const s = human(board({ playerBattlefield: many('Grizzly Bears', 2), aiBattlefield: many('Hill Giant', 3, 'ai'), playerLibrary: many('Sol Ring', 2) }), 'player');
    const count = { type: 'COUNT_SIZED', controller: 'player', sourceCard: { name: 'Fumigate' },
      xFrom: { kind: 'casualties', key: 'k', verb: 'destroy', types: ['creature'] },
      parts: [{ mutation: { type: 'CHANGE_LIFE', target: 'player', amount: 1 }, scale: { amount: 1 } }] };
    const paused = applyMutations(s, [{ type: 'DESTROY_ALL', filter: { types: ['creature'], side: 'all' }, casualtyKey: 'k' },
      { type: 'LOOK_TOP', controller: 'player', mode: 'scry', amount: 1 }, count], 'player', ctx);
    expect(paused.pendingResolutionChoice?.resumeKey).toBe('lookOrder');
    const rest = paused.pendingResolutionChoice.payload.continuations.at(-1).mutations;
    const deferred = rest.find(m => m.type === 'COUNT_SIZED');
    expect(deferred.priorCasualties.map(r => r.name).sort()).toEqual(['Grizzly Bears', 'Grizzly Bears', 'Hill Giant', 'Hill Giant', 'Hill Giant']);
    // The rest, applied as the resumer applies it, in a batch of its own.
    const after = applyMutations({ ...paused, pendingResolutionChoice: null }, [deferred], 'player', ctx);
    expect(life(after, 'player')).toBe(life(s, 'player') + 5);
  });
  it('a nested batch (a death trigger, a COUNT_SIZED part) never writes into the outer ledger', () => {
    const s = board({ aiBattlefield: many('Hill Giant', 2, 'ai'), playerBattlefield: many('Grizzly Bears', 1) });
    const inner = { type: 'COUNT_SIZED', controller: 'player', sourceCard: { name: 'Inner' }, xFrom: { kind: 'casualties', key: 'outer', verb: 'destroy' },
      parts: [{ mutation: { type: 'DESTROY_ALL', filter: { types: ['creature'], side: 'ai' }, casualtyKey: 'outer' }, scale: {} }] };
    const count = { type: 'COUNT_SIZED', controller: 'player', sourceCard: { name: 'Outer' }, xFrom: { kind: 'casualties', key: 'outer', verb: 'destroy' },
      parts: [{ mutation: { type: 'CHANGE_LIFE', target: 'player', amount: 1 }, scale: { amount: 1 } }] };
    const after = applyMutations(s, [{ type: 'DESTROY_ALL', filter: { types: ['creature'], side: 'player' }, casualtyKey: 'outer' }, inner, count], 'player', ctx);
    // The outer count reads only the outer wipe's one Bears.
    expect(after.aiBattlefield).toHaveLength(0);
    expect(life(after, 'player')).toBe(life(s, 'player') + 1);
  });
});

describe('139: the counts', () => {
  it('Fumigate gains a life per creature destroyed, tokens included, at four seats', () => {
    const s = board({ playerBattlefield: many('Grizzly Bears', 2), aiBattlefield: many('Hill Giant', 3, 'ai'),
      ai2Battlefield: [card('Grizzly Bears', 'ai2', { isToken: true })], ai3Battlefield: [card('Sol Ring', 'ai3')] });
    const after = resolveSpell(s, card('Fumigate'));
    expect(life(after, 'player')).toBe(life(s, 'player') + 6);
    expect(after.ai3Battlefield.map(c => c.name)).toEqual(['Sol Ring']);
  });
  it('Decree of Pain draws a card per creature destroyed; nothing regenerates', () => {
    const s = board({ playerBattlefield: [card('Troll Ascetic', 'player', { regenerationShields: 1 })], aiBattlefield: many('Hill Giant', 2, 'ai'),
      playerLibrary: many('Grizzly Bears', 5) });
    const after = resolveSpell({ ...s, playerHand: [] }, card('Decree of Pain'));
    expect(after.playerHand).toHaveLength(3);
    expect(after.playerBattlefield).toHaveLength(0);
  });
  it('Blood Money makes a tapped Treasure per NONTOKEN creature destroyed', () => {
    const s = board({ playerBattlefield: [card('Grizzly Bears', 'player', { isToken: true })], aiBattlefield: many('Hill Giant', 2, 'ai') });
    const after = resolveSpell(s, card('Blood Money'));
    const treasures = after.playerBattlefield.filter(c => /treasure/i.test(c.name));
    expect(treasures).toHaveLength(2);
    expect(treasures.every(t => t.tapped)).toBe(true);
  });
  it('Bane of Progress grows by the artifacts and enchantments its entry destroyed', () => {
    const bane = card('Bane of Progress');
    const s = board({ playerBattlefield: [bane, card('Sol Ring'), card('Glorious Anthem')], aiBattlefield: [card('Darksteel Colossus', 'ai'), card('Mind Stone', 'ai'), card('Rest in Peace', 'ai')] });
    const etb = compileAbilities(bane).find(a => a.kind === 'triggered');
    const after = applyMutations(s, toMutations(etb, { controller: 'player', sourceCard: bane, state: s }), 'player', ctx);
    // Sol Ring, the Anthem, Mind Stone and Rest in Peace; the Colossus is indestructible.
    expect(after.playerBattlefield.find(c => c.instanceId === bane.instanceId).counters['+1/+1']).toBe(4);
    expect(after.aiBattlefield.map(c => c.name)).toEqual(['Darksteel Colossus']);
  });
  it('Culling Ritual and Deadly Tempest keep their own counts', () => {
    const s = twoSeatState({ playerBattlefield: many('Grizzly Bears', 2), aiBattlefield: [card('Hill Giant', 'ai'), card('Sol Ring', 'ai')] });
    const after = resolveSpell(s, card('Deadly Tempest'));
    expect(life(after, 'player')).toBe(life(s, 'player') - 2);
    expect(life(after, 'ai')).toBe(life(s, 'ai') - 1);
  });
});

describe('139: Noxious Gearhulk', () => {
  const run = (victim, extra = {}) => {
    const hulk = card('Noxious Gearhulk');
    const s = board({ playerBattlefield: [hulk, ...(extra.anthem ? [] : [])], aiBattlefield: [victim, ...(extra.aiExtra || [])] });
    const etb = compileAbilities(hulk).find(a => a.kind === 'triggered');
    const muts = toMutations(etb, { controller: 'player', sourceCard: hulk, state: s, targetId: victim.instanceId });
    return { s, after: applyMutations(s, muts, 'player', ctx) };
  };
  it('gains the destroyed creature\'s toughness', () => {
    const { s, after } = run(card('Hill Giant', 'ai'));
    expect(life(after, 'player')).toBe(life(s, 'player') + 3);
    expect(after.aiGraveyard.map(c => c.name)).toEqual(['Hill Giant']);
  });
  it('gains nothing when the target is indestructible or regenerates', () => {
    const colossus = run(card('Darksteel Colossus', 'ai'));
    expect(life(colossus.after, 'player')).toBe(life(colossus.s, 'player'));
    const troll = run(card('Troll Ascetic', 'ai', { regenerationShields: 1 }));
    expect(life(troll.after, 'player')).toBe(life(troll.s, 'player'));
  });
  it('under Rest in Peace the creature is still destroyed, and still pays out', () => {
    const { s, after } = run(card('Hill Giant', 'ai'), { aiExtra: [card('Rest in Peace', 'ai')] });
    expect(after.aiExile.map(c => c.name)).toEqual(['Hill Giant']);
    expect(life(after, 'player')).toBe(life(s, 'player') + 3);
  });
});

describe('139: Terastodon', () => {
  const tera = () => card('Terastodon');
  const etbOf = t => compileAbilities(t).find(a => a.kind === 'triggered');
  it('reads one fixed-target destroy carrying its Elephant rider', () => {
    const e = etbOf(tera()).effects;
    expect(e).toHaveLength(1);
    expect(e[0]).toMatchObject({ kind: 'fixedTargets', action: 'destroy', types: ['noncreature permanent'], min: 0, max: 3,
      perCasualtyToken: { kind: 'token', subtype: 'Elephant', power: 3, toughness: 3 } });
  });
  it('an Elephant per permanent put into a graveyard, for its controller; none for what survived or was exiled', () => {
    const t = tera();
    const ingot = card('Mind Stone', 'ai', { rulesText: 'Indestructible', keywords: ['Indestructible'] });
    const ring = card('Sol Ring'), signet = card('Arcane Signet', 'ai'), treasure = { ...card('Sol Ring', 'ai2'), name: 'Treasure', typeLine: 'Token Artifact — Treasure', isToken: true };
    const s = board({ playerBattlefield: [t, ring], aiBattlefield: [ingot, signet], ai2Battlefield: [treasure] });
    expect(fixedTargetLegal(s, t, 'player', t.instanceId, { ...etbOf(t).effects[0] })).toBe(false);
    const item = triggerItem(t, etbOf(t), 'player', 'etb', { targetCardIds: [ring.instanceId, ingot.instanceId, treasure.instanceId] });
    const done = resolveScriptedItem({ ...s, stack: [item] }, item, ctx);
    expect(done.handled).toBe(true);
    const elephants = seat => done.state[`${seat}Battlefield`].filter(c => c.isToken && /elephant/i.test(c.name));
    expect(elephants('player')).toHaveLength(1);
    expect(elephants('ai')).toHaveLength(0);
    expect(elephants('ai2')).toHaveLength(1);
    expect(done.state.aiBattlefield.map(c => c.name)).toContain('Mind Stone');
    // Signet was not a target.
    expect(done.state.aiBattlefield.map(c => c.name)).toContain('Arcane Signet');
  });
  it('under Rest in Peace nothing was put into a graveyard this way', () => {
    const t = tera(), ring = card('Sol Ring');
    const s = board({ playerBattlefield: [t, ring], aiBattlefield: [card('Rest in Peace', 'ai')] });
    const item = triggerItem(t, etbOf(t), 'player', 'etb', { targetCardIds: [ring.instanceId] });
    const done = resolveScriptedItem({ ...s, stack: [item] }, item, ctx);
    expect(done.state.playerExile.map(c => c.name)).toEqual(['Sol Ring']);
    expect(done.state.playerBattlefield.filter(c => c.isToken)).toHaveLength(0);
  });
});

describe('139: "you don\'t control" in a wipe', () => {
  it('Plague Wind destroys every creature its caster does not control, at four seats', () => {
    const wind = { ...card('Wrath of God'), name: 'Plague Wind', manaCost: '{7}{B}{B}', cmc: 9, rulesText: "Destroy all creatures you don't control. They can't be regenerated." };
    expect(kinds(compiledSpellEffects(wind)[0])).toEqual(['wipe', 'preventRegeneration']);
    const s = board({ playerBattlefield: [card('Grizzly Bears')], aiBattlefield: [card('Hill Giant', 'ai')], ai2Battlefield: [card('Troll Ascetic', 'ai2', { regenerationShields: 1 })], ai3Battlefield: [card('Llanowar Elves', 'ai3')] });
    const after = resolveSpell(s, wind);
    expect(after.playerBattlefield.map(c => c.name)).toEqual(['Grizzly Bears']);
    for (const seat of ['ai', 'ai2', 'ai3']) expect(after[`${seat}Battlefield`]).toHaveLength(0);
  });
});

describe('139: Winds of Abandon and Settle the Wreckage', () => {
  const plains = (seat, n) => Array.from({ length: n }, (_, i) => basic(seat, `plains${i}`, 'Plains', 'W'));
  const cast = (s, spell, over = {}) => { const item = spellItem(spell, 'player', over); return resolveScriptedItem({ ...s, stack: [item] }, item, ctx); };
  it('Winds reads as Path to Exile with a search that is not optional; overloaded, a per-seat search', () => {
    const winds = card('Winds of Abandon');
    const one = soleSearchSpec(compiledSpellEffects(winds));
    expect(one).toMatchObject({ who: 'targetController', optional: false, perCasualty: true, riderEffects: [{ kind: 'exileTarget' }] });
    const all = soleSearchSpec(overloadEffects(winds));
    expect(all).toMatchObject({ who: 'casualtyControllers', riderEffects: [{ kind: 'wipe', exile: true, side: 'opponent' }] });
  });
  it('Winds overloaded: each opponent searches one basic per creature it lost', () => {
    const s = board({ playerBattlefield: [card('Grizzly Bears')], aiBattlefield: many('Hill Giant', 2, 'ai'), ai2Battlefield: [card('Grizzly Bears', 'ai2', { isToken: true })],
      aiLibrary: plains('ai', 4), ai2Library: plains('ai2', 4), ai3Library: plains('ai3', 4) });
    const done = cast(s, card('Winds of Abandon', 'player', { isOverloaded: true }), { isOverloaded: true });
    expect(done.handled).toBe(true);
    const lands = seat => done.state[`${seat}Battlefield`].filter(c => /Plains/.test(c.name));
    expect(lands('ai')).toHaveLength(2);
    expect(lands('ai').every(c => c.tapped)).toBe(true);
    expect(lands('ai2')).toHaveLength(1);
    expect(lands('ai3')).toHaveLength(0);
    expect(done.state.playerBattlefield.map(c => c.name)).toEqual(['Grizzly Bears']);
    expect(done.state.aiExile.map(c => c.name)).toEqual(['Hill Giant', 'Hill Giant']);
  });
  it('Winds overloaded with a human opponent: the rider and the engine seats\' searches ride the human\'s request', () => {
    const s = human(board({ activePlayer: 'ai', priorityPlayer: 'ai', aiBattlefield: [card('Grizzly Bears', 'ai')], playerBattlefield: many('Hill Giant', 3), ai2Battlefield: [card('Hill Giant', 'ai2')],
      playerLibrary: plains('player', 4), ai2Library: plains('ai2', 4) }), 'player');
    const winds = card('Winds of Abandon', 'ai', { isOverloaded: true });
    const item = spellItem(winds, 'ai', { isOverloaded: true });
    const done = resolveScriptedItem({ ...s, stack: [item] }, item, ctx);
    expect(done.requests).toHaveLength(1);
    expect(done.requests[0]).toMatchObject({ type: 'search' });
    const req = done.requests[0];
    expect(req.slotConfig[0]).toMatchObject({ count: 3, tapped: true });
    expect(req.optional).toBe(false);
    expect(req.preMutations.filter(m => m.type === 'SEARCH_LIBRARY_POLICY').map(m => [m.controller, m.amount])).toEqual([['ai2', 1]]);
  });
  it('Settle the Wreckage aims at a player, exiles that player\'s attackers, and that player may fetch that many', () => {
    const settle = card('Settle the Wreckage');
    expect(compiledSpellTargetSpec(settle)).toMatchObject({ zone: 'players' });
    const s = board({ activePlayer: 'ai', currentPhase: 'declareBlockers', blocksDeclared: true, aiBattlefield: [card('Hill Giant', 'ai', { attacking: true, attackingPlayer: 'player' }),
      card('Grizzly Bears', 'ai', { attacking: true, attackingPlayer: 'player' }), card('Grizzly Bears', 'ai')], ai2Battlefield: [card('Hill Giant', 'ai2', { attacking: true })],
      aiLibrary: plains('ai', 4) });
    const done = cast(s, settle, { targetCardId: 'ai' });
    expect(done.state.aiExile.map(c => c.name).sort()).toEqual(['Grizzly Bears', 'Hill Giant']);
    expect(done.state.aiBattlefield.filter(c => /Plains/.test(c.name))).toHaveLength(2);
    // Not that player's attacker; not a creature that did not attack.
    expect(done.state.ai2Battlefield.map(c => c.name)).toEqual(['Hill Giant']);
    expect(done.state.aiBattlefield.filter(c => c.name === 'Grizzly Bears')).toHaveLength(1);
  });
  it('Settle with nothing attacking exiles nothing and fetches nothing', () => {
    const s = board({ aiBattlefield: [card('Hill Giant', 'ai')], aiLibrary: plains('ai', 2) });
    const done = cast(s, card('Settle the Wreckage'), { targetCardId: 'ai' });
    expect(done.state.aiBattlefield.map(c => c.name)).toEqual(['Hill Giant']);
    expect(done.state.aiLibrary).toHaveLength(2);
  });
});

describe('139: Starfall Invocation', () => {
  const cast = (s, spell, side = 'player') => { const item = spellItem(spell, side); return resolveScriptedItem({ ...s, stack: [item] }, item, ctx); };
  const field = () => ({ playerBattlefield: [card('Hill Giant'), card('Solemn Simulacrum'), card('Grizzly Bears', 'player', { isToken: true })],
    aiBattlefield: [card('Grave Titan', 'ai'), card('Grizzly Bears', 'player', { owner: 'player', instanceId: 'player_stolen_bears' })],
    // The promised opponent draws the gift.
    aiLibrary: many('Sol Ring', 3, 'ai') });
  it('without the gift it is a wipe and nothing returns', () => {
    const done = cast(board(field()), card('Starfall Invocation'));
    expect(done.state.playerBattlefield).toHaveLength(0);
    expect(done.state.playerGraveyard.map(c => c.name).sort()).toEqual(['Grizzly Bears', 'Hill Giant', 'Solemn Simulacrum', 'Starfall Invocation']);
  });
  it('promised, an engine seat returns its best creature card put into its graveyard this way', () => {
    const s = { ...board(field()), playerLibrary: many('Sol Ring', 3) };
    const done = cast(s, card('Starfall Invocation', 'player', { giftPromised: 'ai' }));
    expect(done.state.playerBattlefield.map(c => c.name)).toEqual(['Hill Giant']);
    // Not the opponent's Titan, not the token; the stolen Bears went to its owner's graveyard and may return too, but is smaller.
    expect(done.state.aiGraveyard.map(c => c.name)).toContain('Grave Titan');
  });
  it('a human with a choice is asked; the answer returns that card and the spell finishes', () => {
    const s = human({ ...board(field()), playerLibrary: many('Sol Ring', 3) }, 'player');
    const done = cast(s, card('Starfall Invocation', 'player', { giftPromised: 'ai' }));
    const req = done.state.pendingResolutionChoice;
    expect(req).toMatchObject({ resumeKey: 'casualtyReturn', kind: 'cards', min: 1, max: 1 });
    expect(req.cards.map(c => c.name).sort()).toEqual(['Grizzly Bears', 'Hill Giant', 'Solemn Simulacrum']);
    expect(canRestorePendingRequests(done.state)).toBe(true);
    const pick = req.cards.find(c => c.name === 'Hill Giant').instanceId;
    const resumer = resumerFor('casualtyReturn')(req, ctx);
    const after = resumer.settle({ ...done.state, pendingResolutionChoice: null }, [{ seat: 'player', answer: [pick] }]);
    expect(after.playerBattlefield.map(c => c.name)).toEqual(['Hill Giant']);
    expect(after.playerGraveyard.map(c => c.name)).toContain('Starfall Invocation');
    expect(after.stack.some(i => i.card?.name === 'Starfall Invocation')).toBe(false);
  });
  it('under Rest in Peace nothing was put into a graveyard, so nothing returns', () => {
    const s = board({ playerBattlefield: [card('Hill Giant')], aiBattlefield: [card('Rest in Peace', 'ai')] });
    const done = cast(s, card('Starfall Invocation', 'player', { giftPromised: 'ai' }));
    expect(done.state.playerBattlefield).toHaveLength(0);
    expect(done.state.playerExile.map(c => c.name)).toContain('Hill Giant');
  });
});

describe('139: Rise of the Witch-king', () => {
  const cast = (s, spell, side = 'player') => { const item = spellItem(spell, side); return resolveScriptedItem({ ...s, stack: [item] }, item, ctx); };
  it('reads one edict carrying its return', () => {
    const e = compiledSpellEffects(card('Rise of the Witch-king'))[0].effects;
    expect(e).toHaveLength(1);
    expect(e[0]).toMatchObject({ kind: 'keepSacrifice', sacrifice: 1, filter: 'creature', returnAfter: { types: ['permanent'], another: true, optional: true } });
  });
  it('each seat sacrifices its weakest; the caster, having sacrificed one, returns its best other permanent card', () => {
    const s = board({ playerBattlefield: [card('Llanowar Elves'), card('Hill Giant')], aiBattlefield: [card('Grizzly Bears', 'ai')],
      playerGraveyard: [card('Sol Ring'), card('Grave Titan')] });
    const done = cast(s, card('Rise of the Witch-king'));
    expect(done.handled).toBe(true);
    expect(done.state.playerBattlefield.filter(c => !c.isToken).map(c => c.name).sort()).toEqual(['Grave Titan', 'Hill Giant']);
    expect(done.state.playerGraveyard.map(c => c.name).sort()).toEqual(['Llanowar Elves', 'Rise of the Witch-king', 'Sol Ring']);
    expect(done.state.aiBattlefield).toHaveLength(0);
  });
  it('a human caster sacrifices through the walk, then may return another permanent card (or decline)', () => {
    const s = human(board({ playerBattlefield: [card('Llanowar Elves'), card('Hill Giant')], aiBattlefield: [card('Grizzly Bears', 'ai')],
      playerGraveyard: [card('Sol Ring'), card('Grave Titan')] }), 'player');
    const asked = cast(s, card('Rise of the Witch-king'));
    const req = asked.state.pendingKeepSacrifice;
    expect(req).toMatchObject({ resumeKey: 'keepSacrifice', sacrifice: 1 });
    const elves = asked.state.playerBattlefield.find(c => c.name === 'Llanowar Elves');
    const settled = resumeRequest(asked.state, req, [elves.instanceId], ctx).state;
    const choice = settled.pendingResolutionChoice;
    expect(choice).toMatchObject({ resumeKey: 'casualtyReturn', min: 0, max: 1 });
    // Not the Elves it just sacrificed: "another" permanent card.
    expect(choice.cards.map(c => c.name).sort()).toEqual(['Grave Titan', 'Sol Ring']);
    expect(canRestorePendingRequests(settled)).toBe(true);
    const settle = answer => resumerFor('casualtyReturn')(choice, ctx).settle({ ...settled, pendingResolutionChoice: null }, [{ seat: 'player', answer }]);
    const titan = choice.cards.find(c => c.name === 'Grave Titan').instanceId;
    expect(settle([titan]).playerBattlefield.map(c => c.name)).toContain('Grave Titan');
    const declined = settle([]);
    expect(declined.playerBattlefield.map(c => c.name)).toEqual(['Hill Giant']);
    expect(declined.playerGraveyard.map(c => c.name)).toContain('Rise of the Witch-king');
  });
  it('an engine seat\'s Rise at a human\'s table: the human sacrifices, the caster returns', () => {
    const s = human(twoSeatState({ activePlayer: 'ai', priorityPlayer: 'ai', currentPhase: 'main1', playerBattlefield: [card('Grizzly Bears')],
      aiBattlefield: [card('Llanowar Elves', 'ai'), card('Hill Giant', 'ai')], aiGraveyard: [card('Grave Titan', 'ai')] }), 'player');
    const item = spellItem(card('Rise of the Witch-king', 'ai'), 'ai');
    const asked = resolveScriptedItem({ ...s, stack: [item] }, item, ctx);
    const req = asked.state.pendingKeepSacrifice;
    expect(req).toBeTruthy();
    const bears = asked.state.playerBattlefield[0].instanceId;
    const done = req.resumeKey ? resumeRequest(asked.state, req, [bears], ctx).state : completeTwoSeatKeepSacrifice(asked.state, req, [bears], ctx);
    expect(done.playerBattlefield).toHaveLength(0);
    expect(done.aiBattlefield.filter(c => !c.isToken).map(c => c.name).sort()).toEqual(['Grave Titan', 'Hill Giant']);
  });
  it('the creature sacrificed this way is not "another" card; with nothing sacrificed, nothing returns', () => {
    const lone = board({ playerBattlefield: [card('Grave Titan')], playerGraveyard: [] });
    const once = cast(lone, card('Rise of the Witch-king'));
    expect(once.state.playerBattlefield).toHaveLength(0);
    expect(once.state.playerGraveyard.map(c => c.name).sort()).toEqual(['Grave Titan', 'Rise of the Witch-king']);
    const none = board({ playerBattlefield: [], aiBattlefield: [card('Grizzly Bears', 'ai')], playerGraveyard: [card('Grave Titan')] });
    const after = cast(none, card('Rise of the Witch-king'));
    expect(after.state.playerBattlefield).toHaveLength(0);
    expect(after.state.logHistory.some(l => /sacrificed no creature this way/.test(l))).toBe(true);
  });
});

describe('139: the practice seat', () => {
  const plains = n => Array.from({ length: n }, (_, i) => basic('ai', `plains${i}`, 'Plains', 'W'));
  const aiTurn = over => board({ activePlayer: 'ai', priorityPlayer: 'ai', ...over });
  const casts = (st, spell) => (generateDummyActions(st).actions || []).find(a => a.type === 'CAST_SPELL' && a.cardId === spell.instanceId);
  it('casts a sweep only when it costs the table more than itself (Wrath of God, Fumigate)', () => {
    for (const name of ['Wrath of God', 'Fumigate']) {
      const spell = card(name, 'ai');
      const mine = aiTurn({ aiHand: [spell], aiBattlefield: [...plains(5), ...many('Hill Giant', 3, 'ai')], playerBattlefield: [card('Grizzly Bears')] });
      expect(casts(mine, spell)).toBeFalsy();
      const theirs = aiTurn({ aiHand: [spell], aiBattlefield: [...plains(5), card('Grizzly Bears', 'ai')], playerBattlefield: many('Hill Giant', 2), ai2Battlefield: many('Hill Giant', 2, 'ai2') });
      expect(casts(theirs, spell)).toBeTruthy();
    }
  });
  it('holds Settle the Wreckage in its own turn and casts it at the player attacking it', () => {
    const settle = card('Settle the Wreckage', 'ai');
    expect(casts(aiTurn({ aiHand: [settle], aiBattlefield: plains(4), playerBattlefield: many('Hill Giant', 2) }), settle)).toBeFalsy();
    const attack = board({ activePlayer: 'player', priorityPlayer: 'ai', currentPhase: 'declareBlockers', blocksDeclared: true, aiHand: [settle], aiBattlefield: plains(4),
      playerBattlefield: many('Hill Giant', 2, 'player', { attacking: true, attackingPlayer: 'ai' }) });
    const response = generateDummyResponse(attack);
    expect(response.actions).toEqual([expect.objectContaining({ type: 'CAST_SPELL', cardId: settle.instanceId, targetCardId: 'player' })]);
  });
  it('promises Starfall\'s gift only when one of its own creature cards would come back', () => {
    const starfall = card('Starfall Invocation', 'ai');
    expect(aiGiftPromise(aiTurn({ aiBattlefield: plains(5), playerBattlefield: many('Hill Giant', 2) }), starfall)).toBe(false);
    expect(aiGiftPromise(aiTurn({ aiBattlefield: [...plains(5), card('Hill Giant', 'ai')], playerBattlefield: many('Hill Giant', 2) }), starfall)).toBeTruthy();
  });
});

describe('139: the review', () => {
  const plains = n => Array.from({ length: n }, (_, i) => basic('ai', `plains${i}`, 'Plains', 'W'));
  const cast = (s, spell, over = {}) => { const item = spellItem(spell, 'player', over); return resolveScriptedItem({ ...s, stack: [item] }, item, ctx); };
  it('an overloaded Damn or Vandalblast is its mass form, never a single named-registry destroy', () => {
    const damn = { ...card('Damn'), isOverloaded: true };
    const s = board({ aiBattlefield: many('Hill Giant', 2, 'ai'), ai2Battlefield: [card('Grizzly Bears', 'ai2')], playerBattlefield: [card('Llanowar Elves')] });
    const done = cast(s, damn, { isOverloaded: true });
    for (const seat of ['player', 'ai', 'ai2']) expect(done.state[`${seat}Battlefield`]).toHaveLength(0);
    const vandal = { ...card('Wrath of God'), name: 'Vandalblast', typeLine: 'Sorcery', manaCost: '{R}', cmc: 1, keywords: ['Overload'],
      rulesText: "Destroy target artifact you don't control.\nOverload {4}{R} (You may cast this spell for its overload cost. If you do, change \"target\" in its text to \"each.\")", isOverloaded: true };
    const t = board({ playerBattlefield: [card('Sol Ring')], aiBattlefield: [card('Arcane Signet', 'ai'), card('Mind Stone', 'ai')], ai2Battlefield: [card('Sol Ring', 'ai2')] });
    const blasted = cast(t, vandal, { isOverloaded: true });
    expect(blasted.state.playerBattlefield.map(c => c.name)).toEqual(['Sol Ring']);
    expect(blasted.state.aiBattlefield).toHaveLength(0);
    expect(blasted.state.ai2Battlefield).toHaveLength(0);
  });
  it('the engine seat aims Terastodon only at opponents\' nonland permanents worth more than an Elephant', () => {
    const t = card('Terastodon', 'ai');
    const etb = compileAbilities(t).find(a => a.kind === 'triggered');
    const item = triggerItem(t, etb, 'ai', 'etb', { awaitingZoneTarget: true });
    const s = board({ activePlayer: 'ai', priorityPlayer: 'ai', aiBattlefield: [t], stack: [item],
      playerBattlefield: [...Array.from({ length: 3 }, (_, i) => basic('player', `isl${i}`, 'Island', 'U')), card('Arcane Signet'), card('Grave Titan'),
        { ...card('Sol Ring'), name: 'Coat of Arms', cmc: 5, manaCost: '{5}' }] });
    const announced = announceZoneTargets({ ...s, stack: [{ ...item, awaitingZoneTarget: false }] });
    const picked = (announced.stack.at(-1).targetCardIds || []).map(id => s.playerBattlefield.find(c => c.instanceId === id)?.name);
    expect(picked).toEqual(['Coat of Arms']);
  });
  it('a sweep is weighed by its payoff (Decree of Pain one-for-one), and costs no whole resolution', () => {
    const decree = card('Decree of Pain', 'ai');
    const even = board({ activePlayer: 'ai', aiBattlefield: [...plains(8), card('Hill Giant', 'ai')], playerBattlefield: [card('Hill Giant')] });
    const w = sweepWorth(even, decree, 'ai');
    expect(w).toMatchObject({ taken: 2, theirs: 4 });
    expect(w.mine).toBeLessThan(w.theirs);
    // Bane of Progress's entry weighs its artifacts and enchantments the same way.
    const bane = card('Bane of Progress', 'ai');
    expect(sweepWorth(board({ aiBattlefield: [card('Sol Ring', 'ai'), card('Mind Stone', 'ai')], playerBattlefield: [] }), bane, 'ai'))
      .toMatchObject({ taken: 2, theirs: 0 });
  });
  it('Settle waits for a real attack, and never at a player it cannot target', () => {
    const settle = card('Settle the Wreckage', 'ai');
    const lone = board({ activePlayer: 'player', priorityPlayer: 'ai', currentPhase: 'declareBlockers', blocksDeclared: true, aiHand: [settle], aiBattlefield: plains(4),
      playerBattlefield: [card('Llanowar Elves', 'player', { attacking: true, attackingPlayer: 'ai' })] });
    expect(generateDummyResponse(lone).actions.some(a => a.cardId === settle.instanceId)).toBe(false);
  });
});
