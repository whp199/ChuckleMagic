// EDHREC cluster 554 — smaller old keywords printed on many cards: cumulative
// upkeep's other costs, learn, storage lands, jump-start, kinship and
// forecast. Each keyword's rule is fixed (CR 702.x / 701.x), so one reader
// serves every card that prints it. Real Scryfall text.
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-jumpstart-554.json';
import { fourSeatState, SEATS, human } from './deckd.fixture';
import { compileAbilities, compiledSpellEffects, decisionServedTrigger, manuallyActivatedAbilities, graveyardCastOptions, handActivatableAbilities } from '../abilities';
import { shouldStop } from '../stops';
import { resolveScriptedItem } from '../resolution';
import { emitEvent } from '../events';
import { answerResolutionChoice } from '../resolutionChoices';
import { cumulativeUpkeepCost } from '../upkeepPaymentShape';
import { counterManaShape } from '../counterMana';
import { requestCounterMana, allocateMana } from '../manaAllocation';
import { applyMutations } from '../mutations';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';
import { normalizeCounters, parseManaCost, solveManaPayment, hasKeywordWithStatics } from '../../services/rules';
import { computeStatics } from '../statics';
import { validateAiAction } from '../../services/aiValidation';
import { generateDummyActions, generateDummyResponse } from '../../services/dummyAi';
import { aiHasResponseWindow, publicResponseWindow, deckHasForecast } from '../../services/tableSeats';
import { publiclyCouldAct } from '../../services/aiTurnSkip';
import { readFileSync } from 'node:fs';
import { canRespond } from '../priority';
import { canRestorePendingRequests } from '../../services/captureEligibility';
import { toScenario, loadScenario } from '../../services/scenario';

let seq = 0;
const card = (name, owner, extra = {}) => {
  const base = fixture.cards.find(c => c.name === name); expect(base, name).toBeTruthy();
  return { ...base, instanceId: `${owner}_js_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, tapped: false, ...extra };
};
const ctx = { forceStackTriggers: true };
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionChoice && !n.pendingResolutionCast && !n.pendingZoneTarget; i++) { const r = resolveScriptedItem(n, n.stack.at(-1), ctx); if (!r.state) break; n = r.state; } return n; };
const ENGINE = SEATS.filter(s => s !== 'player');
const names = cards => (cards || []).map(c => c.name);
const lines = s => (s.logHistory || []).join('\n');
const fallback = s => s.logHistory.some(l => /\[Enactor\]|\[Validator\]|Could not resolve/.test(l));
const humanSeats = human(fourSeatState(), 'player').seats;
const board = (who, over = {}) => ({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }), ...over });
const foesOf = who => SEATS.filter(s => s !== who);
const lands = (owner, name, n) => Array.from({ length: n }, () => card(name, owner));
// The practice seat's turn plan and its actions through the executor, from `who`'s chair.
const plan = (s, who) => generateDummyActions(viewFor(s, who)).actions.map(a => swapAction(a, who, 'ai')).filter(a => a.type !== 'PASS_PHASE');
const validate = (s, who, action) => validateAiAction(viewFor(s, who), swapAction(action, who, 'ai'));
const act = (s, who, action) => fromView(applyAiAction(viewFor(s, who), swapAction(action, who, 'ai'), ctx).state, who);
const play = (s, who) => { let n = s; for (const a of plan(s, who)) { expect(validate(n, who, a).ok, JSON.stringify(a)).toBe(true); n = act(n, who, a); } return drain(n); };
const dies = (s, who, c) => applyMutations(s, [{ type: 'MOVE_CARD', cardId: c.instanceId, to: 'graveyard', destroy: true }], who, ctx);
const counters = (s, who, c) => normalizeCounters(s[who + 'Battlefield'].find(x => x.instanceId === c.instanceId) || {});

describe('Cumulative upkeep—<an action> (EDHREC cluster 554)', () => {
  // `who`'s upkeep begins: the trigger, resolved as far as it goes.
  const upkeep = (s, who) => drain(emitEvent({ ...s, activePlayer: who, priorityPlayer: who, currentPhase: 'upkeep' }, { type: 'upkeep', controller: who }, ctx).state);
  const aged = (c, age) => ({ counters: { age } });

  it('reads each action as a cost done once per age counter, "{W} or {U}" as a hybrid pip and "Pay {B} and 1 life" as both; an action it does not do keeps refusing', () => {
    const cost = n => compileAbilities(card(n, 'ai')).find(a => a.keyword === 'cumulativeUpkeep')?.effects[0].cost;
    expect(['Braid of Fire', 'Phyrexian Soulgorger', 'Wall of Shards', 'Karplusan Minotaur', 'Sheltering Ancient', 'Polar Kraken', 'Vexing Sphinx', 'Aboroth', 'Psychic Vortex']
      .map(n => cost(n).action)).toEqual(['addMana', 'sacrifice', 'opponentLife', 'flip', 'opponentCounter', 'sacrifice', 'discard', 'selfCounter', 'draw']);
    expect(cost("Varchild's War-Riders")).toMatchObject({ action: 'opponentToken', token: { power: 1, toughness: 1, color: 'red', subtype: 'Survivor' } });
    expect([cost('Jötun Owl Keeper'), cost('Infernal Darkness')]).toEqual([{ kind: 'mana', manaCost: '{W/U}' }, { kind: 'manaLife', manaCost: '{B}', amount: 1 }]);
    expect(decisionServedTrigger(compileAbilities(card('Braid of Fire', 'ai'))[0])).toBe(true);
    // Herald of Leshrac's control change, and the snow pip the engine has no mana for.
    expect([cost('Herald of Leshrac'), cumulativeUpkeepCost('Cumulative upkeep {S}'), cumulativeUpkeepCost('Cumulative upkeep—Put two cards from a single graveyard on the bottom of their owner\'s library.')]).toEqual([undefined, null, null]);
  });

  it.each(ENGINE)('%s: Braid of Fire adds {R}, then {R}{R}; Psychic Vortex draws as many cards as it has age counters', who => {
    const braid = card('Braid of Fire', who), vortex = card('Psychic Vortex', who);
    const one = upkeep(board(who, { [who + 'Battlefield']: [braid], [who + 'Library']: lands(who, 'Island', 12) }), who);
    expect([counters(one, who, braid).age, one[who + 'ManaPool'].R, one.stack, fallback(one)]).toEqual([1, 1, [], false]);
    const two = upkeep({ ...one, [who + 'ManaPool']: { W: 0, U: 0, B: 0, R: 0, G: 0, C: 0 } }, who);
    expect([counters(two, who, braid).age, two[who + 'ManaPool'].R, names(two[who + 'Battlefield'])]).toEqual([2, 2, ['Braid of Fire']]);
    expect(lines(two)).toMatch(/\[Upkeep payment\] \w+ pays "Add \{R\}" twice for "Braid of Fire"\./);
    const drew = upkeep(board(who, { [who + 'Battlefield']: [{ ...vortex, counters: { age: 1 } }], [who + 'Library']: lands(who, 'Island', 12) }), who);
    expect([drew[who + 'Hand'].length, drew[who + 'Library'].length]).toEqual([2, 10]);
  });

  it.each(ENGINE)('%s: Phyrexian Soulgorger sacrifices the cheaper creature, never itself or a dearer one; with none to give, it is sacrificed', who => {
    const gorger = card('Phyrexian Soulgorger', who), elves = card('Llanowar Elves', who), wurm = card('Craw Wurm', who);
    const paid = upkeep(board(who, { [who + 'Battlefield']: [gorger, wurm, elves] }), who);
    expect([names(paid[who + 'Battlefield']), names(paid[who + 'Graveyard']), fallback(paid)]).toEqual([['Phyrexian Soulgorger', 'Craw Wurm'], ['Llanowar Elves'], false]);
    const kept = upkeep(board(who, { [who + 'Battlefield']: [gorger, wurm] }), who);
    expect([names(kept[who + 'Battlefield']), names(kept[who + 'Graveyard'])]).toEqual([['Craw Wurm'], ['Phyrexian Soulgorger']]);
    expect(lines(kept)).toMatch(/does not pay "Sacrifice a creature" once for "Phyrexian Soulgorger"/);
    // Polar Kraken gives lands while five stay.
    const kraken = card('Polar Kraken', who), field = [kraken, ...lands(who, 'Island', 7)];
    const twice = upkeep(board(who, { [who + 'Battlefield']: field.map((c, i) => i ? c : { ...c, ...aged(c, 1) }) }), who);
    expect([names(twice[who + 'Battlefield']).length, names(twice[who + 'Graveyard'])]).toEqual([6, ['Island', 'Island']]);
  });

  it.each(ENGINE)('%s: Wall of Shards’ life goes to the opponent with the least, once per age counter; Varchild’s War-Riders gives that opponent Survivors', who => {
    const [foe, other, third] = foesOf(who);
    const wall = card('Wall of Shards', who, { counters: { age: 1 } });
    const s = board(who, { [who + 'Battlefield']: [wall], [foe + 'Life']: 40, [other + 'Life']: 31, [third + 'Life']: 35 });
    const done = upkeep(s, who);
    expect([done[foe + 'Life'], done[other + 'Life'], done[third + 'Life'], counters(done, who, wall).age, fallback(done)]).toEqual([40, 33, 35, 2, false]);
    const riders = card("Varchild's War-Riders", who);
    const tokens = upkeep({ ...s, [who + 'Battlefield']: [riders] }, who);
    expect([names(tokens[other + 'Battlefield']), tokens[other + 'Battlefield'][0].power, names(tokens[who + 'Battlefield'])]).toEqual([['Survivor Token'], 1, ["Varchild's War-Riders"]]);
  });

  it.each(ENGINE)('%s: Sheltering Ancient’s counter goes on the weakest opposing creature, and with none it is sacrificed; Aboroth pays while it survives its counters', who => {
    const [foe, other] = foesOf(who);
    const ancient = card('Sheltering Ancient', who), elves = card('Llanowar Elves', other);
    const done = upkeep(board(who, { [who + 'Battlefield']: [ancient], [foe + 'Battlefield']: [card('Craw Wurm', foe)], [other + 'Battlefield']: [elves] }), who);
    expect([counters(done, other, elves)['+1/+1'], names(done[who + 'Battlefield'])]).toEqual([1, ['Sheltering Ancient']]);
    const alone = upkeep(board(who, { [who + 'Battlefield']: [ancient] }), who);
    expect(names(alone[who + 'Graveyard'])).toEqual(['Sheltering Ancient']);
    const aboroth = card('Aboroth', who, { counters: { age: 3 } });
    const shrunk = upkeep(board(who, { [who + 'Battlefield']: [aboroth] }), who);
    expect(counters(shrunk, who, aboroth)).toEqual({ age: 4, '-1/-1': 4 });
    const gone = upkeep(board(who, { [who + 'Battlefield']: [{ ...aboroth, counters: { age: 8, '-1/-1': 0 } }] }), who);
    expect(names(gone[who + 'Graveyard'])).toEqual(['Aboroth']);
  });

  it.each(ENGINE)('%s: Karplusan Minotaur flips a coin per age counter; Vexing Sphinx discards per counter; Jötun Owl Keeper pays {W} or {U} each', who => {
    const minotaur = card('Karplusan Minotaur', who, { counters: { age: 1 } });
    const flipped = upkeep(board(who, { [who + 'Battlefield']: [minotaur] }), who);
    expect(lines(flipped)).toMatch(new RegExp(`\\[Coin\\] ${who.toUpperCase()} flips 2 coins for "Karplusan Minotaur"`));
    expect(names(flipped[who + 'Battlefield'])).toContain('Karplusan Minotaur');
    const sphinx = card('Vexing Sphinx', who);
    const shed = upkeep(board(who, { [who + 'Battlefield']: [sphinx], [who + 'Hand']: [card('Hill Giant', who), card('Island', who)] }), who);
    expect([shed[who + 'Hand'].length, shed[who + 'Graveyard'].length, names(shed[who + 'Battlefield'])]).toEqual([1, 1, ['Vexing Sphinx']]);
    const keeper = card('Jötun Owl Keeper', who, { counters: { age: 1 } });
    const paid = upkeep(board(who, { [who + 'Battlefield']: [keeper, card('Plains', who), card('Island', who)] }), who);
    expect([paid[who + 'Battlefield'].filter(c => c.tapped).length, counters(paid, who, keeper).age]).toEqual([2, 2]);
    const darkness = card('Infernal Darkness', who);
    const both = upkeep(board(who, { [who + 'Battlefield']: [darkness, card('Swamp', who)] }), who);
    expect([both[who + 'Life'], both[who + 'Battlefield'].filter(c => c.tapped).length, names(both[who + 'Battlefield'])]).toEqual([39, 1, ['Infernal Darkness', 'Swamp']]);
  });

  it('the human chooses exactly as many creatures as age counters to sacrifice, or none and loses Phyrexian Soulgorger', () => {
    const gorger = card('Phyrexian Soulgorger', 'player', { counters: { age: 1 } }), elves = card('Llanowar Elves', 'player'), bears = card('Grizzly Bears', 'player'), wurm = card('Craw Wurm', 'player');
    const asked = upkeep(board('player', { seats: humanSeats, playerBattlefield: [gorger, elves, bears, wurm] }), 'player');
    expect(asked.pendingResolutionChoice).toMatchObject({ kind: 'cards', who: 'player', min: 0, max: 2, exactOrNone: true, resumeKey: 'cumulativeUpkeepCards' });
    expect(names(asked.pendingResolutionChoice.cards)).toEqual(['Llanowar Elves', 'Grizzly Bears', 'Craw Wurm']);
    expect(asked.pendingResolutionChoice.prompt).toMatch(/has 2 age counters\. Pay "Sacrifice a creature" twice: choose 2 cards, or none to sacrifice Phyrexian Soulgorger\./);
    // One creature is not a payment.
    expect(answerResolutionChoice(asked, [elves.instanceId], ctx)).toBe(asked);
    const paid = drain(answerResolutionChoice(asked, [elves.instanceId, wurm.instanceId], ctx));
    expect([names(paid.playerBattlefield), names(paid.playerGraveyard), paid.stack, fallback(paid)]).toEqual([['Phyrexian Soulgorger', 'Grizzly Bears'], ['Llanowar Elves', 'Craw Wurm'], [], false]);
    const declined = drain(answerResolutionChoice(asked, [], ctx));
    expect([names(declined.playerBattlefield), names(declined.playerGraveyard)]).toEqual([['Llanowar Elves', 'Grizzly Bears', 'Craw Wurm'], ['Phyrexian Soulgorger']]);
  });

  it('the human names an opponent for each age counter of Wall of Shards, and a creature for Sheltering Ancient’s counter', () => {
    const wall = card('Wall of Shards', 'player', { counters: { age: 1 } });
    const first = upkeep(board('player', { seats: humanSeats, playerBattlefield: [wall] }), 'player');
    expect(first.pendingResolutionChoice).toMatchObject({ kind: 'options', who: 'player', resumeKey: 'cumulativeUpkeepPick',
      labels: ['AI gains 1 life', 'AI2 gains 1 life', 'AI3 gains 1 life', 'Do not pay — sacrifice it'] });
    expect(first.pendingResolutionChoice.choiceNote).toMatch(/Wall of Shards has 2 age counters\. Pay "An opponent gains 1 life" twice or sacrifice it\. Payment 1 of 2\./);
    const second = answerResolutionChoice(first, 1, ctx);
    expect([second.pendingResolutionChoice.labels, second.pendingResolutionChoice.choiceNote]).toEqual([['AI gains 1 life', 'AI2 gains 1 life', 'AI3 gains 1 life'], 'Payment 2 of 2 for Wall of Shards.']);
    const done = drain(answerResolutionChoice(second, 2, ctx));
    expect([done.ai2Life, done.ai3Life, done.aiLife, names(done.playerBattlefield), done.pendingResolutionChoice ?? null]).toEqual([41, 41, 40, ['Wall of Shards'], null]);
    expect(names(drain(answerResolutionChoice(first, 3, ctx)).playerGraveyard)).toEqual(['Wall of Shards']);
    const ancient = card('Sheltering Ancient', 'player'), wurm = card('Craw Wurm', 'ai2');
    const asked = upkeep(board('player', { seats: humanSeats, playerBattlefield: [ancient], ai2Battlefield: [wurm] }), 'player');
    expect(asked.pendingResolutionChoice.labels).toEqual(['A +1/+1 counter on Craw Wurm (AI2)', 'Do not pay — sacrifice it']);
    expect(counters(drain(answerResolutionChoice(asked, 0, ctx)), 'ai2', wurm)['+1/+1']).toBe(1);
  });

  it('a free payment is still asked of the human: Braid of Fire’s mana, or let it go', () => {
    const asked = upkeep(board('player', { seats: humanSeats, playerBattlefield: [card('Braid of Fire', 'player')] }), 'player');
    expect(asked.pendingResolutionChoice).toMatchObject({ resumeKey: 'upkeepPayment', labels: ['Pay "Add {R}" once', 'Do not pay — sacrifice it'] });
    expect(drain(answerResolutionChoice(asked, 0, ctx)).playerManaPool.R).toBe(1);
  });
});

describe('Learn (EDHREC cluster 554)', () => {
  const pool = { W: 2, U: 2, B: 2, R: 2, G: 2, C: 0 };
  it('reads "Learn." as its own atom — on a spell after what it does, on a death or an entry trigger, on an activated ability', () => {
    const learnAtoms = n => compileAbilities(card(n, 'ai')).map(a => a.effects.map(e => e.kind));
    expect([learnAtoms('First Day of Class')[1], learnAtoms('Divide by Zero')[1], learnAtoms('Eyetwitch').at(-1), learnAtoms('Sparring Regimen')[0], learnAtoms('Overgrown Arch').at(-1)])
      .toEqual([['learn'], ['learn'], ['learn'], ['learn'], ['learn']]);
    expect(compileAbilities(card('Eyetwitch', 'ai')).at(-1)).toMatchObject({ kind: 'triggered', trigger: 'When this creature dies' });
  });

  it.each(ENGINE)('%s: First Day of Class sets up its turn, then sheds the uncastable Craw Wurm for a card; with nothing to shed it keeps its hand', who => {
    const first = card('First Day of Class', who), wurm = card('Craw Wurm', who), bears = card('Grizzly Bears', who);
    const s = board(who, { [who + 'Hand']: [first, wurm, bears], [who + 'ManaPool']: pool, [who + 'Library']: lands(who, 'Forest', 5) });
    const done = drain(act(s, who, { type: 'CAST_SPELL', cardId: first.instanceId }));
    expect([names(done[who + 'Graveyard']).sort(), names(done[who + 'Hand']).sort(), done.stack, fallback(done)]).toEqual([['Craw Wurm', 'First Day of Class'], ['Forest', 'Grizzly Bears'], [], false]);
    // The rest of the turn: a creature that enters gets its counter and haste.
    const bear = drain(act(done, who, { type: 'CAST_SPELL', cardId: bears.instanceId }));
    expect(counters(bear, who, bears)['+1/+1']).toBe(1);
    const kept = drain(act({ ...s, [who + 'Hand']: [first, bears] }, who, { type: 'CAST_SPELL', cardId: first.instanceId }));
    expect([names(kept[who + 'Hand']), names(kept[who + 'Graveyard'])]).toEqual([['Grizzly Bears'], ['First Day of Class']]);
    expect(lines(kept)).toMatch(/\[Learn\] \w+ discards nothing for "First Day of Class"\./);
  });

  it.each(ENGINE)('%s: Igneous Inspiration’s damage, Pop Quiz’s draw and Hunt for Specimens’ Pest each come first, then the learn', who => {
    const [foe] = foesOf(who);
    for (const [name, target, check] of [['Igneous Inspiration', foe, s => s[foe + 'Life'] === 37], ['Pop Quiz', null, s => s[who + 'Hand'].length === 3],
      ['Hunt for Specimens', null, s => names(s[who + 'Battlefield']).includes('Pest Token')]]) {
      const spell = card(name, who);
      const s = board(who, { [who + 'Hand']: [spell, card('Craw Wurm', who), card('Grizzly Bears', who)], [who + 'ManaPool']: pool, [who + 'Library']: lands(who, 'Forest', 5) });
      const done = drain(act(s, who, { type: 'CAST_SPELL', cardId: spell.instanceId, ...(target ? { targetCardId: target } : {}) }));
      expect([name, check(done), names(done[who + 'Graveyard']).sort(), done.stack, fallback(done)]).toEqual([name, true, ['Craw Wurm', name].sort(), [], false]);
    }
  });

  it('Divide by Zero and Rise of Extus keep refusing: a spell aims at one zone, and each names two', () => {
    expect([compiledSpellEffects(card('Divide by Zero', 'ai')), compiledSpellEffects(card('Hunt for Specimens', 'ai')).map(a => a.effects[0].kind)]).toEqual([[], ['token', 'learn']]);
    // …and Rise of Extus, whose two exiles aim into two zones with the one target a spell is cast with.
    expect(compiledSpellEffects(card('Rise of Extus', 'ai'))).toEqual([]);
  });

  it.each(ENGINE)('%s: Eyetwitch dies and learns; Study Break taps two creatures and then learns, an extra land going once five are out', who => {
    const [foe] = foesOf(who);
    const eye = card('Eyetwitch', who);
    const died = drain(dies(board(who, { [who + 'Battlefield']: [eye, ...lands(who, 'Island', 5)], [who + 'Hand']: [card('Forest', who)], [who + 'Library']: lands(who, 'Swamp', 3) }), who, eye));
    expect([names(died[who + 'Hand']), names(died[who + 'Graveyard']).sort(), died.stack, fallback(died)]).toEqual([['Swamp'], ['Eyetwitch', 'Forest'], [], false]);
    const brk = card('Study Break', who);
    const s = { ...board(foe, { [who + 'Hand']: [brk, card('Forest', who)], [who + 'Battlefield']: lands(who, 'Plains', 5), [who + 'Library']: lands(who, 'Swamp', 3),
      [foe + 'Battlefield']: [card('Craw Wurm', foe), card('Hill Giant', foe)] }), priorityPlayer: who };
    const cast = act(s, who, { type: 'CAST_SPELL', cardId: brk.instanceId, targetCardIds: s[foe + 'Battlefield'].map(c => c.instanceId) });
    const done = drain(cast);
    expect([done[foe + 'Battlefield'].map(c => c.tapped), names(done[who + 'Hand']), names(done[who + 'Graveyard']).sort(), fallback(done)]).toEqual([[true, true], ['Swamp'], ['Forest', 'Study Break'], false]);
  });

  it('the human picks the card to discard after the spell resolves, or none; the spell is in the graveyard either way', () => {
    const study = card('Arcane Subtraction', 'player'), wurm = card('Craw Wurm', 'player'), giant = card('Hill Giant', 'ai');
    const s = board('player', { seats: humanSeats, playerHand: [study, wurm], playerManaPool: pool, playerLibrary: lands('player', 'Forest', 3), aiBattlefield: [giant] });
    const asked = drain(act(s, 'player', { type: 'CAST_SPELL', cardId: study.instanceId, targetCardId: giant.instanceId }));
    expect(asked.pendingResolutionChoice).toMatchObject({ kind: 'cards', who: 'player', min: 0, max: 1, resumeKey: 'learn', sourceCardName: 'Arcane Subtraction' });
    expect(names(asked.pendingResolutionChoice.cards)).toEqual(['Craw Wurm']);
    const shed = drain(answerResolutionChoice(asked, [wurm.instanceId], ctx));
    expect([names(shed.playerHand), names(shed.playerGraveyard).sort(), shed.stack, shed.pendingResolutionChoice ?? null, fallback(shed)]).toEqual([['Forest'], ['Arcane Subtraction', 'Craw Wurm'], [], null, false]);
    const kept = drain(answerResolutionChoice(asked, [], ctx));
    expect([names(kept.playerHand), names(kept.playerGraveyard)]).toEqual([['Craw Wurm'], ['Arcane Subtraction']]);
    // A card that is not in the hand is no answer.
    expect(answerResolutionChoice(asked, [giant.instanceId], ctx)).toBe(asked);
  });

  it('the human’s Sparring Regimen learns as it enters; with an empty hand nothing is asked', () => {
    const regimen = card('Sparring Regimen', 'player');
    const s = board('player', { seats: humanSeats, playerHand: [regimen, card('Hill Giant', 'player')], playerManaPool: pool, playerLibrary: lands('player', 'Forest', 3) });
    const asked = drain(act(s, 'player', { type: 'CAST_SPELL', cardId: regimen.instanceId }));
    expect([asked.pendingResolutionChoice?.resumeKey, names(asked.playerBattlefield)]).toEqual(['learn', ['Sparring Regimen']]);
    const empty = drain(act({ ...s, playerHand: [regimen] }, 'player', { type: 'CAST_SPELL', cardId: regimen.instanceId }));
    expect([empty.pendingResolutionChoice ?? null, names(empty.playerBattlefield)]).toEqual([null, ['Sparring Regimen']]);
    expect(lines(empty)).toMatch(/\[Learn\] PLAYER has no card to discard for "Sparring Regimen"\./);
  });
});

describe('Storage lands: remove storage counters for mana (EDHREC cluster 554)', () => {
  const storage = c => compileAbilities(c).find(counterManaShape);
  const stored = (name, who, n, extra = {}) => card(name, who, { counters: { storage: n }, ...extra });
  const begin = (s, who, c) => requestCounterMana(s, c, storage(c), who);
  const activate = (s, who, c, xValue, manaColors) => act(s, who, { type: 'ACTIVATE_ABILITY', cardId: c.instanceId, abilityId: storage(c).id, xValue, manaColors });

  it('reads both halves: "{T}, Remove any number …: Add {C} for each …" taps, "{1}, Remove X …: Add X mana in any combination of {B} and/or {R}" pays {1}; the counter half stays as it was', () => {
    expect([counterManaShape(storage(card('Mage-Ring Network', 'ai'))), counterManaShape(storage(card('Bottomless Vault', 'ai')))])
      .toEqual([{ counterType: 'storage', palette: ['C'] }, { counterType: 'storage', palette: ['B'] }]);
    expect(counterManaShape(storage(card('Molten Slagheap', 'ai')))).toMatchObject({ counterType: 'storage', palette: ['B', 'R'], manaCost: { generic: 1 } });
    expect(counterManaShape(storage(card('Dreadship Reef', 'ai'))).palette).toEqual(['U', 'B']);
    const slag = card('Molten Slagheap', 'ai');
    expect(manuallyActivatedAbilities(slag).map(a => a.id)).toContain(storage(slag).id);
    expect(compileAbilities(slag)[1]).toMatchObject({ kind: 'activated', effects: [{ kind: 'counter', amount: 1, counterType: 'storage', target: 'this land' }] });
  });

  it.each(ENGINE)('%s: Mage-Ring Network spends three of its four counters for {C}{C}{C}, tapped, off the stack; Bottomless Vault’s are black only', who => {
    const ring = stored('Mage-Ring Network', who, 4), vault = stored('Bottomless Vault', who, 2);
    const s = board(who, { [who + 'Battlefield']: [ring, vault] });
    const done = activate(s, who, ring, 3, 'CCC');
    expect([done[who + 'ManaPool'].C, counters(done, who, ring).storage, done[who + 'Battlefield'][0].tapped, done.stack]).toEqual([3, 1, true, []]);
    expect(lines(done)).toMatch(/\[Mana ability\] "Mage-Ring Network" removes 3 storage counters to produce mana\./);
    // A colour it does not print is no activation.
    expect(activate(s, who, vault, 2, 'GG')[who + 'ManaPool'].G).toBe(0);
    expect(activate(s, who, vault, 2, 'BB')[who + 'ManaPool'].B).toBe(2);
  });

  it.each(ENGINE)('%s: Molten Slagheap pays {1} — its own {T}: Add {C} will do — and adds a split of black and red; with no mana for the {1} nothing happens', who => {
    const slag = stored('Molten Slagheap', who, 3);
    const done = activate(board(who, { [who + 'Battlefield']: [slag] }), who, slag, 3, 'BRR');
    expect([done[who + 'ManaPool'].B, done[who + 'ManaPool'].R, done[who + 'ManaPool'].C, counters(done, who, slag).storage || 0, done[who + 'Battlefield'][0].tapped]).toEqual([1, 2, 0, 0, true]);
    const tapped = board(who, { [who + 'Battlefield']: [{ ...slag, tapped: true }] });
    expect(activate(tapped, who, tapped[who + 'Battlefield'][0], 2, 'BB')[who + 'Battlefield'][0].counters.storage).toBe(3);
    // The practice seat spends the counters to cast what it could not: Craw Wurm off three Forests and a Slagheap.
    const wurm = card('Craw Wurm', who), reef = stored('Molten Slagheap', who, 3);
    const s = board(who, { [who + 'Hand']: [wurm], [who + 'Battlefield']: [reef, ...lands(who, 'Forest', 3)] });
    const played = play(s, who);
    expect([names(played[who + 'Battlefield']).includes('Craw Wurm'), counters(played, who, reef).storage || 0, fallback(played)]).toEqual([true, 0, false]);
  });

  it('the human is asked how many counters and which of the printed colours; the auto-payer never counts the storage ability as a plain tap', () => {
    const reef = stored('Dreadship Reef', 'player', 4), ring = stored('Mage-Ring Network', 'player', 2);
    const s = board('player', { seats: humanSeats, playerBattlefield: [reef, ring] });
    const asked = begin(s, 'player', reef);
    expect(asked.pendingManaAllocation).toMatchObject({ kind: 'counterMana', controller: 'player', amount: 4, allowedColors: ['U', 'B'], activationCost: '{1}', counterType: 'storage' });
    expect(allocateMana(asked, { U: 1, G: 1 })).toBe(asked);
    const done = allocateMana(asked, { U: 2, B: 1 });
    expect([done.playerManaPool.U, done.playerManaPool.B, counters(done, 'player', reef).storage, done.pendingManaAllocation]).toEqual([2, 1, 1, null]);
    expect(begin(s, 'player', ring).pendingManaAllocation).toMatchObject({ amount: 2, allowedColors: ['C'] });
    expect(begin(s, 'player', ring).pendingManaAllocation.activationCost).toBeUndefined();
    // Two counters on Mage-Ring Network are not {C}{C}{C} for the auto-payer: its taps are {C} and {C}.
    expect([solveManaPayment(parseManaCost('{2}'), s.playerManaPool, [ring], 0, {}).ok, solveManaPayment(parseManaCost('{3}'), s.playerManaPool, [reef, ring], 0, {}).ok]).toEqual([false, false]);
  });
});

describe('Jump-start (EDHREC cluster 554)', () => {
  const pool = { W: 2, U: 4, B: 2, R: 4, G: 2, C: 0 };
  const jump = (s, who, c, extra = {}) => act(s, who, { type: 'CAST_SPELL', cardId: c.instanceId, graveyardMode: 'printed-jumpstart', ...extra });

  it('is a way to cast the card from its graveyard: its mana cost, a card discarded, exiled as it leaves the stack; the spell text reads without the keyword line', () => {
    expect(graveyardCastOptions(card('Quasiduplicate', 'ai'))).toEqual([{ id: 'printed-jumpstart', keyword: 'jump-start', cost: expect.objectContaining({ generic: 1, pips: expect.objectContaining({ U: 2 }) }),
      exileOnResolve: true, additionalCosts: [{ kind: 'discard', amount: 1 }] }]);
    expect(['Quasiduplicate', "Chemister's Insight", 'Radical Idea', 'Sonic Assault'].map(n => compiledSpellEffects(card(n, 'ai')).map(a => a.effects.map(e => e.kind)).flat()))
      .toEqual([['tokenCopyOfTarget'], ['draw'], ['draw'], ['tapTarget', 'damage']]);
    expect([graveyardCastOptions(card('Grizzly Bears', 'ai')), compiledSpellEffects(card('Gravitic Punch', 'ai'))]).toEqual([[], []]);
  });

  it.each(ENGINE)('%s: Quasiduplicate is cast again from the graveyard, discarding the card its policy values least, copies the Craw Wurm, and is exiled', who => {
    const quasi = card('Quasiduplicate', who), wurm = card('Craw Wurm', who);
    const s = board(who, { [who + 'Graveyard']: [quasi], [who + 'Hand']: [card('Hill Giant', who), card('Llanowar Elves', who)], [who + 'Battlefield']: [wurm, ...lands(who, 'Island', 3)] });
    expect(plan(s, who).map(a => [a.type, a.graveyardMode])).toEqual([['CAST_SPELL', 'printed-jumpstart']]);
    const done = play(s, who);
    expect([names(done[who + 'Battlefield']).filter(n => n !== 'Island'), names(done[who + 'Exile']), names(done[who + 'Graveyard']), names(done[who + 'Hand']), fallback(done)])
      .toEqual([['Craw Wurm', 'Craw Wurm'], ['Quasiduplicate'], ['Hill Giant'], ['Llanowar Elves'], false]);
    expect(done[who + 'Battlefield'].filter(c => c.name === 'Craw Wurm').map(c => !!c.isToken)).toEqual([false, true]);
  });

  it.each(ENGINE)('%s: Chemister’s Insight draws two from the graveyard; with an empty hand there is no card to discard and no jump-start; a countered jump-start is exiled too', who => {
    const [foe] = foesOf(who);
    const insight = card("Chemister's Insight", who);
    const s = board(who, { [who + 'Graveyard']: [insight], [who + 'Hand']: [card('Mountain', who)], [who + 'ManaPool']: pool, [who + 'Library']: lands(who, 'Island', 4) });
    const done = drain(jump(s, who, insight));
    expect([done[who + 'Hand'].length, names(done[who + 'Exile']), names(done[who + 'Graveyard']), fallback(done)]).toEqual([2, ["Chemister's Insight"], ['Mountain'], false]);
    const empty = jump({ ...s, [who + 'Hand']: [] }, who, insight);
    expect([names(empty[who + 'Graveyard']), empty.stack]).toEqual([["Chemister's Insight"], []]);
    const cast = jump(s, who, insight);
    const countered = applyMutations({ ...cast, priorityPlayer: foe }, [{ type: 'COUNTER_STACK_ITEM', itemId: cast.stack.at(-1).instanceId }], foe, ctx);
    expect([names(countered[who + 'Exile']), names(countered[who + 'Graveyard'])]).toEqual([["Chemister's Insight"], ['Mountain']]);
  });

  it.each(ENGINE)('%s: Sonic Assault taps the creature and hits its controller, whoever that is when it resolves', who => {
    const [foe] = foesOf(who);
    const assault = card('Sonic Assault', who), bears = card('Grizzly Bears', foe);
    const s = board(who, { [who + 'Graveyard']: [assault], [who + 'Hand']: [card('Mountain', who)], [who + 'ManaPool']: pool, [foe + 'Battlefield']: [bears] });
    const done = drain(jump(s, who, assault, { targetCardId: bears.instanceId }));
    expect([done[foe + 'Battlefield'][0].tapped, done[foe + 'Life'], names(done[who + 'Exile']), fallback(done)]).toEqual([true, 38, ['Sonic Assault'], false]);
  });

  it('the human names the card to discard as the cost; a land or a spell, either will do', () => {
    const quasi = card('Quasiduplicate', 'player'), giant = card('Hill Giant', 'player'), wurm = card('Craw Wurm', 'player');
    const s = board('player', { seats: humanSeats, playerGraveyard: [quasi], playerHand: [giant, card('Island', 'player')], playerBattlefield: [wurm], playerManaPool: pool });
    const done = drain(jump(s, 'player', quasi, { targetCardId: wurm.instanceId, discardIds: [giant.instanceId] }));
    expect([names(done.playerBattlefield), names(done.playerGraveyard), names(done.playerHand), names(done.playerExile)]).toEqual([['Craw Wurm', 'Craw Wurm'], ['Hill Giant'], ['Island'], ['Quasiduplicate']]);
    // Two cards named for the one discard is no payment.
    const two = jump(s, 'player', quasi, { targetCardId: wurm.instanceId, discardIds: [giant.instanceId, s.playerHand[1].instanceId] });
    expect([names(two.playerGraveyard), two.stack]).toEqual([['Quasiduplicate'], []]);
  });
});

describe('Kinship — look, and reveal a card that shares a creature type (EDHREC cluster 554)', () => {
  const upkeep = (s, who) => drain(emitEvent({ ...s, activePlayer: who, priorityPlayer: who, currentPhase: 'upkeep' }, { type: 'upkeep', controller: who }, ctx).state);
  const kin = n => compileAbilities(card(n, 'ai')).find(a => a.trigger === 'At the beginning of your upkeep');

  it('reads the look, the reveal and the payoff; a payoff it has not checked keeps refusing', () => {
    expect(kin('Wolf-Skull Shaman')).toMatchObject({ kind: 'triggered', effects: [{ kind: 'kinship', then: [{ kind: 'token', subtype: 'Wolf', power: 2, toughness: 2 }] }] });
    expect(['Nightshade Schemers', 'Wandering Graybeard', 'Pyroclast Consul', 'Waterspout Weavers'].map(n => kin(n).effects[0].then[0].kind)).toEqual(['life', 'life', 'massDamage', 'massGrant']);
    expect([decisionServedTrigger(kin('Wolf-Skull Shaman')), kin('Leaf-Crowned Elder').effects[0].kind, kin('Sensation Gorger').effects[0].kind]).toEqual([true, 'unparsed', 'unparsed']);
  });

  it.each(ENGINE)('%s: Wolf-Skull Shaman reveals the Elf on top for a Wolf; the Bears on top fit no type, and the log is the one a declined reveal leaves', who => {
    const shaman = card('Wolf-Skull Shaman', who);
    const elf = upkeep(board(who, { [who + 'Battlefield']: [shaman], [who + 'Library']: [card('Llanowar Elves', who), card('Forest', who)] }), who);
    expect([names(elf[who + 'Battlefield']), names(elf[who + 'Library']), elf.stack, fallback(elf)]).toEqual([['Wolf-Skull Shaman', 'Wolf Token'], ['Llanowar Elves', 'Forest'], [], false]);
    expect(lines(elf)).toMatch(/\[Kinship\] "Wolf-Skull Shaman": \w+ reveals "Llanowar Elves", which shares a creature type with it\./);
    const bears = upkeep(board(who, { [who + 'Battlefield']: [shaman], [who + 'Library']: [card('Grizzly Bears', who)] }), who);
    expect(names(bears[who + 'Battlefield'])).toEqual(['Wolf-Skull Shaman']);
    expect(lines(bears)).toMatch(/\[Kinship\] "Wolf-Skull Shaman": \w+ looks at the top card of their library and does not reveal it\./);
    expect(lines(bears)).not.toMatch(/Grizzly Bears/);
    const empty = upkeep(board(who, { [who + 'Battlefield']: [shaman], [who + 'Library']: [] }), who);
    expect(lines(empty)).toMatch(/has no card in their library to look at/);
  });

  it.each(ENGINE)('%s: a changeling on top shares Nightshade Schemers’ types, and each opponent loses 2; a Giant on top gains Wandering Graybeard 4; Pyroclast Consul keeps a sweep that costs it more', who => {
    const [foe, other, third] = foesOf(who);
    const schemers = upkeep(board(who, { [who + 'Battlefield']: [card('Nightshade Schemers', who)], [who + 'Library']: [card('Changeling Outcast', who)] }), who);
    expect([schemers[foe + 'Life'], schemers[other + 'Life'], schemers[third + 'Life'], schemers[who + 'Life']]).toEqual([38, 38, 38, 40]);
    const graybeard = upkeep(board(who, { [who + 'Battlefield']: [card('Wandering Graybeard', who)], [who + 'Library']: [card('Hill Giant', who)] }), who);
    expect(graybeard[who + 'Life']).toBe(44);
    const consul = card('Pyroclast Consul', who);
    const held = upkeep(board(who, { [who + 'Battlefield']: [consul, card('Grizzly Bears', who), card('Llanowar Elves', who)], [who + 'Library']: [card('Changeling Outcast', who)], [foe + 'Battlefield']: [card('Grizzly Bears', foe)] }), who);
    expect([names(held[who + 'Battlefield']), names(held[foe + 'Battlefield'])]).toEqual([['Pyroclast Consul', 'Grizzly Bears', 'Llanowar Elves'], ['Grizzly Bears']]);
    const swept = upkeep(board(who, { [who + 'Battlefield']: [consul], [who + 'Library']: [card('Changeling Outcast', who)], [foe + 'Battlefield']: [card('Grizzly Bears', foe), card('Llanowar Elves', foe)] }), who);
    expect([names(swept[who + 'Battlefield']), swept[foe + 'Battlefield'], fallback(swept)]).toEqual([['Pyroclast Consul'], [], false]);
  });

  it('the human is shown the top card alone; a fitting card may be revealed or kept hidden, and a card that fits nothing is only shown', () => {
    const shaman = card('Wolf-Skull Shaman', 'player'), elves = card('Llanowar Elves', 'player');
    const asked = upkeep(board('player', { seats: humanSeats, playerBattlefield: [shaman], playerLibrary: [elves, card('Forest', 'player')] }), 'player');
    expect(asked.pendingResolutionChoice).toMatchObject({ kind: 'cards', who: 'player', audience: 'player', min: 0, max: 1, resumeKey: 'kinship', sourceCardName: 'Wolf-Skull Shaman' });
    expect([names(asked.pendingResolutionChoice.cards), lines(asked)]).toEqual([['Llanowar Elves'], expect.not.stringMatching(/Llanowar Elves/)]);
    const revealed = answerResolutionChoice(asked, [elves.instanceId], ctx);
    expect([names(revealed.playerBattlefield), revealed.stack, fallback(revealed)]).toEqual([['Wolf-Skull Shaman', 'Wolf Token'], [], false]);
    const hidden = answerResolutionChoice(asked, [], ctx);
    expect([names(hidden.playerBattlefield), lines(hidden)]).toEqual([['Wolf-Skull Shaman'], expect.stringMatching(/PLAYER looks at the top card of their library and does not reveal it\.$/)]);
    const bears = upkeep(board('player', { seats: humanSeats, playerBattlefield: [shaman], playerLibrary: [card('Grizzly Bears', 'player')] }), 'player');
    expect([bears.pendingResolutionChoice.max, names(bears.pendingResolutionChoice.cards)]).toEqual([0, ['Grizzly Bears']]);
    expect(names(answerResolutionChoice(bears, [], ctx).playerBattlefield)).toEqual(['Wolf-Skull Shaman']);
  });
});

describe('Forecast — {cost}, Reveal this card from your hand (EDHREC cluster 554)', () => {
  const forecast = c => handActivatableAbilities(c).find(a => a.keyword === 'forecast');
  const upkeepOf = (who, over = {}) => ({ ...board(who, over), currentPhase: 'upkeep' });
  const use = (s, who, c, extra = {}) => act(s, who, { type: 'CYCLE_CARD', cardId: c.instanceId, abilityId: forecast(c).id, ...extra });

  it('reads the hand ability: the cost, the reveal, during your upkeep, once each turn; the spell still casts from its own text; a cost it cannot read keeps refusing', () => {
    expect(forecast(card('Skyscribing', 'ai'))).toMatchObject({ kind: 'activated', keyword: 'forecast', activationZone: 'hand', activationLimit: 1, activationCondition: { kind: 'ownUpkeep' },
      costs: [{ kind: 'mana', cost: { generic: 2, pips: { U: 1 } } }, { kind: 'revealSelf' }], effects: [{ kind: 'draw', amount: 1, who: 'each' }] });
    expect(compiledSpellEffects(card('Skyscribing', 'ai')).map(a => a.effects[0].kind)).toEqual(['draw']);
    expect(['Pride of the Clouds', 'Spirit en-Dal', 'Piercing Rays', 'Steeling Stance'].map(n => forecast(card(n, 'ai')).effects[0].kind)).toEqual(['token', 'targetGrant', 'tapTarget', 'pump']);
    expect(['Sky Hussar', 'Govern the Guildless', 'Proclamation of Rebirth', 'Writ of Passage'].map(n => forecast(card(n, 'ai')))).toEqual([undefined, undefined, undefined, undefined]);
  });

  it.each(ENGINE)('%s: in its own upkeep Pride of the Clouds makes a Bird and stays in hand; a second forecast that turn, or one in its main phase or another seat’s upkeep, is refused', who => {
    const [foe] = foesOf(who);
    const pride = card('Pride of the Clouds', who);
    const s = upkeepOf(who, { [who + 'Hand']: [pride], [who + 'Battlefield']: [...lands(who, 'Plains', 2), ...lands(who, 'Island', 6)] });
    expect(plan(s, who).map(a => [a.type, a.cardId])).toEqual([['CYCLE_CARD', pride.instanceId]]);
    const done = drain(play(s, who));
    expect([names(done[who + 'Battlefield']).filter(n => !['Plains', 'Island'].includes(n)), names(done[who + 'Hand']), done.stack, fallback(done)]).toEqual([['Bird Token'], ['Pride of the Clouds'], [], false]);
    expect(lines(done)).toMatch(/\[Cost\] \w+ reveals "Pride of the Clouds" from their hand\./);
    expect(validate(done, who, { type: 'CYCLE_CARD', cardId: pride.instanceId, abilityId: forecast(pride).id }).ok).toBe(false);
    expect(use(done, who, done[who + 'Hand'][0]).stack).toEqual([]);
    for (const other of [{ ...s, currentPhase: 'main1' }, { ...s, activePlayer: foe }]) expect(use({ ...other, priorityPlayer: who }, who, pride).stack).toEqual([]);
  });

  it.each(ENGINE)('%s: Piercing Rays taps the opposing Craw Wurm; Spirit en-Dal gives its own creature shadow; Skyscribing’s draw for every player is held', who => {
    const [foe] = foesOf(who);
    const rays = card('Piercing Rays', who), wurm = card('Craw Wurm', foe);
    const s = upkeepOf(who, { [who + 'Hand']: [rays], [who + 'Battlefield']: lands(who, 'Plains', 3), [foe + 'Battlefield']: [wurm] });
    const tapped = drain(play(s, who));
    expect([tapped[foe + 'Battlefield'][0].tapped, names(tapped[who + 'Hand']), fallback(tapped)]).toEqual([true, ['Piercing Rays'], false]);
    const dal = card('Spirit en-Dal', who), bears = card('Grizzly Bears', who);
    const shadow = drain(play(upkeepOf(who, { [who + 'Hand']: [dal], [who + 'Battlefield']: [bears, ...lands(who, 'Plains', 2)] }), who));
    expect([lines(shadow), hasKeywordWithStatics(shadow[who + 'Battlefield'][0], 'shadow', computeStatics(shadow))]).toEqual([expect.stringMatching(/forecasts with "Spirit en-Dal"/), true]);
    expect(plan(upkeepOf(who, { [who + 'Hand']: [card('Skyscribing', who)], [who + 'Battlefield']: lands(who, 'Island', 3) }), who)).toEqual([]);
  });

  it('the human’s upkeep waits for a forecast it can pay; the activation reveals the card, which stays in hand, and the effect resolves', () => {
    const sky = card('Skyscribing', 'player');
    const s = upkeepOf('player', { seats: humanSeats, playerHand: [sky], playerBattlefield: lands('player', 'Island', 3),
      ...Object.fromEntries(SEATS.map(seat => [seat + 'Library', lands(seat, 'Forest', 3)])) });
    expect(shouldStop(s, 'player', {})).toMatchObject({ stop: true, reason: 'your upkeep — a forecast to activate' });
    expect(shouldStop({ ...s, playerBattlefield: lands('player', 'Island', 2) }, 'player', {}).reason).not.toMatch(/forecast/);
    const done = drain(use(s, 'player', sky));
    expect([SEATS.map(seat => done[seat + 'Hand'].length), names(done.playerHand)[0], done.playerBattlefield.filter(c => c.tapped).length, fallback(done)]).toEqual([[2, 1, 1, 1], 'Skyscribing', 3, false]);
    expect(shouldStop(done, 'player', {}).reason).not.toMatch(/forecast/);
  });
});

describe('Forecast at the table, and the choices a save keeps (EDHREC cluster 554 review)', () => {
  const forecast = c => handActivatableAbilities(c).find(a => a.keyword === 'forecast');
  const upkeepOf = (who, over = {}) => ({ ...board(who, over), currentPhase: 'upkeep' });
  const upkeep = (s, who) => drain(emitEvent({ ...s, activePlayer: who, priorityPlayer: who, currentPhase: 'upkeep' }, { type: 'upkeep', controller: who }, ctx).state);
  // A save of the open question, reloaded: the same question, answerable.
  const capture = async s => { expect(canRestorePendingRequests(s), s.pendingResolutionChoice?.resumeKey).toBe(true);
    return (await loadScenario(JSON.parse(JSON.stringify(toScenario(s, { mode: 'capture' }))))).state; };

  it.each(ENGINE)('%s: its own upkeep is a window it is asked in while it holds a forecast it can pay and aim — and only then', who => {
    const [foe] = foesOf(who);
    const pride = card('Pride of the Clouds', who);
    const s = { ...upkeepOf(who, { [who + 'Hand']: [pride], [who + 'Battlefield']: [...lands(who, 'Plains', 2), ...lands(who, 'Island', 2)] }), seats: humanSeats };
    const view = viewFor(s, who);
    expect([aiHasResponseWindow(view), canRespond(view, 'ai')]).toEqual([true, true]);
    const response = generateDummyResponse(view).actions.map(a => swapAction(a, who, 'ai'));
    expect(response).toEqual([{ type: 'CYCLE_CARD', cardId: pride.instanceId, abilityId: forecast(pride).id }]);
    expect(validate(s, who, response[0]).ok).toBe(true);
    const done = drain(act(s, who, response[0]));
    expect([names(done[who + 'Battlefield']).filter(n => n === 'Bird Token'), names(done[who + 'Hand'])]).toEqual([['Bird Token'], ['Pride of the Clouds']]);
    // Spent, unpayable, another seat's upkeep, or its draw step: no window.
    for (const shut of [done, { ...s, [who + 'Battlefield']: lands(who, 'Plains', 3) }, { ...s, activePlayer: foe, priorityPlayer: who }, { ...s, currentPhase: 'draw' }])
      expect(aiHasResponseWindow(viewFor(shut, who))).toBe(false);
    // Piercing Rays with no creature on any battlefield has nothing to aim at.
    const rays = { ...upkeepOf(who, { [who + 'Hand']: [card('Piercing Rays', who)], [who + 'Battlefield']: lands(who, 'Plains', 3) }), seats: humanSeats };
    expect([aiHasResponseWindow(viewFor(rays, who)), canRespond(viewFor(rays, who), 'ai')]).toEqual([false, false]);
  });

  it('the human’s upkeep waits only for a forecast with a legal target; an executor asked to forecast at nothing refuses', () => {
    const rays = card('Piercing Rays', 'player');
    const s = upkeepOf('player', { seats: humanSeats, playerHand: [rays], playerBattlefield: lands('player', 'Plains', 3) });
    expect(shouldStop(s, 'player', {}).reason).not.toMatch(/forecast/);
    expect(shouldStop({ ...s, aiBattlefield: [card('Grizzly Bears', 'ai')] }, 'player', {})).toMatchObject({ stop: true, reason: 'your upkeep — a forecast to activate' });
    const ai = upkeepOf('ai', { aiHand: [card('Piercing Rays', 'ai')], aiBattlefield: lands('ai', 'Plains', 3) });
    const refused = applyAiAction(ai, { type: 'CYCLE_CARD', cardId: ai.aiHand[0].instanceId, abilityId: forecast(ai.aiHand[0]).id }, ctx);
    expect([refused.state.stack, refused.state.aiBattlefield.filter(c => c.tapped).length, refused.notes]).toEqual([[], 0, ['[Validator] Blocked AI forecast "Piercing Rays": its ability needs a target.']]);
  });

  it('kinship’s look, and cumulative upkeep’s plain, hybrid, card and per-payment questions survive a save and answer the same', async () => {
    const shaman = card('Wolf-Skull Shaman', 'player'), elves = card('Llanowar Elves', 'player');
    const look = await capture(upkeep(board('player', { seats: humanSeats, playerBattlefield: [shaman], playerLibrary: [elves, card('Forest', 'player')] }), 'player'));
    expect(names(answerResolutionChoice(look, [elves.instanceId], ctx).playerBattlefield)).toEqual(['Wolf-Skull Shaman', 'Wolf Token']);
    const braid = await capture(upkeep(board('player', { seats: humanSeats, playerBattlefield: [card('Braid of Fire', 'player')] }), 'player'));
    expect(drain(answerResolutionChoice(braid, 0, ctx)).playerManaPool.R).toBe(1);
    const keeper = await capture(upkeep(board('player', { seats: humanSeats, playerBattlefield: [card('Jötun Owl Keeper', 'player', { counters: { age: 1 } }), ...lands('player', 'Island', 2)] }), 'player'));
    expect(keeper.pendingResolutionChoice.labels).toEqual(['Pay {W/U}{W/U}', 'Do not pay — sacrifice it']);
    expect(drain(answerResolutionChoice(keeper, 0, ctx)).playerBattlefield.filter(c => c.tapped).length).toBe(2);
    const gorger = card('Phyrexian Soulgorger', 'player'), bears = card('Grizzly Bears', 'player');
    const cards = await capture(upkeep(board('player', { seats: humanSeats, playerBattlefield: [gorger, bears] }), 'player'));
    expect(names(drain(answerResolutionChoice(cards, [bears.instanceId], ctx)).playerGraveyard)).toEqual(['Grizzly Bears']);
    const wall = upkeep(board('player', { seats: humanSeats, playerBattlefield: [card('Wall of Shards', 'player', { counters: { age: 1 } })] }), 'player');
    const second = await capture(answerResolutionChoice(await capture(wall), 1, ctx));
    expect(second.pendingResolutionChoice.payload.picks).toEqual(['ai2']);
    const paid = drain(answerResolutionChoice(second, 2, ctx));
    expect([paid.ai2Life, paid.ai3Life]).toEqual([41, 41]);
    // An altered question is not restored: a pick that is no opponent, a count of cards the age does not ask.
    const forged = structuredClone(second); forged.pendingResolutionChoice.payload.picks = ['player'];
    const fewer = structuredClone(cards); fewer.pendingResolutionChoice.max = 2;
    expect([canRestorePendingRequests(forged), canRestorePendingRequests(fewer)]).toEqual([false, false]);
  });

  it('learn’s discard, parked mid-resolution, survives a save; a card that left the hand is not restored', async () => {
    const study = card('Arcane Subtraction', 'player'), wurm = card('Craw Wurm', 'player'), giant = card('Hill Giant', 'ai');
    const s = board('player', { seats: humanSeats, playerHand: [study, wurm], playerManaPool: { W: 2, U: 4, B: 2, R: 2, G: 2, C: 0 }, playerLibrary: lands('player', 'Forest', 3), aiBattlefield: [giant] });
    const asked = drain(act(s, 'player', { type: 'CAST_SPELL', cardId: study.instanceId, targetCardId: giant.instanceId }));
    const loaded = await capture(asked);
    const shed = drain(answerResolutionChoice(loaded, [wurm.instanceId], ctx));
    expect([names(shed.playerHand), names(shed.playerGraveyard).sort(), shed.stack]).toEqual([['Forest'], ['Arcane Subtraction', 'Craw Wurm'], []]);
    expect(canRestorePendingRequests({ ...asked, playerHand: [] })).toBe(false);
  });
});

describe('Forecast keeps a poker face: the upkeep window as the table sees it (EDHREC cluster 554 review)', () => {
  const upkeepOf = (who, over = {}) => ({ ...board(who, over), currentPhase: 'upkeep', seats: humanSeats });
  // Tabletop's `passLineDue`, whose answer is the pass line, the pause and the walk hold (`aiStepWindowPending`).
  const tableSees = (s, who) => publicResponseWindow(viewFor(s, who)) && publiclyCouldAct(s, who);
  const asked = (s, who) => aiHasResponseWindow(viewFor(s, who)) && canRespond(viewFor(s, who), 'ai');
  const tabletop = readFileSync(new URL('../../components/Tabletop.jsx', import.meta.url), 'utf8');

  it.each(ENGINE)('%s: with a forecast card in its deck, its upkeep shows the same window whether the hand holds a forecast it can use, one it cannot pay, or none — only the first is asked', who => {
    const lands4 = () => [...lands(who, 'Plains', 2), ...lands(who, 'Island', 2)];
    const ready = upkeepOf(who, { [who + 'Hand']: [card('Pride of the Clouds', who)], [who + 'Battlefield']: lands4() });
    const unpaid = upkeepOf(who, { [who + 'Hand']: [card('Pride of the Clouds', who)], [who + 'Battlefield']: lands(who, 'Plains', 1) });
    const inLibrary = upkeepOf(who, { [who + 'Hand']: [card('Grizzly Bears', who)], [who + 'Library']: [card('Forest', who), card('Pride of the Clouds', who)], [who + 'Battlefield']: lands4() });
    const inGraveyard = upkeepOf(who, { [who + 'Hand']: [], [who + 'Graveyard']: [card('Skyscribing', who)], [who + 'Battlefield']: lands4() });
    expect([ready, unpaid, inLibrary, inGraveyard].map(s => [tableSees(s, who), asked(s, who)])).toEqual([[true, true], [true, false], [true, false], [true, false]]);
    expect(deckHasForecast(viewFor(inLibrary, who))).toBe(true);
    // The seat still forecasts when it can (the response the window asks for).
    expect(generateDummyResponse(viewFor(ready, who)).actions.map(a => a.type)).toEqual(['CYCLE_CARD']);
    expect(generateDummyResponse(viewFor(inLibrary, who)).actions).toEqual([]);
  });

  it.each(ENGINE)('%s: a seat with no forecast card in its deck, another seat’s upkeep, its draw step or a busy stack: no window, as before', who => {
    const [foe] = foesOf(who);
    const plain = upkeepOf(who, { [who + 'Hand']: [card('Grizzly Bears', who)], [who + 'Library']: [card('Forest', who)], [who + 'Battlefield']: lands(who, 'Plains', 4) });
    expect([deckHasForecast(viewFor(plain, who)), tableSees(plain, who), asked(plain, who)]).toEqual([false, false, false]);
    // A foe's forecast card (it owns it) is no key for this seat; nor is this seat's in another seat's upkeep.
    const theirs = upkeepOf(who, { [who + 'Battlefield']: lands(who, 'Plains', 4), [foe + 'Hand']: [card('Pride of the Clouds', foe)] });
    const deck = { [who + 'Hand']: [card('Pride of the Clouds', who)], [who + 'Battlefield']: lands(who, 'Plains', 4) };
    expect([tableSees(theirs, who), tableSees({ ...upkeepOf(foe, deck), priorityPlayer: who }, who), tableSees({ ...upkeepOf(who, deck), currentPhase: 'draw' }, who)]).toEqual([false, false, false]);
  });

  it('the walk hold, the pause and the pass line all key on the public window, never on the hidden hand', () => {
    const hold = tabletop.slice(tabletop.indexOf('const aiStepWindowPending = (s) =>'), tabletop.indexOf('const noteWalkHeld = (s) =>'));
    expect(hold).toContain('return passLineDue(s, holder);');
    expect(hold).not.toMatch(/aiHasResponseWindow|canRespond|respondableOptions/);
    expect(tabletop).toContain('const passLineDue = (s, seat) => seatIsAi(s, seat) && publicResponseWindow(viewFor(s, seat)) && publiclyCouldAct(s, seat);');
  });
});

describe('A bite after a pump, keywords or a counter: the creature’s power, not the spell’s (EDHREC cluster 554 review)', () => {
  const pool = { W: 4, U: 4, B: 4, R: 4, G: 4, C: 0 };
  const shape = n => compiledSpellEffects(card(n, 'ai')).flatMap(a => a.effects).find(e => e.kind === 'fightPump');
  const cast = (s, who, spell, ids, extra = {}) => drain(act(s, who, { type: 'CAST_SPELL', cardId: spell.instanceId, targetCardIds: ids, ...extra }));
  const damage = (s, seat, c) => { const live = s[seat + 'Battlefield'].find(x => x.instanceId === c.instanceId); return live ? live.damageMarked || 0 : 'gone'; };

  it('reads the two sentences as one bite with both targets; Gravitic Punch (a player target) and Jeskai Revelation (a spell or permanent, then any target) keep refusing', () => {
    expect(['Rabid Gnaw', 'Clear Shot', 'Bite Down on Crime', 'Nature\'s Way', 'Felling Blow', 'Throw from the Saddle', 'Self-Destruct'].map(n => {
      const e = shape(n); return [e.power, e.toughness, e.keywords || null, !!e.counterFirst, !!e.mountCounter, !!e.selfDamage, e.targets[1]]; })).toEqual([
      [1, 0, null, false, false, false, "creature you don't control"], [1, 1, null, false, false, false, "creature you don't control"],
      [2, 0, null, false, false, false, "creature you don't control"], [0, 0, ['vigilance', 'trample'], false, false, false, "creature you don't control"],
      [0, 0, null, true, false, false, 'creature an opponent controls'], [1, 1, null, false, true, false, "creature you don't control"],
      [0, 0, null, false, false, true, 'any other target']]);
    expect([compiledSpellEffects(card('Gravitic Punch', 'ai')), compiledSpellEffects(card('Jeskai Revelation', 'ai'))]).toEqual([[], []]);
  });

  it.each(ENGINE)('%s: Rabid Gnaw’s Grizzly Bears deals 3 to the Craw Wurm, Clear Shot’s 3 and keeps 2/3, Felling Blow’s counter makes it 3; the practice seat aims Rabid Gnaw at the kill', who => {
    const [foe] = foesOf(who);
    for (const [name, dealt] of [['Rabid Gnaw', 3], ['Clear Shot', 3], ['Felling Blow', 3]]) {
      const spell = card(name, who), bears = card('Grizzly Bears', who), wurm = card('Craw Wurm', foe);
      const done = cast(board(who, { [who + 'Hand']: [spell], [who + 'Battlefield']: [bears], [who + 'ManaPool']: pool, [foe + 'Battlefield']: [wurm] }), who, spell, [bears.instanceId, wurm.instanceId]);
      expect([name, damage(done, foe, wurm), damage(done, who, bears), names(done[who + 'Graveyard']), fallback(done)]).toEqual([name, dealt, 0, [name], false]);
      if (name === 'Felling Blow') expect(counters(done, who, bears)['+1/+1']).toBe(1);
    }
    const gnaw = card('Rabid Gnaw', who), giant = card('Hill Giant', who), elves = card('Llanowar Elves', foe), wurm = card('Craw Wurm', foe);
    const s = board(who, { [who + 'Hand']: [gnaw], [who + 'Battlefield']: [giant, ...lands(who, 'Mountain', 2)], [foe + 'Battlefield']: [elves, wurm] });
    const done = play(s, who);
    // Hill Giant at 4 power kills the Wurm (toughness 4), the more valuable kill.
    expect([names(done[foe + 'Graveyard']), names(done[foe + 'Battlefield']), fallback(done)]).toEqual([['Craw Wurm'], ['Llanowar Elves'], false]);
  });

  it.each(ENGINE)('%s: Self-Destruct deals the creature’s power to the other target and to itself; the seat uses it only with a creature that survives; the creature itself is no "other" target', who => {
    const [foe] = foesOf(who);
    const boom = card('Self-Destruct', who), wurm = card('Craw Wurm', who);
    const face = cast(board(who, { [who + 'Hand']: [boom], [who + 'Battlefield']: [wurm], [who + 'ManaPool']: pool }), who, boom, [wurm.instanceId, foe]);
    expect([face[foe + 'Life'], names(face[who + 'Graveyard']).sort(), fallback(face)]).toEqual([34, ['Craw Wurm', 'Self-Destruct'], false]);
    const herald = card('Herald of Leshrac', who), elves = card('Llanowar Elves', foe);
    const s = board(who, { [who + 'Hand']: [card('Self-Destruct', who)], [who + 'Battlefield']: [herald, ...lands(who, 'Mountain', 2)], [foe + 'Battlefield']: [elves] });
    const played = play(s, who);
    expect([names(played[foe + 'Graveyard']), damage(played, who, herald), fallback(played)]).toEqual([['Llanowar Elves'], 2, false]);
    expect(plan({ ...s, [who + 'Battlefield']: [card('Hill Giant', who), ...lands(who, 'Mountain', 2)] }, who).map(a => a.type)).toEqual([]);
    const twice = { type: 'CAST_SPELL', cardId: s[who + 'Hand'][0].instanceId, targetCardIds: [herald.instanceId, herald.instanceId] };
    expect(validate(s, who, twice).ok).toBe(false);
  });

  it.each(ENGINE)('%s: the bite reads the creature as the damage is dealt — gone, it deals none and the pump has nothing to land on; Throw from the Saddle puts a counter on a Mount instead', who => {
    const [foe] = foesOf(who);
    const gnaw = card('Rabid Gnaw', who), bears = card('Grizzly Bears', who), wurm = card('Craw Wurm', foe);
    const s = board(who, { [who + 'Hand']: [gnaw], [who + 'Battlefield']: [bears], [who + 'ManaPool']: pool, [foe + 'Battlefield']: [wurm] });
    const onStack = act(s, who, { type: 'CAST_SPELL', cardId: gnaw.instanceId, targetCardIds: [bears.instanceId, wurm.instanceId] });
    const gone = drain(dies(onStack, who, bears));
    expect([damage(gone, foe, wurm), names(gone[who + 'Graveyard']).sort()]).toEqual([0, ['Grizzly Bears', 'Rabid Gnaw']]);
    expect(lines(gone)).toMatch(/\[Spell\] "Rabid Gnaw": its creature is no longer a legal target — no damage\./);
    const ram = card('Bridled Bighorn', who), saddle = card('Throw from the Saddle', who);
    const mounted = cast(board(who, { [who + 'Hand']: [saddle], [who + 'Battlefield']: [ram], [who + 'ManaPool']: pool, [foe + 'Battlefield']: [wurm] }), who, saddle, [ram.instanceId, wurm.instanceId]);
    expect([counters(mounted, who, ram)['+1/+1'], damage(mounted, foe, wurm)]).toEqual([1, 'gone']);
  });

  it('the human names both targets as they cast; Bite Down on Crime with evidence collected costs {2} less and its creature bites with its +2/+0', () => {
    const bite = card('Bite Down on Crime', 'player'), bears = card('Grizzly Bears', 'player'), wurm = card('Craw Wurm', 'ai');
    const s = board('player', { seats: humanSeats, playerHand: [bite], playerBattlefield: [bears, card('Forest', 'player'), card('Forest', 'player')],
      playerGraveyard: [card('Craw Wurm', 'player')], aiBattlefield: [wurm] });
    const done = drain(act(s, 'player', { type: 'CAST_SPELL', cardId: bite.instanceId, targetCardIds: [bears.instanceId, wurm.instanceId], additionalCostChoices: [0] }));
    // The Bears at 4 power kill the Wurm (toughness 4); the evidence was the Wurm in the human's graveyard.
    expect([names(done.aiGraveyard), names(done.playerExile), done.playerBattlefield.filter(c => c.tapped).length, names(done.playerGraveyard), fallback(done)])
      .toEqual([['Craw Wurm'], ['Craw Wurm'], 2, ['Bite Down on Crime'], false]);
    expect(lines(done)).toMatch(/"Grizzly Bears" deals 4 damage to "Craw Wurm"\./);
    const nature = card('Nature\'s Way', 'player'), giant = card('Hill Giant', 'player');
    const kept = drain(act(board('player', { seats: humanSeats, playerHand: [nature], playerBattlefield: [giant], playerManaPool: pool, aiBattlefield: [card('Llanowar Elves', 'ai')] }),
      'player', { type: 'CAST_SPELL', cardId: nature.instanceId, targetCardIds: [giant.instanceId, 'ai_unknown'] }));
    expect(names(kept.playerHand)).toEqual(['Nature\'s Way']);
  });
});
