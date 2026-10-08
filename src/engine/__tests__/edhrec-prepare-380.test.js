// EDHREC cluster 380 — prepare (Secrets of Strixhaven): "While it's prepared,
// you may cast a copy of its spell. Doing so unprepares it." The copy waits in
// its controller's exile (engine/prepare.js); casting it unprepares the
// creature, and the copy ceases to exist as it leaves the stack. Also the
// threshold count its two Omit Variables creatures print. Real Scryfall text.
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-prepare-380.json';
import { fourSeatState, SEATS } from './deckd.fixture';
import { compileAbilities, activatableAbilities } from '../abilities';
import { resolveScriptedItem } from '../resolution';
import { applyMutations } from '../mutations';
import { computeStatics, effectiveStats } from '../statics';
import { emitEvent } from '../events';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';
import { isPrepareCard, preparedCopyId } from '../prepare';
import { runStateBasedActions } from '../sba';
import { matchEffect } from '../effects';

let seq = 0;
const printed = name => { const c = fixture.cards.find(x => x.name === name || x.name.startsWith(`${name} //`)); if (!c) throw new Error(`no fixture card ${name}`); return c; };
const card = (name, owner, extra = {}) => ({ ...printed(name), instanceId: `${owner}_pr_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, tapped: false, ...extra });
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionChoice && !n.pendingResolutionCast && !n.pendingZoneTarget; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const board = (who, over = {}) => runStateBasedActions({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }), ...over });
const ENGINE = SEATS.filter(s => s !== 'player');
const foesOf = who => SEATS.filter(s => s !== who);
const pool = over => ({ W: 0, U: 0, B: 0, R: 0, G: 0, C: 0, ...over });
const act = (s, who, a) => drain(fromView(applyAiAction(viewFor(s, who), swapAction(a, who, 'ai')).state, who));
const live = (s, c) => SEATS.flatMap(seat => s[seat + 'Battlefield'] || []).find(x => x.instanceId === c.instanceId);
const copiesOf = (s, who) => (s[who + 'Exile'] || []).filter(c => c.preparedFrom);
const library = (who, names) => names.map(n => card(n, who));
const step = (s, who, type) => drain(emitEvent(s, { type, controller: who }, { forceStackTriggers: true }).state);

describe('prepare (EDHREC cluster 380)', () => {
  it('a prepare card is its creature: front-face cost, and its spell reaches no registry entry by name', () => {
    const trio = printed('Harmonized Trio');
    expect(isPrepareCard(trio)).toBe(true);
    expect(trio.manaCost).toBe('{U}');
    expect(printed('Emeritus of Woe').manaCost).toBe('{3}{B}');
    expect(matchEffect(trio)?.id).not.toBe('brainstorm');
    expect(matchEffect({ ...trio, name: 'Harmonized Trio // Brainstorm Ability', isAbility: true, originalCard: trio })?.id).not.toBe('brainstorm');
  });

  it.each(ENGINE)("%s: Studious First-Year enters prepared; its copy of Rampant Growth fetches a basic tapped, unprepares it and ceases to exist", who => {
    const first = card('Studious First-Year', who);
    const s = act(board(who, { [who + 'Hand']: [first], [who + 'ManaPool']: pool({ G: 1 }), [who + 'Library']: library(who, ['Forest', 'Island', 'Swamp']) }),
      who, { type: 'CAST_SPELL', cardId: first.instanceId });
    expect(live(s, first)?.prepared).toBe(true);
    const [copy] = copiesOf(s, who);
    expect(copy).toMatchObject({ name: 'Rampant Growth', manaCost: '{1}{G}', isCopy: true });
    const done = act({ ...s, [who + 'ManaPool']: pool({ G: 2 }) }, who, { type: 'CAST_SPELL', cardId: copy.instanceId });
    expect(live(done, first)?.prepared).toBe(false);
    expect(copiesOf(done, who)).toEqual([]);
    expect(done[who + 'Battlefield'].filter(c => /Basic Land/.test(c.typeLine) && c.tapped)).toHaveLength(1);
    expect(done[who + 'Graveyard'].some(c => c.name === 'Rampant Growth')).toBe(false);
    expect(done.stack).toEqual([]);
  });

  it.each(ENGINE)("%s: an opponent's copy is not castable, and a prepared creature that leaves takes its copy with it", who => {
    const [foe] = foesOf(who);
    const first = card('Studious First-Year', who, { prepared: true, preparedSerial: 1 });
    const s = board(who, { [who + 'Battlefield']: [first], [foe + 'ManaPool']: pool({ G: 2 }), [who + 'ManaPool']: pool({ G: 2 }) });
    const [copy] = copiesOf(s, who);
    expect(copy.instanceId).toBe(preparedCopyId(first));
    const theirs = act({ ...s, activePlayer: foe, priorityPlayer: foe }, foe, { type: 'CAST_SPELL', cardId: copy.instanceId });
    expect(copiesOf(theirs, who)).toHaveLength(1);
    const gone = applyMutations(s, [{ type: 'MOVE_CARD', cardId: first.instanceId, to: 'graveyard' }], who);
    expect(copiesOf(gone, who)).toEqual([]);
  });

  it.each(ENGINE)('%s: Emeritus of Woe becomes prepared at its end step only when two creatures died this turn', who => {
    const emeritus = card('Emeritus of Woe', who);
    const s = board(who, { currentPhase: 'end', [who + 'Battlefield']: [emeritus] });
    expect(live(step({ ...s, creaturesDiedThisTurn: 1 }, who, 'endStep'), emeritus)?.prepared).toBeFalsy();
    const ready = step({ ...s, creaturesDiedThisTurn: 2 }, who, 'endStep');
    expect(live(ready, emeritus)?.prepared).toBe(true);
    expect(copiesOf(runStateBasedActions(ready), who).map(c => c.name)).toEqual(['Demonic Tutor']);
  });

  it.each(ENGINE)('%s: Grave Researcher surveils, then becomes prepared with three creature cards in its graveyard', who => {
    const researcher = card('Grave Researcher', who);
    const base = { currentPhase: 'upkeep', [who + 'Battlefield']: [researcher], [who + 'Library']: library(who, ['Island', 'Island', 'Island']) };
    const two = step(board(who, { ...base, [who + 'Graveyard']: library(who, ['Grizzly Bears', 'Hill Giant']) }), who, 'upkeep');
    expect(live(two, researcher)?.prepared).toBeFalsy();
    const three = step(board(who, { ...base, [who + 'Graveyard']: library(who, ['Grizzly Bears', 'Hill Giant', 'Llanowar Elves']) }), who, 'upkeep');
    expect(live(three, researcher)?.prepared).toBe(true);
  });

  it.each(ENGINE)('%s: Harmonized Trio taps two creatures to prepare, and its Brainstorm copy is cast at instant speed', who => {
    const trio = card('Harmonized Trio', who), elves = card('Llanowar Elves', who), bears = card('Grizzly Bears', who);
    const s = board(who, { [who + 'Battlefield']: [trio, elves, bears], [who + 'Library']: library(who, ['Island', 'Island', 'Island', 'Island', 'Island']) });
    const ability = activatableAbilities(trio, computeStatics(s)).find(a => a.effects?.[0]?.kind === 'becomePrepared');
    const ready = act(s, who, { type: 'ACTIVATE_ABILITY', cardId: trio.instanceId, abilityId: ability.id });
    expect(live(ready, trio)?.prepared).toBe(true);
    expect([live(ready, trio), live(ready, elves), live(ready, bears)].every(c => c.tapped)).toBe(true);
    const [copy] = copiesOf(ready, who);
    expect(copy.name).toBe('Brainstorm');
    // On an opponent's turn, with a spell on the stack: an instant.
    const [foe] = foesOf(who);
    const theirTurn = { ...ready, activePlayer: foe, currentPhase: 'main1', priorityPlayer: who, [who + 'ManaPool']: pool({ U: 1 }) };
    const done = act(theirTurn, who, { type: 'CAST_SPELL', cardId: copy.instanceId });
    expect(done[who + 'Hand']).toHaveLength(1);
    expect(live(done, trio)?.prepared).toBe(false);
  });

  it.each(ENGINE)("%s: Scheming Silvertongue prepares in its second main phase after 2 life gained; Sign in Blood's copy draws two", who => {
    const tongue = card('Scheming Silvertongue', who);
    const s = board(who, { currentPhase: 'main2', [who + 'Battlefield']: [tongue], [who + 'Library']: library(who, ['Swamp', 'Swamp', 'Swamp']) });
    expect(live(step({ ...s, lifeGainedThisTurn: { [who]: 1 } }, who, 'secondMain'), tongue)?.prepared).toBeFalsy();
    const ready = runStateBasedActions(step({ ...s, lifeGainedThisTurn: { [who]: 2 } }, who, 'secondMain'));
    const [copy] = copiesOf(ready, who);
    expect(copy.name).toBe('Sign in Blood');
    const done = act({ ...ready, [who + 'ManaPool']: pool({ B: 2 }) }, who, { type: 'CAST_SPELL', cardId: copy.instanceId, targetCardId: who });
    expect(done[who + 'Hand']).toHaveLength(2);
    expect(done[who + 'Life']).toBe(38);
  });

  it.each(ENGINE)('%s: threshold — Void Extrapolator gets +1/+1 and Theorix Metamage +1/+0 and flying with seven cards in the graveyard', who => {
    const extrapolator = card('Void Extrapolator', who), theorix = card('Theorix Metamage', who);
    const six = board(who, { [who + 'Battlefield']: [extrapolator, theorix], [who + 'Graveyard']: library(who, Array(6).fill('Island')) });
    expect(effectiveStats(six, live(six, extrapolator))).toMatchObject({ power: 2, toughness: 2 });
    const seven = board(who, { [who + 'Battlefield']: [extrapolator, theorix], [who + 'Graveyard']: library(who, Array(7).fill('Island')) });
    expect(effectiveStats(seven, live(seven, extrapolator))).toMatchObject({ power: 3, toughness: 3 });
    expect(effectiveStats(seven, live(seven, theorix))).toMatchObject({ power: 3, toughness: 3 });
    expect(compileAbilities(theorix).some(a => a.entersPrepared)).toBe(true);
  });
});
