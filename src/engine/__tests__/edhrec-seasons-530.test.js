// EDHREC cluster 530 — modes bought with a budget. The spree cards whose modes
// were refused — Great Train Heist, Smuggler's Surprise, Lively Dirge, Final
// Showdown — and the Seasons: "Choose up to five {P} worth of modes. You may
// choose the same mode more than once." over modes priced {P}, {P}{P} and
// {P}{P}{P} (Season of Gathering, of Weaving, of the Burrow, of Loss). The
// modes are chosen as the spell is cast (CR 601.2b), a mode may repeat (CR
// 700.2d), and the chosen modes are carried out in printed order (CR 700.2),
// each read against the board the modes before it left (CR 608.2c): a mode
// that chooses as it happens asks a human then, and an engine seat answers by
// policy. Real Scryfall text.
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-seasons-530.json';
import { fourSeatState, SEATS, human } from './deckd.fixture';
import { compileAbilities, soleModalClause, spreeModalOf, modalTargetSpecs, modalChoiceRange, modalBudgetLegal, additionalCastManaCost, compiledSpellEffects } from '../abilities';
import { modalSelectionLegal } from '../modalTargets';
import { resolveScriptedItem } from '../resolution';
import { answerResolutionChoice } from '../resolutionChoices';
import { applyAiAction } from '../aiExecutor';
import { emitEvent } from '../events';
import { viewFor, fromView, swapAction } from '../mirror';
import { generateDummyActions } from '../../services/dummyAi';
import { validateAiAction } from '../../services/aiValidation';

let seq = 0;
const card = (name, owner, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${owner}_sn_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, tapped: false, ...extra });
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionChoice; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const cast = (s, who, c, chosenModes, targetCardIds = []) => fromView(applyAiAction(viewFor(s, who), swapAction({ type: 'CAST_SPELL', cardId: c.instanceId, chosenModes, targetCardIds }, who, 'ai')).state, who);
const ENGINE = SEATS.filter(s => s !== 'player');
const pool = over => ({ W: 0, U: 0, B: 0, R: 0, G: 0, C: 0, ...over });
const names = cards => (cards || []).map(c => c.name);
const pips = cost => Object.fromEntries(Object.entries({ ...(cost?.pips || {}), generic: cost?.generic || 0 }).filter(([, n]) => n > 0));
const mana = p => Object.values(p).reduce((n, v) => n + v, 0);
const foeOf = who => SEATS.find(s => s !== who);
const granted = c => (c.tempKeywordGrants || []).map(g => g.keyword);
const cards = (list, who) => list.map(n => card(n, who));
// The question a mode's step parked, and the human's answer to it by card name (or an option's index).
const asked = s => s.pendingResolutionChoice;
const answer = (s, ...picks) => answerResolutionChoice(s, typeof picks[0] === 'number' ? picks[0] : picks.map(n => asked(s).cards.find(c => c.name === n).instanceId), {});
const practice = s => (generateDummyActions(s).actions || []).find(a => a.type === 'CAST_SPELL' && Array.isArray(a.chosenModes));
const table = (who, spell, over = {}) => {
  const foe = foeOf(who), other = SEATS.find(s => s !== who && s !== foe), c = card(spell, who);
  return { foe, other, spell: c, s: { ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }), [who + 'Hand']: [c],
    [who + 'ManaPool']: pool({ W: 3, U: 2, B: 2, R: 2, G: 2, C: 6 }), ...over } };
};
const sorcery = text => ({ ...card('Opt', 'ai'), name: 'Probe', typeLine: 'Sorcery', rulesText: text });

describe('Great Train Heist (EDHREC cluster 530)', () => {
  const heist = (who, phase = 'main1', tapped = true) => {
    const bears = card('Grizzly Bears', who, { tapped }), giant = card('Hill Giant', who, { tapped });
    return { ...table(who, 'Great Train Heist', { [who + 'Battlefield']: [bears, giant], [who + 'ManaPool']: pool({ R: 3, C: 4 }), currentPhase: phase }), bears, giant };
  };

  it('reads the three modes: the untap with its conditional combat, the pump, and a this-turn trigger bound to the target opponent', () => {
    const c = card('Great Train Heist', 'ai'), modal = spreeModalOf(c);
    expect(modal).toMatchObject({ kind: 'modal', confidence: 'parsed', spree: true, choose: 'any', modeCosts: ['{2}{R}', '{2}', '{R}'] });
    expect([soleModalClause(c)?.id, modal.sequence]).toEqual([modal.id, undefined]);
    expect(modal.modes.map(m => m.effects.map(e => e.kind))).toEqual([['untapAll', 'conditional'], ['massPump'], ['quotedEmblem']]);
    expect(modal.modes[0].effects[1]).toMatchObject({ condition: { kind: 'yourCombatPhase' }, then: [{ kind: 'extraCombat', after: 'phase', main: false }] });
    expect(modal.modes[2].effects[0]).toMatchObject({ thisTurn: true, thatPlayer: true, text: 'Whenever a creature you control deals combat damage to a player, create a tapped Treasure token.' });
    expect(modalTargetSpecs(c).map(spec => spec?.zone ?? null)).toEqual([null, null, 'players']);
    expect(modalTargetSpecs(c)[2]).toMatchObject({ opponentOnly: true });
    expect(modalChoiceRange(modal, fourSeatState(), 'ai')).toEqual({ min: 1, max: 3 });
    expect(pips(additionalCastManaCost(c, fourSeatState(), 'ai', null, { chosenModes: [0, 2] }))).toEqual({ R: 2, generic: 2 });
  });

  it.each(ENGINE)('%s: all three modes in its combat phase — its creatures untap and are pumped, a second combat follows, and only damage to the chosen opponent makes a Treasure', who => {
    const { s, spell, foe, other, bears } = heist(who, 'combatDamage');
    const done = drain(cast(s, who, spell, [0, 1, 2], [foe]));
    expect(done[who + 'Battlefield'].map(c => [c.name, !!c.tapped, c.tempPower || 0, granted(c)])).toEqual([['Grizzly Bears', false, 1, ['first strike']], ['Hill Giant', false, 1, ['first strike']]]);
    expect(done.extraCombats).toMatchObject([{ after: 'combat', main: false, controller: who }]);
    expect([names(done[who + 'Graveyard']), mana(done[who + 'ManaPool'])]).toEqual([['Great Train Heist'], 0]);
    expect(done.emblems).toMatchObject([{ controller: who, kind: 'quoted', thisTurn: true, targetSeat: foe }]);
    const hit = (st, seat) => drain(emitEvent(st, { type: 'combatDamageToPlayer', controller: who, subject: st[who + 'Battlefield'].find(c => c.instanceId === bears.instanceId), payload: { damage: 3, defender: seat } }, { forceStackTriggers: true }).state);
    const elsewhere = hit(done, other);
    expect(names(elsewhere[who + 'Battlefield'])).toEqual(['Grizzly Bears', 'Hill Giant']);
    const struck = hit(hit(elsewhere, foe), foe);
    expect(struck[who + 'Battlefield'].map(c => [c.name, !!c.tapped])).toEqual([['Grizzly Bears', false], ['Hill Giant', false], ['Treasure Token', true], ['Treasure Token', true]]);
  });

  it.each(ENGINE)('%s: outside its combat phase the untap brings no additional combat; in an opponent\'s combat neither', who => {
    const { s, spell } = heist(who, 'main2');
    const done = drain(cast(s, who, spell, [0]));
    expect([done[who + 'Battlefield'].map(c => !!c.tapped), done.extraCombats || [], mana(done[who + 'ManaPool'])]).toEqual([[false, false], [], 3]);
    const theirs = drain(cast({ ...s, activePlayer: foeOf(who), currentPhase: 'combatDamage' }, who, spell, [0]));
    expect([theirs[who + 'Battlefield'].map(c => !!c.tapped), theirs.extraCombats || []]).toEqual([[false, false], []]);
  });

  it('the human names an opponent for the trigger, never themselves, and resolving asks nothing', () => {
    const { s, spell, foe } = heist('player', 'main1');
    expect([modalSelectionLegal(s, spell, 'player', [1, 2], [foe]), modalSelectionLegal(s, spell, 'player', [2], ['player']), modalSelectionLegal(s, spell, 'player', [2], [])]).toEqual([true, false, false]);
    const onStack = cast(human(s, 'player'), 'player', spell, [1, 2], [foe]);
    const r = resolveScriptedItem(onStack, onStack.stack.at(-1));
    expect([r.requests, r.state.pendingResolutionChoice ?? null, r.state.emblems.map(e => e.targetSeat), r.state.playerBattlefield.map(c => c.tempPower)]).toEqual([undefined, null, [foe], [1, 1]]);
    expect(r.state.logHistory.some(l => /gets an emblem \(Great Train Heist \(this turn\)\), for damage to AI/.test(l))).toBe(true);
  });

  it('the practice seat casts one mode, as it casts every spree with no step: the untap while its creatures are tapped, else the pump; nothing on an empty board', () => {
    expect(practice(heist('ai', 'main1').s)).toMatchObject({ chosenModes: [0], targetCardIds: [] });
    expect(practice(heist('ai', 'main1', false).s)).toMatchObject({ chosenModes: [1] });
    expect(practice({ ...heist('ai', 'main1', false).s, aiManaPool: pool({ R: 2 }) })).toBeUndefined();
    expect(practice({ ...heist('ai', 'main1').s, aiBattlefield: [] })).toBeUndefined();
  });
});

describe("Smuggler's Surprise (EDHREC cluster 530)", () => {
  const smuggle = (who, over = {}) => table(who, "Smuggler's Surprise", {
    [who + 'Hand']: [], [who + 'Battlefield']: cards(['Wind Drake'], who), [who + 'Graveyard']: cards(['Serra Angel'], who),
    [who + 'Library']: cards(['Forest', 'Lightning Bolt', 'Llanowar Elves', 'Colossal Dreadmaw', 'Island'], who), ...over });
  const inHand = (t, who, more) => { const s = { ...t.s, [who + 'Hand']: [t.spell, ...cards(more, who)] }; return { ...t, s }; };

  it('reads the mill-and-take and the hand put as steps, and the grant with its power floor', () => {
    const modal = spreeModalOf(card("Smuggler's Surprise", 'ai'));
    expect(modal).toMatchObject({ confidence: 'parsed', spree: true, sequence: true, modeCosts: ['{2}', '{4}{G}', '{1}'] });
    expect(modal.modes.map(m => m.effects)).toMatchObject([[{ kind: 'millPick', amount: 4, max: 2, types: ['creature', 'land'] }],
      [{ kind: 'handPutChoice', types: ['creature'], max: 2 }], [{ kind: 'massGrant', keywords: ['hexproof', 'indestructible'], minPower: 4 }]]);
    expect(modalChoiceRange(modal, fourSeatState(), 'ai')).toEqual({ min: 1, max: 3 });
  });

  it.each(ENGINE)('%s: mills four and takes the two creatures, puts its two dearest creatures onto the battlefield, and only power 4 or greater gains hexproof and indestructible', who => {
    const { s, spell } = inHand(smuggle(who), who, ['Craw Wurm', 'Grizzly Bears', 'Opt']);
    const done = drain(cast(s, who, spell, [0, 1, 2]));
    expect([names(done[who + 'Hand']), names(done[who + 'Graveyard']), names(done[who + 'Library'])])
      .toEqual([['Grizzly Bears', 'Opt', 'Llanowar Elves'], ['Serra Angel', 'Forest', 'Lightning Bolt', "Smuggler's Surprise"], ['Island']]);
    expect(done[who + 'Battlefield'].map(c => [c.name, granted(c)])).toEqual([['Wind Drake', []], ['Craw Wurm', ['hexproof', 'indestructible']], ['Colossal Dreadmaw', ['hexproof', 'indestructible']]]);
    expect(mana(done[who + 'ManaPool'])).toBe(17 - 9);
  });

  it('the human is asked for the milled cards, then for the hand, and may take none of either; a card not milled is never offered', () => {
    const { s, spell } = inHand(smuggle('player'), 'player', ['Craw Wurm', 'Grizzly Bears']);
    const first = drain(cast(human(s, 'player'), 'player', spell, [0, 1, 2]));
    expect(asked(first)).toMatchObject({ kind: 'cards', min: 0, max: 2, who: 'player', resumeKey: 'modeStep', sourceCardName: "Smuggler's Surprise" });
    expect(names(asked(first).cards)).toEqual(['Forest', 'Llanowar Elves', 'Colossal Dreadmaw']);
    // Three is more than the mode allows: the answer is not taken.
    expect(answer(first, 'Forest', 'Llanowar Elves', 'Colossal Dreadmaw')).toBe(first);
    const second = answer(first, 'Colossal Dreadmaw', 'Forest');
    expect([names(second.playerHand), names(asked(second).cards), asked(second).max]).toEqual([['Craw Wurm', 'Grizzly Bears', 'Forest', 'Colossal Dreadmaw'], ['Craw Wurm', 'Grizzly Bears', 'Colossal Dreadmaw'], 2]);
    const done = answer(second, 'Colossal Dreadmaw', 'Grizzly Bears');
    expect(done.playerBattlefield.map(c => [c.name, granted(c)])).toEqual([['Wind Drake', []], ['Grizzly Bears', []], ['Colossal Dreadmaw', ['hexproof', 'indestructible']]]);
    expect([names(done.playerHand), names(done.playerGraveyard), done.stack.length, asked(done) ?? null]).toEqual([['Craw Wurm', 'Forest'], ['Serra Angel', 'Lightning Bolt', 'Llanowar Elves', "Smuggler's Surprise"], 0, null]);
    const none = answer(answer(first));
    expect([names(none.playerHand), names(none.playerBattlefield), names(none.playerGraveyard).at(-1)]).toEqual([['Craw Wurm', 'Grizzly Bears'], ['Wind Drake'], "Smuggler's Surprise"]);
  });

  it('with no creature or land among the milled cards there is nothing to ask; the mode after it still happens', () => {
    const { s, spell } = inHand(smuggle('player', { playerLibrary: cards(['Opt', 'Lightning Bolt', 'Divination', 'Counterspell', 'Forest'], 'player'), playerBattlefield: cards(['Craw Wurm'], 'player') }), 'player', []);
    const done = drain(cast(human(s, 'player'), 'player', spell, [0, 2]));
    expect([asked(done) ?? null, names(done.playerLibrary), granted(done.playerBattlefield[0])]).toEqual([null, ['Forest'], ['hexproof', 'indestructible']]);
    expect(done.logHistory.some(l => /PLAYER has no creature or land card among the milled cards/.test(l))).toBe(true);
  });

  it('the practice seat takes the modes that add to its board, in what it can pay for', () => {
    const { s } = inHand(smuggle('ai'), 'ai', ['Craw Wurm', 'Grizzly Bears']);
    expect(practice(s)).toMatchObject({ chosenModes: [0, 1, 2] });
    // {G} and {2} more: the mill alone.
    expect(practice({ ...s, aiManaPool: pool({ G: 1, C: 2 }) })).toMatchObject({ chosenModes: [0] });
  });
});

describe('Lively Dirge (EDHREC cluster 530)', () => {
  const dirge = who => table(who, 'Lively Dirge', {
    [who + 'Library']: cards(['Forest', 'Craw Wurm', 'Hill Giant', 'Llanowar Elves', 'Lightning Bolt'], who),
    [who + 'Graveyard']: cards(['Grizzly Bears', 'Wind Drake', 'Opt'], who) });

  it('reads the search and the return with a total mana value as modes carried out in order', () => {
    const modal = spreeModalOf(card('Lively Dirge', 'ai'));
    expect(modal).toMatchObject({ confidence: 'parsed', spree: true, sequence: true, modeCosts: ['{1}', '{2}'] });
    expect(modal.modes.map(m => m.effects)).toMatchObject([[{ kind: 'search', destination: 'graveyard', filter: { any: true } }],
      [{ kind: 'graveyardPutChoice', max: 2, types: ['creature'], totalMvMax: 4 }]]);
    expect(modalTargetSpecs(card('Lively Dirge', 'ai'))).toEqual([null, null]);
  });

  it.each(ENGINE)('%s: both modes — it searches for a creature card its return can take, and returns the most mana value within 4', who => {
    const { s, spell } = dirge(who);
    const done = drain(cast(s, who, spell, [0, 1]));
    expect([names(done[who + 'Battlefield']), names(done[who + 'Graveyard']), names(done[who + 'Library']).sort()])
      .toEqual([['Hill Giant'], ['Grizzly Bears', 'Wind Drake', 'Opt', 'Lively Dirge'], ['Craw Wurm', 'Forest', 'Lightning Bolt', 'Llanowar Elves']]);
    expect(mana(done[who + 'ManaPool'])).toBe(17 - 5);
  });

  it.each(ENGINE)('%s: the return alone takes the most mana value its graveyard holds within 4 — two cards when two fit', who => {
    const { s, spell } = dirge(who);
    expect(names(drain(cast(s, who, spell, [1]))[who + 'Battlefield'])).toEqual(['Wind Drake']);
    const two = { ...s, [who + 'Graveyard']: cards(['Grizzly Bears', 'Llanowar Elves', 'Wind Drake', 'Craw Wurm'], who) };
    expect(names(drain(cast(two, who, spell, [1]))[who + 'Battlefield'])).toEqual(['Wind Drake', 'Llanowar Elves']);
  });

  it('the human searches first, then returns from the graveyard with the found card in it; a total above 4 is asked again', () => {
    const { s, spell } = dirge('player');
    const search = drain(cast(human(s, 'player'), 'player', spell, [0, 1]));
    expect(asked(search)).toMatchObject({ kind: 'cards', min: 1, max: 1, who: 'player', resumeKey: 'librarySearchChoice' });
    expect(names(asked(search).cards)).toEqual(['Forest', 'Craw Wurm', 'Hill Giant', 'Llanowar Elves', 'Lightning Bolt']);
    const back = answer(search, 'Llanowar Elves');
    expect(asked(back)).toMatchObject({ kind: 'cards', min: 0, max: 2, resumeKey: 'modeStep' });
    // Craw Wurm, were it found, could not be offered: only creature cards of mana value 4 or less.
    expect([names(back.playerGraveyard), names(asked(back).cards)]).toEqual([['Grizzly Bears', 'Wind Drake', 'Opt', 'Llanowar Elves'], ['Grizzly Bears', 'Wind Drake', 'Llanowar Elves']]);
    const again = answer(back, 'Grizzly Bears', 'Wind Drake');
    expect([names(again.playerBattlefield), names(asked(again).cards)]).toEqual([[], ['Grizzly Bears', 'Wind Drake', 'Llanowar Elves']]);
    const done = answer(again, 'Wind Drake', 'Llanowar Elves');
    expect([names(done.playerBattlefield), names(done.playerGraveyard), done.stack.length, asked(done) ?? null]).toEqual([['Wind Drake', 'Llanowar Elves'], ['Grizzly Bears', 'Opt', 'Lively Dirge'], 0, null]);
  });

  it('the practice seat pays for both modes when it can, and for the return alone when it cannot', () => {
    const { s } = dirge('ai');
    expect(practice(s)).toMatchObject({ chosenModes: [0, 1] });
    expect(practice({ ...s, aiManaPool: pool({ B: 1, C: 3 }) })).toMatchObject({ chosenModes: [1] });
  });
});

describe('Final Showdown (EDHREC cluster 530)', () => {
  const showdown = (who, own = ['Grizzly Bears', 'Serra Angel', 'Sol Ring']) => {
    const t = table(who, 'Final Showdown');
    return { ...t, s: { ...t.s, activePlayer: t.foe, [who + 'Battlefield']: cards(own, who), [t.foe + 'Battlefield']: cards(['Craw Wurm', 'Darksteel Myr'], t.foe) } };
  };

  it('reads the three modes, the second a creature chosen as it happens', () => {
    const modal = spreeModalOf(card('Final Showdown', 'ai'));
    expect(modal).toMatchObject({ confidence: 'parsed', spree: true, sequence: true, modeCosts: ['{1}', '{1}', '{3}{W}{W}'] });
    expect(modal.modes.map(m => m.effects)).toMatchObject([[{ kind: 'loseAbilities', scope: 'all' }],
      [{ kind: 'chosenPermanent', types: ['creature'], then: [{ kind: 'grantKeywordsIt', keywords: ['indestructible'] }] }], [{ kind: 'wipe', filter: 'creature', side: 'both' }]]);
    expect(modalTargetSpecs(card('Final Showdown', 'ai'))).toEqual([null, null, null]);
  });

  it.each(ENGINE)('%s: all three — abilities are lost first, its strongest creature then gains indestructible and survives, and the Darksteel Myr that lost its own is destroyed', who => {
    const { s, spell, foe } = showdown(who);
    const done = drain(cast(s, who, spell, [0, 1, 2]));
    expect([names(done[who + 'Battlefield']), names(done[who + 'Graveyard']), names(done[foe + 'Battlefield']), names(done[foe + 'Graveyard'])])
      .toEqual([['Serra Angel', 'Sol Ring'], ['Grizzly Bears', 'Final Showdown'], [], ['Craw Wurm', 'Darksteel Myr']]);
    expect(granted(done[who + 'Battlefield'][0])).toEqual(['indestructible']);
    expect(done.logHistory.some(l => new RegExp(`"Final Showdown": ${who.toUpperCase()} chooses "Serra Angel"\\.`).test(l))).toBe(true);
  });

  it.each(ENGINE)('%s: the wipe alone leaves the Darksteel Myr, and with no creature the second mode chooses nothing', who => {
    const { s, spell, foe } = showdown(who, ['Sol Ring']);
    const done = drain(cast(s, who, spell, [1, 2]));
    expect([names(done[who + 'Battlefield']), names(done[foe + 'Battlefield']), names(done[foe + 'Graveyard'])]).toEqual([['Sol Ring'], ['Darksteel Myr'], ['Craw Wurm']]);
    expect(done.logHistory.some(l => /has no creature to choose/.test(l))).toBe(true);
  });

  it('the human is asked which creature — the weaker one may be kept — and with one creature there is nothing to ask', () => {
    const { s, spell, foe } = showdown('player');
    const st = drain(cast(human(s, 'player'), 'player', spell, [0, 1, 2]));
    expect(asked(st)).toMatchObject({ kind: 'cards', min: 1, max: 1, who: 'player', resumeKey: 'modeStep', prompt: '"Final Showdown": choose a creature you control.' });
    expect(names(asked(st).cards)).toEqual(['Grizzly Bears', 'Serra Angel']);
    // No creature is destroyed while the question is open, and none may be declined.
    expect([names(st.playerBattlefield), names(st[foe + 'Battlefield']), answer(st)]).toEqual([['Grizzly Bears', 'Serra Angel', 'Sol Ring'], ['Craw Wurm', 'Darksteel Myr'], st]);
    const done = answer(st, 'Grizzly Bears');
    expect([names(done.playerBattlefield), names(done.playerGraveyard), names(done[foe + 'Battlefield'])]).toEqual([['Grizzly Bears', 'Sol Ring'], ['Serra Angel', 'Final Showdown'], []]);
    const lone = showdown('player', ['Grizzly Bears']);
    const alone = drain(cast(human(lone.s, 'player'), 'player', lone.spell, [1, 2]));
    expect([asked(alone) ?? null, names(alone.playerBattlefield)]).toEqual([null, ['Grizzly Bears']]);
  });

  it('the practice seat: the whole card when its best creature outlives the wipe, no creature chosen when it has none, no wipe when the wipe would cost it more', () => {
    const s = { ...showdown('ai').s, activePlayer: 'ai' };
    expect(practice(s)).toMatchObject({ chosenModes: [0, 1, 2] });
    // With no creature of its own: the wipe, and the abilities lost first so the Darksteel Myr goes too.
    expect(practice({ ...s, aiBattlefield: cards(['Sol Ring'], 'ai') })).toMatchObject({ chosenModes: [0, 2] });
    const ahead = practice({ ...s, aiBattlefield: cards(['Craw Wurm', 'Serra Angel', 'Hill Giant', 'Colossal Dreadmaw'], 'ai'), playerBattlefield: cards(['Llanowar Elves'], 'player') });
    expect(ahead?.chosenModes?.includes(2) ?? false).toBe(false);
  });
});

describe('the Seasons (EDHREC cluster 530)', () => {
  const season = (who, name, over = {}) => {
    const t = table(who, name);
    return { ...t, s: { ...t.s, [who + 'Library']: cards(['Forest', 'Island', 'Opt', 'Divination', 'Swamp', 'Plains', 'Mountain', 'Lightning Bolt'], who),
      [t.foe + 'Library']: cards(['Opt', 'Divination', 'Counterspell'], t.foe),
      [who + 'Battlefield']: cards(['Grizzly Bears', 'Hill Giant', 'Sol Ring'], who), [who + 'Graveyard']: cards(['Llanowar Elves', 'Craw Wurm', 'Glorious Anthem'], who),
      [t.foe + 'Battlefield']: cards(['Craw Wurm', 'Wind Drake', 'Glorious Anthem', 'Sol Ring', 'Forest'], t.foe), ...over } };
  };
  const SEASONS = ['Season of Gathering', 'Season of Weaving', 'Season of the Burrow', 'Season of Loss'];

  it('read as one modal each: a budget of five {P}, each printed mode once for every time the budget buys it, each copy with its price', () => {
    for (const name of SEASONS) {
      const c = card(name, 'ai'), modal = soleModalClause(c);
      expect(compileAbilities(c).map(a => [a.kind, a.confidence])).toEqual([['modal', 'parsed']]);
      expect(modal).toMatchObject({ budget: 5, sequence: true, choose: 'any' });
      expect([modal.modes.map(m => m.price), modal.modes.map(m => m.repeatOf)]).toEqual([[1, 1, 1, 1, 1, 2, 2, 3], [0, 0, 0, 0, 0, 1, 1, 2]]);
      expect(modalChoiceRange(modal, fourSeatState(), 'ai')).toEqual({ min: 1, max: 8 });
      expect(modal.raw.split('\n')).toHaveLength(4);
    }
    const kinds = name => [0, 5, 7].map(i => soleModalClause(card(name, 'ai')).modes[i].effects.map(e => e.kind));
    expect(kinds('Season of Gathering')).toEqual([['chosenPermanent'], ['chosenTypeDestroy'], ['draw']]);
    expect(kinds('Season of Weaving')).toEqual([['draw'], ['chosenPermanent'], ['massBounce']]);
    expect(kinds('Season of the Burrow')).toEqual([['token'], ['exileTarget', 'draw'], ['graveyardReturn']]);
    expect(kinds('Season of Loss')).toEqual([['eachSacrifice'], ['draw'], ['life']]);
    expect(soleModalClause(card('Season of Gathering', 'ai')).modes[1].text).toMatch(/\(second time\)$/);
  });

  it('the budget is never overspent: six {P} of modes are refused by the validator and the cast, five are taken', () => {
    const { s, spell } = season('ai', 'Season of Weaving');
    const modal = soleModalClause(spell);
    expect([modalBudgetLegal(modal, [0, 1, 2, 3, 4]), modalBudgetLegal(modal, [5, 7]), modalBudgetLegal(modal, [5, 6, 0]), modalBudgetLegal(modal, [5, 6, 7]), modalBudgetLegal(modal, [0, 5, 7])])
      .toEqual([true, true, true, false, false]);
    const ask = chosenModes => validateAiAction(s, { type: 'CAST_SPELL', cardId: spell.instanceId, chosenModes, targetCardIds: [] });
    expect([ask([5, 7]).ok, ask([0, 5, 7]).ok, ask([0, 0]).ok, ask([8]).ok]).toEqual([true, false, false, false]);
    expect(ask([0, 5, 7]).reason).toMatch(/at most 5 \{P\}/);
    expect([modalSelectionLegal(s, spell, 'ai', [0, 5, 7], []), modalSelectionLegal(s, spell, 'ai', [], [])]).toEqual([false, false]);
    expect(names(cast(s, 'ai', spell, [0, 5, 7]).aiHand)).toEqual(['Season of Weaving']);
  });

  it('a Season that reaches the stack without modes (a seeded stack, an old save) keeps to its budget: an engine seat takes five {P} in printed order, a human is asked with the budget', () => {
    const { s, spell } = season('ai', 'Season of Weaving');
    expect(validateAiAction(s, { type: 'CAST_SPELL', cardId: spell.instanceId }).ok).toBe(false);
    const item = { instanceId: 'stack_season', card: spell, controller: 'ai', countered: false };
    const done = resolveScriptedItem({ ...s, aiHand: [], stack: [item] }, item).state;
    expect([done.aiHand.length, names(done.aiBattlefield), names(done.aiGraveyard).at(-1)]).toEqual([5, ['Grizzly Bears', 'Hill Giant', 'Sol Ring'], 'Season of Weaving']);
    const mine = season('player', 'Season of Weaving'), own = { instanceId: 'stack_own', card: mine.spell, controller: 'player', countered: false };
    expect(resolveScriptedItem(human({ ...mine.s, playerHand: [], stack: [own] }, 'player'), own).requests[0])
      .toMatchObject({ type: 'modal', min: 1, max: 8, budget: { total: 5, prices: [1, 1, 1, 1, 1, 2, 2, 3], groups: [0, 0, 0, 0, 0, 1, 1, 2] } });
  });

  describe('Season of Gathering', () => {
    it.each(ENGINE)('%s: two counters go on its strongest creature, then it draws for the power the counters made', who => {
      const { s, spell } = season(who, 'Season of Gathering');
      const done = drain(cast(s, who, spell, [0, 1, 7]));
      expect(done[who + 'Battlefield'].map(c => [c.name, c.counters['+1/+1'] || 0, [...new Set(granted(c))]])).toEqual([['Grizzly Bears', 0, []], ['Hill Giant', 2, ['vigilance', 'trample']], ['Sol Ring', 0, []]]);
      expect([names(done[who + 'Hand']), names(done[who + 'Library']), names(done[who + 'Graveyard']).at(-1)]).toEqual([['Forest', 'Island', 'Opt', 'Divination', 'Swamp'], ['Plains', 'Mountain', 'Lightning Bolt'], 'Season of Gathering']);
    });

    it.each(ENGINE)("%s: the chosen type is the one that costs its opponents more — the foe's Glorious Anthem, not the Sol Rings both sides have", who => {
      const { s, spell, foe } = season(who, 'Season of Gathering');
      const done = drain(cast(s, who, spell, [5]));
      expect([names(done[who + 'Battlefield']), names(done[foe + 'Battlefield']), names(done[foe + 'Graveyard'])])
        .toEqual([['Grizzly Bears', 'Hill Giant', 'Sol Ring'], ['Craw Wurm', 'Wind Drake', 'Sol Ring', 'Forest'], ['Glorious Anthem']]);
      expect(done.logHistory.some(l => /"Season of Gathering": .* chooses enchantment\./.test(l))).toBe(true);
    });

    it('the human is asked at each step: a creature for each counter, then the type; a mode bought twice asks twice', () => {
      const { s, spell, foe } = season('player', 'Season of Gathering');
      const first = drain(cast(human(s, 'player'), 'player', spell, [0, 1, 5]));
      expect(asked(first)).toMatchObject({ kind: 'cards', min: 1, max: 1, resumeKey: 'modeStep' });
      expect(names(asked(first).cards)).toEqual(['Grizzly Bears', 'Hill Giant']);
      const second = answer(first, 'Grizzly Bears');
      expect([second.playerBattlefield[0].counters['+1/+1'], names(asked(second).cards), asked(second).payload.stage !== asked(first).payload.stage]).toEqual([1, ['Grizzly Bears', 'Hill Giant'], true]);
      const type = answer(second, 'Hill Giant');
      expect(asked(type)).toMatchObject({ kind: 'options', labels: ['Artifact', 'Enchantment'], resumeKey: 'modeStep' });
      expect(type.playerBattlefield.map(c => c.counters['+1/+1'] || 0)).toEqual([1, 1, 0]);
      const done = answer(type, 0);
      expect([names(done.playerBattlefield), names(done[foe + 'Battlefield']), names(done.playerGraveyard).slice(-2), done.stack.length, asked(done) ?? null])
        .toEqual([['Grizzly Bears', 'Hill Giant'], ['Craw Wurm', 'Wind Drake', 'Glorious Anthem', 'Forest'], ['Sol Ring', 'Season of Gathering'], 0, null]);
    });
  });

  describe('Season of Weaving', () => {
    it.each(ENGINE)('%s: the copy of its dearest artifact or creature is made first and, a token, stays when every nonland, nontoken permanent goes back to its owner\'s hand', who => {
      const { s, spell, foe } = season(who, 'Season of Weaving');
      const done = drain(cast(s, who, spell, [5, 7]));
      expect([done[who + 'Battlefield'].map(c => [c.name, !!c.isToken]), names(done[who + 'Hand']), names(done[foe + 'Battlefield']), names(done[foe + 'Hand'])])
        .toEqual([[['Hill Giant', true]], ['Grizzly Bears', 'Hill Giant', 'Sol Ring'], ['Forest'], ['Craw Wurm', 'Wind Drake', 'Glorious Anthem', 'Sol Ring']]);
    });

    it.each(ENGINE)('%s: five {P} of the first mode draw five cards, one at a time', who => {
      const { s, spell } = season(who, 'Season of Weaving');
      const done = drain(cast(s, who, spell, [0, 1, 2, 3, 4]));
      expect([names(done[who + 'Hand']), names(done[who + 'Library'])]).toEqual([['Forest', 'Island', 'Opt', 'Divination', 'Swamp'], ['Plains', 'Mountain', 'Lightning Bolt']]);
      // What is drawn stays hidden.
      expect(done.logHistory.some(l => /Divination|Swamp/.test(l))).toBe(false);
    });

    it('the human chooses what to copy among their artifacts and creatures, an artifact too', () => {
      const { s, spell } = season('player', 'Season of Weaving');
      const st = drain(cast(human(s, 'player'), 'player', spell, [5, 6]));
      expect([names(asked(st).cards), asked(st).prompt]).toEqual([['Grizzly Bears', 'Hill Giant', 'Sol Ring'], '"Season of Weaving": choose an artifact or creature you control.']);
      const next = answer(st, 'Sol Ring');
      // The copy just made is one of the choices the second time.
      expect(asked(next).cards.map(c => [c.name, !!c.isToken])).toEqual([['Grizzly Bears', false], ['Hill Giant', false], ['Sol Ring', false], ['Sol Ring', true]]);
      const done = answerResolutionChoice(next, [asked(next).cards[3].instanceId], {});
      expect(done.playerBattlefield.map(c => [c.name, !!c.isToken])).toEqual([['Grizzly Bears', false], ['Hill Giant', false], ['Sol Ring', false], ['Sol Ring', true], ['Sol Ring', true]]);
    });
  });

  describe('Season of the Burrow', () => {
    it("reads its targets: a nonland permanent for each exile bought, and a permanent card of mana value 3 or less in the caster's own graveyard", () => {
      const { s, spell, foe } = season('ai', 'Season of the Burrow');
      const specs = modalTargetSpecs(spell);
      expect(specs.map(spec => spec?.zone ?? (spec ? 'battlefield' : null))).toEqual([null, null, null, null, null, 'battlefield', 'battlefield', 'graveyard']);
      expect(specs[7]).toMatchObject({ ownSideOnly: true, graveyardIdentity: true, hint: 'permanent card with mana value 3 or less in your graveyard' });
      const [elves, wurm, anthem] = s.aiGraveyard, [theirWurm, , , , forest] = s[foe + 'Battlefield'];
      expect([elves, wurm, anthem].map(c => specs[7].legal(c))).toEqual([true, false, true]);
      const legal = (modes, ids) => modalSelectionLegal(s, spell, 'ai', modes, ids);
      expect([legal([5, 7], [theirWurm.instanceId, elves.instanceId]), legal([5, 7], [theirWurm.instanceId, wurm.instanceId]), legal([5], [forest.instanceId]), legal([7], [theirWurm.instanceId]),
        legal([5, 6], [theirWurm.instanceId, theirWurm.instanceId])]).toEqual([true, false, false, false, true]);
    });

    it.each(ENGINE)("%s: the foe's Craw Wurm exiled with a card for its controller, and its own Llanowar Elves back with an indestructible counter — nothing asked", who => {
      const { s, spell, foe } = season(who, 'Season of the Burrow');
      const done = drain(cast(s, who, spell, [5, 7], [s[foe + 'Battlefield'][0].instanceId, s[who + 'Graveyard'][0].instanceId]));
      expect(done[who + 'Battlefield'].map(c => [c.name, c.counters?.indestructible || 0])).toEqual([['Grizzly Bears', 0], ['Hill Giant', 0], ['Sol Ring', 0], ['Llanowar Elves', 1]]);
      expect([names(done[foe + 'Exile']), names(done[foe + 'Hand']), names(done[who + 'Hand']), names(done[who + 'Graveyard']), asked(done) ?? null])
        .toEqual([['Craw Wurm'], ['Opt'], [], ['Craw Wurm', 'Glorious Anthem', 'Season of the Burrow'], null]);
    });

    it.each(ENGINE)('%s: five {P} of Rabbits are five 1/1 white Rabbit tokens', who => {
      const { s, spell } = season(who, 'Season of the Burrow');
      const rabbits = drain(cast(s, who, spell, [0, 1, 2, 3, 4]))[who + 'Battlefield'].filter(c => c.isToken);
      expect(rabbits.map(c => [c.name, c.typeLine, String(c.power), String(c.toughness)])).toEqual(Array.from({ length: 5 }, () => ['Rabbit Token', 'Token Creature — Rabbit', '1', '1']));
    });

    it.each(ENGINE)('%s: two exiles take two permanents; a graveyard card gone before it resolves is skipped while the exile still happens; with its only target gone the spell does nothing', who => {
      const { s, spell, foe } = season(who, 'Season of the Burrow');
      const [wurm, , anthem] = s[foe + 'Battlefield'], elves = s[who + 'Graveyard'][0];
      const two = drain(cast(s, who, spell, [5, 6], [wurm.instanceId, anthem.instanceId]));
      expect([names(two[foe + 'Battlefield']), names(two[foe + 'Exile']), names(two[foe + 'Hand'])]).toEqual([['Wind Drake', 'Sol Ring', 'Forest'], ['Craw Wurm', 'Glorious Anthem'], ['Opt', 'Divination']]);
      const without = st => ({ ...st, [who + 'Graveyard']: st[who + 'Graveyard'].filter(c => c.instanceId !== elves.instanceId) });
      const gone = drain(without(cast(s, who, spell, [5, 7], [wurm.instanceId, elves.instanceId])));
      expect([names(gone[who + 'Battlefield']), names(gone[foe + 'Exile'])]).toEqual([['Grizzly Bears', 'Hill Giant', 'Sol Ring'], ['Craw Wurm']]);
      expect(gone.logHistory.some(l => /\[Fizzle\] "Season of the Burrow" mode .* loses its target and is skipped/.test(l))).toBe(true);
      // A Rabbit and the return, the return's card gone: every target is illegal, so nothing happens (CR 608.2b).
      const fizzled = drain(without(cast(s, who, spell, [0, 7], [elves.instanceId])));
      expect([names(fizzled[who + 'Battlefield']), names(fizzled[who + 'Graveyard']).at(-1)]).toEqual([['Grizzly Bears', 'Hill Giant', 'Sol Ring'], 'Season of the Burrow']);
    });
  });

  describe('Season of Loss', () => {
    it.each(ENGINE)('%s: two rounds of sacrifices, each player giving up its weakest creature, then a card for each of its own that died and life lost for the creature cards in its graveyard', who => {
      const { s, spell, foe } = season(who, 'Season of Loss');
      const done = drain(cast(s, who, spell, [0, 1, 5]));
      expect([names(done[who + 'Battlefield']), names(done[who + 'Graveyard']), names(done[foe + 'Battlefield']), names(done[foe + 'Graveyard']), names(done[who + 'Hand'])])
        .toEqual([['Sol Ring'], ['Llanowar Elves', 'Craw Wurm', 'Glorious Anthem', 'Grizzly Bears', 'Hill Giant', 'Season of Loss'], ['Glorious Anthem', 'Sol Ring', 'Forest'], ['Wind Drake', 'Craw Wurm'], ['Forest', 'Island']]);
      const drained = drain(cast(s, who, spell, [0, 7]));
      // Llanowar Elves, Craw Wurm and the Grizzly Bears just sacrificed: 3 life from each opponent.
      expect(SEATS.map(seat => drained[seat + 'Life'])).toEqual(SEATS.map(seat => (seat === who ? 40 : 37)));
    });

    it.each(ENGINE)("%s: Zulaport Cutthroat's triggers for the two creatures sacrificed wait on the stack until the Season has finished, then drain", who => {
      const { s, spell } = season(who, 'Season of Loss', { [who + 'Battlefield']: cards(['Ornithopter', 'Llanowar Elves', 'Zulaport Cutthroat'], who) });
      const onStack = cast(s, who, spell, [0, 1]);
      const after = resolveScriptedItem(onStack, onStack.stack.at(-1)).state;
      expect([names(after[who + 'Battlefield']), after.stack.map(i => [i.controller, !!(i.isTrigger || i.card.isTrigger)]), SEATS.map(seat => after[seat + 'Life']), names(after[who + 'Graveyard']).at(-1)])
        .toEqual([['Zulaport Cutthroat'], [[who, true], [who, true]], [40, 40, 40, 40], 'Season of Loss']);
      const done = drain(after);
      expect(SEATS.map(seat => done[seat + 'Life'])).toEqual(SEATS.map(seat => (seat === who ? 42 : 38)));
    });

    it('a human with two creatures is asked which to give up when an engine seat casts it; with one, nothing is asked', () => {
      const { s, spell } = season('ai', 'Season of Loss', { playerBattlefield: cards(['Grizzly Bears', 'Craw Wurm'], 'player') });
      const st = drain(cast(human(s, 'player'), 'ai', spell, [0, 5]));
      expect(asked(st)).toMatchObject({ kind: 'cards', min: 1, max: 1, who: 'player', audience: 'player', resumeKey: 'modeStep' });
      expect([names(asked(st).cards), names(st.aiBattlefield), names(st.playerBattlefield)]).toEqual([['Grizzly Bears', 'Craw Wurm'], ['Grizzly Bears', 'Hill Giant', 'Sol Ring'], ['Grizzly Bears', 'Craw Wurm']]);
      const done = answer(st, 'Craw Wurm');
      expect([names(done.playerBattlefield), names(done.playerGraveyard), names(done.aiBattlefield), names(done.aiHand), done.stack.length]).toEqual([['Grizzly Bears'], ['Craw Wurm'], ['Hill Giant', 'Sol Ring'], ['Forest'], 0]);
      const lone = season('ai', 'Season of Loss', { playerBattlefield: cards(['Craw Wurm'], 'player') });
      const through = drain(cast(human(lone.s, 'player'), 'ai', lone.spell, [0]));
      expect([asked(through) ?? null, names(through.playerGraveyard)]).toEqual([null, ['Craw Wurm']]);
    });
  });

  it('the practice seat spends its budget on the dearest modes that help, then on the cheaper ones', () => {
    const pick = (name, over) => practice(season('ai', name, over).s);
    // The foe's Glorious Anthem is worth destroying; then three cards for the Hill Giant's power.
    expect(pick('Season of Gathering')).toMatchObject({ chosenModes: [5, 7], targetCardIds: [] });
    // With nothing worth destroying: two counters, then the draw.
    expect(pick('Season of Gathering', { playerBattlefield: cards(['Craw Wurm'], 'player') })).toMatchObject({ chosenModes: [0, 1, 7] });
    expect(pick('Season of Weaving')).toMatchObject({ chosenModes: [5, 7] });
    expect(pick('Season of Loss')).toMatchObject({ chosenModes: [0, 1, 7] });
  });

  it('the practice seat aims what it buys: the exile at the foe, the return at its dearest card that fits, and a second exile at another permanent', () => {
    const burrow = season('ai', 'Season of the Burrow');
    // The Craw Wurm exiled, and the dearest card of mana value 3 or less brought back: the Glorious Anthem.
    expect(practice(burrow.s)).toMatchObject({ chosenModes: [5, 7], targetCardIds: [burrow.s.playerBattlefield[0].instanceId, burrow.s.aiGraveyard[2].instanceId] });
    // No card to return: an exile, then a Rabbit and a second exile aimed elsewhere.
    const bare = practice({ ...burrow.s, aiGraveyard: [] });
    expect([bare.chosenModes, new Set(bare.targetCardIds).size]).toEqual([[0, 5, 6], 2]);
  });
});

describe('Tooth and Nail, served by the same steps (EDHREC cluster 530)', () => {
  const tooth = (who, pool9 = true) => table(who, 'Tooth and Nail', {
    [who + 'ManaPool']: pool({ G: 2, C: pool9 ? 7 : 5 }), [who + 'Battlefield']: cards(['Sol Ring'], who).map(c => ({ ...c, tapped: true })),
    [who + 'Library']: cards(['Forest', 'Craw Wurm', 'Opt', 'Colossal Dreadmaw', 'Grizzly Bears', 'Island'], who) });
  const withHand = (t, who, more) => ({ ...t, s: { ...t.s, [who + 'Hand']: [t.spell, ...cards(more, who)] } });

  it('reads both modes — a search for up to two creature cards and a put of up to two from the hand — with entwine for both', () => {
    const c = card('Tooth and Nail', 'ai'), modal = soleModalClause(c);
    expect(modal).toMatchObject({ confidence: 'parsed', entwine: true, sequence: true, choose: 1 });
    expect(modal.modes.map(m => m.effects)).toMatchObject([[{ kind: 'search', destination: 'hand', amount: 2, reveal: true, filter: { types: ['creature'] } }], [{ kind: 'handPutChoice', types: ['creature'], max: 2 }]]);
    expect(modalChoiceRange(modal, fourSeatState(), 'ai')).toEqual({ min: 1, max: 2 });
    expect([pips(additionalCastManaCost(c, fourSeatState(), 'ai', null, { chosenModes: [0, 1] })), additionalCastManaCost(c, fourSeatState(), 'ai', null, { chosenModes: [1] })]).toEqual([{ generic: 2 }, null]);
  });

  it.each(ENGINE)('%s: entwined, it finds its two dearest creature cards, reveals them, and puts them onto the battlefield', who => {
    const { s, spell } = withHand(tooth(who), who, ['Llanowar Elves']);
    const done = drain(cast(s, who, spell, [0, 1]));
    expect([names(done[who + 'Battlefield']), names(done[who + 'Hand']), names(done[who + 'Library']).sort(), names(done[who + 'Graveyard']), mana(done[who + 'ManaPool'])])
      .toEqual([['Sol Ring', 'Craw Wurm', 'Colossal Dreadmaw'], ['Llanowar Elves'], ['Forest', 'Grizzly Bears', 'Island', 'Opt'], ['Tooth and Nail'], 0]);
    expect(done.logHistory.filter(l => /reveals "(?:Craw Wurm|Colossal Dreadmaw)" from their library/.test(l))).toHaveLength(2);
  });

  it('the human, entwined, picks up to two creature cards from the library, then up to two from the hand — the found ones among them', () => {
    const { s, spell } = withHand(tooth('player'), 'player', ['Llanowar Elves']);
    const search = drain(cast(human(s, 'player'), 'player', spell, [0, 1]));
    expect(asked(search)).toMatchObject({ kind: 'cards', min: 0, max: 2, resumeKey: 'librarySearchChoice' });
    expect(names(asked(search).cards)).toEqual(['Craw Wurm', 'Colossal Dreadmaw', 'Grizzly Bears']);
    const put = answer(search, 'Colossal Dreadmaw', 'Grizzly Bears');
    expect([asked(put).resumeKey, names(asked(put).cards), asked(put).max]).toEqual(['modeStep', ['Llanowar Elves', 'Colossal Dreadmaw', 'Grizzly Bears'], 2]);
    const done = answer(put, 'Colossal Dreadmaw', 'Llanowar Elves');
    expect([names(done.playerBattlefield), names(done.playerHand), names(done.playerGraveyard), done.stack.length]).toEqual([['Sol Ring', 'Llanowar Elves', 'Colossal Dreadmaw'], ['Grizzly Bears'], ['Tooth and Nail'], 0]);
  });

  it('the practice seat pays the entwine when it can, and takes the search alone when it cannot', () => {
    expect(practice(tooth('ai').s)).toMatchObject({ chosenModes: [0, 1] });
    expect(practice(tooth('ai', false).s)).toMatchObject({ chosenModes: [0] });
  });
});

describe('the family stays narrow (EDHREC cluster 530)', () => {
  it('a step sentence outside a modal spell still refuses: nothing but a chosen mode emits it', () => {
    for (const text of ['Choose artifact or enchantment. Destroy all permanents of the chosen type.',
      'Mill four cards. You may put up to two creature and/or land cards from among the milled cards into your hand.',
      'Return up to two creature cards with total mana value 4 or less from your graveyard to the battlefield.',
      'Choose a creature you control. It gains indestructible until end of turn.',
      "Choose an artifact or creature you control. Create a token that's a copy of it."]) expect(compiledSpellEffects(sorcery(text))).toEqual([]);
    const trigger = { ...card('Grizzly Bears', 'ai'), rulesText: 'When this creature enters, choose one —\n• Choose artifact or enchantment. Destroy all permanents of the chosen type.\n• Draw a card.' };
    expect(compileAbilities(trigger).some(a => a.modes && a.confidence !== 'unparsed')).toBe(false);
  });

  it('Mystic Confluence, whose repeated mode is a tax its payer answers, still refuses; a budget with such a mode would too', () => {
    expect(soleModalClause(card('Mystic Confluence', 'ai'))).toBeNull();
    const taxed = { ...card('Season of Weaving', 'ai'), rulesText: 'Choose up to five {P} worth of modes. You may choose the same mode more than once.\n{P} — Draw a card.\n{P}{P} — Counter target spell unless its controller pays {3}.' };
    expect(soleModalClause(taxed)).toBeNull();
  });

  it('the readers that serve a line on their own: a power floor on a grant, the nonland nontoken bounce, the deaths under your control, an its-controller draw', () => {
    const effects = text => compiledSpellEffects(sorcery(text)).flatMap(a => a.effects);
    expect(effects('Creatures you control with power 4 or greater gain hexproof and indestructible until end of turn.')).toMatchObject([{ kind: 'massGrant', minPower: 4 }]);
    expect(effects("Return each nonland, nontoken permanent to its owner's hand.")).toMatchObject([{ kind: 'massBounce', filter: 'nonland permanent', nontoken: true }]);
    expect(effects('Draw a card for each creature that died under your control this turn.')).toMatchObject([{ kind: 'draw', amount: 'X', xFrom: { kind: 'creatureDeathsUnderYou' } }]);
    // "Its controller draws a card" is the target's controller's draw, not the caster's.
    const probe = sorcery('Exile target nonland permanent. Its controller draws a card.'), wurm = card('Craw Wurm', 'player');
    const item = { instanceId: 'stack_probe', card: probe, controller: 'ai', targetCardId: wurm.instanceId, countered: false };
    const done = resolveScriptedItem({ ...fourSeatState(), playerBattlefield: [wurm], playerLibrary: cards(['Forest'], 'player'), aiLibrary: cards(['Island'], 'ai'), stack: [item] }, item).state;
    expect([names(done.playerHand), names(done.aiHand), names(done.playerExile)]).toEqual([['Forest'], [], ['Craw Wurm']]);
  });
});
