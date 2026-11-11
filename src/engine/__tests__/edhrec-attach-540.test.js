// EDHREC cluster 540 — Auras and Equipment that move. Each card moves,
// fetches or re-attaches an Aura or Equipment outside the cast-or-equip
// path. An Equipment is attached only to a creature and never to itself; an
// Aura moved by an effect does not target but must be able to enchant where
// it goes; an attach that would be illegal does not happen (CR 301.5, 303.4,
// 701.3). Real Scryfall text.
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-attach-540.json';
import { fourSeatState, SEATS, human } from './deckd.fixture';
import { compileAbilities, decisionServedTrigger, decisionServedActivated, describeCost, manaCostOf, soleAttachMoveSpell, compiledSpellEffects } from '../abilities';
import { validateCosts } from '../abilityCosts';
import { applyAiAction } from '../aiExecutor';
import { attachMoveShape } from '../attachMoves';
import { faceForCast } from '../castFaces';
import { emitEvent } from '../events';
import { findCastShape } from '../freeCastShape';
import { viewFor, fromView, swapAction } from '../mirror';
import { clearCleanupEffects } from '../../services/gameEngine';
import { hasKeywordWithStatics, parseManaCost } from '../../services/rules';
import { applyMutations, enterBattlefield, beginPhaseTriggers } from '../mutations';
import { answerResolutionChoice } from '../resolutionChoices';
import { resolveScriptedItem, resolveAutomaticCastChoice } from '../resolution';
import { finishResolutionCast } from '../resolutionCast';
import { resolutionCastCandidates } from '../resolutionCastPermission';
import { computeStatics, effectiveStats, effectiveCost, activationDiscountClauseOf, spellCostClauseOf, equipCostReadsTarget, staticClauseServed } from '../statics';
import { chooseZoneTriggerTarget, announcedTriggerSpec, zoneTargetCandidates } from '../zoneTargets';

let seq = 0;
const card = (name, owner, extra = {}) => {
  const base = fixture.cards.find(c => c.name === name || c.name.startsWith(name + ' //')); expect(base, name).toBeTruthy();
  return { ...base, instanceId: `${owner}_at_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, tapped: false, ...extra };
};
const ctx = { forceStackTriggers: true };
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionChoice && !n.pendingResolutionCast && !n.pendingZoneTarget; i++) { const r = resolveScriptedItem(n, n.stack.at(-1), ctx); if (!r.state) break; n = r.state; } return n; };
const ENGINE = SEATS.filter(s => s !== 'player');
const foesOf = who => SEATS.filter(s => s !== who);
const names = cards => (cards || []).map(c => c.name);
const lines = s => (s.logHistory || []).join('\n');
const fallback = s => s.logHistory.some(l => /\[Enactor\]|\[Validator\]|Could not resolve/.test(l));
const table = (who, over = {}) => ({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }), ...over });
const humanSeats = human(fourSeatState(), 'player').seats;
const live = (s, c) => SEATS.flatMap(seat => s[seat + 'Battlefield'] || []).find(x => x.instanceId === c.instanceId);
const on = (piece, host) => ({ attachedTo: host.instanceId, attachedToName: host.name });
// What is attached to `host`, by name, in battlefield order.
const worn = (s, host) => names(SEATS.flatMap(seat => s[seat + 'Battlefield'] || []).filter(c => c.attachedTo === host.instanceId));
const stats = (s, c) => { const { power, toughness } = effectiveStats(s, live(s, c)); return [power, toughness]; };
const item = s => s.stack.find(i => i.instanceId === s.pendingZoneTarget?.stackItemId);
const pool = over => ({ W: 0, U: 0, B: 0, R: 0, G: 0, C: 0, ...over });
const act = (s, who, action) => fromView(applyAiAction(viewFor(s, who), swapAction(action, who, 'ai'), ctx).state, who);
// `who` activates the ability of `source` that `pick` finds, at `targets`.
const activate = (s, who, source, pick, targets = []) => act(s, who, { type: 'ACTIVATE_ABILITY', cardId: source.instanceId, abilityId: compileAbilities(source).find(pick).id,
  ...(targets.length ? { targetCardId: targets[0], targetCardIds: targets } : {}) });
const deck = (who, list) => list.map(n => card(n, who));
const lost = s => SEATS.map(seat => 40 - s[seat + 'Life']);
// The beginning of combat on `who`'s turn: the step's triggers on the stack, their targets announced.
const combat = (who, over = {}) => beginPhaseTriggers({ ...table(who, over), currentPhase: 'beginCombat', phaseTriggersFiredFor: null }, ctx);
// `attacker` attacks `foe`: its attack triggers on the stack.
const attacks = (s, who, attacker, foe) => emitEvent(s, { type: 'attack', controller: who, subject: attacker, payload: { defender: foe } }, ctx).state;
const has = (s, c, keyword) => hasKeywordWithStatics(live(s, c), keyword, computeStatics(s));

describe('Mantle of the Ancients (EDHREC cluster 540)', () => {
  // The Mantle enters attached to `host`; its trigger is on the stack, its targets announced.
  const enters = (who, host, over = {}) => { const mantle = card('Mantle of the Ancients', who, on(null, host));
    return { mantle, s: enterBattlefield(table(who, { [who + 'Battlefield']: [host], ...over }), mantle, who, ctx,
      { auraAttachment: { kind: 'permanent', cardId: host.instanceId, enteredAt: host.enteredAt } }) }; };

  it('reads the entry trigger as the graveyard session over its controller’s Aura and Equipment cards, each returned attached to the enchanted creature', () => {
    const ab = compileAbilities(card('Mantle of the Ancients', 'ai')).find(a => a.kind === 'triggered');
    expect(ab).toMatchObject({ trigger: 'When this Aura enters', confidence: 'parsed' });
    expect(ab.effects).toMatchObject([{ kind: 'fixedTargets', zone: 'graveyard', action: 'reanimate', types: ['aura', 'equipment'], min: 0, max: Number.MAX_SAFE_INTEGER, ownGraveyard: true, attachToHost: true }]);
  });

  it.each(ENGINE)('%s: returns its Bonesplitter and Rancor attached to the enchanted Bears, and leaves the Pacifism and the creature card behind', who => {
    const bears = card('Grizzly Bears', who);
    const { s } = enters(who, bears, { [who + 'Graveyard']: [card('Bonesplitter', who), card('Pacifism', who), card('Rancor', who), card('Hill Giant', who)],
      [foesOf(who)[0] + 'Graveyard']: [card('Loxodon Warhammer', foesOf(who)[0])] });
    const done = drain(s);
    expect(worn(done, bears).sort()).toEqual(['Bonesplitter', 'Mantle of the Ancients', 'Rancor']);
    expect([names(done[who + 'Graveyard']), names(done[foesOf(who)[0] + 'Graveyard'])]).toEqual([['Pacifism', 'Hill Giant'], ['Loxodon Warhammer']]);
    // 2/2, +1/+1 for each of the three attached, +2/+0 twice.
    expect(stats(done, bears)).toEqual([9, 5]);
    expect(lines(done)).toMatch(/"Mantle of the Ancients": .+ returns "Bonesplitter", "Rancor" to the battlefield attached to "Grizzly Bears"\./);
    expect(fallback(done)).toBe(false);
  });

  it('the human is asked which of their own Aura and Equipment cards to target, any number of them', () => {
    const bears = card('Grizzly Bears', 'player');
    const { s } = enters('player', bears, { seats: humanSeats, playerGraveyard: [card('Bonesplitter', 'player'), card('Pacifism', 'player'), card('Rancor', 'player'), card('Hill Giant', 'player')],
      aiGraveyard: [card('Loxodon Warhammer', 'ai')] });
    expect(s.pendingZoneTarget).toMatchObject({ controller: 'player', sourceCardName: 'Mantle of the Ancients' });
    const spec = announcedTriggerSpec(item(s));
    expect([spec.min, spec.max, spec.hint]).toEqual([0, Number.MAX_SAFE_INTEGER, 'Aura and/or Equipment cards in your graveyard']);
    expect(names(zoneTargetCandidates(s, spec, 'player'))).toEqual(['Bonesplitter', 'Pacifism', 'Rancor']);
    const ids = s.playerGraveyard.filter(c => ['Pacifism', 'Bonesplitter'].includes(c.name)).map(c => c.instanceId);
    const done = drain(chooseZoneTriggerTarget(s, ids));
    expect([worn(done, bears).sort(), names(done.playerGraveyard)]).toEqual([['Bonesplitter', 'Mantle of the Ancients', 'Pacifism'], ['Rancor', 'Hill Giant']]);
    // No target at all is a legal announcement: nothing returns.
    const none = drain(chooseZoneTriggerTarget(s, []));
    expect([worn(none, bears), names(none.playerGraveyard).length, none.stack]).toEqual([['Mantle of the Ancients'], 4, []]);
    expect(fallback(done)).toBe(false);
  });

  it('an Aura that cannot enchant the creature stays in the graveyard; an Equipment it cannot wear enters unattached', () => {
    const chosen = card('Tel-Jilad Chosen', 'player');
    const { s } = enters('player', chosen, { seats: humanSeats, playerGraveyard: [card('Bonesplitter', 'player'), card('Wild Growth', 'player'), card('Rancor', 'player')] });
    const done = drain(chooseZoneTriggerTarget(s, s.playerGraveyard.map(c => c.instanceId)));
    expect([worn(done, chosen).sort(), names(done.playerGraveyard)]).toEqual([['Mantle of the Ancients', 'Rancor'], ['Wild Growth']]);
    expect(live(done, done.playerBattlefield.find(c => c.name === 'Bonesplitter')).attachedTo).toBeFalsy();
    expect(lines(done)).toMatch(/"Bonesplitter" can't be attached to "Tel-Jilad Chosen"\./);
  });

  it('a Mantle that left first still names the creature it enchanted; with that creature gone, Equipment enters unattached and Auras stay', () => {
    const bears = card('Grizzly Bears', 'ai');
    const { mantle, s } = enters('ai', bears, { aiGraveyard: [card('Bonesplitter', 'ai'), card('Rancor', 'ai')] });
    const left = drain(applyMutations(s, [{ type: 'MOVE_CARD', cardId: mantle.instanceId, to: 'exile' }], 'ai2', ctx));
    expect([worn(left, bears).sort(), names(left.aiGraveyard)]).toEqual([['Bonesplitter', 'Rancor'], []]);
    const gone = drain(applyMutations(s, [{ type: 'MOVE_CARD', cardId: bears.instanceId, to: 'exile' }], 'ai2', ctx));
    expect([names(gone.aiBattlefield), names(gone.aiGraveyard).sort()]).toEqual([['Bonesplitter'], ['Mantle of the Ancients', 'Rancor']]);
    expect(lines(gone)).toMatch(/"Rancor" has no creature to enchant and stays in the graveyard\./);
  });

  it('a targeted card that left the graveyard is not returned; the others still are', () => {
    const bears = card('Grizzly Bears', 'ai3');
    const { s } = enters('ai3', bears, { ai3Graveyard: [card('Bonesplitter', 'ai3'), card('Rancor', 'ai3')] });
    const splitter = s.ai3Graveyard[0];
    const done = drain(applyMutations(s, [{ type: 'MOVE_CARD', cardId: splitter.instanceId, to: 'exile' }], 'ai', ctx));
    expect([worn(done, bears).sort(), names(done.ai3Exile)]).toEqual([['Mantle of the Ancients', 'Rancor'], ['Bonesplitter']]);
    expect(computeStatics(done)).toBeTruthy();
  });
});

describe('Ardenn, Intrepid Archaeologist (EDHREC cluster 540)', () => {
  const ardenn = who => card('Ardenn, Intrepid Archaeologist', who);

  it('reads the combat trigger as one attach instruction: any number of Auras and Equipment onto a target permanent or player', () => {
    const ab = compileAbilities(ardenn('ai'))[0];
    expect(ab).toMatchObject({ kind: 'triggered', trigger: 'At the beginning of combat on your turn', confidence: 'parsed' });
    expect(ab.effects).toMatchObject([{ kind: 'attachMove', move: 'anyToTarget', optional: true }]);
    expect(attachMoveShape(ab)).toBeTruthy();
    expect(decisionServedTrigger(ab)).toBe(true);
  });

  it.each(ENGINE)('%s: moves its Equipment and its Rancor onto its creature of the greatest power, and leaves its Pacifism on the opponent’s creature', who => {
    const [foe] = foesOf(who), a = ardenn(who), bears = card('Grizzly Bears', who), wurm = card('Craw Wurm', who), giant = card('Hill Giant', foe);
    const s = combat(who, { [who + 'Battlefield']: [a, bears, wurm, card('Bonesplitter', who), card('Loxodon Warhammer', who),
      card('Rancor', who, on(null, bears)), card('Pacifism', who, on(null, giant))], [foe + 'Battlefield']: [giant] });
    expect(s.stack.at(-1)).toMatchObject({ targetCardId: wurm.instanceId, targetEnteredAt: wurm.enteredAt });
    const done = drain(s);
    expect([worn(done, wurm).sort(), worn(done, bears), worn(done, giant)]).toEqual([['Bonesplitter', 'Loxodon Warhammer', 'Rancor'], [], ['Pacifism']]);
    // 6/4, +2/+0, +3/+0, +2/+0.
    expect(stats(done, wurm)).toEqual([13, 4]);
    expect(lines(done)).toMatch(/"Ardenn, Intrepid Archaeologist": .+ attaches "Bonesplitter", "Loxodon Warhammer", "Rancor" to "Craw Wurm"\./);
    expect(fallback(done)).toBe(false);
  });

  it.each(ENGINE)('%s: its commander is its wearer whatever its power; nothing moves on another player’s turn', who => {
    const [foe] = foesOf(who), hound = card('Isamaru, Hound of Konda', who, { isCommander: true }), wurm = card('Craw Wurm', who);
    const field = { [who + 'Battlefield']: [ardenn(who), wurm, hound, card('Bonesplitter', who)] };
    const done = drain(combat(who, field));
    expect([worn(done, hound), worn(done, wurm)]).toEqual([['Bonesplitter'], []]);
    const theirs = combat(foe, field);
    expect(theirs.stack).toEqual([]);
  });

  it('the human names any permanent or player, then chooses which of their Auras and Equipment to move there', () => {
    const a = ardenn('player'), bears = card('Grizzly Bears', 'player'), giant = card('Hill Giant', 'ai'), splitter = card('Bonesplitter', 'player');
    const rancor = card('Rancor', 'player', on(null, bears)), curse = card('Curse of the Pierced Heart', 'player', { attachedToPlayer: 'ai', attachedToName: 'AI' });
    const s = combat('player', { seats: humanSeats, playerBattlefield: [a, bears, splitter, rancor, curse, card('Forest', 'player')], aiBattlefield: [giant] });
    expect(s.pendingZoneTarget).toMatchObject({ controller: 'player', sourceCardName: 'Ardenn, Intrepid Archaeologist' });
    const spec = announcedTriggerSpec(item(s));
    expect(spec.hint).toBe('permanent or player');
    expect(names(zoneTargetCandidates(s, spec, 'player'))).toEqual(['PLAYER', 'AI', 'AI2', 'AI3', 'Ardenn, Intrepid Archaeologist', 'Grizzly Bears', 'Bonesplitter', 'Rancor', 'Curse of the Pierced Heart', 'Forest', 'Hill Giant']);
    // Onto an opponent's creature: the Equipment and the Aura are offered, the Curse (enchant player) is not.
    const aimed = drain(chooseZoneTriggerTarget(s, giant.instanceId));
    expect(aimed.pendingResolutionChoice).toMatchObject({ kind: 'cards', who: 'player', min: 0, max: 2, sourceCardName: 'Ardenn, Intrepid Archaeologist',
      prompt: '"Ardenn, Intrepid Archaeologist": choose any number of your Auras and Equipment to attach to Hill Giant.' });
    expect(names(aimed.pendingResolutionChoice.cards)).toEqual(['Bonesplitter', 'Rancor']);
    const moved = answerResolutionChoice(aimed, [splitter.instanceId, rancor.instanceId], ctx);
    expect([worn(moved, giant).sort(), worn(moved, bears), moved.stack, live(moved, splitter).owner]).toEqual([['Bonesplitter', 'Rancor'], [], [], 'player']);
    expect(names(moved.playerBattlefield)).toContain('Bonesplitter');
    // None chosen: nothing moves.
    const kept = answerResolutionChoice(aimed, [], ctx);
    expect([worn(kept, giant), worn(kept, bears), kept.stack]).toEqual([[], ['Rancor'], []]);
    expect(lines(kept)).toMatch(/"Ardenn, Intrepid Archaeologist": PLAYER attaches nothing\./);
    // Onto a player: only the Aura that enchants players, and not the player it is already on.
    const other = drain(chooseZoneTriggerTarget(s, 'ai2'));
    expect(names(other.pendingResolutionChoice.cards)).toEqual(['Curse of the Pierced Heart']);
    const cursed = answerResolutionChoice(other, [curse.instanceId], ctx);
    expect(live(cursed, curse)).toMatchObject({ attachedToPlayer: 'ai2' });
    const same = drain(chooseZoneTriggerTarget(s, 'ai'));
    expect([same.pendingResolutionChoice ?? null, same.stack]).toEqual([null, []]);
    expect(lines(same)).toMatch(/has nothing to attach to AI\./);
    // Onto a land: nothing it controls can be attached there.
    const land = drain(chooseZoneTriggerTarget(s, s.playerBattlefield.find(c => c.name === 'Forest').instanceId));
    expect([land.pendingResolutionChoice ?? null, land.stack]).toEqual([null, []]);
    expect(fallback(moved)).toBe(false);
  });

  it('a target that left makes the ability do nothing; no Equipment goes onto a noncreature, itself least of all', () => {
    const a = ardenn('player'), bears = card('Grizzly Bears', 'player'), splitter = card('Bonesplitter', 'player'), hammer = card('Loxodon Warhammer', 'player');
    const s = chooseZoneTriggerTarget(combat('player', { seats: humanSeats, playerBattlefield: [a, bears, splitter, hammer] }), bears.instanceId);
    const gone = drain(applyMutations(s, [{ type: 'MOVE_CARD', cardId: bears.instanceId, to: 'exile' }], 'ai', ctx));
    expect([gone.pendingResolutionChoice ?? null, gone.stack, worn(gone, bears)]).toEqual([null, [], []]);
    expect(lines(gone)).toMatch(/\[Fizzle\] "Ardenn, Intrepid Archaeologist" has no legal target\./);
    const self = drain(chooseZoneTriggerTarget(combat('player', { seats: humanSeats, playerBattlefield: [a, bears, splitter, hammer] }), splitter.instanceId));
    // The Bonesplitter is no creature: no Equipment can be attached to it, itself least of all.
    expect([self.pendingResolutionChoice ?? null, self.stack]).toEqual([null, []]);
  });
});

describe('Sunforger (EDHREC cluster 540)', () => {
  const search = a => a.kind === 'activated' && a.keyword !== 'equip';
  const LIBRARY = ['Island', 'Lightning Bolt', 'Counterspell', 'Lightning Helix', 'Craw Wurm', 'Boros Charm'];
  // Sunforger on `who`'s Bears, {R}{W} floating, the library as given.
  const armed = (who, library = LIBRARY, over = {}) => { const bears = card('Grizzly Bears', who), forger = card('Sunforger', who, on(null, bears));
    return { bears, forger, s: table(who, { [who + 'Battlefield']: [bears, forger], [who + 'Library']: deck(who, library), [who + 'ManaPool']: pool({ R: 1, W: 1 }), ...over }) }; };

  it('reads the ability: {R}{W} and an unattach as its cost, the search and free cast as one rung-only effect', () => {
    const ab = compileAbilities(card('Sunforger', 'ai')).find(search);
    expect(ab.costs.map(c => c.kind)).toEqual(['mana', 'unattach']);
    expect(describeCost(ab)).toMatch(/Unattach this/);
    expect(ab.effects).toMatchObject([{ kind: 'findCastFree', find: 'search', colors: ['red', 'white'], types: ['instant'], maxManaValue: 4 }]);
    expect([findCastShape(ab)?.find, decisionServedActivated(ab), ab.confidence]).toEqual(['search', true, 'parsed']);
    // The same effect on a trigger is no shape of the free-cast family.
    expect(findCastShape({ ...ab, kind: 'triggered' })).toBeNull();
  });

  it.each(ENGINE)('%s: unattaches Sunforger, casts its Lightning Bolt from the library for free and shuffles the rest back', who => {
    const ORDER = ['Island', 'Forest', 'Mountain', 'Plains', 'Craw Wurm', 'Hill Giant', 'Grizzly Bears'];
    const { bears, forger, s } = armed(who, ['Island', 'Lightning Bolt', 'Counterspell', 'Craw Wurm'], Object.fromEntries(foesOf(who).map(seat => [seat + 'Library', deck(seat, ORDER)])));
    expect(stats(s, bears)).toEqual([6, 2]);
    const paid = activate(s, who, forger, search);
    expect([live(paid, forger).attachedTo ?? null, paid[who + 'ManaPool'].R + paid[who + 'ManaPool'].W, paid.stack.length, stats(paid, bears)]).toEqual([null, 0, 1, [2, 2]]);
    expect(lines(paid)).toMatch(/\[Cost\] .+ unattaches "Sunforger" from "Grizzly Bears"\./);
    const done = drain(paid);
    expect([names(done[who + 'Graveyard']), names(done[who + 'Library']).sort(), names(done[who + 'Exile']), done.pendingResolutionCast ?? null, done.stack])
      .toEqual([['Lightning Bolt'], ['Counterspell', 'Craw Wurm', 'Island'], [], null, []]);
    expect(done[who + 'Library'].some(c => c.castPermission || c.faceDown || c.hideawayOf)).toBe(false);
    // Only the searcher's library is shuffled: every other one keeps its order.
    expect(foesOf(who).map(seat => names(done[seat + 'Library']))).toEqual(foesOf(who).map(() => ORDER));
    // The Bolt's 3 damage, at an opponent.
    expect([done[who + 'Life'], lost(done).reduce((n, x) => n + x, 0)]).toEqual([40, 3]);
    expect(lines(done)).toMatch(/\[Search\] "Sunforger": .+ searches their library, casts a card from it and shuffles\./);
    expect(fallback(done)).toBe(false);
  });

  it.each(ENGINE)('%s: a library with no red or white instant of mana value 4 or less is searched, nothing is cast, and it is shuffled', who => {
    const { forger, s } = armed(who, ['Island', 'Counterspell', 'Craw Wurm']);
    const done = drain(activate(s, who, forger, search));
    expect([names(done[who + 'Library']).sort(), names(done[who + 'Graveyard']), names(done[who + 'Exile']), done.stack]).toEqual([['Counterspell', 'Craw Wurm', 'Island'], [], [], []]);
    expect(lines(done)).toMatch(/\[Search\] "Sunforger": .+ searches their library, casts no card and shuffles\./);
  });

  it('the human is offered the red and white instants the search finds, casts one, and the others go back before the shuffle', () => {
    const { forger, s } = armed('player', LIBRARY, { seats: humanSeats, aiBattlefield: [card('Hill Giant', 'ai')] });
    const window = drain(activate(s, 'player', forger, search));
    expect(window.pendingResolutionCast).toMatchObject({ controller: 'player', sourceCardName: 'Sunforger', backTo: { zone: 'top', seat: 'player' }, shuffleBack: true });
    expect(names(resolutionCastCandidates(window))).toEqual(['Lightning Helix', 'Boros Charm', 'Lightning Bolt']);
    // They wait face down, seen by their searcher only, and the library holds the rest.
    expect(window.playerExile.every(c => c.faceDown && c.hiddenBy === 'player' && c.castPermission.castFrom === 'library')).toBe(true);
    expect(names(window.playerLibrary)).toEqual(['Island', 'Counterspell', 'Craw Wurm']);
    const bolt = window.playerExile.find(c => c.name === 'Lightning Bolt');
    const cast = drain(act(window, 'player', { type: 'CAST_SPELL', cardId: bolt.instanceId, targetCardId: 'ai' }));
    expect([names(cast.playerGraveyard), names(cast.playerLibrary).sort(), names(cast.playerExile), cast.aiLife, cast.pendingResolutionCast ?? null])
      .toEqual([['Lightning Bolt'], ['Boros Charm', 'Counterspell', 'Craw Wurm', 'Island', 'Lightning Helix'], [], 37, null]);
    // The seat's own policy casts the first it can.
    expect(names(drain(resolveAutomaticCastChoice(window, ctx)).playerGraveyard)).toEqual(['Lightning Helix']);
    // Declined: every card is back in the library, shuffled, and Sunforger stays unattached.
    const kept = drain(finishResolutionCast(window, null, ctx));
    expect([names(kept.playerLibrary).sort(), names(kept.playerExile), names(kept.playerGraveyard), kept.stack, live(kept, forger).attachedTo ?? null])
      .toEqual([[...LIBRARY].sort(), [], [], [], null]);
    expect(kept.playerLibrary.some(c => c.castPermission || c.faceDown || c.hideawayOf || c.hiddenBy)).toBe(false);
    expect(fallback(cast)).toBe(false);
  });

  it('an unattached Sunforger cannot pay the cost', () => {
    const forger = card('Sunforger', 'ai'), s = table('ai', { aiBattlefield: [forger, card('Grizzly Bears', 'ai')], aiManaPool: pool({ R: 1, W: 1 }), aiLibrary: deck('ai', LIBRARY) });
    expect(validateCosts(compileAbilities(forger).find(search), forger, s, 'ai')).toMatchObject({ ok: false, reason: '"Sunforger" is not attached to a creature.' });
    const refused = activate(s, 'ai', forger, search);
    expect([refused.stack, refused.aiManaPool.R]).toEqual([[], 1]);
  });
});

describe('Akiri, Fearless Voyager (EDHREC cluster 540)', () => {
  const unattach = a => a.kind === 'activated';
  // Akiri, a Bonesplitter on the Bears and a Warhammer on the Wurm, {W} floating.
  const board = (who, over = {}) => { const akiri = card('Akiri, Fearless Voyager', who), bears = card('Grizzly Bears', who), wurm = card('Craw Wurm', who);
    const splitter = card('Bonesplitter', who, on(null, bears)), hammer = card('Loxodon Warhammer', who, on(null, wurm));
    return { akiri, bears, wurm, splitter, hammer, s: table(who, { [who + 'Battlefield']: [akiri, bears, wurm, splitter, hammer], [who + 'ManaPool']: pool({ W: 1 }), ...over }) }; };

  it('reads {W}: one attach instruction, the unattach and what follows it', () => {
    const ab = compileAbilities(card('Akiri, Fearless Voyager', 'ai')).find(unattach);
    expect(ab.effects).toMatchObject([{ kind: 'attachMove', move: 'unattachFromCreature', optional: true }]);
    expect([!!attachMoveShape(ab), decisionServedActivated(ab), ab.confidence, ab.targetSpec]).toEqual([true, true, 'parsed', null]);
  });

  it.each(ENGINE)('%s: unattaches the Warhammer from its biggest equipped creature, which is tapped and indestructible until end of turn', who => {
    const { akiri, bears, wurm, splitter, hammer, s } = board(who);
    const done = drain(activate(s, who, akiri, unattach));
    expect([live(done, hammer).attachedTo ?? null, live(done, splitter).attachedTo, live(done, wurm).tapped, live(done, bears).tapped, has(done, wurm, 'indestructible'), has(done, bears, 'indestructible')])
      .toEqual([null, bears.instanceId, true, false, true, false]);
    expect(stats(done, wurm)).toEqual([6, 4]);
    expect(lines(done)).toMatch(/"Akiri, Fearless Voyager": .+ unattaches "Loxodon Warhammer" from "Craw Wurm", which is tapped and gains indestructible until end of turn\./);
    // Destroyed this turn, it stays; the turn over, it is destructible again.
    const wiped = applyMutations(done, [{ type: 'DESTROY_ALL', filter: { cardIds: [wurm.instanceId, bears.instanceId] } }], foesOf(who)[0], ctx);
    expect([!!live(wiped, wurm), !!live(wiped, bears)]).toEqual([true, false]);
    expect(has(clearCleanupEffects({ ...done, currentPhase: 'cleanup' }), wurm, 'indestructible')).toBe(false);
    expect(fallback(done)).toBe(false);
  });

  it('the human chooses the Equipment, or none; with nothing equipped the ability does nothing', () => {
    const { akiri, bears, wurm, splitter, hammer, s } = board('player', { seats: humanSeats });
    const asked = drain(activate(s, 'player', akiri, unattach));
    expect(asked.pendingResolutionChoice).toMatchObject({ kind: 'cards', who: 'player', min: 0, max: 1, sourceCardName: 'Akiri, Fearless Voyager' });
    expect(names(asked.pendingResolutionChoice.cards)).toEqual(['Bonesplitter', 'Loxodon Warhammer']);
    const off = answerResolutionChoice(asked, [splitter.instanceId], ctx);
    expect([live(off, splitter).attachedTo ?? null, live(off, hammer).attachedTo, live(off, bears).tapped, has(off, bears, 'indestructible'), has(off, wurm, 'indestructible'), off.stack])
      .toEqual([null, wurm.instanceId, true, true, false, []]);
    const kept = answerResolutionChoice(asked, [], ctx);
    expect([live(kept, splitter).attachedTo, live(kept, bears).tapped, has(kept, bears, 'indestructible'), kept.stack]).toEqual([bears.instanceId, false, false, []]);
    expect(lines(kept)).toMatch(/\[May\] "Akiri, Fearless Voyager": PLAYER unattaches no Equipment\./);
    const bare = drain(activate({ ...s, playerBattlefield: [akiri, bears, wurm, { ...splitter, attachedTo: undefined }] }, 'player', akiri, unattach));
    expect([bare.pendingResolutionChoice ?? null, bare.stack, live(bare, bears).tapped]).toEqual([null, [], false]);
    expect(lines(bare)).toMatch(/has no Equipment on a creature to unattach\./);
    expect(fallback(off)).toBe(false);
  });

  it('an Aura is no Equipment, and an Equipment on another player’s creature is not offered', () => {
    const akiri = card('Akiri, Fearless Voyager', 'player'), bears = card('Grizzly Bears', 'player'), giant = card('Hill Giant', 'ai');
    const s = table('player', { seats: humanSeats, playerBattlefield: [akiri, bears, card('Rancor', 'player', on(null, bears))], aiBattlefield: [giant, card('Bonesplitter', 'ai', on(null, giant))], playerManaPool: pool({ W: 1 }) });
    const done = drain(activate(s, 'player', akiri, unattach));
    expect([done.pendingResolutionChoice ?? null, done.stack, worn(done, bears), worn(done, giant)]).toEqual([null, [], ['Rancor'], ['Bonesplitter']]);
  });
});

describe('Halvar, God of Battle // Sword of the Realms (EDHREC cluster 540)', () => {
  const halvar = who => card('Halvar, God of Battle', who);
  const sword = (who, extra = {}) => ({ ...faceForCast(card('Halvar, God of Battle', who), 1), ...extra });

  it('reads Halvar’s combat trigger as an attach with two targets, and the Sword’s death trigger as the return of the creature that died', () => {
    const ab = compileAbilities(halvar('ai')).find(a => a.kind === 'triggered');
    expect(ab).toMatchObject({ trigger: 'At the beginning of each combat', confidence: 'parsed' });
    expect(ab.effects).toMatchObject([{ kind: 'attachMove', move: 'targetToTarget', piece: 'onYourCreature', optional: true }]);
    const back = compileAbilities(sword('ai')).find(a => a.kind === 'triggered');
    expect(back).toMatchObject({ trigger: 'Whenever equipped creature dies', effects: [{ kind: 'returnSubjectHand' }] });
    expect([decisionServedTrigger(ab), decisionServedTrigger(back)]).toEqual([true, true]);
  });

  it.each(ENGINE)('%s: at each combat, its own or another player’s, moves one more piece onto its creature of the greatest power', who => {
    const [foe] = foesOf(who), h = halvar(who), bears = card('Grizzly Bears', who), wurm = card('Craw Wurm', who);
    const splitter = card('Bonesplitter', who, on(null, bears)), armor = card('Ethereal Armor', who, on(null, bears));
    const fields = s => Object.fromEntries(SEATS.map(seat => [seat + 'Battlefield', s[seat + 'Battlefield']]));
    const first = drain(combat(foe, { [who + 'Battlefield']: [h, bears, wurm, splitter, armor] }));
    expect([worn(first, wurm), worn(first, bears)]).toEqual([['Bonesplitter'], ['Ethereal Armor']]);
    expect(lines(first)).toMatch(/"Halvar, God of Battle \/\/ Sword of the Realms": .+ attaches "Bonesplitter" to "Craw Wurm"\./);
    const second = drain(combat(who, fields(first)));
    expect([worn(second, wurm), worn(second, bears)]).toEqual([['Bonesplitter', 'Ethereal Armor'], []]);
    // Everything where it wants it: the trigger still names two targets, and moves nothing.
    const third = combat(who, fields(second));
    expect(third.stack.at(-1)).toMatchObject({ attachPiece: { cardId: splitter.instanceId }, targetCardId: wurm.instanceId });
    const still = drain(third);
    expect([worn(still, wurm), still.stack]).toEqual([['Bonesplitter', 'Ethereal Armor'], []]);
    expect(fallback(still)).toBe(false);
  });

  it.each(ENGINE)('%s: with no Aura or Equipment on its creatures the trigger has no target and is removed', who => {
    const s = combat(who, { [who + 'Battlefield']: [halvar(who), card('Grizzly Bears', who), card('Bonesplitter', who)] });
    expect(s.stack).toEqual([]);
    expect(lines(s)).toMatch(/\[Trigger\] "Halvar, God of Battle \/\/ Sword of the Realms" has no legal target and is removed from the Stack\./);
  });

  it('the human names the Aura or Equipment, then the creature, and is asked whether to attach as it resolves', () => {
    const h = halvar('player'), bears = card('Grizzly Bears', 'player'), wurm = card('Craw Wurm', 'player'), giant = card('Hill Giant', 'ai');
    const splitter = card('Bonesplitter', 'player', on(null, bears)), loose = card('Loxodon Warhammer', 'player'), away = card('Rancor', 'player', on(null, giant));
    const pacifism = card('Pacifism', 'ai', on(null, bears));
    const s = combat('ai2', { seats: humanSeats, playerBattlefield: [h, bears, wurm, splitter, loose, away], aiBattlefield: [giant, pacifism] });
    expect(s.pendingZoneTarget).toMatchObject({ controller: 'player', sourceCardName: 'Halvar, God of Battle // Sword of the Realms' });
    const first = announcedTriggerSpec(item(s));
    // Whatever is attached to a creature the human controls — an opponent's Aura too; not the loose Equipment, not the Aura on another player's creature.
    expect([first.hint, names(zoneTargetCandidates(s, first, 'player'))]).toEqual(['Aura or Equipment attached to a creature you control', ['Bonesplitter', 'Pacifism']]);
    const picked = chooseZoneTriggerTarget(s, pacifism.instanceId);
    expect(picked.pendingZoneTarget).toMatchObject({ controller: 'player', stackItemId: s.pendingZoneTarget.stackItemId });
    const second = announcedTriggerSpec(item(picked));
    expect([second.hint, names(zoneTargetCandidates(picked, second, 'player'))]).toEqual(['creature you control', ['Halvar, God of Battle // Sword of the Realms', 'Grizzly Bears', 'Craw Wurm']]);
    const asked = drain(chooseZoneTriggerTarget(picked, wurm.instanceId));
    expect(asked.pendingResolutionChoice).toMatchObject({ kind: 'options', who: 'player', labels: ['Attach Pacifism', 'Leave as is'], choiceNote: 'Attach Pacifism to Craw Wurm?' });
    const moved = answerResolutionChoice(asked, 0, ctx);
    // The Pacifism is on the Wurm now and still its controller's.
    expect([worn(moved, wurm), worn(moved, bears), names(moved.aiBattlefield), moved.stack]).toEqual([['Pacifism'], ['Bonesplitter'], ['Hill Giant', 'Pacifism'], []]);
    const kept = answerResolutionChoice(asked, 1, ctx);
    expect([worn(kept, wurm), worn(kept, bears).sort(), kept.stack]).toEqual([[], ['Bonesplitter', 'Pacifism'], []]);
    expect(fallback(moved)).toBe(false);
  });

  it('nothing moves onto the creature a piece is already on, onto one it cannot be attached to, or once a target has left', () => {
    const h = halvar('player'), bears = card('Grizzly Bears', 'player'), chosen = card('Tel-Jilad Chosen', 'player'), splitter = card('Bonesplitter', 'player', on(null, bears));
    const s = chooseZoneTriggerTarget(combat('player', { seats: humanSeats, playerBattlefield: [h, bears, chosen, splitter] }), splitter.instanceId);
    const same = drain(chooseZoneTriggerTarget(s, bears.instanceId));
    expect([same.pendingResolutionChoice ?? null, same.stack, worn(same, bears)]).toEqual([null, [], ['Bonesplitter']]);
    expect(lines(same)).toMatch(/"Bonesplitter" is already attached to "Grizzly Bears"\./);
    const illegal = drain(chooseZoneTriggerTarget(s, chosen.instanceId));
    expect([illegal.pendingResolutionChoice ?? null, illegal.stack, worn(illegal, bears), worn(illegal, chosen)]).toEqual([null, [], ['Bonesplitter'], []]);
    expect(lines(illegal)).toMatch(/"Bonesplitter" can't be attached to "Tel-Jilad Chosen"\./);
    const aimed = chooseZoneTriggerTarget(s, h.instanceId);
    const gone = drain(applyMutations(aimed, [{ type: 'MOVE_CARD', cardId: splitter.instanceId, to: 'exile' }], 'ai', ctx));
    expect([gone.pendingResolutionChoice ?? null, gone.stack, worn(gone, h)]).toEqual([null, [], []]);
    expect(lines(gone)).toMatch(/the Aura or Equipment is no longer a legal target — nothing is attached\./);
  });

  it.each(ENGINE)('%s: Sword of the Realms returns the equipped creature that died to its owner’s hand, and stays on the battlefield; a token is not returned', who => {
    const [foe] = foesOf(who), bears = card('Grizzly Bears', who), blade = sword(who, on(null, bears));
    const s = table(who, { [who + 'Battlefield']: [bears, blade] });
    expect(stats(s, bears)).toEqual([4, 2]);
    const done = drain(applyMutations(s, [{ type: 'DESTROY_ALL', filter: { cardIds: [bears.instanceId] } }], foe, ctx));
    expect([names(done[who + 'Hand']), names(done[who + 'Graveyard']), names(done[who + 'Battlefield']), live(done, blade).attachedTo ?? null]).toEqual([['Grizzly Bears'], [], ['Sword of the Realms'], null]);
    const token = { ...card('Grizzly Bears', who), isToken: true }, worn2 = sword(who, on(null, token));
    const gone = drain(applyMutations(table(who, { [who + 'Battlefield']: [token, worn2] }), [{ type: 'DESTROY_ALL', filter: { cardIds: [token.instanceId] } }], foe, ctx));
    expect([names(gone[who + 'Hand']), names(gone[who + 'Graveyard']), gone.stack]).toEqual([[], [], []]);
    expect(lines(gone)).toMatch(/"Sword of the Realms": the creature that died is in no graveyard — nothing is returned\./);
    // A creature that left the graveyard before the trigger resolved is not followed.
    const dying = applyMutations(s, [{ type: 'DESTROY_ALL', filter: { cardIds: [bears.instanceId] } }], foe, ctx);
    const exiled = drain(applyMutations(dying, [{ type: 'MOVE_CARD', cardId: bears.instanceId, to: 'exile' }], foe, ctx));
    expect([names(exiled[who + 'Hand']), names(exiled[who + 'Exile'])]).toEqual([[], ['Grizzly Bears']]);
    expect(fallback(done)).toBe(false);
  });
});

describe('Armored Skyhunter (EDHREC cluster 540)', () => {
  const TOP = ['Island', 'Bonesplitter', 'Craw Wurm', 'Loxodon Warhammer', 'Rancor', 'Forest', 'Hill Giant'];
  const board = (who, top = TOP, over = {}) => { const hunter = card('Armored Skyhunter', who), bears = card('Grizzly Bears', who), [foe] = foesOf(who);
    return { hunter, bears, foe, s: attacks(table(who, { currentPhase: 'declareAttackers', [who + 'Battlefield']: [hunter, bears], [who + 'Library']: deck(who, top), ...over }), who, hunter, foe) }; };

  it('reads the attack trigger as one dig of six with an Aura-or-Equipment slot, the attach asked after it, the rest to the bottom at random', () => {
    const ab = compileAbilities(card('Armored Skyhunter', 'ai')).find(a => a.kind === 'triggered');
    expect(ab.effects).toMatchObject([{ kind: 'libraryDig', amount: 6, reveal: 'none', rest: { to: 'bottom', order: 'random' }, attach: { host: 'creature', optional: true },
      slots: [{ filter: { subtypes: ['aura', 'equipment'] }, min: 0, max: 1, to: 'battlefield' }] }]);
    expect([ab.confidence, decisionServedTrigger(ab)]).toEqual(['parsed', true]);
  });

  it.each(ENGINE)('%s: puts the costliest Aura or Equipment among its top six onto the battlefield, attaches the Equipment to its best creature, and bottoms the other five', who => {
    const { hunter, bears, s } = board(who);
    const done = drain(s);
    // The Warhammer (3) over the Rancor (1) and the Bonesplitter (1); the Skyhunter (3/3) wears it.
    expect([worn(done, hunter), worn(done, bears), names(done[who + 'Battlefield'])]).toEqual([['Loxodon Warhammer'], [], ['Armored Skyhunter', 'Grizzly Bears', 'Loxodon Warhammer']]);
    expect([done[who + 'Library'][0].name, names(done[who + 'Library']).slice(1).sort(), done.stack]).toEqual(['Hill Giant', ['Bonesplitter', 'Craw Wurm', 'Forest', 'Island', 'Rancor'], []]);
    expect(stats(done, hunter)).toEqual([6, 3]);
    // The cards only looked at are never named.
    expect(lines(done)).not.toMatch(/Rancor|Bonesplitter|Craw Wurm/);
    expect(fallback(done)).toBe(false);
  });

  it.each(ENGINE)('%s: an Aura it puts onto the battlefield is attached as it enters, by its controller’s choice; with neither among the six, all six go to the bottom', who => {
    const aura = drain(board(who, ['Island', 'Rancor', 'Craw Wurm', 'Forest', 'Hill Giant', 'Mountain']).s);
    const rancor = aura[who + 'Battlefield'].find(c => c.name === 'Rancor');
    expect([!!rancor.attachedTo, aura[who + 'Library'].length, aura.stack]).toEqual([true, 5, []]);
    const none = drain(board(who, ['Island', 'Craw Wurm', 'Forest', 'Hill Giant', 'Mountain', 'Plains', 'Counterspell']).s);
    expect([names(none[who + 'Battlefield']), none[who + 'Library'][0].name, none[who + 'Library'].length]).toEqual([['Armored Skyhunter', 'Grizzly Bears'], 'Counterspell', 7]);
  });

  it('the human picks the card, then the creature the Equipment goes onto — or none', () => {
    const { hunter, bears, s } = board('player', TOP, { seats: humanSeats });
    const look = drain(s);
    expect(look.pendingResolutionChoice).toMatchObject({ kind: 'cards', who: 'player', min: 0, max: 1, sourceCardName: 'Armored Skyhunter', resumeKey: 'libraryDig' });
    expect([names(look.pendingResolutionChoice.cards), look.pendingResolutionChoice.selectableIds.length]).toEqual([TOP.slice(0, 6), 3]);
    const splitter = look.playerLibrary.find(c => c.name === 'Bonesplitter');
    const put = answerResolutionChoice(look, [splitter.instanceId], ctx);
    expect(put.pendingResolutionChoice).toMatchObject({ kind: 'cards', who: 'player', min: 0, max: 1, resumeKey: 'attachDug', prompt: '"Armored Skyhunter": you may attach Bonesplitter to a creature you control.' });
    expect([names(put.pendingResolutionChoice.cards), names(put.playerBattlefield), put.playerLibrary.length]).toEqual([['Armored Skyhunter', 'Grizzly Bears'], ['Armored Skyhunter', 'Grizzly Bears', 'Bonesplitter'], 6]);
    const attached = drain(answerResolutionChoice(put, [bears.instanceId], ctx));
    expect([worn(attached, bears), worn(attached, hunter), attached.stack, attached.pendingResolutionChoice ?? null]).toEqual([['Bonesplitter'], [], [], null]);
    const loose = drain(answerResolutionChoice(put, [], ctx));
    expect([live(loose, splitter).attachedTo ?? null, loose.stack, loose.pendingResolutionChoice ?? null]).toEqual([null, [], null]);
    expect(lines(loose)).toMatch(/\[May\] "Armored Skyhunter": PLAYER attaches the Equipment to nothing\./);
    // Nothing taken: no second question.
    const passed = drain(answerResolutionChoice(look, [], ctx));
    expect([names(passed.playerBattlefield), passed.playerLibrary.length, passed.pendingResolutionChoice ?? null, passed.stack]).toEqual([['Armored Skyhunter', 'Grizzly Bears'], 7, null, []]);
    expect(fallback(attached)).toBe(false);
  });
});

describe('Strong Back (EDHREC cluster 540)', () => {
  const equip = a => a.keyword === 'equip';
  const total = cost => (cost.generic || 0) + Object.values(cost.pips || {}).reduce((n, v) => n + v, 0);
  // Strong Back on `who`'s Bears, a Wurm beside them, a Warhammer (equip {3}) unattached.
  const board = (who, over = {}) => { const bears = card('Grizzly Bears', who), wurm = card('Craw Wurm', who), back = card('Strong Back', who, on(null, bears)), hammer = card('Loxodon Warhammer', who);
    return { bears, wurm, back, hammer, s: table(who, { [who + 'Battlefield']: [bears, wurm, back, hammer], ...over }) }; };
  const priceOf = (s, who, spell, targetId) => effectiveCost(spell, parseManaCost(spell.manaCost), s, who, targetId ? { targetCardId: targetId } : {});

  it('reads both discounts as costs that depend on the target: an equip aimed at the enchanted creature, an Aura spell aimed at it', () => {
    const [equipLine, auraLine] = card('Strong Back', 'ai').rulesText.split('\n').slice(1, 3);
    expect(activationDiscountClauseOf(equipLine)).toEqual({ equip: true, targetsHost: true, amount: 3, floorOne: false });
    expect(spellCostClauseOf(auraLine)).toMatchObject({ types: ['aura'], who: 'you', targetsHost: true, amount: 3, sign: -1 });
    expect([staticClauseServed(card('Strong Back', 'ai'), equipLine), staticClauseServed(card('Strong Back', 'ai'), auraLine)]).toEqual([true, true]);
  });

  it.each(ENGINE)('%s: equips the Warhammer to the enchanted Bears for nothing, and pays the full {3} to equip the Wurm', who => {
    const [foe] = foesOf(who), { bears, wurm, hammer, s } = board(who);
    const ability = compileAbilities(hammer).find(equip);
    expect([equipCostReadsTarget(s, who), equipCostReadsTarget(s, foe)]).toEqual([true, false]);
    expect([total(manaCostOf(ability, s, who, bears)), total(manaCostOf(ability, s, who, wurm)), total(manaCostOf(ability, s, who))]).toEqual([0, 3, 3]);
    const free = drain(activate(s, who, hammer, equip, [bears.instanceId]));
    expect([worn(free, bears).sort(), free.stack]).toEqual([['Loxodon Warhammer', 'Strong Back'], []]);
    // 2/2, +2/+2 for each of the two attached, +3/+0.
    expect(stats(free, bears)).toEqual([9, 6]);
    const refused = drain(activate(s, who, hammer, equip, [wurm.instanceId]));
    expect([worn(refused, wurm), live(refused, hammer).attachedTo ?? null]).toEqual([[], null]);
    const paid = drain(activate({ ...s, [who + 'ManaPool']: pool({ C: 3 }) }, who, hammer, equip, [wurm.instanceId]));
    expect([worn(paid, wurm), paid[who + 'ManaPool'].C]).toEqual([['Loxodon Warhammer'], 0]);
    expect(fallback(free)).toBe(false);
  });

  it.each(ENGINE)('%s: an Aura spell aimed at the enchanted Bears costs {3} less, one aimed elsewhere its full cost; other spells and other players pay in full', who => {
    const [foe] = foesOf(who), { bears, wurm, s } = board(who);
    const mantle = card('Mantle of the Ancients', who), pacifism = card('Pacifism', who), ring = card('Sol Ring', who), giant = card('Hill Giant', who);
    expect([total(priceOf(s, who, mantle, bears.instanceId)), total(priceOf(s, who, mantle, wurm.instanceId)), total(priceOf(s, who, pacifism, bears.instanceId)), total(priceOf(s, who, pacifism, wurm.instanceId))])
      .toEqual([2, 5, 1, 2]);
    expect([total(priceOf(s, who, ring, bears.instanceId)), total(priceOf(s, who, giant, bears.instanceId)), total(priceOf(s, foe, card('Pacifism', foe), bears.instanceId))]).toEqual([1, 4, 2]);
    // Cast with {W}{W} alone: at the Bears it resolves, at the Wurm it is not paid for.
    const hand = { ...s, [who + 'Hand']: [mantle], [who + 'ManaPool']: pool({ W: 2 }) };
    const cast = drain(act(hand, who, { type: 'CAST_SPELL', cardId: mantle.instanceId, targetCardId: bears.instanceId }));
    expect([worn(cast, bears).sort(), cast[who + 'ManaPool'].W, names(cast[who + 'Hand'])]).toEqual([['Mantle of the Ancients', 'Strong Back'], 0, []]);
    const short = drain(act(hand, who, { type: 'CAST_SPELL', cardId: mantle.instanceId, targetCardId: wurm.instanceId }));
    expect([worn(short, wurm), names(short[who + 'Hand'])]).toEqual([[], ['Mantle of the Ancients']]);
    expect(fallback(cast)).toBe(false);
  });

  it('two Strong Backs on one creature take {6} off; one that is not attached takes nothing', () => {
    const { bears, s } = board('ai');
    const twice = { ...s, aiBattlefield: [...s.aiBattlefield, card('Strong Back', 'ai', on(null, bears))] };
    expect(total(priceOf(twice, 'ai', card('Mantle of the Ancients', 'ai'), bears.instanceId))).toBe(2);
    const loose = { ...s, aiBattlefield: s.aiBattlefield.map(c => c.name === 'Strong Back' ? { ...c, attachedTo: undefined } : c) };
    expect([total(priceOf(loose, 'ai', card('Pacifism', 'ai'), bears.instanceId)), equipCostReadsTarget(loose, 'ai')]).toEqual([2, false]);
  });
});

describe('Inventory Management (EDHREC cluster 540)', () => {
  // The spell in hand with {R}{W} floating; a Bonesplitter on the Bears, a loose Warhammer, a Rancor on the Bears, a Wurm.
  const board = (who, over = {}) => { const spell = card('Inventory Management', who), bears = card('Grizzly Bears', who), wurm = card('Craw Wurm', who);
    const splitter = card('Bonesplitter', who, on(null, bears)), hammer = card('Loxodon Warhammer', who), rancor = card('Rancor', who, on(null, bears));
    return { spell, bears, wurm, splitter, hammer, rancor, s: table(who, { [who + 'Hand']: [spell], [who + 'Battlefield']: [bears, wurm, splitter, hammer, rancor], [who + 'ManaPool']: pool({ W: 1, R: 1 }), ...over }) }; };
  const cast = (s, who, spell) => drain(act(s, who, { type: 'CAST_SPELL', cardId: spell.instanceId }));

  it('reads the spell as one attach instruction over each Aura and Equipment its caster controls, with nothing targeted', () => {
    const spell = card('Inventory Management', 'ai');
    expect(compiledSpellEffects(spell).map(a => a.effects)).toMatchObject([[{ kind: 'attachMove', move: 'eachToCreature', optional: true }]]);
    expect(soleAttachMoveSpell(spell)).toMatchObject({ move: 'eachToCreature' });
    expect(compileAbilities(spell).some(a => a.keyword === 'splitSecond')).toBe(true);
  });

  it.each(ENGINE)('%s: puts each Aura and Equipment it would wear on its creature of the greatest power, and leaves its Pacifism where it is', who => {
    const [foe] = foesOf(who), giant = card('Hill Giant', foe), { spell, bears, wurm, s } = board(who);
    const pacifism = card('Pacifism', who, on(null, giant));
    // The Bears carry +2/+0 twice (6 power) and are the wearer: the loose Warhammer joins them.
    const done = cast({ ...s, [who + 'Battlefield']: [...s[who + 'Battlefield'], pacifism], [foe + 'Battlefield']: [giant] }, who, spell);
    expect([worn(done, bears).sort(), worn(done, wurm), worn(done, giant), names(done[who + 'Graveyard']), done.stack]).toEqual([['Bonesplitter', 'Loxodon Warhammer', 'Rancor'], [], ['Pacifism'], ['Inventory Management'], []]);
    expect(lines(done)).toMatch(/"Inventory Management": .+ attaches "Loxodon Warhammer" to "Grizzly Bears"\./);
    expect(fallback(done)).toBe(false);
  });

  it('the human is asked piece by piece for the creature each goes onto, and none leaves a piece where it is', () => {
    const { spell, bears, wurm, splitter, hammer, rancor, s } = board('player', { seats: humanSeats });
    const first = cast(s, 'player', spell);
    expect(first.pendingResolutionChoice).toMatchObject({ kind: 'cards', who: 'player', min: 0, max: 1, sourceCardName: 'Inventory Management',
      prompt: '"Inventory Management": you may attach Bonesplitter to a creature you control.' });
    // The creature it is already on is not offered.
    expect(names(first.pendingResolutionChoice.cards)).toEqual(['Craw Wurm']);
    const second = answerResolutionChoice(first, [wurm.instanceId], ctx);
    expect([worn(second, wurm), second.pendingResolutionChoice.prompt, names(second.pendingResolutionChoice.cards)])
      .toEqual([['Bonesplitter'], '"Inventory Management": you may attach Loxodon Warhammer to a creature you control.', ['Grizzly Bears', 'Craw Wurm']]);
    const third = answerResolutionChoice(second, [], ctx);
    expect([live(third, hammer).attachedTo ?? null, third.pendingResolutionChoice.prompt]).toEqual([null, '"Inventory Management": you may attach Rancor to a creature you control.']);
    const done = answerResolutionChoice(third, [wurm.instanceId], ctx);
    expect([worn(done, wurm), worn(done, bears), live(done, splitter).attachedTo, live(done, rancor).attachedTo, names(done.playerGraveyard), done.stack, done.pendingResolutionChoice ?? null])
      .toEqual([['Bonesplitter', 'Rancor'], [], wurm.instanceId, wurm.instanceId, ['Inventory Management'], [], null]);
    expect(fallback(done)).toBe(false);
  });

  it('with nothing that can move, the spell resolves and asks nothing', () => {
    const spell = card('Inventory Management', 'player'), bears = card('Grizzly Bears', 'player');
    const done = cast(table('player', { seats: humanSeats, playerHand: [spell], playerBattlefield: [bears, card('Bonesplitter', 'player', on(null, bears))], playerManaPool: pool({ W: 1, R: 1 }) }), 'player', spell);
    expect([done.pendingResolutionChoice ?? null, done.stack, names(done.playerGraveyard), worn(done, bears)]).toEqual([null, [], ['Inventory Management'], ['Bonesplitter']]);
  });
});

describe('Blacksmith’s Talent (EDHREC cluster 540)', () => {
  const talent = (who, level) => card("Blacksmith's Talent", who, { classLevel: level });

  it('reads level 2 as an attach with two targets, the second up to one, and level 3 as an anthem for its controller’s turn', () => {
    const abilities = compileAbilities(talent('ai', 3));
    const combatTrigger = abilities.find(a => a.kind === 'triggered' && /combat/.test(a.trigger));
    expect(combatTrigger).toMatchObject({ trigger: 'At the beginning of combat on your turn', stage: { kind: 'level', n: 2 } });
    expect(combatTrigger.effects).toMatchObject([{ kind: 'attachMove', move: 'targetToTarget', piece: 'yourEquipment', upToOne: true }]);
    expect(combatTrigger.effects[0].optional).toBeUndefined();
    expect([decisionServedTrigger(combatTrigger), staticClauseServed(talent('ai', 3), 'During your turn, equipped creatures you control have double strike and haste.')]).toEqual([true, true]);
  });

  it.each(ENGINE)('%s: at level 2 its combat attaches an Equipment to its creature of the greatest power; at level 1, or on another turn, nothing triggers', who => {
    const [foe] = foesOf(who), bears = card('Grizzly Bears', who), wurm = card('Craw Wurm', who), splitter = card('Bonesplitter', who, on(null, bears));
    const field = level => ({ [who + 'Battlefield']: [talent(who, level), bears, wurm, splitter] });
    const done = drain(combat(who, field(2)));
    expect([worn(done, wurm), worn(done, bears), done.stack]).toEqual([['Bonesplitter'], [], []]);
    expect(lines(done)).toMatch(/"Blacksmith's Talent": .+ attaches "Bonesplitter" to "Craw Wurm"\./);
    expect([combat(who, field(1)).stack, combat(foe, field(2)).stack]).toEqual([[], []]);
    // Everything already on the wearer: the Equipment is named, no creature is, and nothing moves.
    const settled = combat(who, Object.fromEntries(SEATS.map(seat => [seat + 'Battlefield', done[seat + 'Battlefield']])));
    expect(settled.stack.at(-1)).toMatchObject({ attachPiece: { cardId: splitter.instanceId }, targetCardId: null });
    expect(worn(drain(settled), wurm)).toEqual(['Bonesplitter']);
    expect(fallback(done)).toBe(false);
  });

  it.each(ENGINE)('%s: at level 3, on its own turn only, its equipped creatures have double strike and haste; an enchanted or bare creature does not', who => {
    const [foe] = foesOf(who), bears = card('Grizzly Bears', who), wurm = card('Craw Wurm', who), giant = card('Hill Giant', who);
    const field = level => ({ [who + 'Battlefield']: [talent(who, level), bears, wurm, giant, card('Bonesplitter', who, on(null, bears)), card('Rancor', who, on(null, wurm))] });
    const mine = table(who, field(3)), theirs = table(foe, field(3)), early = table(who, field(2));
    const grants = s => [bears, wurm, giant].map(c => [has(s, c, 'double strike'), has(s, c, 'haste')]);
    expect(grants(mine)).toEqual([[true, true], [false, false], [false, false]]);
    expect(grants(theirs)).toEqual([[false, false], [false, false], [false, false]]);
    expect(grants(early)).toEqual([[false, false], [false, false], [false, false]]);
  });

  it('the human names an Equipment they control, then up to one creature; the attach is not optional once both are named', () => {
    const bears = card('Grizzly Bears', 'player'), wurm = card('Craw Wurm', 'player'), giant = card('Hill Giant', 'ai');
    const splitter = card('Bonesplitter', 'player', on(null, bears)), theirs = card('Loxodon Warhammer', 'ai', on(null, giant));
    const s = combat('player', { seats: humanSeats, playerBattlefield: [talent('player', 2), bears, wurm, splitter, card('Rancor', 'player', on(null, bears))], aiBattlefield: [giant, theirs] });
    const first = announcedTriggerSpec(item(s));
    expect([first.hint, names(zoneTargetCandidates(s, first, 'player'))]).toEqual(['Equipment you control', ['Bonesplitter']]);
    const picked = chooseZoneTriggerTarget(s, splitter.instanceId);
    const second = announcedTriggerSpec(item(picked));
    expect([second.hint, second.min, second.max, names(zoneTargetCandidates(picked, second, 'player'))]).toEqual(['up to one creature you control', 0, 1, ['Grizzly Bears', 'Craw Wurm']]);
    const moved = drain(chooseZoneTriggerTarget(picked, wurm.instanceId));
    expect([worn(moved, wurm), moved.pendingResolutionChoice ?? null, moved.stack]).toEqual([['Bonesplitter'], null, []]);
    const none = drain(chooseZoneTriggerTarget(picked, []));
    expect([worn(none, bears).sort(), none.stack]).toEqual([['Bonesplitter', 'Rancor'], []]);
    expect(lines(none)).toMatch(/no creature is targeted — nothing is attached\./);
    expect(fallback(moved)).toBe(false);
  });
});

describe('Gilgamesh, Master-at-Arms (EDHREC cluster 540)', () => {
  const TOP = ['Island', 'Bonesplitter', 'Craw Wurm', 'Loxodon Warhammer', 'Forest', 'Hill Giant', 'Mountain'];
  const board = (who, top = TOP, over = {}) => { const gil = card('Gilgamesh, Master-at-Arms', who), retainer = card('Devoted Retainer', who), bears = card('Grizzly Bears', who), [foe] = foesOf(who);
    return { gil, retainer, bears, foe, s: attacks(table(who, { currentPhase: 'declareAttackers', [who + 'Battlefield']: [gil, retainer, bears], [who + 'Library']: deck(who, top), ...over }), who, gil, foe) }; };

  it('reads the trigger as one dig of six for any number of Equipment, its reflexive attach to a Samurai carried by the dig', () => {
    const ab = compileAbilities(card('Gilgamesh, Master-at-Arms', 'ai')).find(a => a.kind === 'triggered');
    expect(ab.trigger).toBe('Whenever Gilgamesh enters or attacks');
    expect(ab.effects).toMatchObject([{ kind: 'libraryDig', amount: 6, rest: { to: 'bottom', order: 'random' }, attach: { host: 'Samurai', optional: true, reflexive: true },
      slots: [{ filter: { subtypes: ['equipment'] }, min: 0, max: 'any', to: 'battlefield' }] }]);
    expect([ab.effects.length, decisionServedTrigger(ab)]).toEqual([1, true]);
  });

  it.each(ENGINE)('%s: puts both Equipment among its top six onto the battlefield, then its reflexive ability attaches the costlier to its biggest Samurai', who => {
    const { gil, retainer, bears, s } = board(who);
    const dug = resolveScriptedItem(s, s.stack.at(-1), ctx).state;
    // Both are on the battlefield and the reflexive ability waits on the stack, naming them.
    expect([names(dug[who + 'Battlefield']).slice(3), dug.stack.length, dug[who + 'Library'].length]).toEqual([['Bonesplitter', 'Loxodon Warhammer'], 1, 5]);
    expect(dug.stack[0].card.ability).toMatchObject({ reflexive: true, effects: [{ kind: 'attachMove', move: 'oneOfToYours', hostType: 'Samurai' }] });
    expect(dug.stack[0].card.ability.effects[0].refs.length).toBe(2);
    const done = drain(dug);
    expect([worn(done, gil), worn(done, retainer), worn(done, bears), done.stack]).toEqual([['Loxodon Warhammer'], [], [], []]);
    expect(lines(done)).toMatch(/"Gilgamesh, Master-at-Arms": .+ attaches "Loxodon Warhammer" to "Gilgamesh, Master-at-Arms"\./);
    expect(fallback(done)).toBe(false);
  });

  it.each(ENGINE)('%s: it triggers as it enters too; with no Equipment among the six nothing is reflexive; with no Samurai left the Equipment stay unattached', who => {
    const gil = card('Gilgamesh, Master-at-Arms', who);
    const entered = drain(enterBattlefield(table(who, { [who + 'Library']: deck(who, TOP) }), gil, who, ctx));
    expect([worn(entered, gil), names(entered[who + 'Battlefield'])]).toEqual([['Loxodon Warhammer'], ['Gilgamesh, Master-at-Arms', 'Bonesplitter', 'Loxodon Warhammer']]);
    const dry = board(who, ['Island', 'Craw Wurm', 'Forest', 'Hill Giant', 'Mountain', 'Plains']);
    const none = resolveScriptedItem(dry.s, dry.s.stack.at(-1), ctx).state;
    expect([none.stack, none[who + 'Library'].length]).toEqual([[], 6]);
    const { gil: g2, retainer, s } = board(who);
    const dug = resolveScriptedItem(s, s.stack.at(-1), ctx).state;
    const alone = drain(applyMutations(dug, [{ type: 'MOVE_CARD', cardId: g2.instanceId, to: 'exile' }, { type: 'MOVE_CARD', cardId: retainer.instanceId, to: 'exile' }], foesOf(who)[0], ctx));
    expect([alone[who + 'Battlefield'].filter(c => c.attachedTo).length, alone.stack]).toEqual([0, []]);
    expect(lines(alone)).toMatch(/has no Samurai to attach the Equipment to\./);
  });

  it('the human picks the Equipment to put, then which of them to attach and to which Samurai — or none', () => {
    const { gil, retainer, s } = board('player', TOP, { seats: humanSeats });
    const look = drain(s);
    expect(look.pendingResolutionChoice).toMatchObject({ kind: 'cards', who: 'player', min: 0, max: 2, resumeKey: 'libraryDig' });
    const ids = look.playerLibrary.filter(c => ['Bonesplitter', 'Loxodon Warhammer'].includes(c.name)).map(c => c.instanceId);
    const asked = drain(answerResolutionChoice(look, ids, ctx));
    expect(asked.pendingResolutionChoice).toMatchObject({ kind: 'cards', who: 'player', min: 0, max: 1, sourceCardName: 'Gilgamesh, Master-at-Arms',
      prompt: '"Gilgamesh, Master-at-Arms": you may attach one of these Equipment to a Samurai you control.' });
    expect(names(asked.pendingResolutionChoice.cards)).toEqual(['Bonesplitter', 'Loxodon Warhammer']);
    const which = answerResolutionChoice(asked, [ids[0]], ctx);
    expect(which.pendingResolutionChoice).toMatchObject({ min: 1, max: 1, prompt: '"Gilgamesh, Master-at-Arms": choose the Samurai to attach Bonesplitter to.' });
    expect(names(which.pendingResolutionChoice.cards)).toEqual(['Gilgamesh, Master-at-Arms', 'Devoted Retainer']);
    const done = answerResolutionChoice(which, [retainer.instanceId], ctx);
    expect([worn(done, retainer), worn(done, gil), done.stack, done.pendingResolutionChoice ?? null]).toEqual([['Bonesplitter'], [], [], null]);
    const kept = answerResolutionChoice(asked, [], ctx);
    expect([kept.playerBattlefield.filter(c => c.attachedTo).length, kept.stack]).toEqual([0, []]);
    expect(fallback(done)).toBe(false);
  });
});

describe('Kellan, the Fae-Blooded (EDHREC cluster 540)', () => {
  const LINE = 'Other creatures you control get +1/+0 for each Aura and Equipment attached to Kellan.';

  it('claims the anthem for the card it names, and for no other', () => {
    const kellan = card('Kellan, the Fae-Blooded', 'ai');
    expect(kellan.rulesText).toContain(LINE);
    expect([staticClauseServed(kellan, LINE), staticClauseServed(card('Grizzly Bears', 'ai'), LINE)]).toEqual([true, false]);
  });

  it.each(ENGINE)('%s: its other creatures get +1/+0 for each Aura and Equipment on Kellan, an opponent’s Aura on it counting too; Kellan and other players’ creatures get nothing', who => {
    const [foe] = foesOf(who), kellan = card('Kellan, the Fae-Blooded', who), bears = card('Grizzly Bears', who), wurm = card('Craw Wurm', who), giant = card('Hill Giant', foe);
    const bare = table(who, { [who + 'Battlefield']: [kellan, bears, wurm], [foe + 'Battlefield']: [giant] });
    expect([stats(bare, bears), stats(bare, wurm), stats(bare, kellan)]).toEqual([[2, 2], [6, 4], [2, 2]]);
    const dressed = { ...bare, [who + 'Battlefield']: [kellan, bears, wurm, card('Bonesplitter', who, on(null, kellan)), card('Rancor', who, on(null, kellan)), card('Loxodon Warhammer', who, on(null, wurm))],
      [foe + 'Battlefield']: [giant, card('Pacifism', foe, on(null, kellan))] };
    // Three on Kellan (the Pacifism is an opponent's): +3/+0 for the Bears and the Wurm; the Warhammer on the Wurm is not on Kellan.
    expect([stats(dressed, bears), stats(dressed, wurm), stats(dressed, kellan), stats(dressed, giant)]).toEqual([[5, 2], [12, 4], [6, 2], [3, 3]]);
    // Kellan gone, nothing is counted.
    const gone = applyMutations(dressed, [{ type: 'MOVE_CARD', cardId: kellan.instanceId, to: 'exile' }], foe, ctx);
    expect(stats(gone, bears)).toEqual([2, 2]);
  });
});

describe('Zack Fair (EDHREC cluster 540)', () => {
  const handOff = a => a.kind === 'activated';
  // Zack with two +1/+1 counters and the given Equipment attached, a Bears beside it, {1} floating.
  const board = (who, gear = ['Bonesplitter'], over = {}) => { const zack = card('Zack Fair', who, { counters: { '+1/+1': 2 } }), bears = card('Grizzly Bears', who);
    const pieces = gear.map(n => card(n, who, on(null, zack)));
    return { zack, bears, pieces, s: table(who, { [who + 'Battlefield']: [zack, bears, ...pieces], [who + 'ManaPool']: pool({ C: 1 }), ...over }) }; };
  const counters = (s, c) => live(s, c).counters?.['+1/+1'] || 0;

  it('reads the ability whole: {1} and its own sacrifice, the grant on a target creature, then the hand-off of what it carried', () => {
    const ab = compileAbilities(card('Zack Fair', 'ai')).find(handOff);
    expect(ab.costs.map(c => c.kind)).toEqual(['mana', 'sacrifice']);
    expect(ab.effects).toMatchObject([{ kind: 'targetGrant', target: 'creature you control', keywords: ['indestructible'] }, { kind: 'handOffSelf' }]);
    expect(ab.confidence).toBe('parsed');
  });

  it.each(ENGINE)('%s: the target gains indestructible, gets Zack’s two counters and takes the Bonesplitter that was on him', who => {
    const { zack, bears, pieces, s } = board(who);
    const paid = activate(s, who, zack, handOff, [bears.instanceId]);
    expect([names(paid[who + 'Graveyard']), paid.stack.length, paid.stack[0].costPaid.sourceLeft]).toEqual([['Zack Fair'], 1,
      { counters: { '+1/+1': 2 }, equipment: [{ cardId: pieces[0].instanceId, enteredAt: pieces[0].enteredAt }] }]);
    const done = drain(paid);
    expect([has(done, bears, 'indestructible'), counters(done, bears), worn(done, bears), stats(done, bears), done.stack]).toEqual([true, 2, ['Bonesplitter'], [6, 4], []]);
    expect(fallback(done)).toBe(false);
  });

  it.each(ENGINE)('%s: with two Equipment on him it hands on the costlier and leaves the other on the battlefield unattached; with nothing on him, only the grant', who => {
    const { zack, bears, pieces, s } = board(who, ['Bonesplitter', 'Loxodon Warhammer']);
    const done = drain(activate(s, who, zack, handOff, [bears.instanceId]));
    expect([worn(done, bears), live(done, pieces[0]).attachedTo ?? null, names(done[who + 'Battlefield'])]).toEqual([['Loxodon Warhammer'], null, ['Grizzly Bears', 'Bonesplitter', 'Loxodon Warhammer']]);
    const bare = card('Zack Fair', who), other = card('Grizzly Bears', who);
    const plain = drain(activate(table(who, { [who + 'Battlefield']: [bare, other], [who + 'ManaPool']: pool({ C: 1 }) }), who, bare, handOff, [other.instanceId]));
    expect([has(plain, other, 'indestructible'), counters(plain, other), worn(plain, other), plain.stack]).toEqual([true, 0, [], []]);
  });

  it('the human is asked which Equipment when there were several; a target that left gets nothing and the Equipment stay behind', () => {
    const { zack, bears, pieces, s } = board('player', ['Bonesplitter', 'Loxodon Warhammer'], { seats: humanSeats });
    const paid = activate(s, 'player', zack, handOff, [bears.instanceId]);
    const asked = drain(paid);
    expect(asked.pendingResolutionChoice).toMatchObject({ kind: 'cards', who: 'player', min: 1, max: 1, sourceCardName: 'Zack Fair', prompt: '"Zack Fair": choose the Equipment to attach to Grizzly Bears.' });
    expect([names(asked.pendingResolutionChoice.cards), counters(asked, bears), has(asked, bears, 'indestructible')]).toEqual([['Bonesplitter', 'Loxodon Warhammer'], 2, true]);
    const done = drain(answerResolutionChoice(asked, [pieces[0].instanceId], ctx));
    expect([worn(done, bears), live(done, pieces[1]).attachedTo ?? null, done.stack, done.pendingResolutionChoice ?? null]).toEqual([['Bonesplitter'], null, [], null]);
    const gone = drain(applyMutations(paid, [{ type: 'MOVE_CARD', cardId: bears.instanceId, to: 'exile' }], 'ai', ctx));
    expect([gone.pendingResolutionChoice ?? null, gone.stack, gone.playerBattlefield.filter(c => c.attachedTo).length, names(gone.playerBattlefield)]).toEqual([null, [], 0, ['Bonesplitter', 'Loxodon Warhammer']]);
    expect(fallback(done)).toBe(false);
  });
});
