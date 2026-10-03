import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-libraries-315.json';
import { fourSeatState, SEATS, human } from './deckd.fixture';
import { compileAbilities, compiledSpellEffects, compiledSpellTargetSpec, triggerTargetSpec, soleSearchSpec } from '../abilities';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';
import { resolveScriptedItem } from '../resolution';
import { applyMutations } from '../mutations';
import { completeLibraryEntry } from '../libraryEntry';

let seq = 0;
const card = (name, owner, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${owner}_lb_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, ...extra });
const act = (s, who, action) => fromView(applyAiAction(viewFor(s, who), swapAction(action, who, 'ai')).state, who);
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionChoice && !n.pendingResolutionCast && !n.pendingZoneTarget; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const pool = over => ({ W: 0, U: 0, B: 0, R: 0, G: 0, C: 0, ...over });
const board = (who, over = {}) => ({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }),
  ...Object.fromEntries(SEATS.map(s => [s + 'Library', Array.from({ length: 6 }, () => card('Island', s))])), ...over });
const ENGINE = SEATS.filter(s => s !== 'player');
const foeOf = who => SEATS.find(s => s !== who && s !== 'player') || 'player';
const has = (zone, c) => (zone || []).some(x => x.instanceId === c.instanceId);

describe('the reads (EDHREC cluster 315)', () => {
  it('reads the searches of and by other players, and their targets', () => {
    const spec = name => soleSearchSpec(compiledSpellEffects(card(name, 'ai')));
    expect(spec('Bribery')).toMatchObject({ library: 'targetOpponent', destination: 'battlefield', filter: { types: ['creature'] } });
    expect(spec('Inevitable Betrayal')).toMatchObject({ library: 'targetOpponent', destination: 'battlefield' });
    expect(spec("Praetor's Grasp")).toMatchObject({ library: 'targetOpponent', destination: 'exile', faceDown: true, exilePlay: true, filter: { any: true } });
    expect(compiledSpellTargetSpec(card('Bribery', 'ai'))).toMatchObject({ zone: 'players', opponentOnly: true });
    expect(compileAbilities(card('Hoarding Broodlord', 'ai')).find(a => a.kind === 'triggered').effects).toMatchObject([{ kind: 'search', destination: 'exile', faceDown: true, exilePlay: true }]);
    const fertilid = compileAbilities(card('Fertilid', 'ai')).find(a => a.kind === 'activated');
    expect(fertilid.effects).toMatchObject([{ kind: 'search', who: 'targetPlayer', destination: 'battlefield', tapped: true, filter: { types: ['land'], basicOnly: true } }]);
    expect(triggerTargetSpec(fertilid)).toMatchObject({ zone: 'players', beneficialTarget: true });
    expect(compileAbilities(card('Varragoth, Bloodsky Sire', 'ai')).find(a => a.keyword === 'boast').effects).toMatchObject([{ kind: 'search', who: 'targetPlayer', destination: 'top' }]);
  });
});

describe('searches of and by other players (EDHREC cluster 315)', () => {
  it.each(ENGINE)("%s: Bribery puts the target opponent's best creature onto the battlefield under its caster's control", who => {
    const foe = foeOf(who), bribery = card('Bribery', who), dragon = card('Shivan Dragon', foe), bears = card('Grizzly Bears', foe);
    const s0 = board(who, { [who + 'Hand']: [bribery], [who + 'ManaPool']: pool({ U: 2, C: 3 }), [foe + 'Library']: [bears, card('Island', foe), dragon] });
    const s = drain(act(s0, who, { type: 'CAST_SPELL', cardId: bribery.instanceId, targetCardId: foe }));
    const stolen = s[who + 'Battlefield'].find(c => c.instanceId === dragon.instanceId);
    expect(stolen?.owner).toBe(foe);
    expect(s[foe + 'Library']).toHaveLength(2);
    expect(s[who + 'Library']).toHaveLength(6);
  });

  it.each(ENGINE)("%s: Praetor's Grasp exiles the target opponent's card face down, and its caster may play it", who => {
    const foe = foeOf(who), grasp = card("Praetor's Grasp", who), dragon = card('Shivan Dragon', foe);
    const s0 = board(who, { [who + 'Hand']: [grasp], [who + 'ManaPool']: pool({ B: 2, C: 1 }), [foe + 'Library']: [card('Island', foe), dragon] });
    const s = drain(act(s0, who, { type: 'CAST_SPELL', cardId: grasp.instanceId, targetCardId: foe }));
    const exiled = s[foe + 'Exile'].find(c => c.instanceId === dragon.instanceId);
    expect(exiled).toMatchObject({ faceDown: true, hiddenBy: who, castPermission: { by: who, includeLands: true } });
    expect(s.logHistory.some(l => /Shivan Dragon/.test(l))).toBe(false);
    const cast = drain(act({ ...s, [who + 'ManaPool']: pool({ R: 2, C: 4 }) }, who, { type: 'CAST_SPELL', cardId: dragon.instanceId }));
    expect(cast[who + 'Battlefield'].find(c => c.instanceId === dragon.instanceId)?.owner).toBe(foe);
  });

  it.each(ENGINE)("%s: Hoarding Broodlord exiles a card of its controller's face down, playable while it stays exiled", who => {
    const broodlord = card('Hoarding Broodlord', who), dragon = card('Shivan Dragon', who);
    const s0 = board(who, { [who + 'Hand']: [broodlord], [who + 'Library']: [card('Island', who), dragon] });
    const s = drain(applyMutations(s0, [{ type: 'MOVE_CARD', cardId: broodlord.instanceId, to: 'battlefield', controller: who }], who, { forceStackTriggers: true }));
    expect(s[who + 'Exile'].find(c => c.instanceId === dragon.instanceId)).toMatchObject({ faceDown: true, castPermission: { by: who } });
    expect(s.logHistory.some(l => /Shivan Dragon/.test(l))).toBe(false);
  });

  it.each(ENGINE)("%s: Fertilid's target player — its controller — finds a basic land, tapped; Varragoth's boast puts a card on top", who => {
    const fertilid = card('Fertilid', who, { counters: { '+1/+1': 2 } }), forest = card('Forest', who);
    const ability = compileAbilities(fertilid).find(a => a.kind === 'activated');
    const s = drain(act(board(who, { [who + 'Battlefield']: [fertilid], [who + 'ManaPool']: pool({ G: 1, C: 1 }), [who + 'Library']: [card('Shivan Dragon', who), forest] }), who,
      { type: 'ACTIVATE_ABILITY', cardId: fertilid.instanceId, abilityId: ability.id, targetCardId: who }));
    expect(s[who + 'Battlefield'].find(c => c.instanceId === forest.instanceId)?.tapped).toBe(true);
    expect(s[who + 'Battlefield'].find(c => c.instanceId === fertilid.instanceId).counters['+1/+1']).toBe(1);
    const varragoth = card('Varragoth, Bloodsky Sire', who, { attacksThisTurn: 1 }), dragon = card('Shivan Dragon', who);
    const boast = compileAbilities(varragoth).find(a => a.keyword === 'boast');
    const t = drain(act(board(who, { [who + 'Battlefield']: [varragoth], [who + 'ManaPool']: pool({ B: 1, C: 1 }), [who + 'Library']: [card('Island', who), card('Island', who), dragon] }), who,
      { type: 'ACTIVATE_ABILITY', cardId: varragoth.instanceId, abilityId: boast.id, targetCardId: who }));
    expect(t[who + 'Library'][0].instanceId).toBe(dragon.instanceId);
  });

  it.each(ENGINE)("%s: a target opponent who can no longer be targeted fizzles Bribery", who => {
    const foe = foeOf(who), bribery = card('Bribery', who), dragon = card('Shivan Dragon', foe);
    const s0 = board(who, { [who + 'Hand']: [bribery], [who + 'ManaPool']: pool({ U: 2, C: 3 }), [foe + 'Library']: [dragon] });
    const cast = act(s0, who, { type: 'CAST_SPELL', cardId: bribery.instanceId, targetCardId: foe });
    const s = drain({ ...cast, [foe + 'Battlefield']: [card('Leyline of Sanctity', foe)] });
    expect(has(s[foe + 'Library'], dragon)).toBe(true);
    expect(s.logHistory.some(l => /\[Fizzle\]/.test(l))).toBe(true);
  });
});

describe('the human decides (EDHREC cluster 315)', () => {
  it("searches the target opponent's library for Bribery, and the find enters under the human's control", () => {
    const bribery = card('Bribery', 'player'), dragon = card('Shivan Dragon', 'ai');
    const s0 = human(board('player', { playerHand: [bribery], playerManaPool: pool({ U: 2, C: 3 }), aiLibrary: [card('Island', 'ai'), dragon] }), 'player');
    const cast = act(s0, 'player', { type: 'CAST_SPELL', cardId: bribery.instanceId, targetCardId: 'ai' });
    const r = resolveScriptedItem(cast, cast.stack.at(-1));
    const request = r.requests?.[0];
    expect(request).toMatchObject({ type: 'search', libraryOwner: 'ai', slotConfig: [{ id: 'battlefield' }] });
    const item = cast.stack.at(-1);
    const done = completeLibraryEntry(cast, { controller: 'player', assignments: { battlefield: [dragon] }, newLibrary: cast.aiLibrary.filter(c => c.instanceId !== dragon.instanceId),
      request: { card: item.card, newStack: cast.stack.filter(i => i.instanceId !== item.instanceId), libraryOwner: 'ai', slotConfig: request.slotConfig, spellController: 'player' } });
    expect(done.playerBattlefield.find(c => c.instanceId === dragon.instanceId)?.owner).toBe('ai');
    expect(done.aiLibrary.some(c => c.instanceId === dragon.instanceId)).toBe(false);
  });

  it("is asked Praetor's Grasp's search with the face-down exile and the play permission", () => {
    const grasp = card("Praetor's Grasp", 'player'), dragon = card('Shivan Dragon', 'ai');
    const s0 = human(board('player', { playerHand: [grasp], playerManaPool: pool({ B: 2, C: 1 }), aiLibrary: [dragon] }), 'player');
    const cast = act(s0, 'player', { type: 'CAST_SPELL', cardId: grasp.instanceId, targetCardId: 'ai' });
    const request = resolveScriptedItem(cast, cast.stack.at(-1)).requests?.[0];
    expect(request).toMatchObject({ libraryOwner: 'ai', faceDownExile: true, grantPermission: { by: 'player', includeLands: true }, slotConfig: [{ id: 'exile' }] });
    const item = cast.stack.at(-1);
    const done = completeLibraryEntry(cast, { controller: 'player', assignments: { exile: [dragon] }, newLibrary: [],
      request: { card: item.card, newStack: cast.stack.filter(i => i.instanceId !== item.instanceId), libraryOwner: 'ai', faceDownExile: true, hideawayOf: request.hideawayOf,
        grantPermission: request.grantPermission, slotConfig: request.slotConfig, spellController: 'player', sourceCardName: "Praetor's Grasp" } });
    expect(done.aiExile.find(c => c.instanceId === dragon.instanceId)).toMatchObject({ faceDown: true, hiddenBy: 'player', castPermission: { by: 'player' } });
    expect(done.logHistory.some(l => /Shivan Dragon/.test(l))).toBe(false);
  });
});
