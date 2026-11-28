// EDHREC cluster 549 — Tasha, Unholy Archmage and her kin: "Until your next
// turn, whenever …" (a delayed trigger that lasts until its controller's
// next turn, CR 603.7 / 611.2b), an opponent's creature card of their choice
// put onto the battlefield under your control, and reveals that count
// ("until they reveal three creature cards", CR 701.20). Real Scryfall text.
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-tasha-549.json';
import siegeFixture from './fixtures/edhrec-sieges-544.json';
import attacksFixture from './fixtures/edhrec-attacks-366.json';
import { fourSeatState, SEATS, human, spellItem } from './deckd.fixture';
import { compileAbilities } from '../abilities';
import { resolveScriptedItem } from '../resolution';
import { applyMutations, beginPhaseTriggers } from '../mutations';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';
import { declareAttackers } from '../attackers';
import { emitDamageEvents } from '../damageEvents';
import { emitEvent } from '../events';
import { effectiveStats } from '../statics';
import { hasKeywordWithStatics } from '../../services/rules';
import { progressPhase } from '../../services/gameEngine';
import { validateAiAction } from '../../services/aiValidation';
import { generateDummyActions } from '../../services/dummyAi';
import { answerResolutionChoice } from '../resolutionChoices';
import { aiSingleTargetFor } from '../sequencedTargets';
import { wardCost } from '../targeting';
import { computeStatics } from '../statics';
import { graveyardGiftPolicy } from '../graveyardGift';
import { compiledSpellEffects, graveyardCastOptions } from '../abilities';
import { printedCastTimingProblem } from '../castingTiming';

let seq = 0;
const card = (name, owner, extra = {}) => {
  const base = fixture.cards.find(c => c.name === name); expect(base, name).toBeTruthy();
  return { ...base, instanceId: `${owner}_ta_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, tapped: false, ...extra };
};
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionChoice && !n.pendingZoneTarget; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const act = (s, who, action) => fromView(applyAiAction(viewFor(s, who), swapAction(action, who, 'ai')).state, who);
const board = (who, over = {}) => ({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }),
  ...Object.fromEntries(SEATS.map(s => [s + 'Library', Array.from({ length: 8 }, () => card('Island', s))])), ...over });
const ENGINE = SEATS.filter(s => s !== 'player');
const foeOf = who => SEATS[(SEATS.indexOf(who) + 1) % 4];
const loyalty = c => compileAbilities(c).filter(a => a.kind === 'loyalty');
const activate = (s, who, source, ability, extra = {}) => drain(act(s, who, { type: 'ACTIVATE_ABILITY', cardId: source.instanceId, abilityId: ability.id, ...extra }));
const names = cards => (cards || []).map(c => c.card?.name ?? c.name);
const onField = (s, who, c) => s[who + 'Battlefield'].find(x => x.instanceId === c.instanceId);
const stats = (s, c) => { const st = effectiveStats(s, c); return [Number(st.power), Number(st.toughness)]; };
const timed = (s, seat) => (s.emblems || []).filter(e => e.controller === seat && e.kind === 'quoted' && e.until === seat);
// `foe` declares its attackers; each entry is [card, the seat it attacks, the planeswalker it attacks (if any)].
const attack = (s, foe, entries) => {
  const declared = declareAttackers({ ...s, activePlayer: foe, priorityPlayer: foe, currentPhase: 'declareAttackers' }, foe,
    entries.map(([c, seat, walker]) => ({ cardId: c.instanceId, defender: seat, ...(walker ? { walkerId: walker.instanceId } : {}) })), {});
  expect(declared.refused).toEqual([]);
  return drain(declared.state);
};

describe('Until your next turn, whenever … (EDHREC cluster 549)', () => {
  const TASHA = 'Whenever a creature attacks you or a planeswalker you control, put a -1/-1 counter on that creature.';
  const watch = (who, over = {}) => {
    const foe = foeOf(who), tasha = card('Tasha, Unholy Archmage', who, { counters: { loyalty: 4 } }), jace = card('Jace Beleren', who, { counters: { loyalty: 3 } });
    const bears = card('Grizzly Bears', foe), wurm = card('Craw Wurm', foe), giant = card('Hill Giant', foe), mine = card('Serra Angel', who);
    const s = board(who, { [who + 'Battlefield']: [tasha, jace, mine], [foe + 'Battlefield']: [bears, wurm, giant], ...over });
    return { foe, tasha, jace, bears, wurm, giant, mine, s, watched: activate(s, who, tasha, loyalty(tasha)[0]) };
  };

  it('reads Tasha\'s +1 as a trigger until her controller\'s next turn, her own name read as the planeswalker herself', () => {
    const [plus] = loyalty(card('Tasha, Unholy Archmage', 'ai'));
    expect(plus).toMatchObject({ confidence: 'parsed', costs: [{ kind: 'loyalty', amount: 1 }], effects: [{ kind: 'quotedEmblem', text: TASHA, untilNextTurn: true, guardSelf: true }] });
    // Its kin: the same attack on you or any planeswalker you control, and their weakening until end of turn.
    const faces = card('Tamiyo, Inquisitive Student // Tamiyo, Seasoned Scholar', 'ai').cardFaces;
    const scholar = { ...card('Tamiyo, Inquisitive Student // Tamiyo, Seasoned Scholar', 'ai'), ...faces[1] };
    expect(loyalty(scholar)[0].effects).toEqual([expect.objectContaining({ kind: 'quotedEmblem', untilNextTurn: true,
      text: 'Whenever a creature attacks you or a planeswalker you control, it gets -1/-0 until end of turn.' })]);
    expect(loyalty(card('Jace, Reality Sculptor', 'ai'))[1].effects[0]).toMatchObject({ kind: 'quotedEmblem', untilNextTurn: true,
      text: 'Whenever a creature attacks you or a planeswalker you control, it gets -5/-0 until end of turn.' });
    expect(loyalty(card('Jace, Architect of Thought', 'ai'))[0].effects[0]).toMatchObject({ kind: 'quotedEmblem', untilNextTurn: true,
      text: 'Whenever a creature an opponent controls attacks, it gets -1/-0 until end of turn.' });
    expect(loyalty(card('Vraska the Unseen', 'ai'))[0].effects[0]).toMatchObject({ kind: 'quotedEmblem', untilNextTurn: true, guardSelf: true,
      text: 'Whenever a creature deals combat damage to a planeswalker you control, destroy that creature.' });
    const [chapterOne] = compileAbilities(card('Tamiyo Meets the Story Circle', 'ai'));
    expect([chapterOne.stage, chapterOne.effects[0].untilNextTurn, chapterOne.confidence]).toEqual([{ kind: 'chapter', n: 1 }, true, 'parsed']);
  });

  it.each(ENGINE)('%s: an attack on Tasha\'s controller or on Tasha puts a -1/-1 counter on the attacker; one on another planeswalker of theirs does not', who => {
    const { foe, tasha, jace, bears, wurm, giant, watched } = watch(who);
    expect([onField(watched, who, tasha).counters.loyalty, timed(watched, who)]).toMatchObject([5, [{ text: TASHA, name: 'Tasha, Unholy Archmage (until your next turn)',
      guard: { cardId: tasha.instanceId, enteredAt: tasha.enteredAt } }]]);
    const hit = attack(progressPhase({ ...watched, currentPhase: 'end', stack: [] }), foe, [[bears, who], [wurm, who, tasha], [giant, who, jace]]);
    expect([bears, wurm, giant].map(c => onField(hit, foe, c).counters['-1/-1'] ?? 0)).toEqual([1, 1, 0]);
    expect([stats(hit, onField(hit, foe, bears)), stats(hit, onField(hit, foe, wurm))]).toEqual([[1, 1], [5, 3]]);
  });

  it.each(ENGINE)('%s: the trigger is not Tasha\'s — it outlives her — and lasts through the other players\' turns, not into its controller\'s own', who => {
    const { foe, tasha, bears, mine, watched } = watch(who);
    const gone = applyMutations(watched, [{ type: 'MOVE_CARD', cardId: tasha.instanceId, to: 'graveyard' }], who, {});
    expect(names(gone[who + 'Graveyard'])).toContain('Tasha, Unholy Archmage');
    const later = attack(progressPhase({ ...gone, currentPhase: 'end', stack: [] }), foe, [[bears, who]]);
    expect(onField(later, foe, bears).counters['-1/-1']).toBe(1);
    // A creature attacking another player, and its controller's own creature, are not watched.
    const elsewhere = attack(later, foe, [[card('Hill Giant', foe), SEATS.find(x => x !== who && x !== foe)]]);
    expect(elsewhere[foe + 'Battlefield'].every(c => c.instanceId === bears.instanceId || !(c.counters['-1/-1'] > 0))).toBe(true);
    expect(onField(attack(watched, who, [[mine, foe]]), who, mine).counters['-1/-1'] ?? 0).toBe(0);
    // A save keeps it; its controller's next turn ends it.
    expect(JSON.parse(JSON.stringify(watched)).emblems).toEqual(watched.emblems);
    const before = SEATS[(SEATS.indexOf(who) + 3) % 4];
    const ownTurn = progressPhase({ ...watched, activePlayer: before, priorityPlayer: before, currentPhase: 'end', stack: [] });
    expect([ownTurn.activePlayer, timed(ownTurn, who)]).toEqual([who, []]);
  });

  it('Tasha back as a new object is not the planeswalker the trigger names (CR 400.7)', () => {
    const { foe, tasha, bears, watched } = watch('ai');
    const reborn = { ...onField(watched, 'ai', tasha), enteredAt: 999 };
    const s = { ...watched, aiBattlefield: watched.aiBattlefield.map(c => c.instanceId === tasha.instanceId ? reborn : c) };
    expect(onField(attack(s, foe, [[bears, 'ai', reborn]]), foe, bears).counters['-1/-1'] ?? 0).toBe(0);
  });

  it.each(ENGINE)('%s: Jace, Reality Sculptor\'s −3 and Tamiyo Meets the Story Circle\'s chapter I weaken each attacker of their controller or a planeswalker of theirs until end of turn', who => {
    const foe = foeOf(who), jace = card('Jace, Reality Sculptor', who, { counters: { loyalty: 5 } }), wurm = card('Craw Wurm', foe), bears = card('Grizzly Bears', foe);
    const s = board(who, { [who + 'Battlefield']: [jace, card('Jace Beleren', who, { counters: { loyalty: 3 } })], [foe + 'Battlefield']: [wurm, bears] });
    const watched = activate(s, who, jace, loyalty(jace)[1]);
    const hit = attack(watched, foe, [[wurm, who, jace], [bears, who, watched[who + 'Battlefield'][1]]]);
    expect([stats(hit, onField(hit, foe, wurm)), stats(hit, onField(hit, foe, bears))]).toEqual([[1, 4], [-3, 2]]);
    // The saga's chapter I.
    const circle = card('Tamiyo Meets the Story Circle', who);
    const sagaTurn = drain(applyMutations(board(who, { [who + 'Battlefield']: [circle], [foe + 'Battlefield']: [wurm] }), [{ type: 'ADD_COUNTER', cardId: circle.instanceId, counterType: 'lore', amount: 1 }], who, { forceStackTriggers: true }));
    expect(timed(sagaTurn, who).map(e => e.text)).toEqual(['Whenever a creature attacks you or a planeswalker you control, it gets -2/-0 until end of turn.']);
    const struck = attack(sagaTurn, foe, [[wurm, who]]);
    expect(stats(struck, onField(struck, foe, wurm))).toEqual([4, 4]);
  });

  it.each(ENGINE)('%s: Jace, Architect of Thought\'s +1 weakens every attacking creature of an opponent\'s, whomever it attacks', who => {
    const foe = foeOf(who), other = SEATS.find(x => x !== who && x !== foe), jace = card('Jace, Architect of Thought', who, { counters: { loyalty: 4 } });
    const wurm = card('Craw Wurm', foe), angel = card('Serra Angel', who);
    const watched = activate(board(who, { [who + 'Battlefield']: [jace, angel], [foe + 'Battlefield']: [wurm] }), who, jace, loyalty(jace)[0]);
    const theirs = attack(watched, foe, [[wurm, other]]), mine = attack(watched, who, [[angel, foe]]);
    expect([stats(theirs, onField(theirs, foe, wurm)), stats(mine, onField(mine, who, angel))]).toEqual([[5, 4], [4, 4]]);
  });

  it.each(ENGINE)('%s: Vraska the Unseen\'s +1 destroys a creature that deals combat damage to her — not to her controller, nor to another planeswalker of theirs', who => {
    const foe = foeOf(who), vraska = card('Vraska the Unseen', who, { counters: { loyalty: 5 } }), jace = card('Jace Beleren', who, { counters: { loyalty: 5 } });
    const bears = card('Grizzly Bears', foe), giant = card('Hill Giant', foe), wurm = card('Craw Wurm', foe);
    const watched = activate(board(who, { [who + 'Battlefield']: [vraska, jace], [foe + 'Battlefield']: [bears, giant, wurm] }), who, vraska, loyalty(vraska)[0]);
    const live = onField(watched, who, vraska);
    const strike = (s, hits) => drain(emitDamageEvents(s, hits.map(([source, to]) => ({ source, sourceSide: foe, amount: 2, step: 'combatDamage', targetSide: who,
      targetKind: to ? 'planeswalker' : 'player', target: to || null })), { forceStackTriggers: true }));
    const done = strike(watched, [[bears, live], [giant, null], [wurm, jace]]);
    expect([names(done[foe + 'Graveyard']), names(done[foe + 'Battlefield'])]).toEqual([['Grizzly Bears'], ['Hill Giant', 'Craw Wurm']]);
  });

  it.each(ENGINE)('%s: the same event printed on a permanent now fires for any attacker of its controller or their planeswalker — Revenge of Ravens drains, Search the Premises investigates', who => {
    const foe = foeOf(who), other = SEATS.find(x => x !== who && x !== foe), jace = card('Jace Beleren', who, { counters: { loyalty: 3 } });
    const bears = card('Grizzly Bears', foe), wurm = card('Craw Wurm', foe), giant = card('Hill Giant', foe);
    const s = board(who, { [who + 'Battlefield']: [card('Revenge of Ravens', who), card('Search the Premises', who), jace], [foe + 'Battlefield']: [bears, wurm, giant] });
    const done = attack(s, foe, [[bears, who], [wurm, who, jace], [giant, other]]);
    expect([done[who + 'Life'], done[foe + 'Life'], done[who + 'Battlefield'].filter(c => c.name === 'Clue Token').length]).toEqual([42, 38, 2]);
  });

  it('the human activates Tasha\'s +1 with nothing to choose', () => {
    const { s, tasha } = watch('player');
    const table = human(s, 'player');
    expect(validateAiAction(viewFor(table, 'player'), swapAction({ type: 'ACTIVATE_ABILITY', cardId: tasha.instanceId, abilityId: loyalty(tasha)[0].id }, 'player', 'ai')).ok).toBe(true);
    const done = activate(table, 'player', tasha, loyalty(tasha)[0]);
    expect(timed(done, 'player').map(e => e.text)).toEqual([TASHA]);
  });

  it('keeps refusing the lines whose inner trigger or effect the readers do not take', () => {
    const dontMove = { instanceId: 'dm', name: "Don't Move", typeLine: 'Sorcery', rulesText: 'Destroy all tapped creatures. Until your next turn, whenever a creature becomes tapped, destroy it.', keywords: [] };
    expect(compileAbilities(dontMove).some(a => a.effects.some(e => e.kind === 'unparsed'))).toBe(true);
    const garruk = { instanceId: 'g', name: 'Garruk, Curse Breaker', typeLine: 'Legendary Planeswalker — Garruk', rulesText: '−4: Until your next turn, whenever one or more creatures attack one of your opponents, those creatures get +2/+2 and gain trample until end of turn.', keywords: [] };
    expect(loyalty(garruk)[0].effects.some(e => e.kind === 'unparsed')).toBe(true);
  });
});

describe('An opponent\'s creature card of their choice, under your control (EDHREC cluster 549)', () => {
  const minus = c => loyalty(c)[1];
  const gift = (who, foe, yard, over = {}) => {
    const tasha = card('Tasha, Unholy Archmage', who, { counters: { loyalty: 4 } }), cards = yard.map(n => card(n, foe));
    return { tasha, cards, s: board(who, { [who + 'Battlefield']: [tasha], [foe + 'Graveyard']: cards, ...over }) };
  };
  const aim = (s, who, tasha, foe) => drain(act(s, who, { type: 'ACTIVATE_ABILITY', cardId: tasha.instanceId, abilityId: minus(tasha).id, targetCardId: foe }));

  it('reads Tasha\'s −2 as one atom aimed at an opponent, with the ward rider; Visions of Dread\'s sentence without it', () => {
    expect(minus(card('Tasha, Unholy Archmage', 'ai'))).toMatchObject({ confidence: 'parsed', costs: [{ kind: 'loyalty', amount: -2 }],
      effects: [{ kind: 'graveyardGift', target: 'target opponent', ward: 2 }] });
    const [visions, flashback] = compileAbilities(card('Visions of Dread', 'ai'));
    expect(visions.effects).toEqual([expect.objectContaining({ kind: 'graveyardGift', target: 'target opponent' })]);
    expect(visions.effects[0].ward).toBeUndefined();
    expect(flashback).toMatchObject({ kind: 'activated', keyword: 'flashback', activationZone: 'graveyard', flashbackReduction: { kind: 'commanderMv' }, confidence: 'exact' });
    expect(compiledSpellEffects(card('Visions of Dread', 'ai')).map(a => a.effects[0].kind)).toEqual(['graveyardGift']);
  });

  it.each(ENGINE)('%s: Visions of Dread resolves the same way at its target, and its flashback costs {X} less for its caster\'s greatest commander', who => {
    const foe = foeOf(who), visions = card('Visions of Dread', who);
    const s = board(who, { [foe + 'Graveyard']: [card('Serra Angel', foe), card('Hill Giant', foe)] });
    const done = drain({ ...s, stack: [spellItem(visions, who, { targetCardId: foe })] });
    expect([names(done[who + 'Battlefield']), done[who + 'Battlefield'][0].owner, done[who + 'Battlefield'][0].gainedWard]).toEqual([['Hill Giant'], foe, undefined]);
    const flashbackCost = st => graveyardCastOptions(visions, st, who).find(o => o.id === 'printed-flashback').cost;
    const general = card('Craw Wurm', who, { isCommander: true });
    expect([flashbackCost(s).generic, flashbackCost({ ...s, [who + 'CommandZone']: { commander: general, taxCount: 0, inZone: true } }).generic,
      flashbackCost({ ...s, [who + 'Battlefield']: [{ ...general, cmc: 9 }] }).generic, flashbackCost(s).pips.B]).toEqual([8, 2, 0, 2]);
  });

  it.each(ENGINE)('%s: an engine opponent gives its least creature card; it enters under Tasha\'s controller\'s control, still its owner\'s, with ward {2} for as long as it stays', who => {
    const foe = foeOf(who), { s, tasha } = gift(who, foe, ['Craw Wurm', 'Grizzly Bears', 'Sol Ring', 'Serra Angel']);
    const done = aim(s, who, tasha, foe), bears = done[who + 'Battlefield'].find(c => c.name === 'Grizzly Bears');
    expect([onField(done, who, tasha).counters.loyalty, names(done[foe + 'Graveyard']), bears.owner]).toEqual([2, ['Craw Wurm', 'Sol Ring', 'Serra Angel'], foe]);
    const statics = computeStatics(done);
    expect([hasKeywordWithStatics(bears, 'ward', statics), wardCost(bears, statics)]).toEqual([true, 2]);
    expect(done.logHistory.some(l => new RegExp(`${foe.toUpperCase()} chooses "Grizzly Bears" from their graveyard`).test(l))).toBe(true);
    // It dies into its owner's graveyard, and returns a new object without the ward.
    const died = applyMutations(done, [{ type: 'MOVE_CARD', cardId: bears.instanceId, to: 'graveyard' }], who, {});
    expect(names(died[foe + 'Graveyard'])).toContain('Grizzly Bears');
    const back = applyMutations(died, [{ type: 'MOVE_CARD', cardId: bears.instanceId, to: 'battlefield' }], foe, {});
    const again = back[foe + 'Battlefield'].find(c => c.instanceId === bears.instanceId);
    expect([again.gainedWard, wardCost(again, computeStatics(back))]).toEqual([undefined, 0]);
  });

  it.each(ENGINE)('%s: with no creature card in that graveyard nothing happens; the engine aims at the opponent whose least creature card is worth the most', who => {
    const foe = foeOf(who), { s, tasha } = gift(who, foe, ['Sol Ring', 'Island']);
    const done = aim(s, who, tasha, foe);
    expect([names(done[who + 'Battlefield']), names(done[foe + 'Graveyard']), done.logHistory.some(l => /has no creature card in their graveyard/.test(l))]).toEqual([['Tasha, Unholy Archmage'], ['Sol Ring', 'Island'], true]);
    const [, rich, poor] = SEATS.filter(x => x !== who).concat([]).sort((a, b) => (a === foe ? -1 : b === foe ? 1 : 0));
    const table = { ...s, [rich + 'Graveyard']: [card('Craw Wurm', rich), card('Serra Angel', rich)], [poor + 'Graveyard']: [card('Grizzly Bears', poor), card('Serra Angel', poor)] };
    expect(aiSingleTargetFor(table, who, minus(tasha), tasha)).toEqual({ targetCardId: rich });
    expect(aiSingleTargetFor(s, who, minus(tasha), tasha)).toBe(null);
  });

  it('the engine\'s gift is its creature card worth least; the practice seat holds Tasha\'s −2 while no opponent has one', () => {
    const [bears, angel, wurm] = ['Grizzly Bears', 'Serra Angel', 'Craw Wurm'].map(n => card(n, 'ai2'));
    expect([graveyardGiftPolicy([angel, wurm, bears]), graveyardGiftPolicy([])]).toEqual([bears.instanceId, null]);
    const { s, tasha } = gift('ai', 'ai2', []);
    const wants = st => (generateDummyActions(st).actions || []).find(a => a.type === 'ACTIVATE_ABILITY' && a.cardId === tasha.instanceId);
    expect(wants(s)?.abilityId).toBe(loyalty(tasha)[0].id);
    expect(wants({ ...s, ai2Graveyard: [card('Craw Wurm', 'ai2')] })?.abilityId).toBeDefined();
  });

  it('a human opponent chooses among their own creature cards — only those, exactly one — and a human controller aims with the target prompt', () => {
    const { s, tasha } = gift('ai', 'player', ['Craw Wurm', 'Grizzly Bears', 'Sol Ring']);
    const parked = aim(human(s, 'player'), 'ai', tasha, 'player'), ask = parked.pendingResolutionChoice;
    expect(ask).toMatchObject({ kind: 'cards', who: 'player', audience: 'player', controller: 'ai', min: 1, max: 1, resumeKey: 'graveyardGift', sourceCardName: 'Tasha, Unholy Archmage' });
    expect(names(ask.cards)).toEqual(['Craw Wurm', 'Grizzly Bears']);
    const id = n => ask.cards.find(c => c.name === n).instanceId;
    expect(answerResolutionChoice(parked, [], {})).toEqual(parked);
    const done = answerResolutionChoice(parked, [id('Craw Wurm')], {});
    expect([names(done.aiBattlefield), names(done.playerGraveyard), done.stack.length, done.pendingResolutionChoice ?? null]).toEqual([['Tasha, Unholy Archmage', 'Craw Wurm'], ['Grizzly Bears', 'Sol Ring'], 0, null]);
    // The human as Tasha's controller: only an opponent is a legal target.
    const mine = gift('player', 'ai2', ['Grizzly Bears']), table = human(mine.s, 'player');
    const ok = target => validateAiAction(viewFor(table, 'player'), swapAction({ type: 'ACTIVATE_ABILITY', cardId: mine.tasha.instanceId, abilityId: minus(mine.tasha).id, targetCardId: target }, 'player', 'ai')).ok;
    expect([ok('ai2'), ok('player')]).toEqual([true, false]);
    expect(names(aim(table, 'player', mine.tasha, 'ai2').playerBattlefield)).toEqual(['Tasha, Unholy Archmage', 'Grizzly Bears']);
  });
});

describe('Reveal until N cards are revealed (EDHREC cluster 549)', () => {
  const lib = (seat, list) => list.map(n => card(n, seat));
  const ultimate = c => loyalty(c)[2];
  const LIB = ['Island', 'Grizzly Bears', 'Sol Ring', 'Craw Wurm', 'Opt', 'Serra Angel', 'Hill Giant', 'Forest'];
  const archmage = (who, foe, library = LIB, over = {}) => {
    const tasha = card('Tasha, Unholy Archmage', who, { counters: { loyalty: 6 } });
    return { tasha, s: board(who, { [who + 'Battlefield']: [tasha], [foe + 'Library']: lib(foe, library), ...over }) };
  };
  const aim = (s, who, tasha, foe) => drain(act(s, who, { type: 'ACTIVATE_ABILITY', cardId: tasha.instanceId, abilityId: ultimate(tasha).id, targetCardId: foe }));

  it('reads Tasha\'s −6 as one counted dig of the target opponent\'s library; its kin count two, X, or the legendary creatures you control', () => {
    expect(ultimate(card('Tasha, Unholy Archmage', 'ai'))).toMatchObject({ confidence: 'parsed', effects: [{ kind: 'libraryDig', until: true, count: 3, from: 'targetOpponent', target: 'target opponent',
      reveal: 'all', slots: [{ filter: { types: ['creature'] }, max: 'all', to: 'battlefield' }], rest: { to: 'graveyard' } }] });
    const seeker = compileAbilities(card('Skyserpent Seeker', 'ai')).find(a => a.kind === 'activated');
    expect(seeker.effects[0]).toMatchObject({ kind: 'libraryDig', until: true, count: 2, slots: [{ filter: { types: ['land'] }, to: 'battlefield', tapped: true }], rest: { to: 'bottom', order: 'random' } });
    expect(seeker.effects[1]).toMatchObject({ kind: 'counter', counterType: '+1/+1' });
    const [cap, dig] = compileAbilities(card('Open the Way', 'ai'));
    expect([cap.effects, dig.effects[0]]).toMatchObject([[{ kind: 'noop' }], { kind: 'libraryDig', count: 'X', xFrom: { kind: 'spellX' } }]);
    expect(compileAbilities(card('U.S.S. Voyager, Lone Wanderer', 'ai'))[0].effects[0]).toMatchObject({ kind: 'libraryDig', count: 2 });
    // Not yet read: an opponent's single reveal whose rest goes first (Telemin Performance), and three nonland cards (Fathom Trawl).
    expect(compileAbilities(card('Telemin Performance', 'ai'))[0].effects.some(e => e.kind === 'unparsed')).toBe(true);
    expect(compileAbilities(card('Fathom Trawl', 'ai'))[0].effects.some(e => e.kind === 'unparsed')).toBe(true);
  });

  it.each(ENGINE)('%s: the opponent reveals until three creature cards; they enter under Tasha\'s controller\'s control, still the opponent\'s, and the rest go to that player\'s graveyard', who => {
    const foe = foeOf(who), { s, tasha } = archmage(who, foe);
    const done = aim(s, who, tasha, foe);
    expect(names(done[who + 'Battlefield'])).toEqual(['Grizzly Bears', 'Craw Wurm', 'Serra Angel']);
    expect(done[who + 'Battlefield'].every(c => c.owner === foe)).toBe(true);
    expect([names(done[foe + 'Graveyard']).sort(), names(done[foe + 'Library']), names(done[who + 'Graveyard'])]).toEqual([['Island', 'Opt', 'Sol Ring'], ['Hill Giant', 'Forest'], ['Tasha, Unholy Archmage']]);
    expect(done.logHistory.some(l => l.includes(`${foe.toUpperCase()} reveals "Island", "Grizzly Bears", "Sol Ring", "Craw Wurm", "Opt", "Serra Angel"`))).toBe(true);
  });

  it.each(ENGINE)('%s: a library that runs out first yields what it had — two creatures, every other card to the graveyard', who => {
    const foe = foeOf(who), { s, tasha } = archmage(who, foe, ['Island', 'Grizzly Bears', 'Opt', 'Hill Giant', 'Forest']);
    const done = aim(s, who, tasha, foe);
    expect([names(done[who + 'Battlefield']), names(done[foe + 'Graveyard']).sort(), done[foe + 'Library'].length]).toEqual([['Grizzly Bears', 'Hill Giant'], ['Forest', 'Island', 'Opt'], 0]);
  });

  it('a human controller aims the −6 at an opponent with the target prompt; the cards need no further choice', () => {
    const { s, tasha } = archmage('player', 'ai2');
    const table = human(s, 'player');
    const ok = target => validateAiAction(viewFor(table, 'player'), swapAction({ type: 'ACTIVATE_ABILITY', cardId: tasha.instanceId, abilityId: ultimate(tasha).id, targetCardId: target }, 'player', 'ai')).ok;
    expect([ok('ai2'), ok('player')]).toEqual([true, false]);
    const done = aim(table, 'player', tasha, 'ai2');
    expect([names(done.playerBattlefield), done.pendingResolutionChoice ?? null]).toEqual([['Grizzly Bears', 'Craw Wurm', 'Serra Angel'], null]);
  });

  it.each(ENGINE)('%s: Curse of Unbinding — at the enchanted player\'s upkeep they reveal until a creature card, which enters under the Curse\'s controller\'s control; the rest go to their graveyard', who => {
    const foe = foeOf(who), curse = card('Curse of Unbinding', who, { attachedToPlayer: foe });
    const s = board(who, { [who + 'Battlefield']: [curse], [foe + 'Library']: lib(foe, ['Island', 'Opt', 'Hill Giant', 'Forest']) });
    const upkeep = drain(beginPhaseTriggers({ ...s, currentPhase: 'upkeep', activePlayer: foe, priorityPlayer: foe, stack: [], phaseTriggersFiredFor: null }, { forceStackTriggers: true }));
    const giant = upkeep[who + 'Battlefield'].find(c => c.name === 'Hill Giant');
    expect([giant?.owner, names(upkeep[foe + 'Graveyard']).sort(), names(upkeep[foe + 'Library'])]).toEqual([foe, ['Island', 'Opt'], ['Forest']]);
    // Its controller's own upkeep is not the enchanted player's.
    const mine = drain(beginPhaseTriggers({ ...s, currentPhase: 'upkeep', activePlayer: who, priorityPlayer: who, stack: [], phaseTriggersFiredFor: null }, { forceStackTriggers: true }));
    expect(mine[foe + 'Library'].length).toBe(4);
  });

  it.each(ENGINE)('%s: Skyserpent Seeker reveals until two land cards, puts them onto the battlefield tapped and the rest on the bottom, then gets its counter', who => {
    const seeker = card('Skyserpent Seeker', who), lands = ['Island', 'Island', 'Island', 'Island'].map(n => card(n, who));
    const s = board(who, { [who + 'Battlefield']: [seeker, ...lands], [who + 'Library']: lib(who, ['Opt', 'Forest', 'Grizzly Bears', 'Swamp', 'Hill Giant']) });
    const ability = compileAbilities(seeker).find(a => a.kind === 'activated');
    const done = drain(act(s, who, { type: 'ACTIVATE_ABILITY', cardId: seeker.instanceId, abilityId: ability.id }));
    const field = done[who + 'Battlefield'];
    expect([field.filter(c => ['Forest', 'Swamp'].includes(c.name)).map(c => [c.name, c.tapped]), onField(done, who, seeker).counters['+1/+1']]).toEqual([[['Forest', true], ['Swamp', true]], 1]);
    expect([names(done[who + 'Library'])[0], names(done[who + 'Library']).slice(1).sort()]).toEqual(['Hill Giant', ['Grizzly Bears', 'Opt']]);
  });

  it.each(ENGINE)('%s: Mind Grind — each opponent reveals until X land cards and puts every revealed card into their graveyard; X can\'t be 0', who => {
    const grind = card('Mind Grind', who), others = SEATS.filter(x => x !== who);
    const s = board(who, Object.fromEntries(others.map((o, i) => [o + 'Library', lib(o, i === 0 ? ['Opt', 'Forest', 'Grizzly Bears', 'Island', 'Hill Giant'] : ['Island', 'Swamp', 'Opt'])])));
    const done = drain({ ...s, stack: [spellItem({ ...grind, xValue: 2 }, who)] });
    expect(others.map(o => [names(done[o + 'Graveyard']).length, names(done[o + 'Library'])])).toEqual([[4, ['Hill Giant']], [2, ['Opt']], [2, ['Opt']]]);
    const none = drain({ ...s, stack: [spellItem({ ...grind, xValue: 0 }, who)] });
    expect(others.map(o => none[o + 'Graveyard'].length)).toEqual([0, 0, 0]);
  });

  it.each(ENGINE)('%s: Mirko Vosk, Mind Drinker — the player it hits reveals until four land cards and puts them all into their graveyard', who => {
    const foe = foeOf(who), mirko = card('Mirko Vosk, Mind Drinker', who);
    const s = board(who, { [who + 'Battlefield']: [mirko], [foe + 'Library']: lib(foe, ['Island', 'Opt', 'Forest', 'Swamp', 'Grizzly Bears', 'Island', 'Hill Giant']) });
    const hit = drain(emitEvent(s, { type: 'combatDamageToPlayer', controller: who, subject: mirko, payload: { damage: 2, defender: foe } }, { forceStackTriggers: true }).state);
    expect([hit[foe + 'Graveyard'].length, names(hit[foe + 'Library'])]).toEqual([6, ['Hill Giant']]);
    expect(SEATS.filter(x => x !== foe).every(x => !hit[x + 'Graveyard'].length)).toBe(true);
  });

  it.each(ENGINE)('%s: Open the Way reveals until X land cards; X may not exceed the players in the game', who => {
    const way = card('Open the Way', who, { xValue: 2 });
    const s = board(who, { [who + 'Library']: lib(who, ['Opt', 'Forest', 'Grizzly Bears', 'Swamp', 'Island', 'Hill Giant']) });
    const done = drain({ ...s, stack: [spellItem(way, who, { card: { ...way, xValue: 2 } })] });
    expect(done[who + 'Battlefield'].map(c => [c.name, c.tapped])).toEqual([['Forest', true], ['Swamp', true]]);
    expect([done[who + 'Library'].length, names(done[who + 'Library'])[0]]).toEqual([4, 'Island']);
    expect([printedCastTimingProblem({ ...way, xValue: 4, xChosen: true }, s, who), printedCastTimingProblem({ ...way, xValue: 5, xChosen: true }, s, who)])
      .toEqual([null, "X can't be greater than the number of players in the game (4)."]);
  });
});

describe('Review fixes (EDHREC cluster 549)', () => {
  const lib = (seat, list) => list.map(n => card(n, seat));
  const south = who => card('The Ring Goes South', who);
  const ring = (s, who) => drain({ ...s, stack: [spellItem(south(who), who)] });
  const SOUTH_LIB = ['Opt', 'Forest', 'Opt', 'Swamp', 'Island'];

  it.each(ENGINE)('%s: The Ring Goes South reads X after the Ring tempts — a lone nonlegendary creature becomes a legendary Ring-bearer, so one land', who => {
    const bears = card('Grizzly Bears', who);
    const done = ring(board(who, { [who + 'Battlefield']: [bears], [who + 'Library']: lib(who, SOUTH_LIB) }), who);
    expect(onField(done, who, bears).ringBearer).toEqual({ controller: who });
    expect(done[who + 'Battlefield'].map(c => [c.name, c.tapped])).toEqual([['Grizzly Bears', false], ['Forest', true]]);
    expect(names(done[who + 'Library'])).toEqual(['Opt', 'Swamp', 'Island', 'Opt']);
    expect(done.logHistory.some(l => /X=0/.test(l))).toBe(false);
  });

  it.each(ENGINE)('%s: The Ring Goes South with a Ring-bearer already chosen still counts it; with no creature at all X is 0 and the spell says so', who => {
    const bears = card('Grizzly Bears', who, { ringBearer: { controller: who } });
    const tempted = board(who, { [who + 'Battlefield']: [bears], [who + 'Library']: lib(who, SOUTH_LIB),
      emblems: [{ id: 'ring_' + who, controller: who, kind: 'theRing', name: 'The Ring', tempted: 1 }] });
    expect(names(ring(tempted, who)[who + 'Battlefield'])).toEqual(['Grizzly Bears', 'Forest']);
    const empty = ring(board(who, { [who + 'Library']: lib(who, SOUTH_LIB) }), who);
    expect([names(empty[who + 'Battlefield']), empty[who + 'Library'].length, empty.logHistory.some(l => /The Ring Goes South: X=0/.test(l))]).toEqual([[], 5, true]);
  });

  it('The Ring Goes South: a printed-legendary creature beside the nonlegendary Ring-bearer the human chooses makes X = 2', () => {
    const mirko = card('Mirko Vosk, Mind Drinker', 'player'), bears = card('Grizzly Bears', 'player');
    const table = human(board('player', { playerBattlefield: [mirko, bears], playerLibrary: lib('player', ['Opt', 'Forest', 'Opt', 'Swamp', 'Island']) }), 'player');
    const parked = ring(table, 'player');
    expect(parked.pendingResolutionChoice).toMatchObject({ resumeKey: 'ringBearer', who: 'player' });
    const done = drain(answerResolutionChoice(parked, [bears.instanceId], {}));
    expect([onField(done, 'player', bears).ringBearer, names(done.playerBattlefield)]).toEqual([{ controller: 'player' }, ['Mirko Vosk, Mind Drinker', 'Grizzly Bears', 'Forest', 'Swamp']]);
    expect(names(done.playerLibrary).sort()).toEqual(['Island', 'Opt', 'Opt']);
    expect(done.playerLibrary[0].name).toBe('Island');
  });

  // An attack on a battle is an attack on neither a player nor a planeswalker
  // (CR 310); its protector is the defending player all the same (CR 508.5).
  const fromFixture = (fx, name, owner, extra = {}) => ({ ...fx.cards.find(c => c.name === name), instanceId: `${owner}_ta_${++seq}`, owner, enteredAt: seq,
    tapped: false, summoningSickness: false, counters: {}, ...extra });
  const zendikar = (owner, protector) => fromFixture(siegeFixture, 'Invasion of Zendikar // Awakened Skyclave', owner, { counters: { defense: 3 }, protector });

  it('an attack on a battle its controller protects fires neither Revenge of Ravens, Search the Premises nor Jace, Reality Sculptor\'s watch; one on the controller or their planeswalker still does', () => {
    const jace = card('Jace, Reality Sculptor', 'ai', { counters: { loyalty: 5 } }), bears = card('Grizzly Bears', 'ai3'), wurm = card('Craw Wurm', 'ai3'), giant = card('Hill Giant', 'ai3');
    const siege = zendikar('ai2', 'ai');
    const s = board('ai', { aiBattlefield: [card('Revenge of Ravens', 'ai'), card('Search the Premises', 'ai'), jace], ai2Battlefield: [siege], ai3Battlefield: [bears, wurm, giant] });
    const watched = activate(s, 'ai', jace, loyalty(jace)[1]);
    const clues = st => st.aiBattlefield.filter(c => c.name === 'Clue Token').length;
    const onBattle = attack(watched, 'ai3', [[bears, 'ai', siege]]);
    expect([onBattle.aiLife, onBattle.ai3Life, clues(onBattle), stats(onBattle, onField(onBattle, 'ai3', bears))]).toEqual([40, 40, 0, [2, 2]]);
    const onThem = attack(watched, 'ai3', [[wurm, 'ai'], [giant, 'ai', onField(watched, 'ai', jace)]]);
    expect([onThem.aiLife, onThem.ai3Life, clues(onThem), stats(onThem, onField(onThem, 'ai3', wurm)), stats(onThem, onField(onThem, 'ai3', giant))]).toEqual([42, 38, 2, [1, 4], [-2, 3]]);
  });

  it('MacCready, Lamplight Mayor\'s "attacks you" still fires for an attack on its controller, not for one on a battle they protect', () => {
    const mac = fromFixture(attacksFixture, 'MacCready, Lamplight Mayor', 'ai');
    const wurm = card('Craw Wurm', 'ai3'), siege = zendikar('ai2', 'ai');
    const s = board('ai', { aiBattlefield: [mac], ai2Battlefield: [siege], ai3Battlefield: [wurm] });
    const onBattle = attack(s, 'ai3', [[wurm, 'ai', siege]]), onThem = attack(s, 'ai3', [[wurm, 'ai']]);
    expect([[onBattle.aiLife, onBattle.ai3Life], [onThem.aiLife, onThem.ai3Life]]).toEqual([[40, 40], [42, 38]]);
  });

  it.each(ENGINE)('%s: Tasha\'s +1 watches Tasha whoever controls her — an attack on her under another player fires; one on her old controller still fires; one on another planeswalker of theirs does not', who => {
    const foe = foeOf(who), thief = SEATS.find(x => x !== who && x !== foe);
    const tasha = card('Tasha, Unholy Archmage', who, { counters: { loyalty: 4 } }), jace = card('Jace Beleren', who, { counters: { loyalty: 3 } });
    const bears = card('Grizzly Bears', foe), wurm = card('Craw Wurm', foe), giant = card('Hill Giant', foe);
    const watched = activate(board(who, { [who + 'Battlefield']: [tasha, jace], [foe + 'Battlefield']: [bears, wurm, giant] }), who, tasha, loyalty(tasha)[0]);
    const stolen = applyMutations(watched, [{ type: 'GAIN_CONTROL', cardId: tasha.instanceId, controller: thief }], who, {});
    expect([onField(stolen, thief, tasha)?.enteredAt, timed(stolen, who).length]).toEqual([tasha.enteredAt, 1]);
    const hit = attack(stolen, foe, [[bears, thief, onField(stolen, thief, tasha)], [wurm, who], [giant, who, jace]]);
    expect([bears, wurm, giant].map(c => onField(hit, foe, c).counters['-1/-1'] ?? 0)).toEqual([1, 1, 0]);
    // The thief's other planeswalkers, and the thief, are not watched.
    const other = card('Jace Beleren', thief, { counters: { loyalty: 3 } });
    const others = attack({ ...stolen, [thief + 'Battlefield']: [...stolen[thief + 'Battlefield'], other] }, foe, [[bears, thief, other], [wurm, thief]]);
    expect([bears, wurm].map(c => onField(others, foe, c).counters['-1/-1'] ?? 0)).toEqual([0, 0]);
  });
  it.each(ENGINE)('%s: Vraska the Unseen\'s +1 is hers whoever controls her — combat damage to her under another player destroys that creature', who => {
    const foe = foeOf(who), thief = SEATS.find(x => x !== who && x !== foe);
    const vraska = card('Vraska the Unseen', who, { counters: { loyalty: 5 } }), bears = card('Grizzly Bears', foe), giant = card('Hill Giant', foe);
    const other = card('Jace Beleren', thief, { counters: { loyalty: 5 } });
    const watched = activate(board(who, { [who + 'Battlefield']: [vraska], [thief + 'Battlefield']: [other], [foe + 'Battlefield']: [bears, giant] }), who, vraska, loyalty(vraska)[0]);
    const stolen = applyMutations(watched, [{ type: 'GAIN_CONTROL', cardId: vraska.instanceId, controller: thief }], who, {});
    const done = drain(emitDamageEvents(stolen, [[bears, onField(stolen, thief, vraska)], [giant, other]].map(([source, to]) => ({ source, sourceSide: foe, amount: 2,
      step: 'combatDamage', targetSide: thief, targetKind: 'planeswalker', target: to })), { forceStackTriggers: true }));
    expect([names(done[foe + 'Graveyard']), names(done[foe + 'Battlefield'])]).toEqual([['Grizzly Bears'], ['Hill Giant']]);
  });
});
