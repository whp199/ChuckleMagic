// EDHREC cluster 533 — copies with exceptions. A copy takes the copiable
// values of what it copies (CR 707.2) and an "except" is part of them (CR
// 707.9), so a copy of the copy has it too; counters, damage, tapped state
// and other effects are never copied. Real Scryfall text.
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-likeness-533.json';
import { fourSeatState, SEATS, human, abilityItem, spellItem } from './deckd.fixture';
import { compileAbilities, triggerTargetSpec, toMutations, xBoundToTargetMv, graveyardExileRiderShape, soleBecomeCopyFromGraveyard, sequencedTargetSpecs, hasNamesake } from '../abilities';
import { computeStatics, effectiveStats } from '../statics';
import { hasKeywordWithStatics } from '../../services/rules';
import { payNonManaCosts, candidatesFor, costNeeds } from '../abilityCosts';
import { applyMutations, beginPhaseTriggers, tokenLikenessPick, completeAsEntersChoice } from '../mutations';
import { answerResolutionChoice } from '../resolutionChoices';
import { tokenCopySpec } from '../tokens';
import { stripUntilEndOfTurn } from '../temporary';
import { sequencedTargetLegal } from '../sequencedTargets';
import { declareAttackers } from '../attackers';
import { putIntoGraveyardThisTurn } from '../graveyardArrivalLedger';
import { matchTriggeredAbilities } from '../abilityTriggers';
import { resolveScriptedItem } from '../resolution';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';
import { zoneTargetCandidates } from '../zoneTargets';
import { validateAiAction } from '../../services/aiValidation';
import { generateDummyActions, aiNinjutsuPlan } from '../../services/dummyAi';

let seq = 0;
const card = (name, owner, extra = {}) => {
  const base = fixture.cards.find(c => c.name === name); expect(base, name).toBeTruthy();
  return { ...base, instanceId: `${owner}_lk_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, tapped: false, ...extra };
};
const ctx = { forceStackTriggers: true, deferTriggerAnnouncement: true };
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionChoice; i++) { const r = resolveScriptedItem(n, n.stack.at(-1), ctx); if (!r.state) break; n = r.state; } return n; };
const ENGINE = SEATS.filter(s => s !== 'player');
const names = cards => (cards || []).map(c => c.name);
const fallback = s => s.logHistory.some(l => /\[Enactor\]|\[Validator\]|Could not resolve/.test(l));
const planned = (s, who, type = 'ACTIVATE_ABILITY') => { const a = generateDummyActions(viewFor(s, who)).actions.find(x => x.type === type); return a ? swapAction(a, who, 'ai') : undefined; };
const act = (s, who, action) => fromView(applyAiAction(viewFor(s, who), swapAction(action, who, 'ai'), ctx).state, who);
const validate = (s, who, action) => validateAiAction(viewFor(s, who), swapAction(action, who, 'ai'));
const table = (who, over = {}) => ({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }), ...over });
const forests = (who, n) => Array.from({ length: n }, () => card('Forest', who));
const tokensOf = (s, who) => s[who + 'Battlefield'].filter(c => c.isToken);
const face = c => [c.name, c.typeLine, Number(c.power), Number(c.toughness), c.colors];
const line4 = c => [c.name, c.typeLine, c.power, c.toughness];
const bare = e => Object.fromEntries(Object.entries(e).filter(([k]) => k !== 'raw'));
// The table's activation for the human (Tabletop's beginAbilityActivation):
// the target first, an {X} charged from its mana value, `mana` lands tapped,
// the other costs paid with `chosen`, then the item on the stack.
const humanActivate = (s, source, ability, { targetCardId = null, xValue = null, mana = 0, chosen = {} } = {}) => {
  let owed = mana;
  const tapped = { ...s, playerBattlefield: s.playerBattlefield.map(c => /\bLand\b/.test(c.typeLine) && c.instanceId !== source.instanceId && !c.tapped && owed-- > 0 ? { ...c, tapped: true } : c) };
  const paid = payNonManaCosts(tapped, ability, source, 'player', chosen);
  expect(paid.ok).not.toBe(false);
  const pushed = { ...paid.state, stack: [...paid.state.stack, abilityItem(source, ability, 'player', { targetCardId, costPaid: paid.paid, ...(xValue === null ? {} : { xValue }) })] };
  return applyMutations(pushed, paid.mutations, 'player', {});
};

describe('Lazotep Quarry (EDHREC cluster 533)', () => {
  const zombify = c => compileAbilities(c).find(a => a.kind === 'activated');
  it('reads the exile of a creature card with mana value X from its own graveyard and the 4/4 black Zombie copy; its X is the card', () => {
    const quarry = card('Lazotep Quarry', 'ai'), ab = zombify(quarry);
    expect([ab.effects.map(bare), ab.timing, ab.confidence]).toEqual([[
      { kind: 'exileTarget', target: 'card', zone: 'graveyard', cardTypes: ['creature'], audience: 'own', mvX: true },
      { kind: 'tokenCopyOfSubject', exceptPT: { power: 4, toughness: 4 }, setColors: ['B'], setSubtypes: ['Zombie'] }], 'sorcery', 'parsed']);
    expect([xBoundToTargetMv(ab), !!graveyardExileRiderShape(ab)]).toEqual([true, true]);
    expect(triggerTargetSpec(ab, quarry)).toMatchObject({ zone: 'graveyard', ownSideOnly: true, hint: 'creature card in your graveyard (X is its mana value)' });
    // The same words without an {X} to bind (a loyalty −X) stay unread, and nothing but the rung emits them.
    expect(graveyardExileRiderShape({ ...ab, kind: 'loyalty', costs: [{ kind: 'loyalty', x: -1 }] })).toBe(null);
    expect(toMutations(ab, { controller: 'ai', sourceCard: quarry, state: table('ai'), targetId: 'x', xValue: 2 })).toEqual([]);
    // The Scarab God's unbound exile reads as before.
    const god = compileAbilities(card('The Scarab God', 'ai')).find(a => a.kind === 'activated');
    expect([god.effects[0].mvX, xBoundToTargetMv(god), !!graveyardExileRiderShape(god)]).toEqual([undefined, false, true]);
  });

  it.each(ENGINE)('%s sacrifices the Quarry for the costliest creature card it can pay for: its Craw Wurm, a 4/4 black Zombie', who => {
    const quarry = card('Lazotep Quarry', who);
    const s = table(who, { [who + 'Battlefield']: [quarry, ...forests(who, 8)], [who + 'Graveyard']: [card('Grizzly Bears', who), card('Craw Wurm', who), card('Sol Ring', who)] });
    const wurm = s[who + 'Graveyard'][1];
    const action = planned(s, who);
    expect(action).toMatchObject({ type: 'ACTIVATE_ABILITY', cardId: quarry.instanceId, targetCardId: wurm.instanceId });
    expect(validate(s, who, action).ok).toBe(true);
    const paid = act(s, who, action);
    expect([paid.stack.map(i => [i.card.name, i.xValue, i.targetCardId]), names(paid[who + 'Graveyard']), paid[who + 'Battlefield'].filter(c => c.tapped).length])
      .toEqual([[['Lazotep Quarry Ability', 6, wurm.instanceId]], ['Grizzly Bears', 'Craw Wurm', 'Sol Ring', 'Lazotep Quarry'], 8]);
    const done = drain(paid);
    expect([tokensOf(done, who).map(face), names(done[who + 'Exile']), names(done[who + 'Graveyard'])])
      .toEqual([[['Craw Wurm', 'Token Creature — Zombie', 4, 4, ['B']]], ['Craw Wurm'], ['Grizzly Bears', 'Sol Ring', 'Lazotep Quarry']]);
    expect(tokensOf(done, who)[0]).toMatchObject({ manaCost: '{4}{G}{G}', cmc: 6, color: 'black' });
    expect(fallback(done)).toBe(false);
    // The exception is a copiable value: a copy of the token is a 4/4 black Zombie too (CR 707.9b).
    expect(face(tokenCopySpec(tokensOf(done, who)[0], { controller: who }))).toEqual(['Craw Wurm', 'Token Creature — Zombie', 4, 4, ['B']]);
  });

  it.each(ENGINE)('%s with five Forests pays for the Hill Giant (X=4) rather than the Craw Wurm it cannot afford; with four lands in all it keeps its Quarry', who => {
    const quarry = card('Lazotep Quarry', who);
    const s = table(who, { [who + 'Battlefield']: [quarry, ...forests(who, 6)], [who + 'Graveyard']: [card('Craw Wurm', who), card('Hill Giant', who), card('Wind Drake', who)] });
    const action = planned(s, who);
    expect(action).toMatchObject({ targetCardId: s[who + 'Graveyard'][1].instanceId });
    const done = drain(act(s, who, action));
    expect([tokensOf(done, who).map(face), names(done[who + 'Graveyard']), done[who + 'Battlefield'].filter(c => c.tapped).length])
      .toEqual([[['Hill Giant', 'Token Creature — Zombie', 4, 4, ['B']]], ['Craw Wurm', 'Wind Drake', 'Lazotep Quarry'], 6]);
    expect(fallback(done)).toBe(false);
    const few = { ...s, [who + 'Battlefield']: [quarry, ...forests(who, 3)] };
    expect(planned(few, who)).toBeUndefined();
    // Nothing but creature cards in its graveyard: nothing to activate it for.
    expect(planned({ ...s, [who + 'Graveyard']: [card('Sol Ring', who)] }, who)).toBeUndefined();
    // An opponent's turn is no time for a sorcery-speed ability.
    const foe = SEATS.find(x => x !== who);
    expect(validate({ ...s, activePlayer: foe }, who, action)).toMatchObject({ ok: false });
  });

  it('the human is offered only the creature cards in their own graveyard, pays X=3 for the Wind Drake by sacrificing a Desert, and the Zombie flies', () => {
    const quarry = card('Lazotep Quarry', 'player'), desert = card('Desert', 'player');
    const s = human(table('player', { playerBattlefield: [quarry, desert, ...forests('player', 5)],
      playerGraveyard: [card('Wind Drake', 'player'), card('Sol Ring', 'player'), card('Craw Wurm', 'player')], aiGraveyard: [card('Hill Giant', 'ai')] }), 'player');
    const ab = zombify(quarry), drake = s.playerGraveyard[0];
    expect(names(zoneTargetCandidates(s, { ...triggerTargetSpec(ab, quarry), sourceCard: quarry }, 'player'))).toEqual(['Wind Drake', 'Craw Wurm']);
    // "Sacrifice a Desert": the Quarry itself or the other Desert, never a Forest.
    expect(names(candidatesFor(s, 'player', costNeeds(ab, quarry)[0].atom, quarry))).toEqual(['Lazotep Quarry', 'Desert']);
    const done = drain(humanActivate(s, quarry, ab, { targetCardId: drake.instanceId, xValue: 3, mana: 5, chosen: { 0: [desert.instanceId] } }));
    const [zombie] = tokensOf(done, 'player');
    expect([face(zombie), zombie.keywords, zombie.rulesText, names(done.playerExile), names(done.playerGraveyard), done.playerBattlefield.find(c => c.name === 'Lazotep Quarry').tapped])
      .toEqual([['Wind Drake', 'Token Creature — Zombie', 4, 4, ['B']], ['Flying'], 'Flying', ['Wind Drake'], ['Sol Ring', 'Craw Wurm', 'Desert'], true]);
    expect(fallback(done)).toBe(false);
  });

  it('the card gone from the graveyard, or no longer of the mana value paid, the ability does nothing (CR 608.2b); the Desert stays sacrificed', () => {
    const quarry = card('Lazotep Quarry', 'player');
    const s = human(table('player', { playerBattlefield: [quarry, ...forests('player', 5)], playerGraveyard: [card('Grizzly Bears', 'player'), card('Hill Giant', 'player')] }), 'player');
    const [bears, giant] = s.playerGraveyard;
    const paid = humanActivate(s, quarry, zombify(quarry), { targetCardId: bears.instanceId, xValue: 2, mana: 4, chosen: { 0: [quarry.instanceId] } });
    const gone = drain({ ...paid, playerGraveyard: paid.playerGraveyard.filter(c => c.instanceId !== bears.instanceId) });
    expect([tokensOf(gone, 'player').length, names(gone.playerGraveyard), gone.stack.length]).toEqual([0, ['Hill Giant', 'Lazotep Quarry'], 0]);
    expect(gone.logHistory.some(l => /\[Fizzle\] "Lazotep Quarry" no longer has a legal creature card in your graveyard/.test(l))).toBe(true);
    // X=2 was paid; aimed at the Hill Giant (mana value 4) it exiles nothing.
    const wrong = drain({ ...paid, stack: paid.stack.map(i => ({ ...i, targetCardId: giant.instanceId })) });
    expect([tokensOf(wrong, 'player').length, names(wrong.playerGraveyard), names(wrong.playerExile)]).toEqual([0, ['Grizzly Bears', 'Hill Giant', 'Lazotep Quarry'], []]);
    expect(wrong.logHistory.some(l => /\[Fizzle\] "Lazotep Quarry": "Hill Giant" is not a card with mana value 2/.test(l))).toBe(true);
  });
});

describe('Likeness Looter (EDHREC cluster 533)', () => {
  const likeness = c => compileAbilities(c).find(a => a.kind === 'activated' && a.effects.some(e => e.kind === 'becomeCopyFromGraveyard'));
  const LINE = '{X}: This creature becomes a copy of target creature card in your graveyard with mana value X, except it has flying and this ability. Activate only as a sorcery.';
  const islands = (who, n) => Array.from({ length: n }, () => card('Island', who));

  it('reads the copy of a creature card in its own graveyard with mana value X, flying and this ability kept, at sorcery speed', () => {
    const looter = card('Likeness Looter', 'ai'), ab = likeness(looter);
    expect([ab.effects.map(bare), ab.timing, ab.confidence, ab.raw]).toEqual([[
      { kind: 'becomeCopyFromGraveyard', filter: 'creature', untilEndOfTurn: false, keepOwnAbility: true, mvX: true, keywords: ['flying'] }], 'sorcery', 'parsed', LINE]);
    expect([xBoundToTargetMv(ab), soleBecomeCopyFromGraveyard(ab)]).toEqual([true, { filter: 'creature', untilEndOfTurn: false, keepOwnAbility: true, mvX: true, keywords: ['flying'] }]);
    expect(triggerTargetSpec(ab, looter)).toMatchObject({ zone: 'graveyard', ownSideOnly: true, hint: 'creature card in your graveyard (X is its mana value)' });
    // Without an {X} of its own the sentence is not served.
    expect(soleBecomeCopyFromGraveyard({ ...ab, costs: [{ kind: 'tap' }] })).toBe(null);
  });

  it.each(ENGINE)('%s pays X=6 and its Looter becomes Craw Wurm for good: a 6/4 with flying and this ability, its counter, damage and tapped state untouched', who => {
    const looter = card('Likeness Looter', who, { counters: { '+1/+1': 1 }, tapped: true, damageMarked: 1 });
    const s = table(who, { [who + 'Battlefield']: [looter, ...islands(who, 8)], [who + 'Graveyard']: [card('Grizzly Bears', who), card('Craw Wurm', who), card('Sol Ring', who)] });
    const wurm = s[who + 'Graveyard'][1];
    const action = planned(s, who);
    expect(action).toMatchObject({ cardId: looter.instanceId, abilityId: likeness(looter).id, targetCardId: wurm.instanceId });
    expect(validate(s, who, action).ok).toBe(true);
    const paid = act(s, who, action);
    expect([paid.stack.map(i => [i.card.name, i.xValue, i.targetCardId]), paid[who + 'Battlefield'].filter(c => c.name === 'Island' && c.tapped).length])
      .toEqual([[['Likeness Looter Ability', 6, wurm.instanceId]], 6]);
    const done = drain(paid);
    const copy = done[who + 'Battlefield'][0];
    expect([copy.instanceId, copy.name, copy.typeLine, copy.power, copy.toughness, copy.manaCost, copy.cmc, copy.colors, copy.keywords, copy.rulesText])
      .toEqual([looter.instanceId, 'Craw Wurm', 'Creature — Wurm', '6', '4', '{4}{G}{G}', 6, ['G'], ['Flying'], `Flying\n${LINE}`]);
    expect([copy.counters, copy.tapped, copy.damageMarked, effectiveStats(done, copy)]).toMatchObject([{ '+1/+1': 1 }, true, 1, { power: 7, toughness: 5 }]);
    expect([hasKeywordWithStatics(copy, 'flying', computeStatics(done)), names(done[who + 'Graveyard']), copy.temporaryCopy]).toEqual([true, ['Grizzly Bears', 'Craw Wurm', 'Sol Ring'], undefined]);
    expect(done.logHistory.some(l => /"Likeness Looter" becomes a copy of "Craw Wurm", keeping its own ability\./.test(l))).toBe(true);
    expect(fallback(done)).toBe(false);
    // The copy is permanent: cleanup leaves it a Craw Wurm, and it no longer loots.
    expect(compileAbilities(copy).filter(a => a.kind === 'activated').map(a => a.effects[0].kind)).toEqual(['becomeCopyFromGraveyard']);
    // Flying and the ability are copiable values: a token copy of it has both (CR 707.9b).
    expect(tokenCopySpec(copy, { controller: who })).toMatchObject({ name: 'Craw Wurm', power: '6', toughness: '4', keywords: ['Flying'], rulesText: `Flying\n${LINE}` });
    // Nothing in its graveyard costs more than what it is now: it does not pay again.
    expect(planned({ ...done, [who + 'Battlefield']: done[who + 'Battlefield'].map(c => ({ ...c, tapped: false })) }, who)).toBeUndefined();
  });

  it.each(ENGINE)('%s with four Islands becomes the Hill Giant it can pay for; with only a Grizzly Bears to copy (no costlier than itself) it keeps looting', who => {
    const looter = card('Likeness Looter', who);
    const s = table(who, { [who + 'Battlefield']: [looter, ...islands(who, 4)], [who + 'Library']: islands(who, 3),
      [who + 'Graveyard']: [card('Craw Wurm', who), card('Hill Giant', who), card('Grizzly Bears', who)] });
    const action = planned(s, who);
    expect(action).toMatchObject({ abilityId: likeness(looter).id, targetCardId: s[who + 'Graveyard'][1].instanceId });
    const done = drain(act(s, who, action));
    expect([done[who + 'Battlefield'][0].name, done[who + 'Battlefield'][0].power, done[who + 'Battlefield'].filter(c => c.tapped).length]).toEqual(['Hill Giant', '3', 4]);
    expect(fallback(done)).toBe(false);
    const small = { ...s, [who + 'Graveyard']: [card('Grizzly Bears', who), card('Sol Ring', who)] };
    expect(planned(small, who)?.abilityId).not.toBe(likeness(looter).id);
  });

  it('the human is offered the creature cards in their own graveyard, becomes Wind Drake for X=3, and as the Drake becomes Grizzly Bears for X=2', () => {
    const looter = card('Likeness Looter', 'player');
    const s = human(table('player', { playerBattlefield: [looter, ...islands('player', 6)],
      playerGraveyard: [card('Wind Drake', 'player'), card('Sol Ring', 'player'), card('Grizzly Bears', 'player')], aiGraveyard: [card('Craw Wurm', 'ai')] }), 'player');
    const [drake, , bears] = s.playerGraveyard, ab = likeness(looter);
    expect(names(zoneTargetCandidates(s, { ...triggerTargetSpec(ab, looter), sourceCard: looter }, 'player'))).toEqual(['Wind Drake', 'Grizzly Bears']);
    const first = drain(humanActivate(s, looter, ab, { targetCardId: drake.instanceId, xValue: 3, mana: 3 }));
    const asDrake = first.playerBattlefield[0];
    expect([asDrake.name, asDrake.typeLine, asDrake.keywords, asDrake.rulesText, names(first.playerGraveyard)])
      .toEqual(['Wind Drake', 'Creature — Drake', ['Flying'], `Flying\n${LINE}`, ['Wind Drake', 'Sol Ring', 'Grizzly Bears']]);
    // The kept ability is the Drake's own now, and reads its new self.
    const again = likeness(asDrake);
    expect(again.raw).toBe(LINE);
    const second = drain(humanActivate(first, asDrake, again, { targetCardId: bears.instanceId, xValue: 2, mana: 2 }));
    const asBears = second.playerBattlefield[0];
    expect([asBears.name, asBears.typeLine, asBears.power, asBears.toughness, asBears.keywords, asBears.rulesText, asBears.copyOriginal.name])
      .toEqual(['Grizzly Bears', 'Creature — Bear', '2', '2', ['Flying'], `Flying\n${LINE}`, 'Likeness Looter']);
    expect(fallback(second)).toBe(false);
  });

  it('a card gone from the graveyard or of another mana value fizzles it; the Looter gone, nothing becomes a copy (CR 608.2b)', () => {
    const looter = card('Likeness Looter', 'player');
    const s = human(table('player', { playerBattlefield: [looter, ...islands('player', 6)], playerGraveyard: [card('Grizzly Bears', 'player'), card('Hill Giant', 'player')] }), 'player');
    const [bears, giant] = s.playerGraveyard, ab = likeness(looter);
    const paid = humanActivate(s, looter, ab, { targetCardId: bears.instanceId, xValue: 2, mana: 2 });
    const gone = drain({ ...paid, playerGraveyard: [giant] });
    expect([gone.playerBattlefield[0].name, gone.stack.length]).toEqual(['Likeness Looter', 0]);
    expect(gone.logHistory.some(l => /\[Fizzle\] "Likeness Looter" no longer has a legal creature card in its controller's graveyard to copy/.test(l))).toBe(true);
    const wrong = drain({ ...paid, stack: paid.stack.map(i => ({ ...i, targetCardId: giant.instanceId })) });
    expect(wrong.playerBattlefield[0].name).toBe('Likeness Looter');
    expect(wrong.logHistory.some(l => /\[Fizzle\] "Likeness Looter": "Hill Giant" is not a card with mana value 2/.test(l))).toBe(true);
    const left = drain({ ...paid, playerBattlefield: paid.playerBattlefield.filter(c => c.instanceId !== looter.instanceId), playerGraveyard: [...paid.playerGraveyard, looter] });
    expect([names(left.playerBattlefield).includes('Grizzly Bears'), left.stack.length]).toEqual([false, 0]);
    expect(left.logHistory.some(l => /"Likeness Looter" has left the battlefield — nothing becomes a copy of "Grizzly Bears"/.test(l))).toBe(true);
  });
});

describe('Brudiclad, Telchor Engineer (EDHREC cluster 533)', () => {
  const token = (owner, name, power, toughness, extra = {}) => ({ instanceId: `${owner}_tok_${++seq}`, owner, name, typeLine: `Token Creature — ${name}`, power, toughness,
    isToken: true, rulesText: '', keywords: [], colors: ['G'], counters: {}, enteredAt: seq, summoningSickness: false, tapped: false, ...extra });
  const treasure = owner => ({ instanceId: `${owner}_tok_${++seq}`, owner, name: 'Treasure', typeLine: 'Token Artifact — Treasure', isToken: true,
    rulesText: '{T}, Sacrifice this token: Add one mana of any color.', keywords: [], colors: [], counters: {}, enteredAt: seq, tapped: false });
  const combat = (s, who) => beginPhaseTriggers({ ...s, currentPhase: 'beginCombat', activePlayer: who, priorityPlayer: who, stack: [], phaseTriggersFiredFor: null }, ctx);
  const line = c => [c.name, c.typeLine, Number(c.power), Number(c.toughness)];

  it('reads the Myr and then the choice of a token every other token becomes a copy of', () => {
    const brudiclad = card('Brudiclad, Telchor Engineer', 'ai');
    const trigger = compileAbilities(brudiclad).find(a => a.kind === 'triggered');
    expect([trigger.trigger, trigger.effects.map(e => e.kind), trigger.confidence]).toEqual(['At the beginning of combat on your turn', ['token', 'tokensBecomeCopy'], 'parsed']);
    expect(toMutations(trigger, { controller: 'ai', sourceCard: brudiclad, state: table('ai') }).map(m => m.type)).toEqual(['CREATE_TOKEN', 'TOKENS_BECOME_COPY']);
  });

  it.each(ENGINE)('%s makes its Myr, chooses its 5/5 Wurm token, and the Myr, the Saproling and the Treasure each become a Wurm, keeping counters and tapped state', who => {
    const brudiclad = card('Brudiclad, Telchor Engineer', who);
    const wurm = token(who, 'Wurm', 5, 5, { keywords: ['Trample'], rulesText: 'Trample' }), saproling = token(who, 'Saproling', 1, 1, { counters: { '+1/+1': 2 }, tapped: true, damageMarked: 1 });
    const gold = treasure(who), bears = card('Grizzly Bears', who);
    const s = table(who, { [who + 'Battlefield']: [brudiclad, wurm, saproling, gold, bears] });
    const done = drain(combat(s, who));
    const tokens = tokensOf(done, who);
    expect(tokens.map(line)).toEqual(Array(4).fill(['Wurm', 'Token Creature — Wurm', 5, 5]));
    expect(tokens.every(c => c.isToken && c.rulesText === 'Trample' && hasKeywordWithStatics(c, 'haste', computeStatics(done)))).toBe(true);
    const was = done[who + 'Battlefield'].find(c => c.instanceId === saproling.instanceId);
    expect([was.counters, was.tapped, was.damageMarked, effectiveStats(done, was)]).toMatchObject([{ '+1/+1': 2 }, true, 1, { power: 7, toughness: 7 }]);
    // The Treasure is a Wurm now and makes no mana; the nontoken Bears and the chosen Wurm are untouched.
    expect(compileAbilities(done[who + 'Battlefield'].find(c => c.instanceId === gold.instanceId)).some(a => a.kind === 'mana')).toBe(false);
    expect([line(done[who + 'Battlefield'].find(c => c.instanceId === bears.instanceId)), done[who + 'Battlefield'].find(c => c.instanceId === wurm.instanceId)]).toEqual([['Grizzly Bears', 'Creature — Bear', 2, 2], wurm]);
    expect(done.logHistory.some(l => /"Brudiclad, Telchor Engineer": \w+ chooses "Wurm" — each other token \w+ controls becomes a copy of it\./.test(l))).toBe(true);
    expect(fallback(done)).toBe(false);
    // A copy for good: nothing to restore at cleanup, and a copy of one of them is a Wurm.
    expect([tokens.some(c => c.temporaryCopy), line(tokenCopySpec(was, { controller: who }))]).toEqual([false, ['Wurm', 'Token Creature — Wurm', 5, 5]]);
  });

  it.each(ENGINE)('%s with only the new Myr, or with tokens no smaller than it, chooses none; it never trades a 5/5 for 2/1s', who => {
    const brudiclad = card('Brudiclad, Telchor Engineer', who);
    const alone = drain(combat(table(who, { [who + 'Battlefield']: [brudiclad] }), who));
    expect(tokensOf(alone, who).map(line)).toEqual([['Phyrexian Myr Token', 'Token Artifact Creature — Phyrexian Myr', 2, 1]]);
    expect(alone.logHistory.some(l => /controls one token — no other token becomes a copy/.test(l))).toBe(true);
    // Two Myr already: every choice changes nothing, so none is made.
    const myrs = drain(combat(alone, who));
    expect(tokensOf(myrs, who).map(c => c.name)).toEqual(['Phyrexian Myr Token', 'Phyrexian Myr Token']);
    expect(myrs.logHistory.some(l => /chooses no token/.test(l))).toBe(true);
    const wurms = [token(who, 'Wurm', 5, 5), token(who, 'Wurm', 5, 5)];
    expect(tokenLikenessPick(alone, [...wurms, ...tokensOf(alone, who)])?.name).toBe('Wurm');
    expect(tokenLikenessPick(alone, wurms)).toBe(null);
  });

  it('the human is asked after the Myr is made: they choose the Myr and their Wurm token and Treasure become Myr; choosing none leaves them', () => {
    const brudiclad = card('Brudiclad, Telchor Engineer', 'player'), wurm = token('player', 'Wurm', 5, 5), gold = treasure('player');
    const s = human(table('player', { playerBattlefield: [brudiclad, wurm, gold, card('Grizzly Bears', 'player')] }), 'player');
    const asked = drain(combat(s, 'player'));
    const request = asked.pendingResolutionChoice;
    expect(request).toMatchObject({ resumeKey: 'tokensBecomeCopy', kind: 'cards', who: 'player', min: 0, max: 1, sourceCardName: 'Brudiclad, Telchor Engineer' });
    expect(names(request.cards)).toEqual(['Wurm', 'Treasure', 'Phyrexian Myr Token']);
    const myr = request.cards[2];
    const chosen = drain(answerResolutionChoice(asked, [myr.instanceId], ctx));
    expect([chosen.pendingResolutionChoice || null, chosen.stack.length, tokensOf(chosen, 'player').map(line)])
      .toEqual([null, 0, Array(3).fill(['Phyrexian Myr Token', 'Token Artifact Creature — Phyrexian Myr', 2, 1])]);
    expect(fallback(chosen)).toBe(false);
    const none = drain(answerResolutionChoice(asked, [], ctx));
    expect([none.pendingResolutionChoice || null, none.stack.length, tokensOf(none, 'player').map(c => c.name)]).toEqual([null, 0, ['Wurm', 'Treasure', 'Phyrexian Myr Token']]);
    expect(none.logHistory.some(l => /"Brudiclad, Telchor Engineer": PLAYER chooses no token/.test(l))).toBe(true);
    // A card that is not one of the offered tokens asks again.
    expect(answerResolutionChoice(asked, [brudiclad.instanceId], ctx).pendingResolutionChoice?.resumeKey).toBe('tokensBecomeCopy');
  });
});

describe('Saheeli, Sublime Artificer (EDHREC cluster 533)', () => {
  const minus = c => compileAbilities(c).find(a => a.kind === 'loyalty');
  const servo = (owner, extra = {}) => ({ instanceId: `${owner}_tok_${++seq}`, owner, name: 'Servo Token', typeLine: 'Token Artifact Creature — Servo', power: 1, toughness: 1,
    isToken: true, rulesText: '', keywords: [], colors: [], counters: {}, enteredAt: seq, summoningSickness: false, tapped: false, ...extra });
  const saheeli = (owner, loyalty = 5) => card('Saheeli, Sublime Artificer', owner, { counters: { loyalty } });
  const find = (s, who, id) => s[who + 'Battlefield'].find(c => c.instanceId === id);
  // The table's sequenced session for the human: both targets, then the loyalty.
  const humanMinus = (s, walker, ids) => {
    const paid = payNonManaCosts(s, minus(walker), walker, 'player', {});
    expect(paid.ok).not.toBe(false);
    return applyMutations({ ...paid.state, stack: [...paid.state.stack, abilityItem(walker, minus(walker), 'player', { targetCardIds: ids, targetCardId: ids[0], costPaid: paid.paid })] }, paid.mutations, 'player', {});
  };

  it('reads two targets in printed order — your artifact, then your artifact or creature — and the copy until end of turn, an artifact in addition', () => {
    const walker = saheeli('ai'), ab = minus(walker);
    expect([ab.costs, ab.effects.map(bare), ab.timing, ab.confidence]).toEqual([[{ kind: 'loyalty', amount: -2 }],
      [{ kind: 'targetBecomesCopy', targets: ['artifact you control', 'artifact or creature you control'], untilEndOfTurn: true, addTypes: ['Artifact'] }], 'sorcery', 'parsed']);
    expect(sequencedTargetSpecs(ab).map(spec => [spec.label, !!spec.ownSideOnly])).toEqual([['your artifact', true], ['your artifact or creature', true]]);
  });

  it.each(ENGINE)('%s in its first main phase makes its Servo a copy of its Craw Wurm until end of turn — an Artifact Creature — Wurm — and cleanup makes it a Servo again', who => {
    const walker = saheeli(who), token = servo(who, { counters: { '+1/+1': 1 } }), ring = card('Sol Ring', who), wurm = card('Craw Wurm', who), bears = card('Grizzly Bears', who);
    const s = table(who, { [who + 'Battlefield']: [walker, token, ring, wurm, bears] });
    const action = planned(s, who);
    expect(action).toMatchObject({ type: 'ACTIVATE_ABILITY', cardId: walker.instanceId, targetCardIds: [token.instanceId, wurm.instanceId] });
    expect(validate(s, who, action).ok).toBe(true);
    const done = drain(act(s, who, action));
    const copy = find(done, who, token.instanceId);
    expect([copy.name, copy.typeLine, copy.power, copy.toughness, copy.manaCost, copy.isToken, copy.temporaryCopy, copy.counters, effectiveStats(done, copy)])
      .toMatchObject(['Craw Wurm', 'Token Artifact Creature — Wurm', '6', '4', '{4}{G}{G}', true, true, { '+1/+1': 1 }, { power: 7, toughness: 5 }]);
    expect([find(done, who, walker.instanceId).counters.loyalty, line4(find(done, who, wurm.instanceId)), find(done, who, ring.instanceId).name]).toEqual([3, ['Craw Wurm', 'Creature — Wurm', '6', '4'], 'Sol Ring']);
    expect(done.logHistory.some(l => /"Servo Token" becomes a copy of "Craw Wurm" until end of turn\./.test(l))).toBe(true);
    expect(fallback(done)).toBe(false);
    // The copy effect ends at cleanup; the counter stays.
    expect(stripUntilEndOfTurn(copy)).toMatchObject({ name: 'Servo Token', typeLine: 'Token Artifact Creature — Servo', power: 1, toughness: 1, counters: { '+1/+1': 1 }, isToken: true });
    expect(stripUntilEndOfTurn(copy).temporaryCopy).toBeUndefined();
    // A token copy made while it lasts copies what it is now (CR 707.3).
    expect(tokenCopySpec(copy, { controller: who })).toMatchObject({ name: 'Craw Wurm', typeLine: 'Token Artifact Creature — Wurm', power: '6', toughness: '4' });
  });

  it.each(ENGINE)('%s holds the −2 after combat, with a tapped or just-arrived artifact, with no creature bigger than its artifact, and at 2 loyalty', who => {
    const walker = saheeli(who), token = servo(who), wurm = card('Craw Wurm', who);
    const s = table(who, { [who + 'Battlefield']: [walker, token, wurm] });
    expect(planned(s, who)).toMatchObject({ targetCardIds: [token.instanceId, wurm.instanceId] });
    expect(planned({ ...s, currentPhase: 'main2' }, who)).toBeUndefined();
    expect(planned({ ...s, [who + 'Battlefield']: [walker, { ...token, tapped: true }, wurm] }, who)).toBeUndefined();
    expect(planned({ ...s, [who + 'Battlefield']: [walker, { ...token, summoningSickness: true }, wurm] }, who)).toBeUndefined();
    expect(planned({ ...s, [who + 'Battlefield']: [walker, token, card('Ornithopter', who)] }, who)).toBeUndefined();
    expect(planned({ ...s, [who + 'Battlefield']: [saheeli(who, 2), token, wurm] }, who)).toBeUndefined();
  });

  it("the human's first target must be their artifact and the second another artifact or creature of theirs; Sol Ring becomes an Artifact Creature — Bear until end of turn", () => {
    const walker = saheeli('player'), ring = card('Sol Ring', 'player'), bears = card('Grizzly Bears', 'player'), theirs = card('Ornithopter', 'ai');
    const s = human(table('player', { playerBattlefield: [walker, ring, bears, card('Forest', 'player')], aiBattlefield: [theirs] }), 'player');
    const specs = sequencedTargetSpecs(minus(walker));
    const legal = (i, c) => sequencedTargetLegal(s, specs[i], c.instanceId, walker, 'player');
    expect([legal(0, ring), legal(0, bears), legal(0, theirs), legal(1, ring), legal(1, bears), legal(1, theirs), legal(1, s.playerBattlefield[3])])
      .toEqual([true, false, false, true, true, false, false]);
    const done = drain(humanMinus(s, walker, [ring.instanceId, bears.instanceId]));
    const copy = find(done, 'player', ring.instanceId);
    expect([copy.name, copy.typeLine, copy.power, copy.toughness, copy.rulesText, find(done, 'player', walker.instanceId).counters.loyalty])
      .toEqual(['Grizzly Bears', 'Artifact Creature — Bear', '2', '2', '', 3]);
    // It is no Sol Ring while the copy lasts, and is one again after cleanup.
    expect([compileAbilities(copy).some(a => a.kind === 'mana'), compileAbilities(stripUntilEndOfTurn(copy)).some(a => a.kind === 'mana'), stripUntilEndOfTurn(copy).typeLine]).toEqual([false, true, 'Artifact']);
    expect(fallback(done)).toBe(false);
  });

  it('either target gone or illegal as it resolves, nothing becomes a copy (the loyalty stays paid); the same permanent twice is refused', () => {
    const walker = saheeli('player'), ring = card('Sol Ring', 'player'), bears = card('Grizzly Bears', 'player');
    const s = human(table('player', { playerBattlefield: [walker, ring, bears] }), 'player');
    const paid = humanMinus(s, walker, [ring.instanceId, bears.instanceId]);
    const gone = drain({ ...paid, playerBattlefield: paid.playerBattlefield.filter(c => c.instanceId !== bears.instanceId) });
    expect([find(gone, 'player', ring.instanceId).name, find(gone, 'player', walker.instanceId).counters.loyalty, gone.stack.length]).toEqual(['Sol Ring', 3, 0]);
    expect(gone.logHistory.some(l => /\[Fizzle\] "Saheeli, Sublime Artificer": one of its targets has left the battlefield — it does nothing\./.test(l))).toBe(true);
    const twice = drain(humanMinus(s, walker, [ring.instanceId, ring.instanceId]));
    expect(find(twice, 'player', ring.instanceId).name).toBe('Sol Ring');
    expect(validate({ ...s, seats: { ...s.seats, player: { kind: 'ai', personaId: 'chandra' } } }, 'player',
      { type: 'ACTIVATE_ABILITY', cardId: walker.instanceId, abilityId: minus(walker).id, targetCardIds: [ring.instanceId, ring.instanceId] })).toMatchObject({ ok: false });
  });
});

describe('Gogo, Mysterious Mime (EDHREC cluster 533)', () => {
  const GOGO = 'Gogo, Mysterious Mime';
  const mimic = c => compileAbilities(c).find(a => a.kind === 'triggered');
  const combat = (s, who) => beginPhaseTriggers({ ...s, currentPhase: 'beginCombat', activePlayer: who, priorityPlayer: who, stack: [], phaseTriggersFiredFor: null }, ctx);
  const find = (s, who, id) => s[who + 'Battlefield'].find(c => c.instanceId === id);
  const hasty = (s, c) => hasKeywordWithStatics(c, 'haste', computeStatics(s));

  it('reads the optional copy of another creature it controls until end of turn under its own name, and the pair’s +2/+0, haste and attack', () => {
    const gogo = card(GOGO, 'ai'), trigger = mimic(gogo);
    expect([trigger.trigger, trigger.effects.map(bare), trigger.confidence]).toEqual(['At the beginning of combat on your turn', [
      { kind: 'becomeCopyOfTarget', target: 'another creature you control', untilEndOfTurn: true, keepOwnAbility: false, keepName: true, targetMin: 0 },
      { kind: 'copyPairBoost', power: 2, toughness: 0, keywords: ['haste'], mustAttack: true }], 'parsed']);
    const spec = triggerTargetSpec(trigger, gogo);
    expect([spec.ownSideOnly, spec.legal(card('Grizzly Bears', 'ai'), null), spec.legal(card('Sol Ring', 'ai'), null), spec.legal(gogo, null)]).toEqual([true, true, false, false]);
    // The boost alone, with no copy made before it, does nothing.
    const bears = card('Grizzly Bears', 'ai'), s = table('ai', { aiBattlefield: [gogo, bears] });
    expect(toMutations({ ...trigger, effects: [trigger.effects[1]] }, { controller: 'ai', sourceCard: gogo, state: s, targetId: bears.instanceId })).toEqual([]);
    expect(toMutations(trigger, { controller: 'ai', sourceCard: gogo, state: s, targetId: null })).toEqual([]);
  });

  it.each(ENGINE)('%s: a summoning-sick Gogo becomes its Craw Wurm until end of turn, still named Gogo; both are 8/4 with haste and attack; cleanup gives Gogo back', who => {
    const gogo = card(GOGO, who, { summoningSickness: true, counters: { '+1/+1': 1 } }), wurm = card('Craw Wurm', who), bears = card('Grizzly Bears', who);
    const done = drain(combat(table(who, { [who + 'Battlefield']: [gogo, wurm, bears] }), who));
    const copy = find(done, who, gogo.instanceId), original = find(done, who, wurm.instanceId);
    expect([copy.name, copy.typeLine, copy.power, copy.toughness, copy.manaCost, copy.rulesText, copy.temporaryCopy, copy.counters])
      .toEqual([GOGO, 'Creature — Wurm', '6', '4', '{4}{G}{G}', '', true, { '+1/+1': 1 }]);
    expect([effectiveStats(done, copy), effectiveStats(done, original), hasty(done, copy), hasty(done, original), copy.mustAttackThisTurn, original.mustAttackThisTurn, find(done, who, bears.instanceId).mustAttackThisTurn])
      .toMatchObject([{ power: 9, toughness: 5 }, { power: 8, toughness: 4 }, true, true, true, true, undefined]);
    expect(done.logHistory.some(l => /"Gogo, Mysterious Mime" becomes a copy of "Craw Wurm" until end of turn\./.test(l))).toBe(true);
    expect(fallback(done)).toBe(false);
    // Both must attack: declared with nobody named, Gogo and the Wurm are sent in and the Bears stays home.
    const declared = declareAttackers({ ...done, currentPhase: 'declareAttackers' }, who, [], { defaultDefender: SEATS.find(x => x !== who) }).state;
    expect(declared[who + 'Battlefield'].filter(c => c.attacking).map(c => c.name).sort()).toEqual(['Craw Wurm', GOGO]);
    // The copy, the bonus and the haste end at cleanup; the counter stays.
    const back = stripUntilEndOfTurn(copy);
    expect([back.name, back.typeLine, back.power, back.toughness, back.manaCost, back.temporaryCopy, back.tempPower || 0, back.counters, mimic(back)?.effects.length])
      .toEqual([GOGO, 'Legendary Creature — Wizard', '2', '2', '{3}{R}', undefined, 0, { '+1/+1': 1 }, 2]);
  });

  it.each(ENGINE)('%s with no other creature leaves Gogo as it is and nothing is pumped', who => {
    const gogo = card(GOGO, who), ring = card('Sol Ring', who);
    const done = drain(combat(table(who, { [who + 'Battlefield']: [gogo, ring] }), who));
    expect([find(done, who, gogo.instanceId), done.stack.length]).toEqual([gogo, 0]);
    expect(fallback(done)).toBe(false);
  });

  it('the human is asked for the creature (the table’s click), may decline, and may copy the legendary Scarab God: Gogo keeps its name, so both stay', () => {
    const gogo = card(GOGO, 'player'), god = card('The Scarab God', 'player'), theirs = card('Craw Wurm', 'ai');
    const s = human(table('player', { playerBattlefield: [gogo, god], aiBattlefield: [theirs] }), 'player');
    const stacked = combat(s, 'player'), item = stacked.stack.at(-1);
    expect([resolveScriptedItem(stacked, item, ctx).handled, sequencedTargetLegal(stacked, triggerTargetSpec(mimic(gogo), gogo), theirs.instanceId, gogo, 'player')]).toEqual([false, false]);
    const declined = resolveScriptedItem(stacked, item, { ...ctx, skipTargeting: true }).state;
    expect([find(declined, 'player', gogo.instanceId), find(declined, 'player', god.instanceId), declined.stack.length]).toEqual([gogo, god, 0]);
    const done = drain({ ...stacked, stack: [{ ...item, targetCardId: god.instanceId }] });
    const copy = find(done, 'player', gogo.instanceId);
    expect([copy.name, copy.typeLine, copy.power, names(done.playerBattlefield), names(done.playerGraveyard), effectiveStats(done, copy).power, effectiveStats(done, find(done, 'player', god.instanceId)).power])
      .toEqual([GOGO, 'Legendary Creature — God', '5', [GOGO, 'The Scarab God'], [], 7, 7]);
    expect(fallback(done)).toBe(false);
  });

  it('the creature gone before it resolves, Gogo copies nothing and nothing is pumped', () => {
    const gogo = card(GOGO, 'player'), bears = card('Grizzly Bears', 'player');
    const s = human(table('player', { playerBattlefield: [gogo, bears] }), 'player');
    const stacked = combat(s, 'player'), item = stacked.stack.at(-1);
    const gone = drain({ ...stacked, playerBattlefield: [gogo], playerGraveyard: [bears], stack: [{ ...item, targetCardId: bears.instanceId }] });
    expect([find(gone, 'player', gogo.instanceId), gone.stack.length]).toEqual([gogo, 0]);
  });
});

describe('Thousand-Faced Shadow (EDHREC cluster 533)', () => {
  const SHADOW = 'Thousand-Faced Shadow';
  const entry = c => compileAbilities(c).find(a => a.kind === 'triggered');
  const attacker = (name, owner, defender, extra = {}) => card(name, owner, { attacking: true, attackingPlayer: defender, tapped: true, blockedBy: [], ...extra });
  const blocksDone = (who, over = {}) => fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'declareBlockers',
    attackersDeclared: true, blocksDeclared: true, blockTriggersFired: true, blocksDeclaredBy: { player: true, ai: true, ai2: true, ai3: true }, ...over });
  const islands = (who, n) => Array.from({ length: n }, () => card('Island', who));
  const creatures = (s, who) => s[who + 'Battlefield'].filter(c => /Creature/.test(c.typeLine)).map(c => [c.name, !!c.isToken, !!c.tapped, c.attackingPlayer || null]);

  it('reads its own entry from its controller’s hand, the "if it’s attacking" condition, and the tapped and attacking copy of another attacker', () => {
    const shadow = card(SHADOW, 'ai'), trigger = entry(shadow);
    expect([trigger.trigger, trigger.entersFromHand, trigger.interveningIf, trigger.effects.map(bare), trigger.confidence]).toEqual(['When this creature enters from your hand', true,
      { kind: 'sourceAttacking' }, [{ kind: 'tokenCopyOfTarget', target: 'another attacking creature', amount: 1, tappedAttacking: true }], 'parsed']);
    const bears = attacker('Grizzly Bears', 'ai', 'ai2'), home = card('Hill Giant', 'ai'), spec = triggerTargetSpec(trigger, shadow);
    expect([spec.legal(bears, null), spec.legal(home, null), spec.legal({ ...shadow, attacking: true }, null)]).toEqual([true, false, false]);
  });

  it.each(ENGINE)('%s ninjutsus it in for its unblocked Grizzly Bears while its Craw Wurm still attacks: the Shadow enters attacking and a Craw Wurm token enters tapped and attacking', who => {
    // The seat after it in turn order: where an engine seat's entering attacker goes with life totals level.
    const foe = SEATS[(SEATS.indexOf(who) + 1) % SEATS.length];
    const shadow = card(SHADOW, who), bears = attacker('Grizzly Bears', who, foe), wurm = attacker('Craw Wurm', who, foe, { counters: { '+1/+1': 1 }, damageMarked: 2 });
    const s = blocksDone(who, { [who + 'Hand']: [shadow], [who + 'Battlefield']: [bears, wurm, ...islands(who, 4)] });
    const action = planned(s, who, 'CYCLE_CARD');
    expect(action).toMatchObject({ type: 'CYCLE_CARD', cardId: shadow.instanceId, returnCardId: bears.instanceId });
    expect(validate(s, who, action).ok).toBe(true);
    const done = drain(act(s, who, action));
    expect(creatures(done, who)).toEqual([['Craw Wurm', false, true, foe], [SHADOW, false, true, foe], ['Craw Wurm', true, true, foe]]);
    const token = tokensOf(done, who)[0];
    // A copy takes neither the counter nor the damage (CR 707.2).
    expect([token.typeLine, token.power, token.toughness, token.counters, token.damageMarked || 0, names(done[who + 'Hand'])]).toMatchObject(['Token Creature — Wurm', '6', '4', {}, 0, ['Grizzly Bears']]);
    expect(fallback(done)).toBe(false);
    // With no other attacker to copy, the 1/1 Shadow is not worth the 2/2 it would replace.
    expect(aiNinjutsuPlan(viewFor(blocksDone(who, { [who + 'Hand']: [shadow], [who + 'Battlefield']: [bears, ...islands(who, 4)] }), who))).toBe(null);
  });

  it.each(ENGINE)('%s: cast from hand it enters from the stack and nothing triggers; put from hand but not attacking, the condition fails', who => {
    const shadow = card(SHADOW, who), wurm = attacker('Craw Wurm', who, 'player');
    const s = table(who, { [who + 'Hand']: [shadow], [who + 'Battlefield']: [wurm, ...islands(who, 4)] });
    const cast = drain(act(s, who, { type: 'CAST_SPELL', cardId: shadow.instanceId }));
    expect([names(cast[who + 'Battlefield']).includes(SHADOW), tokensOf(cast, who).length, cast.stack.length]).toEqual([true, 0, 0]);
    const put = drain(applyMutations(s, [{ type: 'MOVE_CARD', cardId: shadow.instanceId, to: 'battlefield' }], who, ctx));
    expect([names(put[who + 'Battlefield']).includes(SHADOW), tokensOf(put, who).length, put.stack.length]).toEqual([true, 0, 0]);
    const from = zone => matchTriggeredAbilities({ ...shadow, attacking: true }, 'etb', { controller: who, subjectController: who, subject: shadow, state: s, from: { zone, seat: who } }).length;
    expect([from('Hand'), from('Graveyard'), matchTriggeredAbilities({ ...shadow, attacking: true }, 'etb', { controller: who, subjectController: who, subject: shadow, state: s, from: { zone: 'Hand', seat: 'player' } }).length])
      .toEqual([1, 0, 0]);
  });

  it('the human names the attacker to copy (the table’s click), then whom the token attacks; the Shadow itself is no target', () => {
    const shadow = card(SHADOW, 'player'), bears = attacker('Grizzly Bears', 'player', 'ai'), giant = attacker('Hill Giant', 'player', 'ai2');
    const s = human(blocksDone('player', { playerHand: [shadow], playerBattlefield: [bears, giant] }), 'player');
    const entered = applyMutations(s, [{ type: 'MOVE_CARD', cardId: bears.instanceId, to: 'hand' },
      { type: 'NINJUTSU_ENTER', cardId: shadow.instanceId, controller: 'player', defender: 'ai', sourceName: SHADOW }], 'player', ctx);
    const item = entered.stack.at(-1);
    expect([item.card.name, resolveScriptedItem(entered, item, ctx).handled]).toEqual(['Thousand-Faced Shadow ETB Trigger', false]);
    const live = entered.playerBattlefield.find(c => c.name === SHADOW), spec = triggerTargetSpec(entry(live), live);
    expect([sequencedTargetLegal(entered, spec, giant.instanceId, live, 'player'), sequencedTargetLegal(entered, spec, live.instanceId, live, 'player')]).toEqual([true, false]);
    const asked = drain({ ...entered, stack: [{ ...item, targetCardId: giant.instanceId }] });
    expect([asked.pendingAsEntersChoice?.kind, asked.pendingAsEntersChoice?.defenderOptions.map(d => d.controller), tokensOf(asked, 'player').length]).toEqual(['attackingDefender', ['ai', 'ai2', 'ai3'], 0]);
    const done = drain(completeAsEntersChoice(asked, 2, ctx));
    expect(creatures(done, 'player')).toEqual([['Hill Giant', false, true, 'ai2'], [SHADOW, false, true, 'ai'], ['Hill Giant', true, true, 'ai3']]);
    expect(fallback(done)).toBe(false);
  });

  it('the Shadow removed from combat, or the copied attacker gone, before the trigger resolves: no token', () => {
    const shadow = card(SHADOW, 'ai'), bears = attacker('Grizzly Bears', 'ai', 'ai2'), wurm = attacker('Craw Wurm', 'ai', 'ai2');
    const s = blocksDone('ai', { aiHand: [shadow], aiBattlefield: [bears, wurm, ...islands('ai', 4)] });
    const entered = applyMutations(s, [{ type: 'MOVE_CARD', cardId: bears.instanceId, to: 'hand' },
      { type: 'NINJUTSU_ENTER', cardId: shadow.instanceId, controller: 'ai', defender: 'ai2', sourceName: SHADOW }], 'ai', ctx);
    expect(entered.stack.map(i => i.card.name)).toEqual(['Thousand-Faced Shadow ETB Trigger']);
    const calm = drain({ ...entered, aiBattlefield: entered.aiBattlefield.map(c => c.name === SHADOW ? { ...c, attacking: false, attackingPlayer: null } : c) });
    expect([tokensOf(calm, 'ai').length, calm.stack.length]).toEqual([0, 0]);
    const alone = drain({ ...entered, aiBattlefield: entered.aiBattlefield.filter(c => c.name !== 'Craw Wurm') });
    expect([tokensOf(alone, 'ai').length, alone.stack.length]).toEqual([0, 0]);
  });
});

describe('Twilight Diviner (EDHREC cluster 533)', () => {
  const DIVINER = 'Twilight Diviner';
  const copying = c => compileAbilities(c).find(a => a.kind === 'triggered' && /one or more/.test(a.trigger));
  const run = (s, who, mutations) => applyMutations(s, mutations, who, ctx);
  const raise = (...cards) => cards.map(c => ({ type: 'MOVE_CARD', cardId: c.instanceId, to: 'battlefield' }));
  // Every creature card in the seat's graveyard at once (a mass return): one batch.
  const raiseAll = who => [{ type: 'RETURN_ALL_GRAVEYARD', controller: who, cardType: 'creature' }];
  const triggersOf = s => s.stack.filter(i => i.card?.originalCard?.name === DIVINER).length;

  it('reads a batch trigger once each turn, the graveyard condition, and the copy of one of the creatures that entered', () => {
    const diviner = card(DIVINER, 'ai'), trigger = copying(diviner);
    expect([trigger.trigger, trigger.oncePerTurn, trigger.entryBatch, trigger.interveningIf, trigger.effects.map(bare), trigger.confidence])
      .toEqual(['Whenever one or more other creatures you control enter', true, true, { kind: 'batchFromGraveyard' }, [{ kind: 'tokenCopyOfBatchEntrant', fromGraveyard: true }], 'parsed']);
    const entered = [{ cardId: 'a', typeLine: 'Creature — Bear', from: { zone: 'Graveyard', seat: 'ai' }, castFrom: null }, { cardId: 'b', typeLine: 'Creature — Wurm', from: { zone: 'Hand', seat: 'ai' }, castFrom: null },
      { cardId: 'c', typeLine: 'Creature — Giant', from: { zone: 'Stack', seat: null }, castFrom: 'graveyard' }, { cardId: 'd', typeLine: 'Artifact', from: { zone: 'Graveyard', seat: 'ai' }, castFrom: null },
      { cardId: diviner.instanceId, typeLine: 'Creature — Elf Cleric', from: { zone: 'Graveyard', seat: 'ai' }, castFrom: null }];
    // Only the other creatures that entered or were cast from a graveyard: not the one from hand, the artifact, or the Diviner itself.
    expect(toMutations(trigger, { controller: 'ai', sourceCard: diviner, state: table('ai'), entered })).toEqual([{ type: 'TOKEN_COPY_OF_ONE', controller: 'ai', candidateIds: ['a', 'c'], sourceName: DIVINER }]);
    expect(toMutations(trigger, { controller: 'ai', sourceCard: diviner, state: table('ai'), entered: [entered[1]] })).toEqual([]);
  });

  it.each(ENGINE)('%s: Grizzly Bears and Craw Wurm return from its graveyard together — one trigger, a Craw Wurm token (the bigger); a second return that turn makes nothing', who => {
    const diviner = card(DIVINER, who), bears = card('Grizzly Bears', who), wurm = card('Craw Wurm', who), giant = card('Hill Giant', who);
    const s = table(who, { [who + 'Battlefield']: [diviner], [who + 'Graveyard']: [bears, wurm] });
    const stacked = run(s, who, raiseAll(who));
    expect(triggersOf(stacked)).toBe(1);
    const done = drain(stacked);
    expect([tokensOf(done, who).map(line4), names(done[who + 'Battlefield'])]).toEqual([[['Craw Wurm', 'Token Creature — Wurm', '6', '4']], [DIVINER, 'Grizzly Bears', 'Craw Wurm', 'Craw Wurm']]);
    expect(done.logHistory.some(l => /"Twilight Diviner": \w+ creates a token that's a copy of "Craw Wurm"\./.test(l))).toBe(true);
    expect(fallback(done)).toBe(false);
    // "This ability triggers only once each turn": neither the token's own entry nor a later return fires it again.
    const later = { ...done, [who + 'Graveyard']: [giant] };
    expect([triggersOf(run(later, who, raise(giant))), tokensOf(drain(run(later, who, raise(giant))), who).length]).toEqual([0, 1]);
  });

  it.each(ENGINE)('%s: a creature from its hand makes nothing; beside one from its graveyard only that one is copied; a creature spell cast from its graveyard is copied', who => {
    const diviner = card(DIVINER, who), bears = card('Grizzly Bears', who), wurm = card('Craw Wurm', who), giant = card('Hill Giant', who);
    const s = table(who, { [who + 'Battlefield']: [diviner], [who + 'Graveyard']: [bears], [who + 'Hand']: [wurm] });
    const fromHand = drain(run(s, who, raise(wurm)));
    expect([tokensOf(fromHand, who).length, fromHand.stack.length]).toEqual([0, 0]);
    // The Wurm from hand first (nothing, and the once-a-turn is not spent), then the Bears from the graveyard.
    const mixed = drain(run(s, who, raise(wurm, bears)));
    expect(tokensOf(mixed, who).map(line4)).toEqual([['Grizzly Bears', 'Token Creature — Bear', '2', '2']]);
    const cast = drain({ ...s, stack: [spellItem(giant, who, { castFrom: 'graveyard' })] });
    expect([tokensOf(cast, who).map(line4), names(cast[who + 'Battlefield'])]).toEqual([[['Hill Giant', 'Token Creature — Giant', '3', '3']], [DIVINER, 'Hill Giant', 'Hill Giant']]);
    const fromHandCast = drain({ ...s, stack: [spellItem(giant, who)] });
    expect(tokensOf(fromHandCast, who).length).toBe(0);
    // An opponent's creature returning from their graveyard is not one "you control".
    const foe = SEATS.find(x => x !== who), theirs = card('Craw Wurm', foe);
    expect(triggersOf(run({ ...s, [foe + 'Graveyard']: [theirs] }, foe, raise(theirs)))).toBe(0);
  });

  it.each(ENGINE)('%s casts Raise the Past: its Grizzly Bears and Llanowar Elves return together, the Craw Wurm stays, and the Diviner copies the Bears', who => {
    const diviner = card(DIVINER, who), past = card('Raise the Past', who);
    const s = table(who, { [who + 'Battlefield']: [diviner, ...Array.from({ length: 4 }, () => card('Plains', who))], [who + 'Hand']: [past],
      [who + 'Graveyard']: [card('Llanowar Elves', who), card('Grizzly Bears', who), card('Craw Wurm', who)] });
    const done = drain(act(s, who, { type: 'CAST_SPELL', cardId: past.instanceId }));
    expect([tokensOf(done, who).map(line4), names(done[who + 'Battlefield']).filter(n => n !== 'Plains'), names(done[who + 'Graveyard'])])
      .toEqual([[['Grizzly Bears', 'Token Creature — Bear', '2', '2']], [DIVINER, 'Llanowar Elves', 'Grizzly Bears', 'Grizzly Bears'], ['Craw Wurm', 'Raise the Past']]);
    expect(fallback(done)).toBe(false);
  });

  it('the human chooses which of two returned creatures to copy; a returned creature already gone is copied as it last was', () => {
    const diviner = card(DIVINER, 'player'), bears = card('Grizzly Bears', 'player'), wurm = card('Craw Wurm', 'player');
    const s = human(table('player', { playerBattlefield: [diviner], playerGraveyard: [bears, wurm] }), 'player');
    const asked = drain(run(s, 'player', raiseAll('player')));
    expect(asked.pendingResolutionChoice).toMatchObject({ resumeKey: 'tokenCopyOfOne', kind: 'cards', who: 'player', min: 1, max: 1, sourceCardName: DIVINER });
    expect(names(asked.pendingResolutionChoice.cards)).toEqual(['Grizzly Bears', 'Craw Wurm']);
    expect(answerResolutionChoice(asked, [diviner.instanceId], ctx).pendingResolutionChoice?.resumeKey).toBe('tokenCopyOfOne');
    const done = drain(answerResolutionChoice(asked, [bears.instanceId], ctx));
    expect([done.pendingResolutionChoice || null, done.stack.length, tokensOf(done, 'player').map(line4)]).toEqual([null, 0, [['Grizzly Bears', 'Token Creature — Bear', '2', '2']]]);
    expect(fallback(done)).toBe(false);
    // One returned creature, destroyed in response: nothing to ask, and the token copies the card it was.
    const one = run(s, 'player', raise(wurm));
    const died = drain(run(one, 'player', [{ type: 'MOVE_CARD', cardId: wurm.instanceId, to: 'graveyard' }]));
    expect([died.pendingResolutionChoice || null, tokensOf(died, 'player').map(line4), names(died.playerGraveyard)]).toEqual([null, [['Craw Wurm', 'Token Creature — Wurm', '6', '4']], ['Grizzly Bears', 'Craw Wurm']]);
  });
});

describe('Yenna, Redtooth Regent (EDHREC cluster 533)', () => {
  const YENNA = 'Yenna, Redtooth Regent';
  const copyAbility = c => compileAbilities(c).find(a => a.kind === 'activated');
  const find = (s, who, id) => s[who + 'Battlefield'].find(c => c.instanceId === id);
  const late = (who, over = {}) => ({ ...table(who, over), currentPhase: 'main2' });
  const library = who => ['Island', 'Swamp', 'Mountain', 'Plains'].map(n => card(n, who));

  it('reads the aimed token copy of an enchantment with no namesake, not legendary, and the untap and scry 2 behind an Aura token', () => {
    const yenna = card(YENNA, 'ai'), ab = copyAbility(yenna);
    expect([ab.effects.map(bare), ab.timing, ab.confidence]).toEqual([[
      { kind: 'tokenCopyOfTarget', target: 'enchantment you control', amount: 1, uniqueName: true, nonLegendary: true },
      { kind: 'ifTokenAura', then: [{ kind: 'untapSelf' }, { kind: 'scry', amount: 2 }] }], 'sorcery', 'parsed']);
    const anthem = card('Glorious Anthem', 'ai'), twin = card('Glorious Anthem', 'ai'), honden = card('Honden of Cleansing Fire', 'ai'), theirs = card('Glorious Anthem', 'ai2');
    const s = table('ai', { aiBattlefield: [yenna, anthem, twin, honden, card('Sol Ring', 'ai')], ai2Battlefield: [theirs] });
    const spec = triggerTargetSpec(ab, yenna);
    expect([spec.hint, spec.ownSideOnly, spec.legal(honden, null, s), spec.legal(anthem, null, s), spec.legal(s.aiBattlefield[4], null, s), spec.legal(theirs, null, s)])
      .toEqual(['enchantment you control with a name no other permanent you control has', true, true, false, false, true]);
    expect([hasNamesake(s, anthem), hasNamesake(s, honden), hasNamesake(s, theirs)]).toEqual([true, false, false]);
  });

  it.each(ENGINE)('%s in its second main phase copies its legendary Honden of Cleansing Fire: the token is not legendary, Yenna stays tapped, and neither Honden can be copied again', who => {
    const yenna = card(YENNA, who), honden = card('Honden of Cleansing Fire', who), anthem = card('Glorious Anthem', who), twin = card('Glorious Anthem', who);
    const s = late(who, { [who + 'Battlefield']: [yenna, honden, anthem, twin, ...forests(who, 4)], [who + 'Library']: library(who) });
    const action = planned(s, who);
    expect(action).toMatchObject({ type: 'ACTIVATE_ABILITY', cardId: yenna.instanceId, targetCardId: honden.instanceId });
    expect(validate(s, who, action).ok).toBe(true);
    expect(validate(s, who, { ...action, targetCardId: anthem.instanceId })).toMatchObject({ ok: false });
    const done = drain(act(s, who, action));
    const [token] = tokensOf(done, who);
    expect([token.name, token.typeLine, token.rulesText, find(done, who, yenna.instanceId).tapped, find(done, who, honden.instanceId).typeLine, names(done[who + 'Library']), names(done[who + 'Graveyard'])])
      .toEqual(['Honden of Cleansing Fire', 'Token Enchantment — Shrine', honden.rulesText, true, 'Legendary Enchantment — Shrine', ['Island', 'Swamp', 'Mountain', 'Plains'], []]);
    expect(fallback(done)).toBe(false);
    // Both Hondens now share a name: no legal target is left, and the seat holds the ability.
    const untapped = { ...done, [who + 'Battlefield']: done[who + 'Battlefield'].map(c => ({ ...c, tapped: false })) };
    expect([planned(untapped, who), validate(untapped, who, { ...action, targetCardId: honden.instanceId }).ok, validate(untapped, who, { ...action, targetCardId: token.instanceId }).ok]).toEqual([undefined, false, false]);
    // Before its combat the seat keeps Yenna untapped.
    expect(planned({ ...s, currentPhase: 'main1' }, who)).toBeUndefined();
  });

  it.each(ENGINE)('%s copies its Unholy Strength: the Aura token enters attached, Yenna untaps, and the seat scries 2', who => {
    const yenna = card(YENNA, who), bears = card('Grizzly Bears', who);
    const aura = card('Unholy Strength', who, { attachedTo: bears.instanceId });
    const s = late(who, { [who + 'Battlefield']: [yenna, bears, aura, ...forests(who, 4)], [who + 'Library']: library(who) });
    const action = planned(s, who);
    expect(action).toMatchObject({ targetCardId: aura.instanceId });
    const done = drain(act(s, who, action));
    const [token] = tokensOf(done, who);
    expect([token.name, token.typeLine, !!token.attachedTo, find(done, who, yenna.instanceId).tapped, done[who + 'Battlefield'].filter(c => c.name === 'Forest' && c.tapped).length])
      .toEqual(['Unholy Strength', 'Token Enchantment — Aura', true, false, 2]);
    expect(done.logHistory.some(l => /\[Scry\] \w+ looks at 2 card\(s\)/.test(l))).toBe(true);
    expect(fallback(done)).toBe(false);
  });

  it('the human chooses what the Aura token enchants, then Yenna untaps and they scry 2; a non-Aura copy leaves her tapped with no scry', () => {
    const yenna = card(YENNA, 'player'), bears = card('Grizzly Bears', 'player'), wurm = card('Craw Wurm', 'player'), anthem = card('Glorious Anthem', 'player');
    const aura = card('Unholy Strength', 'player', { attachedTo: bears.instanceId });
    const s = human(late('player', { playerBattlefield: [yenna, bears, wurm, aura, anthem, ...forests('player', 4)], playerLibrary: library('player') }), 'player');
    const ab = copyAbility(yenna);
    const asked = drain(humanActivate(s, yenna, ab, { targetCardId: aura.instanceId, mana: 2 }));
    expect([asked.pendingAsEntersChoice?.kind, asked.pendingAsEntersChoice?.cardName, tokensOf(asked, 'player').length, find(asked, 'player', yenna.instanceId).tapped]).toEqual(['auraAttachment', 'Unholy Strength', 0, true]);
    const onWurm = asked.pendingAsEntersChoice.options.find(o => o.cardId === wurm.instanceId);
    const scrying = completeAsEntersChoice(asked, onWurm, ctx);
    expect([tokensOf(scrying, 'player').map(c => [c.name, c.attachedTo]), find(scrying, 'player', yenna.instanceId).tapped, scrying.pendingResolutionChoice?.resumeKey, names(scrying.pendingResolutionChoice?.cards)])
      .toEqual([[['Unholy Strength', wurm.instanceId]], false, 'lookOrder', ['Island', 'Swamp']]);
    const done = answerResolutionChoice(scrying, [scrying.pendingResolutionChoice.cards[0].instanceId], ctx);
    expect([done.pendingResolutionChoice || null, names(done.playerLibrary), effectiveStats(done, find(done, 'player', wurm.instanceId))]).toMatchObject([null, ['Swamp', 'Mountain', 'Plains', 'Island'], { power: 9, toughness: 6 }]); // 6/4, the token's +2/+1, the Anthem's +1/+1
    expect(fallback(done)).toBe(false);
    const plain = drain(humanActivate(s, yenna, ab, { targetCardId: anthem.instanceId, mana: 2 }));
    expect([tokensOf(plain, 'player').map(c => c.typeLine), find(plain, 'player', yenna.instanceId).tapped, plain.pendingResolutionChoice || null, names(plain.playerLibrary)])
      .toEqual([['Token Enchantment'], true, null, ['Island', 'Swamp', 'Mountain', 'Plains']]);
  });

  it('a namesake arriving before it resolves makes the target illegal; the target gone, the ability fizzles', () => {
    const yenna = card(YENNA, 'player'), anthem = card('Glorious Anthem', 'player');
    const s = human(late('player', { playerBattlefield: [yenna, anthem, ...forests('player', 4)] }), 'player');
    const paid = humanActivate(s, yenna, copyAbility(yenna), { targetCardId: anthem.instanceId, mana: 2 });
    const twinned = drain({ ...paid, playerBattlefield: [...paid.playerBattlefield, card('Glorious Anthem', 'player')] });
    expect([tokensOf(twinned, 'player').length, twinned.stack.length]).toEqual([0, 0]);
    expect(twinned.logHistory.some(l => /"Glorious Anthem" now has the same name as another permanent its controller controls — it is no longer a legal target/.test(l))).toBe(true);
    const gone = drain({ ...paid, playerBattlefield: paid.playerBattlefield.filter(c => c.instanceId !== anthem.instanceId) });
    expect([tokensOf(gone, 'player').length, gone.stack.length, gone.logHistory.some(l => /\[Fizzle\]/.test(l))]).toEqual([0, 0, true]);
  });
});

describe('Abyssal Harvester (EDHREC cluster 533)', () => {
  const HARVESTER = 'Abyssal Harvester';
  const reap = c => compileAbilities(c).find(a => a.kind === 'activated');
  const nightmare = (owner, name, cmc, extra = {}) => ({ instanceId: `${owner}_tok_${++seq}`, owner, name, typeLine: `Token Creature — ${name.split(' ').at(-1)} Nightmare`, power: '2', toughness: '2', cmc,
    isToken: true, rulesText: '', keywords: [], colors: ['G'], counters: {}, enteredAt: seq, summoningSickness: false, tapped: false, ...extra });
  const offered = (s, who, harvester) => names(zoneTargetCandidates(s, { ...triggerTargetSpec(reap(harvester), harvester), sourceCard: harvester }, who));
  // A turn with the Harvester out: an opponent's Craw Wurm dies, `who` mills two cards and discards one; a Hill Giant has lain in the graveyard since an earlier turn.
  const turnOf = (who, extra = {}) => {
    const foe = SEATS.find(x => x !== who), harvester = card(HARVESTER, who), wurm = card('Craw Wurm', foe), elves = card('Llanowar Elves', who);
    const s = table(who, { [who + 'Battlefield']: [harvester, ...(extra.tokens || [])], [foe + 'Battlefield']: [wurm], [who + 'Graveyard']: [card('Hill Giant', who)],
      [who + 'Hand']: [elves], [who + 'Library']: [card('Sol Ring', who), card('Wind Drake', who), card('Forest', who)] });
    const after = applyMutations(s, [{ type: 'MOVE_CARD', cardId: wurm.instanceId, to: 'graveyard' }, { type: 'MILL', controller: who, amount: 2 },
      { type: 'MOVE_CARD', cardId: elves.instanceId, to: 'graveyard' }], who, ctx);
    return { s: after, foe, harvester, wurm };
  };

  it('reads the exile of a creature card put into any graveyard this turn, the copy that is a Nightmare in addition, and the exile of the other Nightmare tokens', () => {
    const harvester = card(HARVESTER, 'ai'), ab = reap(harvester);
    expect([ab.costs, ab.effects.map(bare), ab.timing, ab.confidence]).toEqual([[{ kind: 'tap' }], [
      { kind: 'exileTarget', target: 'card', zone: 'graveyard', cardTypes: ['creature'], putThisTurn: true },
      { kind: 'tokenCopyOfSubject', addSubtypes: ['Nightmare'] }, { kind: 'exileOtherTokens', subtype: 'Nightmare' }], 'instant', 'parsed']);
    expect([!!graveyardExileRiderShape(ab), triggerTargetSpec(ab, harvester).hint]).toEqual([true, 'creature card in a graveyard that was put there this turn']);
    // The exile of the other tokens is read only behind the copy.
    expect(graveyardExileRiderShape({ ...ab, effects: [ab.effects[0], ab.effects[2]] })).toBe(null);
  });

  it.each(ENGINE)('%s is offered only the creature cards put into a graveyard this turn — died, milled or discarded — and copies the Craw Wurm; its old Nightmare token is exiled, its Saproling stays', who => {
    const old = nightmare(who, 'Grizzly Bears', 2), saproling = { ...nightmare(who, 'Saproling', 0), typeLine: 'Token Creature — Saproling' };
    const { s, foe, harvester, wurm } = turnOf(who, { tokens: [old, saproling] });
    expect([offered(s, who, harvester).sort(), s.graveyardArrivalsThisTurn.ids.length]).toEqual([['Craw Wurm', 'Llanowar Elves', 'Wind Drake'], 4]);
    const action = planned(s, who);
    expect(action).toMatchObject({ type: 'ACTIVATE_ABILITY', cardId: harvester.instanceId, targetCardId: wurm.instanceId });
    expect(validate(s, who, action).ok).toBe(true);
    expect(validate(s, who, { ...action, targetCardId: s[who + 'Graveyard'][0].instanceId })).toMatchObject({ ok: false });
    const done = drain(act(s, who, action));
    expect([tokensOf(done, who).map(line4), names(done[foe + 'Exile']), names(done[foe + 'Graveyard']), done[who + 'Battlefield'][0].tapped])
      .toEqual([[['Saproling', 'Token Creature — Saproling', '2', '2'], ['Craw Wurm', 'Token Creature — Wurm Nightmare', '6', '4']], ['Craw Wurm'], [], true]);
    expect(fallback(done)).toBe(false);
    // A copy of the token is a Nightmare too (CR 707.9b).
    expect(tokenCopySpec(tokensOf(done, who)[1], { controller: who }).typeLine).toBe('Token Creature — Wurm Nightmare');
  });

  it.each(ENGINE)('%s keeps a Nightmare token that costs as much as anything it could copy, and has nothing to copy once the turn has passed', who => {
    const { s, harvester } = turnOf(who, { tokens: [nightmare(who, 'Craw Wurm', 6)] });
    expect(planned(s, who)).toBeUndefined();
    const next = { ...s, turnNumber: s.turnNumber + 1 };
    expect([offered(next, who, harvester), putIntoGraveyardThisTurn(next, next[who + 'Graveyard'][1]), putIntoGraveyardThisTurn(s, s[who + 'Graveyard'][1])]).toEqual([[], false, true]);
    const { s: bare2 } = turnOf(who);
    expect(planned({ ...bare2, turnNumber: bare2.turnNumber + 1 }, who)).toBeUndefined();
  });

  it('the human may take the Llanowar Elves they discarded this turn: an Elf Druid Nightmare that taps for mana, and their two older Nightmare tokens are exiled', () => {
    const { s: base, harvester } = turnOf('player', { tokens: [nightmare('player', 'Grizzly Bears', 2), nightmare('player', 'Hill Giant', 4)] });
    const s = human(base, 'player'), elves = s.playerGraveyard.find(c => c.name === 'Llanowar Elves');
    expect(offered(s, 'player', harvester).sort()).toEqual(['Craw Wurm', 'Llanowar Elves', 'Wind Drake']);
    const done = drain(humanActivate(s, harvester, reap(harvester), { targetCardId: elves.instanceId }));
    const [token] = tokensOf(done, 'player');
    expect([tokensOf(done, 'player').length, line4(token), compileAbilities(token).some(a => a.kind === 'mana'), names(done.playerExile), done.playerBattlefield[0].tapped])
      .toEqual([1, ['Llanowar Elves', 'Token Creature — Elf Druid Nightmare', '1', '1'], true, ['Llanowar Elves'], true]);
    expect(fallback(done)).toBe(false);
  });

  it('the card gone from the graveyard before it resolves, the ability fizzles whole: no token, and the other Nightmare tokens stay', () => {
    const { s: base, harvester, wurm } = turnOf('player', { tokens: [nightmare('player', 'Grizzly Bears', 2)] });
    const paid = humanActivate(human(base, 'player'), harvester, reap(harvester), { targetCardId: wurm.instanceId });
    const gone = drain({ ...paid, aiGraveyard: [] });
    expect([tokensOf(gone, 'player').map(c => c.name), gone.stack.length, gone.logHistory.some(l => /\[Fizzle\] "Abyssal Harvester" no longer has a legal creature card in a graveyard that was put there this turn to exile/.test(l))])
      .toEqual([['Grizzly Bears'], 0, true]);
  });
});

describe('Court of Vantress (EDHREC cluster 533)', () => {
  const COURT = 'Court of Vantress';
  const upkeepOf = c => compileAbilities(c).find(a => a.kind === 'triggered' && /upkeep/.test(a.trigger));
  const upkeep = (s, who) => beginPhaseTriggers({ ...s, currentPhase: 'upkeep', activePlayer: who, priorityPlayer: who, stack: [], phaseTriggersFiredFor: null }, ctx);
  const find = (s, who, id) => s[who + 'Battlefield'].find(c => c.instanceId === id);
  const aimed = (stacked, id) => ({ ...stacked, stack: stacked.stack.map(i => ({ ...i, targetCardId: id })) });
  const LINE = "At the beginning of your upkeep, choose up to one other target enchantment or artifact. If you're the monarch, you may create a token that's a copy of it. If you're not the monarch, you may have this enchantment become a copy of it, except it has this ability.";

  it('reads one optional target — another enchantment or artifact, anywhere — and leaves which copy to the monarchy', () => {
    const court = card(COURT, 'ai'), trigger = upkeepOf(court);
    expect([trigger.trigger, trigger.effects.map(bare), trigger.conditionBranches, trigger.confidence, trigger.raw])
      .toEqual(['At the beginning of your upkeep', [{ kind: 'monarchCopy', target: 'another enchantment or artifact', targetMin: 0 }], undefined, 'parsed', LINE]);
    const spec = triggerTargetSpec(trigger, court);
    expect([spec.copyAnywhere, !!spec.ownSideOnly, spec.legal(court, null), spec.legal(card('Sol Ring', 'ai2'), null), spec.legal(card('Glorious Anthem', 'ai'), null), spec.legal(card('Grizzly Bears', 'ai'), null)])
      .toEqual([true, false, false, true, true, false]);
    expect(toMutations(trigger, { controller: 'ai', sourceCard: court, state: table('ai'), targetId: null })).toEqual([]);
  });

  it.each(ENGINE)("%s, the monarch, makes a token copy of the costliest other enchantment or artifact on the table — an opponent's Gilded Lotus — and its Court stays a Court", who => {
    const foe = SEATS.find(x => x !== who), court = card(COURT, who), lotus = card('Gilded Lotus', foe, { tapped: true, counters: { charge: 2 } });
    const s = table(who, { monarch: who, [who + 'Battlefield']: [court, card('Sol Ring', who), card('Grizzly Bears', who)], [foe + 'Battlefield']: [lotus, card('Glorious Anthem', foe)] });
    const done = drain(upkeep(s, who));
    const [token] = tokensOf(done, who);
    expect([token.name, token.typeLine, !!token.tapped, token.counters, find(done, who, court.instanceId), names(done[foe + 'Battlefield'])])
      .toMatchObject(['Gilded Lotus', 'Token Artifact', false, {}, court, ['Gilded Lotus', 'Glorious Anthem']]);
    expect(done.logHistory.some(l => /"Court of Vantress": \w+ is the monarch and creates a token that's a copy of "Gilded Lotus"\./.test(l))).toBe(true);
    expect(fallback(done)).toBe(false);
  });

  it.each(ENGINE)('%s, not the monarch, has its Court become the Gilded Lotus for good, upkeep ability and all; nothing costlier next upkeep, it stays as it is; a cheaper permanent or an Aura it declines', who => {
    const foe = SEATS.find(x => x !== who), court = card(COURT, who, { counters: { charge: 1 } }), lotus = card('Gilded Lotus', foe);
    const s = table(who, { monarch: foe, [who + 'Battlefield']: [court, card('Sol Ring', who)], [foe + 'Battlefield']: [lotus] });
    const done = drain(upkeep(s, who));
    const copy = find(done, who, court.instanceId);
    expect([copy.name, copy.typeLine, copy.manaCost, copy.cmc, copy.rulesText, copy.counters, copy.temporaryCopy, tokensOf(done, who).length])
      .toEqual(['Gilded Lotus', 'Artifact', '{5}', 5, `${lotus.rulesText}\n${LINE}`, { charge: 1 }, undefined, 0]);
    expect([compileAbilities(copy).some(a => a.kind === 'mana'), upkeepOf(copy)?.effects.map(e => e.kind), done.logHistory.some(l => /"Court of Vantress" becomes a copy of "Gilded Lotus", keeping its own ability\./.test(l))])
      .toEqual([true, ['monarchCopy'], true]);
    expect(fallback(done)).toBe(false);
    // The kept ability triggers again from what the Court has become.
    const next = upkeep(done, who);
    expect(next.stack.map(i => i.card.originalCard.name)).toEqual(['Gilded Lotus']);
    const after = drain(next);
    expect([find(after, who, court.instanceId).name, after.logHistory.some(l => /declines to copy "Gilded Lotus"/.test(l))]).toEqual(['Gilded Lotus', true]);
    const bears = card('Grizzly Bears', foe);
    const cheap = drain(upkeep({ ...s, [foe + 'Battlefield']: [card('Glorious Anthem', foe), bears, card('Unholy Strength', foe, { attachedTo: bears.instanceId })] }, who));
    expect(find(cheap, who, court.instanceId)).toEqual(court);
  });

  it('the human names the permanent, then is asked: the monarch the token, anyone else the copy — the monarchy read as it resolves; no is no', () => {
    const court = card(COURT, 'player'), anthem = card('Glorious Anthem', 'ai');
    const s = human(table('player', { monarch: 'player', playerBattlefield: [court, card('Sol Ring', 'player')], aiBattlefield: [anthem] }), 'player');
    const stacked = upkeep(s, 'player');
    expect([stacked.stack.map(i => i.card.name), resolveScriptedItem(stacked, stacked.stack[0], ctx).handled]).toEqual([['Court of Vantress Upkeep Trigger'], false]);
    // Esc on the target declines the whole ability.
    const skipped = resolveScriptedItem(stacked, stacked.stack[0], { ...ctx, skipTargeting: true }).state;
    expect([skipped.stack.length, skipped.pendingResolutionChoice || null, tokensOf(skipped, 'player').length]).toEqual([0, null, 0]);
    const asked = drain(aimed(stacked, anthem.instanceId));
    expect(asked.pendingResolutionChoice).toMatchObject({ resumeKey: 'acceptOffer', kind: 'options', who: 'player', choiceLabel: 'Create the token?', labels: ['Create a token copy of Glorious Anthem', 'Decline'] });
    const made = answerResolutionChoice(asked, 0, ctx);
    expect([tokensOf(made, 'player').map(c => [c.name, c.typeLine]), find(made, 'player', court.instanceId).name, made.pendingResolutionChoice || null]).toEqual([[['Glorious Anthem', 'Token Enchantment']], COURT, null]);
    const refused = answerResolutionChoice(asked, 1, ctx);
    expect([tokensOf(refused, 'player').length, find(refused, 'player', court.instanceId).name, refused.logHistory.some(l => /PLAYER declines to copy "Glorious Anthem"/.test(l))]).toEqual([0, COURT, true]);
    // The crown lost with the trigger on the stack: the offer is the other one.
    const dethroned = drain({ ...aimed(stacked, anthem.instanceId), monarch: 'ai' });
    expect(dethroned.pendingResolutionChoice).toMatchObject({ choiceLabel: 'Become a copy?', labels: ['Become a copy of Glorious Anthem', 'Decline'] });
    const became = answerResolutionChoice(dethroned, 0, ctx);
    const copy = find(became, 'player', court.instanceId);
    expect([copy.name, copy.typeLine, copy.rulesText, tokensOf(became, 'player').length, upkeepOf(copy)?.raw]).toEqual(['Glorious Anthem', 'Enchantment', `${anthem.rulesText}\n${LINE}`, 0, LINE]);
    expect(fallback(became)).toBe(false);
  });

  it('the chosen permanent gone, the ability fizzles; the Court gone, a monarch still gets the token and anyone else gets nothing', () => {
    const court = card(COURT, 'player'), anthem = card('Glorious Anthem', 'ai');
    const s = human(table('player', { monarch: 'ai2', playerBattlefield: [court], aiBattlefield: [anthem] }), 'player');
    const stacked = aimed(upkeep(s, 'player'), anthem.instanceId);
    const gone = drain({ ...stacked, aiBattlefield: [] });
    expect([gone.stack.length, gone.pendingResolutionChoice || null, find(gone, 'player', court.instanceId).name, gone.logHistory.some(l => /\[Fizzle\] "Court of Vantress Upkeep Trigger" resolves with no legal targets and does nothing/.test(l))]).toEqual([0, null, COURT, true]);
    const courtless = drain({ ...stacked, playerBattlefield: [], playerGraveyard: [court] });
    expect([courtless.pendingResolutionChoice || null, courtless.logHistory.some(l => /"Court of Vantress" has left the battlefield — nothing becomes a copy of "Glorious Anthem"/.test(l))]).toEqual([null, true]);
    const crowned = drain({ ...stacked, monarch: 'player', playerBattlefield: [], playerGraveyard: [court] });
    expect(crowned.pendingResolutionChoice).toMatchObject({ choiceLabel: 'Create the token?' });
  });
});

