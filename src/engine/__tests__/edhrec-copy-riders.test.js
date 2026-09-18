// EDHREC cluster 67 — the self-copy riders.
//
// Sevinne's Reclamation's copy when cast from a graveyard, Chain of Vapor's
// chain (the bounced permanent's controller may give up a land to copy the
// spell at a new target), and Mizzix's Mastery's copy-cast from the caster's
// own graveyard with its self-exile and overload. Every oracle string in the
// fixture is real Scryfall text.

import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-copy-riders.json';
import { fourSeatState, human, spellItem, SEATS } from './deckd.fixture';
import { compiledSpellEffects, compiledSpellTargetSpec, overloadEffects, chainCopySpellShape, soleGraveyardReturnSpell } from '../abilities';
import { graveyardReturnShape } from '../graveyardReturns';
import { resolveScriptedItem } from '../resolution';
import { finishResolutionCast } from '../resolutionCast';
import { answerResolutionChoice } from '../resolutionChoices';
import { viewFor, fromView } from '../mirror';
import { toScenario, loadScenario } from '../../services/scenario';
import { canRestorePendingRequests } from '../../services/captureEligibility';
import { chainPolicy } from '../copyRiders';

const card = (name, seat = 'ai2', over = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${seat}_${name.replace(/[^A-Za-z]/g, '')}`, owner: seat, ...over });
const plain = (seat, id, name, typeLine, cmc = 0, over = {}) => ({ instanceId: `${seat}_${id}`, owner: seat, name, typeLine, cmc, manaCost: cmc ? `{${cmc}}` : '', rulesText: '', keywords: [], counters: {}, ...over });
const land = (seat, id, over = {}) => plain(seat, id, 'Forest', 'Basic Land — Forest', 0, { rulesText: '{T}: Add {G}.', ...over });
const rock = (seat, id) => plain(seat, id, 'Sol Ring', 'Artifact', 1, { rulesText: '{T}: Add {C}{C}.' });
const bear = (seat, id) => plain(seat, id, 'Grizzly Bears', 'Creature — Bear', 2, { power: '2', toughness: '2' });
const dragon = (seat, id) => plain(seat, id, 'Shivan Dragon', 'Creature — Dragon', 6, { power: '5', toughness: '5' });
const divination = (seat, id) => plain(seat, id, 'Divination', 'Sorcery', 3, { manaCost: '{2}{U}', rulesText: 'Draw two cards.' });
const at = (side, over = {}) => fourSeatState({ activePlayer: side, priorityPlayer: side, ...over });
const names = (cards) => cards.map(c => c.name);
const top = (s) => s.stack[s.stack.length - 1];
const mirrors = (s) => { for (const seat of SEATS) expect(fromView(viewFor(s, seat), seat)).toEqual(s); };
const capture = async (s) => {
  expect(canRestorePendingRequests(s)).toBe(true);
  const r = await loadScenario(JSON.parse(JSON.stringify(toScenario(s, { mode: 'capture' }))));
  expect(r.warnings).toEqual([]);
  return r.state;
};
const resolveTop = (state, ctx = {}) => { const item = top(state); const r = resolveScriptedItem(state, item, { forceStackTriggers: true, ...ctx }); expect(r.handled).toBe(true); expect(r.requests).toBeUndefined(); return r.state; };

describe('the compiler', () => {
  it('reads every card in the family', () => {
    const sev = compiledSpellEffects(card("Sevinne's Reclamation"));
    expect(sev).toHaveLength(1);
    expect(graveyardReturnShape(soleGraveyardReturnSpell(sev))).toMatchObject({ kind: 'graveyardReturn', filter: 'permanent', maxManaValue: 3, destination: 'battlefield', selfCopy: { when: 'castFromGraveyard', mayRetarget: true, optional: true } });
    expect(compiledSpellTargetSpec(card("Sevinne's Reclamation"))).toMatchObject({ zone: 'graveyard', ownSideOnly: true, graveyardReturn: true });
    const chain = compiledSpellEffects(card('Chain of Vapor'));
    expect(chainCopySpellShape(chain)).toEqual({ target: 'nonland permanent', sacrifice: 'land', mayRetarget: true });
    expect(compiledSpellTargetSpec(card('Chain of Vapor'))).toMatchObject({ zone: 'battlefield' });
    const miz = compiledSpellEffects(card("Mizzix's Mastery"));
    expect(miz).toHaveLength(1);
    expect(miz[0].effects).toEqual([expect.objectContaining({ kind: 'graveyardSpell', action: 'copyCast', audience: 'own', exileSelf: true })]);
    expect(compiledSpellTargetSpec(card("Mizzix's Mastery"))).toMatchObject({ zone: 'graveyard', ownSideOnly: true, hint: 'instant or sorcery card in your graveyard' });
    expect(overloadEffects(card("Mizzix's Mastery"))[0].effects[0]).toMatchObject({ kind: 'graveyardSpell', action: 'copyCast', each: true });
    // A bounce with only one of the riders is not the chain.
    expect(compiledSpellEffects(card('Chain of Vapor', 'ai2', { rulesText: "Return target nonland permanent to its owner's hand. If the player does, they may copy this spell and may choose a new target for that copy." }))).toEqual([]);
  });
});

describe("Sevinne's Reclamation", () => {
  const sevinne = (side, over = {}) => spellItem(card("Sevinne's Reclamation", side), side, { targetCardId: `${side}_bear`, targetGraveyardObjectId: 'gy_bear', ...over });
  const table = (side, over = {}) => at(side, {
    [`${side}Graveyard`]: [{ ...rock(side, 'rock'), graveyardObjectId: 'gy_rock' }, { ...bear(side, 'bear'), graveyardObjectId: 'gy_bear' }, dragon(side, 'dragon')],
    [`${side}Battlefield`]: [land(side, 'l1'), land(side, 'l2')],
    ...over
  });

  it.each(SEATS)('%s: cast from hand it returns its target and makes no copy', (side) => {
    const s = { ...table(side), stack: [sevinne(side, { castFrom: 'hand' })] };
    const done = resolveTop(s);
    expect(names(done[`${side}Battlefield`])).toEqual(['Forest', 'Forest', 'Grizzly Bears']);
    expect(done.stack).toEqual([]);
    expect(names(done[`${side}Graveyard`])).toEqual(['Sol Ring', 'Shivan Dragon', "Sevinne's Reclamation"]);
    expect(done.logHistory.some(l => /\[Copy\]/.test(l))).toBe(false);
    mirrors(done);
  });

  it.each(SEATS)('%s: cast from its graveyard the practice seat copies at the other legal card, the copy resolves above the return, the original is exiled', (side) => {
    const s = { ...table(side), stack: [sevinne(side, { castFrom: 'graveyard', exileOnResolve: true })] };
    const done = resolveTop(s);
    expect(names(done[`${side}Battlefield`])).toEqual(['Forest', 'Forest', 'Grizzly Bears']);
    expect(done.stack).toHaveLength(1);
    const copy = top(done);
    expect(copy).toMatchObject({ isCopy: true, controller: side, targetCardId: `${side}_rock`, targetGraveyardObjectId: 'gy_rock' });
    expect(copy.castFrom).toBeUndefined();
    expect(names(done[`${side}Exile`])).toEqual(["Sevinne's Reclamation"]);
    expect(done.logHistory.some(l => l.includes(`[Copy] ${side.toUpperCase()} copies "Sevinne's Reclamation"`) && l.includes('the copy targets "Sol Ring"'))).toBe(true);
    // The copy returns Sol Ring and ceases to exist; it never copies again.
    const after = resolveTop(done);
    expect(after.stack).toEqual([]);
    expect(names(after[`${side}Battlefield`])).toEqual(['Forest', 'Forest', 'Grizzly Bears', 'Sol Ring']);
    expect(names(after[`${side}Graveyard`])).toEqual(['Shivan Dragon']);
    expect(names(after[`${side}Exile`])).toEqual(["Sevinne's Reclamation"]);
    mirrors(after);
  });

  it('with no other legal card the return stands alone; a copy is never made of a copy', () => {
    const s = { ...table('ai2', { ai2Graveyard: [{ ...bear('ai2', 'bear'), graveyardObjectId: 'gy_bear' }, dragon('ai2', 'dragon')] }), stack: [sevinne('ai2', { castFrom: 'graveyard', exileOnResolve: true })] };
    const done = resolveTop(s);
    expect(done.stack).toEqual([]);
    expect(names(done.ai2Battlefield)).toEqual(['Forest', 'Forest', 'Grizzly Bears']);
    expect(names(done.ai2Exile)).toEqual(["Sevinne's Reclamation"]);
  });

  it('a human cast from the graveyard is asked, may decline, and the answer survives a capture', async () => {
    const s = human({ ...table('player'), stack: [sevinne('player', { castFrom: 'graveyard', exileOnResolve: true })] }, 'player');
    let parked = resolveTop(s);
    const req = parked.pendingResolutionChoice;
    expect(req).toMatchObject({ kind: 'cards', who: 'player', min: 0, max: 1, resumeKey: 'graveyardReturnCopy' });
    expect(names(req.cards)).toEqual(['Sol Ring']);
    expect(parked.stack).toHaveLength(1);
    expect(names(parked.playerBattlefield)).toEqual(['Forest', 'Forest']);
    parked = await capture(parked);
    // A card that is not a candidate is refused.
    expect(answerResolutionChoice(parked, ['player_dragon'])).toBe(parked);
    const declined = answerResolutionChoice(parked, []);
    expect(declined.stack).toEqual([]);
    expect(names(declined.playerBattlefield)).toEqual(['Forest', 'Forest', 'Grizzly Bears']);
    expect(declined.logHistory.some(l => l === '[Copy] PLAYER does not copy "Sevinne\'s Reclamation".')).toBe(true);
    const copied = answerResolutionChoice(parked, ['player_rock']);
    expect(top(copied)).toMatchObject({ isCopy: true, controller: 'player', targetCardId: 'player_rock' });
    expect(names(copied.playerBattlefield)).toEqual(['Forest', 'Forest', 'Grizzly Bears']);
    expect(names(resolveTop(copied).playerBattlefield)).toEqual(['Forest', 'Forest', 'Grizzly Bears', 'Sol Ring']);
  });
});

describe('Chain of Vapor', () => {
  const chain = (side, targetCardId, over = {}) => spellItem(card('Chain of Vapor', side), side, { targetCardId, ...over });
  const table = (over = {}) => at('ai2', {
    playerBattlefield: [dragon('player', 'dragon'), ...Array.from({ length: 5 }, (_, i) => land('player', `l${i}`, { tapped: i === 0 }))],
    ai2Battlefield: [rock('ai2', 'rock'), bear('ai2', 'bear'), land('ai2', 'l1'), land('ai2', 'l2')],
    ai3Battlefield: [dragon('ai3', 'dragon')],
    ...over
  });

  it('the policy: four lands buys a copy at the most expensive opposing nonland permanent worth three, a tapped land first', () => {
    const s = { ...table(), stack: [chain('ai2', 'player_dragon')] };
    expect(chainPolicy(s, top(s), 'player')).toEqual({ landId: 'player_l0', targetId: 'ai3_dragon' });
    expect(chainPolicy({ ...s, playerBattlefield: s.playerBattlefield.slice(0, 4) }, top(s), 'player')).toBeNull();
    expect(chainPolicy({ ...s, ai3Battlefield: [], ai2Battlefield: [rock('ai2', 'rock')] }, top(s), 'player')).toBeNull();
  });

  it('the bounced permanent\'s practice controller sacrifices a land and sends the copy on; the next controller, short of lands, ends the chain', () => {
    const s = { ...table(), stack: [chain('ai2', 'player_dragon')] };
    const done = resolveTop(s);
    expect(names(done.playerHand)).toEqual(['Shivan Dragon']);
    expect(names(done.playerGraveyard)).toEqual(['Forest']);
    expect(done.playerBattlefield).toHaveLength(4);
    expect(done.stack).toHaveLength(1);
    expect(top(done)).toMatchObject({ isCopy: true, controller: 'player', targetCardId: 'ai3_dragon' });
    expect(names(done.ai2Graveyard)).toEqual(['Chain of Vapor']);
    expect(done.logHistory.some(l => l === '[Chain] PLAYER sacrifices "Forest" to copy "Chain of Vapor".')).toBe(true);
    mirrors(done);
    const after = resolveTop(done);
    expect(names(after.ai3Hand)).toEqual(['Shivan Dragon']);
    expect(after.stack).toEqual([]);
    expect(after.logHistory.some(l => /\[Chain\] AI3 controls no land to sacrifice — the chain ends\./.test(l))).toBe(true);
    expect(names(after.ai2Graveyard)).toEqual(['Chain of Vapor']);
    mirrors(after);
  });

  it('a target that is no longer legal fizzles the spell, and a fizzled copy ceases to exist', () => {
    const s = { ...table(), stack: [chain('ai2', 'player_gone')] };
    const done = resolveTop(s);
    expect(done.stack).toEqual([]);
    expect(names(done.ai2Graveyard)).toEqual(['Chain of Vapor']);
    expect(done.playerBattlefield).toHaveLength(6);
    const copy = { ...table(), stack: [chain('player', 'ai3_gone', { isCopy: true, card: { ...card('Chain of Vapor', 'player'), isCopy: true } })] };
    const gone = resolveTop(copy);
    expect(gone.stack).toEqual([]);
    expect(gone.playerGraveyard).toEqual([]);
  });

  it('a human controller answers the land and the target, each across a capture, and may decline', async () => {
    const s = human({ ...table(), stack: [chain('ai2', 'player_dragon')] }, 'player');
    let parked = resolveTop(s);
    expect(names(parked.playerHand)).toEqual(['Shivan Dragon']);
    let req = parked.pendingResolutionChoice;
    expect(req).toMatchObject({ kind: 'cards', who: 'player', audience: 'player', min: 0, max: 1, resumeKey: 'chainSacrifice' });
    expect(req.cards).toHaveLength(5);
    expect(parked.stack).toHaveLength(1);
    parked = await capture(parked);
    const declined = answerResolutionChoice(parked, []);
    expect(declined.stack).toEqual([]);
    expect(declined.playerBattlefield).toHaveLength(5);
    expect(declined.logHistory.some(l => /\[Chain\] PLAYER does not sacrifice a land — the chain ends\./.test(l))).toBe(true);
    let paid = answerResolutionChoice(parked, ['player_l2']);
    expect(names(paid.playerGraveyard)).toEqual(['Forest']);
    req = paid.pendingResolutionChoice;
    expect(req).toMatchObject({ kind: 'cards', who: 'player', min: 1, max: 1, resumeKey: 'chainTarget' });
    expect(names(req.cards).sort()).toEqual(['Grizzly Bears', 'Shivan Dragon', 'Sol Ring']);
    paid = await capture(paid);
    expect(answerResolutionChoice(paid, [])).toBe(paid);
    const copied = answerResolutionChoice(paid, ['ai2_rock']);
    expect(copied.stack).toHaveLength(1);
    expect(top(copied)).toMatchObject({ isCopy: true, controller: 'player', targetCardId: 'ai2_rock' });
    expect(names(copied.ai2Graveyard)).toEqual(['Chain of Vapor']);
    const after = resolveTop(copied);
    expect(names(after.ai2Hand)).toEqual(['Sol Ring']);
    expect(after.stack).toEqual([]);
  });
});

describe("Mizzix's Mastery", () => {
  const mizzix = (side, targetCardId, over = {}) => spellItem(card("Mizzix's Mastery", side), side, { targetCardId, targetGraveyardObjectId: 'gy_div', ...over });
  const table = (side, over = {}) => at(side, {
    [`${side}Graveyard`]: [{ ...divination(side, 'div'), graveyardObjectId: 'gy_div' }, bear(side, 'deadbear')],
    [`${side}Library`]: Array.from({ length: 6 }, (_, i) => land(side, `lib${i}`)),
    ...over
  });

  it.each(SEATS)('%s: the practice seat exiles the target, casts the free copy, and the spell exiles itself', (side) => {
    const s = { ...table(side), stack: [mizzix(side, `${side}_div`)] };
    const done = resolveTop(s);
    // The copy was cast and is on the stack; the original stays exiled.
    expect(done.pendingResolutionCast).toBeFalsy();
    expect(top(done)).toMatchObject({ controller: side });
    expect(top(done).card).toMatchObject({ name: 'Divination', isCopy: true });
    expect(names(done[`${side}Exile`]).sort()).toEqual(['Divination', "Mizzix's Mastery"]);
    expect(names(done[`${side}Graveyard`])).toEqual(['Grizzly Bears']);
    const after = resolveTop(done);
    expect(after[`${side}Hand`]).toHaveLength(2);
    expect(after.stack).toEqual([]);
    expect(names(after[`${side}Exile`]).sort()).toEqual(['Divination', "Mizzix's Mastery"]);
    mirrors(after);
  });

  it('a human gets the cast window and may decline; the copy ceases and the spell is still exiled', () => {
    const s = human({ ...table('player'), stack: [mizzix('player', 'player_div')] }, 'player');
    const parked = resolveTop(s);
    expect(parked.pendingResolutionCast).toMatchObject({ controller: 'player', sourceCardName: "Mizzix's Mastery", cleanup: 'removeCopies' });
    expect(parked.pendingResolutionCast.cardIds).toHaveLength(1);
    const done = finishResolutionCast(parked);
    expect(done.pendingResolutionCast).toBeFalsy();
    expect(done.stack).toEqual([]);
    expect(names(done.playerExile).sort()).toEqual(['Divination', "Mizzix's Mastery"]);
    expect(done.playerHand).toEqual([]);
  });

  it('overloaded, every instant and sorcery in the graveyard is exiled and copied into one window', () => {
    const s = { ...table('ai2', { ai2Graveyard: [{ ...divination('ai2', 'div'), graveyardObjectId: 'gy_div' }, divination('ai2', 'div2'), bear('ai2', 'deadbear')] }),
      stack: [mizzix('ai2', null, { targetGraveyardObjectId: undefined, card: { ...card("Mizzix's Mastery", 'ai2'), isOverloaded: true } })] };
    const done = resolveTop(s);
    expect(names(done.ai2Graveyard)).toEqual(['Grizzly Bears']);
    expect(names(done.ai2Exile).filter(n => n === 'Divination')).toHaveLength(2);
    expect(names(done.ai2Exile)).toContain("Mizzix's Mastery");
    // Both copies were cast by the practice seat.
    expect(done.stack.filter(i => i.card.name === 'Divination' && i.card.isCopy)).toHaveLength(2);
    let after = done;
    while (after.stack.length) after = resolveTop(after);
    expect(after.ai2Hand).toHaveLength(4);
    expect(names(after.ai2Exile).filter(n => n === 'Divination')).toHaveLength(2);
    // Nothing to copy: the spell still exiles itself.
    const empty = resolveTop({ ...table('ai2', { ai2Graveyard: [] }), stack: [mizzix('ai2', null, { targetGraveyardObjectId: undefined, card: { ...card("Mizzix's Mastery", 'ai2'), isOverloaded: true } })] });
    expect(names(empty.ai2Exile)).toEqual(["Mizzix's Mastery"]);
    expect(empty.stack).toEqual([]);
  });
});
