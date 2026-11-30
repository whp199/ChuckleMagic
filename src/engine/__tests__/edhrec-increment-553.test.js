// EDHREC cluster 553 — four keywords of the newest sets, each defined by the
// reminder text the cards print: empower ("Put N loyalty counters on a Jace
// token you control. If you don't control one, first create a blue Jace
// planeswalker token …"), increment, storied and paradigm. One reader serves
// every card that prints the keyword; the reminder text is not what the
// engine reads. Real Scryfall text.
import { describe, it, expect, vi } from 'vitest';
import fixture from './fixtures/edhrec-increment-553.json';
import { fourSeatState, SEATS, human } from './deckd.fixture';
import { compileAbilities, manaCostOf } from '../abilities';
import { applyMutations, beginPhaseTriggers } from '../mutations';
import { resolveScriptedItem } from '../resolution';
import { answerResolutionChoice } from '../resolutionChoices';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';
import { validateCosts, payNonManaCosts } from '../abilityCosts';
import { effectiveStats, computeStatics, attackTaxFor } from '../statics';
import { staticConditionOf } from '../staticConditions';
import { hasStoried, hasEnduringStory } from '../storied';
import { hasParadigm } from '../paradigm';
import { wardCost } from '../targeting';
import { progressPhase } from '../../services/gameEngine';
import { toScenario, loadScenario } from '../../services/scenario';
import { finishResolutionCast } from '../resolutionCast';
import { empowerCandidates, loyaltyAmongJaces } from '../empower';
import { tokenCopySpec } from '../tokens';

let seq = 0;
const card = (name, owner, extra = {}) => {
  const base = fixture.cards.find(c => c.name === name); expect(base, name).toBeTruthy();
  return { ...base, instanceId: `${owner}_inc_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, tapped: false, ...extra };
};
const ctx = { forceStackTriggers: true };
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionChoice && !n.pendingResolutionCast && !n.pendingZoneTarget; i++) { const r = resolveScriptedItem(n, n.stack.at(-1), ctx); if (!r.state) break; n = r.state; } return n; };
const ENGINE = SEATS.filter(s => s !== 'player');
const names = cards => (cards || []).map(c => c.name);
const lines = s => (s.logHistory || []).join('\n');
const fallback = s => s.logHistory.some(l => /\[Enactor\]|\[Validator\]|Could not resolve/.test(l));
const humanSeats = human(fourSeatState(), 'player').seats;
const board = (who, over = {}) => ({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }),
  ...Object.fromEntries(SEATS.map(s => [s + 'Library', Array.from({ length: 8 }, () => card('Island', s))])), ...over });
const foeOf = who => SEATS[(SEATS.indexOf(who) + 1) % 4];
const lands = (owner, name, n) => Array.from({ length: n }, () => card(name, owner));
const act = (s, who, action) => fromView(applyAiAction(viewFor(s, who), swapAction(action, who, 'ai'), ctx).state, who);
const enter = (s, who, c) => drain(applyMutations({ ...s, [who + 'Hand']: [...(s[who + 'Hand'] || []), c] }, [{ type: 'MOVE_CARD', cardId: c.instanceId, to: 'battlefield' }], who, ctx));
const jaces = (s, who) => s[who + 'Battlefield'].filter(c => c.isToken && /Jace/.test(c.typeLine)).map(c => [c.name, c.typeLine, c.counters?.loyalty ?? null]);
const loyaltyOf = (s, c) => s[Object.keys(s).find(k => k.endsWith('Battlefield') && s[k].some(x => x.instanceId === c.instanceId))].find(x => x.instanceId === c.instanceId).counters.loyalty;

describe('Empower Jace N (EDHREC cluster 553)', () => {
  it('reads "empower Jace N" and "… X, where X is …" wherever the sentence stands: a trigger, a mode, a loyalty ability, a spell after a sweep', () => {
    expect(compileAbilities(card('Sanctum Lurker', 'ai'))[0]).toMatchObject({ kind: 'triggered', trigger: 'When this creature enters', effects: [{ kind: 'empower', amount: 1 }] });
    expect(compileAbilities(card('Fatehold Charm', 'ai'))[0].modes[0].effects.map(e => [e.kind, e.amount])).toEqual([['draw', 1], ['empower', 2]]);
    const [plus, , zero] = compileAbilities(card('Jace, Reality Sculptor', 'ai'));
    expect(plus.effects).toEqual([expect.objectContaining({ kind: 'empower', amount: 'X', xFrom: expect.objectContaining({ kind: 'count', filter: 'islands', of: 'you' }) })]);
    expect(zero).toMatchObject({ kind: 'loyalty', activationCondition: { kind: 'loyaltyAmongJacesAtLeast', min: 25 }, effects: [{ kind: 'exileLibraryAllButBottom', each: 'opponent' }], confidence: 'parsed' });
    expect(compileAbilities(card('Overwrite the Multiverse', 'ai'))[0].effects.map(e => [e.kind, e.xFrom?.kind ?? null])).toEqual([['wipe', null], ['empower', 'casualties']]);
    expect(compileAbilities(card('Violent Echoes', 'ai'))[0].effects).toEqual([expect.objectContaining({ kind: 'damage', amount: 6, excessTokens: { kind: 'empower', amount: 1 } })]);
  });

  it.each(ENGINE)('%s: Sanctum Lurker creates the blue Jace token with one loyalty; a second empower grows the same token, and the token surveils', who => {
    const s = board(who);
    const one = enter(s, who, card('Sanctum Lurker', who));
    expect(jaces(one, who)).toEqual([['Jace Token', 'Token Planeswalker — Jace', 1]]);
    const token = one[who + 'Battlefield'].find(c => c.isToken);
    expect([token.colors, compileAbilities(token).map(a => [a.kind, a.costs[0].amount, a.effects[0].kind])]).toEqual([['U'], [['loyalty', -1, 'surveil'], ['loyalty', -3, 'draw']]]);
    expect(lines(one)).toMatch(/\[Empower\] "Sanctum Lurker": \w+ controls no Jace token and creates one\.[\s\S]*\[Empower\] "Sanctum Lurker": \w+ empowers Jace 1 — "Jace Token" gets 1 loyalty counter\./);
    const two = enter(one, who, card('Sanctum Lurker', who));
    expect(jaces(two, who)).toEqual([['Jace Token', 'Token Planeswalker — Jace', 2]]);
    const surveil = compileAbilities(token).find(a => a.costs[0].amount === -1);
    const used = drain(act(two, who, { type: 'ACTIVATE_ABILITY', cardId: token.instanceId, abilityId: surveil.id }));
    expect([jaces(used, who), fallback(used)]).toEqual([[['Jace Token', 'Token Planeswalker — Jace', 1]], false]);
  });

  it.each(ENGINE)('%s: Fatehold Charm draws, then empowers Jace 2; Jace, Reality Sculptor’s +1 empowers by its Islands (not a Jace card itself)', who => {
    const charm = card('Fatehold Charm', who);
    const s = board(who, { [who + 'Hand']: [charm], [who + 'Battlefield']: [card('Plains', who), card('Island', who)] });
    const cast = drain(act(s, who, { type: 'CAST_SPELL', cardId: charm.instanceId, chosenModes: [0] }));
    expect([names(cast[who + 'Hand']), jaces(cast, who), names(cast[who + 'Graveyard']), fallback(cast)]).toEqual([['Island'], [['Jace Token', 'Token Planeswalker — Jace', 2]], ['Fatehold Charm'], false]);
    const sculptor = card('Jace, Reality Sculptor', who, { counters: { loyalty: 5 } });
    const t = board(who, { [who + 'Battlefield']: [sculptor, ...lands(who, 'Island', 3), card('Forest', who)] });
    const plus = compileAbilities(sculptor)[0];
    const done = drain(act(t, who, { type: 'ACTIVATE_ABILITY', cardId: sculptor.instanceId, abilityId: plus.id }));
    expect([jaces(done, who), loyaltyOf(done, sculptor), fallback(done)]).toEqual([[['Jace Token', 'Token Planeswalker — Jace', 3]], 6, false]);
  });

  it.each(ENGINE)('%s: Jace, Reality Sculptor’s 0 waits for twenty-five loyalty among its Jaces, then exiles all but the bottom card of each opponent’s library', who => {
    const sculptor = card('Jace, Reality Sculptor', who, { counters: { loyalty: 10 } });
    const zero = compileAbilities(sculptor)[2];
    const low = board(who, { [who + 'Battlefield']: [sculptor, card('Jace Beleren', who, { counters: { loyalty: 14 } })] });
    expect([loyaltyAmongJaces(low, who), validateCosts(zero, sculptor, low, who).ok]).toEqual([24, false]);
    expect(validateCosts(zero, sculptor, low, who).reason).toMatch(/25 or more loyalty counters among Jaces you control \(there are 24\)/);
    const ready = { ...low, [who + 'Battlefield']: [sculptor, card('Jace Beleren', who, { counters: { loyalty: 15 } })] };
    const done = drain(act(ready, who, { type: 'ACTIVATE_ABILITY', cardId: sculptor.instanceId, abilityId: zero.id }));
    expect(SEATS.map(s => done[s + 'Library'].length)).toEqual(SEATS.map(s => s === who ? 8 : 1));
    expect(SEATS.map(s => done[s + 'Exile'].length)).toEqual(SEATS.map(s => s === who ? 0 : 7));
  });

  it.each(ENGINE)('%s: Overwrite the Multiverse empowers by the creatures it exiled; with none, the token is made and has no loyalty to stay', who => {
    const foe = foeOf(who), spell = card('Overwrite the Multiverse', who);
    const s = board(who, { [who + 'Hand']: [spell], [who + 'Battlefield']: [...lands(who, 'Swamp', 6), card('Grizzly Bears', who)], [foe + 'Battlefield']: [card('Hill Giant', foe), card('Craw Wurm', foe)] });
    const done = drain(act(s, who, { type: 'CAST_SPELL', cardId: spell.instanceId }));
    expect([jaces(done, who), names(done[foe + 'Exile']), fallback(done)]).toEqual([[['Jace Token', 'Token Planeswalker — Jace', 3]], ['Hill Giant', 'Craw Wurm'], false]);
    const empty = drain(act({ ...s, [foe + 'Battlefield']: [], [who + 'Battlefield']: lands(who, 'Swamp', 6) }, who, { type: 'CAST_SPELL', cardId: spell.instanceId }));
    expect([jaces(empty, who), lines(empty)]).toEqual([[], expect.stringMatching(/empowers Jace 0[\s\S]*Jace Token/)]);
  });

  it.each(ENGINE)('%s: Violent Echoes empowers by the excess beyond a planeswalker’s loyalty or a creature’s lethal damage; no excess, no token', who => {
    const foe = foeOf(who), echoes = card('Violent Echoes', who);
    const walker = card('Jace Beleren', foe, { counters: { loyalty: 2 } }), bears = card('Grizzly Bears', foe, { damageMarked: 1 }), big = card('Jace, Reality Sculptor', foe, { counters: { loyalty: 7 } });
    const s = board(who, { [who + 'Hand']: [echoes], [who + 'Battlefield']: lands(who, 'Mountain', 4), [foe + 'Battlefield']: [walker, bears, big] });
    const hit = target => drain(act(s, who, { type: 'CAST_SPELL', cardId: echoes.instanceId, targetCardId: target.instanceId }));
    expect(jaces(hit(walker), who)).toEqual([['Jace Token', 'Token Planeswalker — Jace', 4]]);
    expect(jaces(hit(bears), who)).toEqual([['Jace Token', 'Token Planeswalker — Jace', 5]]);
    const none = hit(big);
    expect([jaces(none, who), loyaltyOf(none, big), fallback(none)]).toEqual([[], 1, false]);
  });

  it('under a Doubling Season the human’s Fatehold Charm makes two Jace tokens: the human chooses one, and the other, with no loyalty, is put into the graveyard', () => {
    const charm = card('Fatehold Charm', 'player');
    const s = board('player', { seats: humanSeats, playerHand: [charm], playerBattlefield: [card('Doubling Season', 'player'), card('Plains', 'player'), card('Island', 'player')] });
    const asked = drain(act(s, 'player', { type: 'CAST_SPELL', cardId: charm.instanceId, chosenModes: [0] }));
    expect(asked.pendingResolutionChoice).toMatchObject({ who: 'player', resumeKey: 'empower', choiceLabel: 'Empower', prompt: 'Empower Jace 2: choose the Jace token to put 2 loyalty counters on.' });
    expect(names(asked.pendingResolutionChoice.cards)).toEqual(['Jace Token', 'Jace Token']);
    const second = asked.pendingResolutionChoice.cards[1].instanceId;
    const done = drain(answerResolutionChoice(asked, [second], ctx));
    expect([jaces(done, 'player'), done.playerBattlefield.find(c => c.isToken).instanceId, names(done.playerGraveyard), done.playerHand.length, done.pendingResolutionChoice, fallback(done)])
      .toEqual([[['Jace Token', 'Token Planeswalker — Jace', 4]], second, ['Fatehold Charm'], 1, null, false]);
  });

  it.each(ENGINE)('%s: a token copy of a Jace is a Jace token too: an engine seat empowers the one with more loyalty; a Jace card is never one', who => {
    const s = board(who, { [who + 'Battlefield']: [card('Jace, Reality Sculptor', who, { counters: { loyalty: 5 } })] });
    const one = enter(s, who, card('Sanctum Lurker', who));
    const copy = applyMutations(one, [tokenCopySpec(card('Jace Beleren', who), { controller: who, amount: 1 })], who, ctx);
    expect(empowerCandidates(copy, who).map(c => [c.name, c.counters.loyalty])).toEqual([['Jace Token', 1], ['Jace Beleren', 3]]);
    const done = enter(copy, who, card('Sanctum Lurker', who));
    expect(done[who + 'Battlefield'].filter(c => /Jace/.test(c.name)).map(c => [c.name, !!c.isToken, c.counters.loyalty]))
      .toEqual([['Jace, Reality Sculptor', false, 5], ['Jace Token', true, 1], ['Jace Beleren', true, 4]]);
  });
});

describe('Increment (EDHREC cluster 553)', () => {
  const stats = (s, c) => { const x = s[Object.keys(s).find(k => k.endsWith('Battlefield') && s[k].some(y => y.instanceId === c.instanceId))].find(y => y.instanceId === c.instanceId); return [Number(x.power) + (x.counters?.['+1/+1'] || 0), Number(x.toughness) + (x.counters?.['+1/+1'] || 0)]; };
  const cast = (s, who, c, extra = {}) => drain(act({ ...s, [who + 'Hand']: [...(s[who + 'Hand'] || []), c] }, who, { type: 'CAST_SPELL', cardId: c.instanceId, ...extra }));

  it('reads the keyword as a cast trigger with an intervening if on the mana spent; the reminder is not what it reads', () => {
    for (const name of ['Pensive Professor', 'Topiary Lecturer']) expect(compileAbilities(card(name, 'ai'))[0]).toMatchObject({ kind: 'triggered', keyword: 'increment',
      trigger: 'Whenever you cast a spell', interveningIf: { kind: 'manaSpentAbovePowerOrToughness' }, effects: [{ kind: 'counter', amount: 1, counterType: '+1/+1', target: 'this creature' }], confidence: 'exact' });
  });

  it.each(ENGINE)('%s: Pensive Professor (0/2) grows on a one-mana spell and draws; at 1/3 a one-mana spell is not enough, a two-mana spell is', who => {
    const prof = card('Pensive Professor', who);
    const s = board(who, { [who + 'Battlefield']: [prof, ...lands(who, 'Island', 4), card('Forest', who)] });
    const one = cast(s, who, card('Opt', who));
    expect([stats(one, prof), names(one[who + 'Graveyard']), one[who + 'Hand'].length, fallback(one)]).toEqual([[1, 3], ['Opt'], 2, false]);
    expect(lines(one)).toMatch(/Pensive Professor/);
    const again = cast(one, who, card('Opt', who));
    expect([stats(again, prof), again[who + 'Hand'].length]).toEqual([[1, 3], 3]);
    const bears = cast(again, who, card('Grizzly Bears', who));
    expect([stats(bears, prof), bears[who + 'Hand'].length, fallback(bears)]).toEqual([[2, 4], 4, false]);
  });

  it.each(ENGINE)('%s: Topiary Lecturer (1/2) needs more than its power: one mana is not, two is; an Ornithopter spends none, and an opponent’s spell is not its controller’s', who => {
    const foe = foeOf(who), lect = card('Topiary Lecturer', who);
    const s = board(who, { [who + 'Battlefield']: [lect, ...lands(who, 'Forest', 4)] });
    const elves = cast(s, who, card('Llanowar Elves', who));
    expect([stats(elves, lect), elves.stack, lines(elves)]).toEqual([[1, 2], [], expect.not.stringMatching(/Topiary Lecturer.*trigger/i)]);
    const bears = cast(s, who, card('Grizzly Bears', who));
    expect([stats(bears, lect), fallback(bears)]).toEqual([[2, 3], false]);
    expect(stats(cast(s, who, card('Ornithopter', who)), lect)).toEqual([1, 2]);
    const theirs = { ...s, activePlayer: foe, priorityPlayer: foe, [foe + 'Battlefield']: lands(foe, 'Forest', 2) };
    expect(stats(cast(theirs, foe, card('Grizzly Bears', foe)), lect)).toEqual([1, 2]);
  });

  it.each(ENGINE)('%s: the condition is checked again as the trigger resolves: grown past the mana spent in the meantime, nothing happens', who => {
    const prof = card('Pensive Professor', who), opt = card('Opt', who);
    const s = board(who, { [who + 'Hand']: [opt], [who + 'Battlefield']: [prof, card('Island', who)] });
    const cast1 = act(s, who, { type: 'CAST_SPELL', cardId: opt.instanceId });
    expect(cast1.stack.map(i => i.card.name)).toEqual(['Opt', 'Pensive Professor Cast Trigger']);
    const grown = applyMutations(cast1, [{ type: 'ADD_COUNTER', cardId: prof.instanceId, counterType: '+1/+1', amount: 1 }], who, ctx);
    const done = drain(grown);
    expect(stats(done, prof)).toEqual([1, 3]);
    expect(lines(done)).toMatch(/\[Trigger\] "Pensive Professor": its condition is no longer true — nothing happens\./);
  });
});

describe('Storied, and "as long as you have an enduring story" (EDHREC cluster 553)', () => {
  const stat = (s, c) => { const x = Object.keys(s).filter(k => k.endsWith('Battlefield')).flatMap(k => s[k]).find(y => y.instanceId === c.instanceId); const st = effectiveStats(s, x); return [Number(st.power), Number(st.toughness)]; };
  const sba = (s, who) => applyMutations(s, [], who, ctx);

  it('reads the keyword and the condition; the lines it gates are the engine’s own statics', () => {
    expect(['Kíli the Resourceful', 'Thorin Oakenshield', 'Fíli the Pathfinder', 'Grizzly Bears'].map(n => hasStoried(card(n, 'ai')))).toEqual([true, true, true, false]);
    expect(staticConditionOf('As long as you have an enduring story, creatures you control get +1/+1.')).toEqual({ sentence: 'creatures you control get +1/+1', condition: { kind: 'enduringStory' } });
  });

  it.each(ENGINE)('%s: Fíli and two artifacts are three: the story is gained for the rest of the game, and creatures get +1/+1; two are not enough', who => {
    const fili = card('Fíli the Pathfinder', who), bears = card('Grizzly Bears', who);
    const two = sba(board(who, { [who + 'Battlefield']: [fili, bears, card('Sol Ring', who)] }), who);
    expect([hasEnduringStory(two, who), two.enduringStory, stat(two, bears)]).toEqual([false, undefined, [2, 2]]);
    const three = sba({ ...two, [who + 'Battlefield']: [...two[who + 'Battlefield'], card('Bonesplitter', who)] }, who);
    expect([three.enduringStory, stat(three, bears), stat(three, fili)]).toEqual([{ [who]: true }, [3, 3], [3, 3]]);
    expect(lines(three)).toMatch(new RegExp(`\\[Storied\\] ${who.toUpperCase()} has an enduring story for the rest of the game\\.`));
    // The artifacts gone, the story stays; only the storied card's own seat has it.
    const later = sba({ ...three, [who + 'Battlefield']: [fili, bears] }, who);
    expect([hasEnduringStory(later, who), hasEnduringStory(later, foeOf(who)), stat(later, bears)]).toEqual([true, false, [3, 3]]);
    // No storied permanent, no story: three legendaries and artifacts without one.
    const none = sba(board(who, { [who + 'Battlefield']: [card('Sol Ring', who), card('Bonesplitter', who), card('Jace Beleren', who)] }), who);
    expect(none.enduringStory).toBeUndefined();
  });

  it.each(ENGINE)('%s: Thorin gives its artifacts and creatures ward {1} with a story; Kíli makes the first equip each turn free', who => {
    const thorin = card('Thorin Oakenshield', who), ring = card('Sol Ring', who), bears = card('Grizzly Bears', who);
    const s = sba(board(who, { [who + 'Battlefield']: [thorin, ring, bears, card('Jace Beleren', who)] }), who);
    const statics = computeStatics(s);
    expect([s.enduringStory?.[who], [thorin, ring, bears].map(c => wardCost(s[who + 'Battlefield'].find(x => x.instanceId === c.instanceId), statics))]).toEqual([true, [1, 1, 1]]);
    const unstoried = computeStatics(board(who, { [who + 'Battlefield']: [thorin, ring, bears] }));
    expect(wardCost(bears, unstoried)).toBe(0);
    const kili = card('Kíli the Resourceful', who), splitter = card('Bonesplitter', who), equip = compileAbilities(splitter).find(a => a.keyword === 'equip');
    const k = sba(board(who, { [who + 'Battlefield']: [kili, splitter, card('Sol Ring', who), bears] }), who);
    expect([k.enduringStory?.[who], manaCostOf(equip, k, who).generic]).toEqual([true, 0]);
    const paid = payNonManaCosts(k, equip, splitter, who, {}).state;
    expect(manaCostOf(equip, paid, who).generic).toBe(1);
    expect(manaCostOf(equip, board(who, { [who + 'Battlefield']: [kili, splitter, bears] }), who).generic).toBe(1);
  });

  it.each(ENGINE)('%s: Dáin taxes attacks at its controller only with a story; Bifur doubles a Dwarf’s trigger with one', who => {
    const foe = foeOf(who), dain = card('Dáin, Lord of the Iron Hills', who);
    const story = sba(board(foe, { [who + 'Battlefield']: [dain, card('Sol Ring', who), card('Bonesplitter', who)] }), who);
    expect([story.enduringStory?.[who], attackTaxFor(story, who), attackTaxFor(story, foeOf(foe))]).toEqual([true, 1, 0]);
    expect(attackTaxFor(board(foe, { [who + 'Battlefield']: [dain, card('Sol Ring', who)] }), who)).toBe(0);
    // Fíli's "another nontoken Dwarf you control enters" is a Dwarf's trigger: Bombur entering makes two Dwarf tokens.
    const bifur = card('Bifur, Melodic Rider', who), fili = card('Fíli the Pathfinder', who);
    const dwarves = n => n[who + 'Battlefield'].filter(c => c.isToken && /Dwarf/.test(c.typeLine)).length;
    const withStory = enter(board(who, { [who + 'Battlefield']: [bifur, fili], enduringStory: { [who]: true } }), who, card('Bombur, Gentle Dreamer', who));
    expect([dwarves(withStory), lines(withStory)]).toEqual([2, expect.stringMatching(/\[Replacement\] "Fíli the Pathfinder" triggers an additional time\./)]);
    // Bombur made three legendaries, so the story came with it; a Dwarven Trader does not.
    expect(dwarves(enter(board(who, { [who + 'Battlefield']: [bifur, fili] }), who, card('Dwarven Trader', who)))).toBe(1);
  });

  it.each(ENGINE)('%s: Bombur stays tapped in its controller’s untap step until they have a story', who => {
    const bombur = card('Bombur, Gentle Dreamer', who, { tapped: true });
    const s = board(foeOf(who), { currentPhase: 'cleanup', [who + 'Battlefield']: [bombur] });
    const turn = st => progressPhase({ ...st, activePlayer: SEATS[(SEATS.indexOf(who) + 3) % 4], priorityPlayer: SEATS[(SEATS.indexOf(who) + 3) % 4], currentPhase: 'end' }, { forceStackTriggers: true });
    const untapped = (st, c) => Object.keys(st).filter(k => k.endsWith('Battlefield')).flatMap(k => st[k]).find(x => x.instanceId === c.instanceId)?.tapped;
    const none = turn(s);
    expect([none.activePlayer, untapped(none, bombur)]).toEqual([who, true]);
    const told = turn({ ...s, enduringStory: { [who]: true } });
    expect([told.activePlayer, untapped(told, bombur)]).toEqual([who, false]);
  });

  it('the story is kept with the game: a captured scenario carries it back, and a seat’s view swaps it with the seats', async () => {
    const s = sba(board('player', { seats: humanSeats, playerBattlefield: [card('Fíli the Pathfinder', 'player'), card('Sol Ring', 'player'), card('Bonesplitter', 'player')] }), 'player');
    expect(s.enduringStory).toEqual({ player: true });
    expect(toScenario(s).enduringStory).toEqual({ player: true });
    const loaded = await loadScenario(JSON.parse(JSON.stringify(toScenario(s, { mode: 'capture' }))));
    expect([loaded.warnings, loaded.state.enduringStory]).toEqual([[], { player: true }]);
    expect(viewFor(s, 'player').enduringStory).toEqual({ ai: true });
  });
});

describe('Paradigm (EDHREC cluster 553)', () => {
  const castIt = (s, who, c, extra = {}) => drain(act({ ...s, [who + 'Hand']: [...(s[who + 'Hand'] || []), c] }, who, { type: 'CAST_SPELL', cardId: c.instanceId, ...extra }));
  const nextMain = (s, who) => beginPhaseTriggers({ ...s, turnNumber: (s.turnNumber || 1) + 4, activePlayer: who, priorityPlayer: who, currentPhase: 'main1', phaseTriggersFiredFor: null }, ctx);
  const counters = (s, c) => Object.keys(s).filter(k => k.endsWith('Battlefield')).flatMap(k => s[k]).find(x => x.instanceId === c.instanceId)?.counters?.['+1/+1'] || 0;

  it('reads the keyword line as the spell’s disposal and trigger, never a resolution effect of its own', () => {
    expect([hasParadigm(card('Germination Practicum', 'ai')), hasParadigm(card('Decorum Dissertation', 'ai')), hasParadigm(card('Opt', 'ai'))]).toEqual([true, true, false]);
  });

  it.each(ENGINE)('%s: Germination Practicum is exiled as it resolves; at each of its caster’s precombat main phases a free copy grows the creatures again', who => {
    const practicum = card('Germination Practicum', who), bears = card('Grizzly Bears', who);
    const s = board(who, { [who + 'Battlefield']: [bears, ...lands(who, 'Forest', 5)] });
    const cast = castIt(s, who, practicum);
    expect([counters(cast, bears), names(cast[who + 'Exile']), names(cast[who + 'Graveyard']), cast.paradigms, fallback(cast)])
      .toEqual([2, ['Germination Practicum'], [], [{ controller: who, name: 'Germination Practicum', cardId: practicum.instanceId }], false]);
    expect(lines(cast)).toMatch(/\[Paradigm\] "Germination Practicum" resolves and is exiled — \w+ may cast a copy of it at the beginning of each of their precombat main phases\./);
    const begun = nextMain(cast, who);
    expect(begun.stack.map(i => i.card.name)).toEqual(['Germination Practicum Paradigm']);
    const copied = drain(begun);
    expect([counters(copied, bears), names(copied[who + 'Exile']), copied.stack, fallback(copied)]).toEqual([4, ['Germination Practicum'], [], false]);
    // Again the turn after; another player's precombat main phase is not its caster's.
    expect(counters(drain(nextMain(copied, who)), bears)).toBe(6);
    expect(nextMain(copied, foeOf(who)).stack).toEqual([]);
  });

  it.each(ENGINE)('%s: only the first spell of the name sets it up; countered, the spell goes to the graveyard and sets up nothing', who => {
    const foe = foeOf(who), bears = card('Grizzly Bears', who);
    const s = board(who, { [who + 'Battlefield']: [bears, ...lands(who, 'Forest', 10)] });
    const once = castIt(s, who, card('Germination Practicum', who));
    const twice = castIt({ ...once, [who + 'Battlefield']: once[who + 'Battlefield'].map(c => ({ ...c, tapped: false })) }, who, card('Germination Practicum', who));
    expect([names(twice[who + 'Exile']), twice.paradigms.length, counters(twice, bears)]).toEqual([['Germination Practicum', 'Germination Practicum'], 1, 4]);
    expect(nextMain(twice, who).stack.map(i => i.card.name)).toEqual(['Germination Practicum Paradigm']);
    const practicum = card('Germination Practicum', who);
    const onStack = act({ ...s, [who + 'Hand']: [practicum] }, who, { type: 'CAST_SPELL', cardId: practicum.instanceId });
    const counter = card('Counterspell', foe);
    const countered = drain(act({ ...onStack, priorityPlayer: foe, [foe + 'Hand']: [counter], [foe + 'Battlefield']: lands(foe, 'Island', 2) }, foe,
      { type: 'CAST_SPELL', cardId: counter.instanceId, targetCardId: onStack.stack[0].instanceId }));
    expect([names(countered[who + 'Graveyard']), countered[who + 'Exile'], countered.paradigms, counters(countered, bears)]).toEqual([['Germination Practicum'], [], undefined, 0]);
  });

  it.each(ENGINE)('%s: once the exiled card has left exile there is nothing to copy', who => {
    const practicum = card('Germination Practicum', who);
    const cast = castIt(board(who, { [who + 'Battlefield']: [card('Grizzly Bears', who), ...lands(who, 'Forest', 5)] }), who, practicum);
    const gone = { ...cast, [who + 'Exile']: [], [who + 'Graveyard']: [cast[who + 'Exile'][0]] };
    expect(nextMain(gone, who).stack).toEqual([]);
  });

  it.each(ENGINE)('%s: a named scenario carries the record by its exiled card, so the reloaded Lesson still offers its copy', async who => {
    // The named load resolves each card by name from the card cache: the fixture's cards, never the network.
    const cache = new Map(fixture.cards.map(c => ['scryfall_card_v3_' + c.name.toLowerCase().replace(/[^a-z0-9]/g, ''), JSON.stringify({ ...c, imageUrl: null })]));
    vi.stubGlobal('localStorage', { getItem: k => cache.get(k) ?? null, setItem: (k, v) => cache.set(k, String(v)), removeItem: k => cache.delete(k), clear: () => cache.clear(),
      get length() { return cache.size; }, key: i => [...cache.keys()][i] });
    vi.stubGlobal('fetch', () => Promise.reject(new Error('no network in tests')));
    try {
    const practicum = card('Germination Practicum', who);
    const cast = castIt(board(who, { [who + 'Battlefield']: [card('Grizzly Bears', who), ...lands(who, 'Forest', 5)], [who + 'Exile']: [card('Opt', who)] }), who, practicum);
    const spec = JSON.parse(JSON.stringify(toScenario(cast)));
    expect(spec.paradigms).toEqual([{ controller: who, owner: who, exileIndex: 1, card: 'Germination Practicum' }]);
    const loaded = await loadScenario(spec);
    const exiled = loaded.state[who + 'Exile'].find(c => c.name === 'Germination Practicum');
    expect([loaded.warnings, loaded.state.paradigms]).toEqual([[], [{ controller: who, name: 'Germination Practicum', cardId: exiled.instanceId }]]);
    expect(nextMain(loaded.state, who).stack.map(i => i.card.name)).toEqual(['Germination Practicum Paradigm']);
    // A record whose card is no longer at that index is dropped, not bound to another card.
    const moved = await loadScenario({ ...spec, paradigms: [{ ...spec.paradigms[0], exileIndex: 0 }] });
    expect(moved.state.paradigms).toBeUndefined();
    } finally { vi.unstubAllGlobals(); }
  });

  it('the human is asked: cast the free copy of Decorum Dissertation at a player, or decline and keep the card in exile', () => {
    const dissertation = card('Decorum Dissertation', 'player');
    const s = board('player', { seats: humanSeats, playerBattlefield: lands('player', 'Swamp', 5) });
    const cast = castIt(s, 'player', dissertation, { targetCardId: 'player' });
    expect([cast.playerHand.length, cast.playerLife, names(cast.playerExile)]).toEqual([2, 38, ['Decorum Dissertation']]);
    const asked = drain(nextMain(cast, 'player'));
    expect(asked.pendingResolutionCast).toMatchObject({ controller: 'player', sourceCardName: 'Decorum Dissertation Paradigm', cleanup: 'removeCopies' });
    const copyId = asked.pendingResolutionCast.cardIds[0];
    expect(asked.playerExile.find(c => c.instanceId === copyId)).toMatchObject({ name: 'Decorum Dissertation', isCopy: true, castPermission: expect.objectContaining({ free: true }) });
    const copied = drain(act(asked, 'player', { type: 'CAST_SPELL', cardId: copyId, targetCardId: 'ai' }));
    expect([copied.aiHand.length, copied.aiLife, names(copied.playerExile), copied.pendingResolutionCast, fallback(copied)]).toEqual([2, 38, ['Decorum Dissertation'], null, false]);
    expect(lines(copied)).toMatch(/The copy of "Decorum Dissertation" resolves and ceases to exist\./);
    const declined = finishResolutionCast(asked, null, ctx);
    expect([names(declined.playerExile), declined.stack, declined.paradigms.length]).toEqual([['Decorum Dissertation'], [], 1]);
  });
});

