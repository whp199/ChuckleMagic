// EDHREC cluster 514 — Naya Charm: "Choose one — • Naya Charm deals 3 damage
// to target creature. • Return target card from a graveyard to its owner's
// hand. • Tap all creatures target player controls." And Thraben Charm's
// "Exile any number of target players' graveyards." Each mode's targets are
// announced with it (CR 700.2): a card in any graveyard, followed by that
// visit (CR 400.7); any player, the caster too; any number of players, none
// included. Real Scryfall text.
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-naya-514.json';
import { fourSeatState, SEATS, human } from './deckd.fixture';
import { soleModalClause, modalTargetSpecs, compiledSpellEffects, needsVariableTargets } from '../abilities';
import { modalSelectionLegal } from '../modalTargets';
import { resolveScriptedItem } from '../resolution';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';
import { generateDummyActions } from '../../services/dummyAi';

let seq = 0;
const card = (name, owner, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${owner}_ny_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, tapped: false, ...extra });
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionChoice; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const cast = (s, who, c, chosenModes, targetCardIds) => fromView(applyAiAction(viewFor(s, who), swapAction({ type: 'CAST_SPELL', cardId: c.instanceId, chosenModes, targetCardIds }, who, 'ai')).state, who);
const ENGINE = SEATS.filter(s => s !== 'player');
const pool = over => ({ W: 0, U: 0, B: 0, R: 0, G: 0, C: 0, ...over });
const names = cards => (cards || []).map(c => c.name);
const table = (who, spell = 'Naya Charm') => {
  const foe = SEATS.find(s => s !== who), other = SEATS.find(s => s !== who && s !== foe);
  const wurm = card('Craw Wurm', who), giant = card('Hill Giant', foe), bears = card('Grizzly Bears', foe), elves = card('Llanowar Elves', foe, { tapped: true });
  const bolt = card('Lightning Bolt', foe), mine = card('Divination', who), forest = card('Forest', foe), charm = card(spell, who);
  return { foe, other, wurm, giant, bears, elves, bolt, mine, forest, spell: charm, s: { ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }),
    [who + 'Battlefield']: [wurm], [who + 'Hand']: [charm], [who + 'ManaPool']: pool({ R: 1, G: 1, W: 1 }), [who + 'Graveyard']: [mine],
    [foe + 'Battlefield']: [giant, bears, elves, forest], [foe + 'Graveyard']: [bolt], [other + 'Graveyard']: [card('Plains', other)] } };
};

describe('Naya Charm and Thraben Charm (EDHREC cluster 514)', () => {
  it('reads both as served modals: a graveyard card, a player, and any number of players', () => {
    for (const name of ['Naya Charm', 'Thraben Charm']) expect(soleModalClause(card(name, 'ai'))).toMatchObject({ kind: 'modal', confidence: 'parsed', choose: 1 });
    const [damage, back, tap] = modalTargetSpecs(card('Naya Charm', 'ai'));
    expect([damage.zone ?? 'battlefield', back.zone, back.graveyardIdentity, back.beneficialTarget, tap.zone, tap.max]).toEqual(['battlefield', 'graveyard', true, true, 'players', undefined]);
    expect(modalTargetSpecs(card('Thraben Charm', 'ai'))[2]).toMatchObject({ zone: 'players', min: 0, max: 8 });
    // The table's cast session asks Thraben Charm's players; a non-modal "any number of target" still refuses.
    expect(needsVariableTargets(card('Thraben Charm', 'ai'))).toBe(false);
    expect(needsVariableTargets({ ...card('Thraben Charm', 'ai'), rulesText: 'Tap any number of target creatures.' })).toBe(true);
  });

  it.each(ENGINE)("%s: Naya Charm's 3 damage kills the foe's Hill Giant", who => {
    const { s, spell, giant, foe } = table(who);
    const done = drain(cast(s, who, spell, [0], [giant.instanceId]));
    expect([names(done[foe + 'Graveyard']).sort(), names(done[who + 'Graveyard']).sort()]).toEqual([['Hill Giant', 'Lightning Bolt'], ['Divination', 'Naya Charm']]);
  });

  it.each(ENGINE)("%s: the foe's Lightning Bolt goes back to its owner's hand, not the caster's", who => {
    const { s, spell, bolt, foe } = table(who);
    const done = drain(cast(s, who, spell, [1], [bolt.instanceId]));
    expect([names(done[foe + 'Hand']), names(done[foe + 'Graveyard']), names(done[who + 'Hand'])]).toEqual([['Lightning Bolt'], [], []]);
  });

  it.each(ENGINE)("%s: every creature the foe controls is tapped; its land and the caster's Wurm are not", who => {
    const { s, spell, foe } = table(who);
    const done = drain(cast(s, who, spell, [2], [foe]));
    const tapped = seat => done[seat + 'Battlefield'].map(c => [c.name, !!c.tapped]);
    expect([tapped(foe), tapped(who)]).toEqual([[['Hill Giant', true], ['Grizzly Bears', true], ['Llanowar Elves', true], ['Forest', false]], [['Craw Wurm', false]]]);
  });

  it.each(ENGINE)("%s: Thraben Charm exiles the two graveyards chosen, and leaves the third", who => {
    const { s, foe, other } = table(who, 'Thraben Charm');
    const thraben = s[who + 'Hand'][0];
    const done = drain(cast(s, who, thraben, [2], [foe, other]));
    expect([names(done[foe + 'Graveyard']), names(done[other + 'Graveyard']), names(done[who + 'Graveyard']).sort(), names(done[foe + 'Exile'])])
      .toEqual([[], [], ['Divination', 'Thraben Charm'], ['Lightning Bolt']]);
  });

  it.each(ENGINE)("%s: Thraben Charm's damage is twice the caster's creatures: two make 4, enough for the foe's Craw Wurm", who => {
    const { s, foe } = table(who, 'Thraben Charm');
    const thraben = s[who + 'Hand'][0], theirs = card('Craw Wurm', foe);
    const t = { ...s, [who + 'Battlefield']: [...s[who + 'Battlefield'], card('Llanowar Elves', who)], [foe + 'Battlefield']: [theirs] };
    expect(names(drain(cast(t, who, thraben, [0], [theirs.instanceId]))[foe + 'Graveyard'])).toContain('Craw Wurm');
  });

  it('the human may tap their own creatures and return their own card; resolving asks nothing', () => {
    const { s, spell, mine } = table('player');
    expect(modalSelectionLegal(s, spell, 'player', [2], ['player'])).toBe(true);
    const onStack = cast(human(s, 'player'), 'player', spell, [2], ['player']);
    const r = resolveScriptedItem(onStack, onStack.stack.at(-1));
    expect([r.requests, r.state.playerBattlefield.map(c => !!c.tapped)]).toEqual([undefined, [true]]);
    const back = drain(cast(human(s, 'player'), 'player', spell, [1], [mine.instanceId]));
    expect([names(back.playerHand), names(back.playerGraveyard)]).toEqual([['Divination'], ['Naya Charm']]);
  });

  it('the targets: a card in a graveyard (not a permanent), a player (not a creature); Thraben Charm may name no players', () => {
    const { s, spell, bolt, giant, foe } = table('ai');
    expect(modalSelectionLegal(s, spell, 'ai', [1], [bolt.instanceId])).toBe(true);
    expect(modalSelectionLegal(s, spell, 'ai', [1], [giant.instanceId])).toBe(false);
    expect(modalSelectionLegal(s, spell, 'ai', [2], [giant.instanceId])).toBe(false);
    expect(modalSelectionLegal(s, spell, 'ai', [2], [foe])).toBe(true);
    const thraben = card('Thraben Charm', 'ai');
    expect(modalSelectionLegal(s, thraben, 'ai', [2], [])).toBe(true);
    expect(modalSelectionLegal(s, thraben, 'ai', [2], [foe, foe])).toBe(false);
    const none = drain(cast({ ...s, aiHand: [thraben] }, 'ai', thraben, [2], []));
    expect([names(none[foe + 'Graveyard']), names(none.aiGraveyard).sort()]).toEqual([['Lightning Bolt'], ['Divination', 'Thraben Charm']]);
  });

  it('a card that left its graveyard and came back is a new object: the return fizzles (CR 400.7)', () => {
    const { s, spell, bolt, foe } = table('ai');
    const onStack = cast(s, 'ai', spell, [1], [bolt.instanceId]);
    const stamped = onStack[foe + 'Graveyard'][0];
    expect(onStack.stack.at(-1).modeTargets[0].targetGraveyardObjectId).toBe(stamped.graveyardObjectId);
    const revisited = { ...onStack, [foe + 'Graveyard']: [{ ...stamped, graveyardObjectId: undefined }] };
    const done = drain(revisited);
    expect([names(done[foe + 'Hand']), names(done[foe + 'Graveyard']), names(done.aiGraveyard).sort()]).toEqual([[], ['Lightning Bolt'], ['Divination', 'Naya Charm']]);
    expect(done.logHistory.some(l => /Fizzle/.test(l))).toBe(true);
    const exiled = drain({ ...onStack, [foe + 'Graveyard']: [], [foe + 'Exile']: [stamped] });
    expect([names(exiled[foe + 'Hand']), names(exiled[foe + 'Exile'])]).toEqual([[], ['Lightning Bolt']]);
  });

  it('the tap reads the board as it resolves: a creature that arrived since is tapped too', () => {
    const { s, spell, foe } = table('ai');
    const onStack = cast(s, 'ai', spell, [2], [foe]);
    const late = card('Craw Wurm', foe);
    const done = drain({ ...onStack, [foe + 'Battlefield']: [...onStack[foe + 'Battlefield'], late] });
    expect(done[foe + 'Battlefield'].find(c => c.instanceId === late.instanceId).tapped).toBe(true);
  });

  it('the practice seat: the kill first; with none, its own best graveyard card; never the tap; Thraben Charm, spent now, at its opponents', () => {
    const { s, spell, giant, foe } = table('ai');
    const pick = (st, id = spell.instanceId) => (generateDummyActions(st).actions || []).find(a => a.type === 'CAST_SPELL' && a.cardId === id);
    expect(pick(s)).toMatchObject({ chosenModes: [0], targetCardIds: [giant.instanceId] });
    const wurmBack = card('Craw Wurm', 'ai');
    const noKill = { ...s, aiBattlefield: [], [foe + 'Battlefield']: [], aiGraveyard: [card('Divination', 'ai'), wurmBack] };
    expect(pick(noKill)).toMatchObject({ chosenModes: [1], targetCardIds: [wurmBack.instanceId] });
    expect(pick({ ...noKill, aiGraveyard: [] })).toBeUndefined();
    // Removal is held for a response, but not under Teferi, Time Raveler.
    const thraben = card('Thraben Charm', 'ai'), teferi = card('Teferi, Time Raveler', foe, { counters: { loyalty: 4 } });
    const exile = pick({ ...noKill, [foe + 'Battlefield']: [teferi], aiHand: [thraben], aiManaPool: pool({ W: 1, C: 1 }) }, thraben.instanceId);
    expect(exile).toMatchObject({ chosenModes: [2], targetCardIds: SEATS.filter(x => x !== 'ai') });
  });

  it('a lone "Tap all creatures target player controls." outside a modal still refuses; the return alone is the graveyard-return rung\'s', () => {
    expect(compiledSpellEffects({ ...card('Naya Charm', 'ai'), rulesText: 'Tap all creatures target player controls.' })).toEqual([]);
    expect(compiledSpellEffects({ ...card('Naya Charm', 'ai'), rulesText: "Return target card from a graveyard to its owner's hand." })[0].effects)
      .toMatchObject([{ kind: 'graveyardReturn', anyGraveyard: true, destination: 'hand' }]);
  });
});
