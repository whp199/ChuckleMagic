// EDHREC cluster 538 — older keywords printed on many cards. Each keyword's
// rules text is fixed (CR 702.x), so one reader serves every card that prints
// it; the reminder text is not what the engine reads. Real Scryfall text.
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-keywords-538.json';
import { fourSeatState, SEATS, human } from './deckd.fixture';
import { compileAbilities, handActivatableAbilities } from '../abilities';
import { applyMutations } from '../mutations';
import { resolveScriptedItem } from '../resolution';
import { chooseZoneTriggerTarget, announcedTriggerSpec, zoneTargetCandidates } from '../zoneTargets';
import { answerResolutionChoice } from '../resolutionChoices';
import { applyAiAction } from '../aiExecutor';
import { declareAttackers } from '../attackers';
import { finishBlockDeclarations } from '../combatDeclarations';
import { enlistCandidates } from '../enlist';
import { phasingPermanentIds } from '../phasing';
import { championCandidates, championTypesOf } from '../champion';
import { effectiveStats } from '../statics';
import { viewFor, fromView, swapAction } from '../mirror';
import { replicateManaCost } from '../replicate';
import { validateAiAction } from '../../services/aiValidation';
import { generateDummyActions } from '../../services/dummyAi';
import { clearCleanupEffects, progressPhase } from '../../services/gameEngine';

let seq = 0;
const card = (name, owner, extra = {}) => {
  const base = fixture.cards.find(c => c.name === name); expect(base, name).toBeTruthy();
  return { ...base, instanceId: `${owner}_kw_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, tapped: false, ...extra };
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
// `who` declares `attackers` at `foe`: the declaration, its triggers on the stack.
const attack = (s, who, foe, attackers) => { const d = declareAttackers({ ...s, currentPhase: 'declareAttackers' }, who, attackers.map(c => ({ cardId: c.instanceId, defender: foe })), {}); expect(d.refused).toEqual([]); return d.state; };
const power = (s, c) => effectiveStats(s, [...SEATS.flatMap(x => s[x + 'Battlefield'])].find(x => x.instanceId === c.instanceId)).power;
const dies = (s, who, c) => applyMutations(s, [{ type: 'MOVE_CARD', cardId: c.instanceId, to: 'graveyard', destroy: true }], who, ctx);

describe('Soulshift N (EDHREC cluster 538)', () => {
  it('reads the death trigger: a Spirit card with mana value N or less, the controller’s own graveyard, to hand, a "may"', () => {
    const ab = compileAbilities(card('Thief of Hope', 'ai')).find(a => a.keyword === 'soulshift');
    expect(ab).toMatchObject({ kind: 'triggered', trigger: 'When this creature dies', confidence: 'exact',
      effects: [{ kind: 'graveyardReturn', filter: 'card', destination: 'hand', subtypes: ['Spirit'], maxManaValue: 2, optional: true }] });
    expect(compileAbilities(card('He Who Hungers', 'ai')).find(a => a.keyword === 'soulshift').effects[0].maxManaValue).toBe(4);
    expect(compileAbilities(card('Forked-Branch Garami', 'ai')).filter(a => a.keyword === 'soulshift').map(a => a.effects[0].maxManaValue)).toEqual([4, 4]);
  });

  it.each(ENGINE)('%s: Thief of Hope dies and returns the Deathknell Kami, not the Bears, not a Spirit that costs 3', who => {
    const thief = card('Thief of Hope', who);
    const s = board(who, { [who + 'Battlefield']: [thief], [who + 'Graveyard']: [card('Grizzly Bears', who), card('Thief of Hope', who), card('Deathknell Kami', who)] });
    const died = dies(s, who, thief);
    expect(died.stack.map(i => [i.card.name, i.card.ability?.keyword, i.targetCardId])).toEqual([['Thief of Hope Death Trigger', 'soulshift', s[who + 'Graveyard'][2].instanceId]]);
    const done = drain(died);
    expect([names(done[who + 'Hand']), names(done[who + 'Graveyard']).sort()]).toEqual([['Deathknell Kami'], ['Grizzly Bears', 'Thief of Hope', 'Thief of Hope']]);
    expect(lines(done)).toMatch(/\[Resolve\] "Thief of Hope" returns "Deathknell Kami" to hand if possible\./);
    expect(fallback(done)).toBe(false);
  });

  it.each(ENGINE)('%s: Forked-Branch Garami’s two soulshifts return two Spirits; with no Spirit card that fits, nothing triggers onto the stack', who => {
    const garami = card('Forked-Branch Garami', who);
    const s = board(who, { [who + 'Battlefield']: [garami], [who + 'Graveyard']: [card('Thief of Hope', who), card('Deathknell Kami', who), card('Hill Giant', who)] });
    const died = dies(s, who, garami);
    // Each trigger takes its own card: the Thief (mana value 3) first, then the Kami.
    expect(died.stack.map(i => names(s[who + 'Graveyard'].filter(c => c.instanceId === i.targetCardId))[0])).toEqual(['Thief of Hope', 'Deathknell Kami']);
    const done = drain(died);
    expect([names(done[who + 'Hand']).sort(), names(done[who + 'Graveyard']).sort()]).toEqual([['Deathknell Kami', 'Thief of Hope'], ['Forked-Branch Garami', 'Hill Giant']]);
    const none = dies(board(who, { [who + 'Battlefield']: [garami], [who + 'Graveyard']: [card('Hill Giant', who)] }), who, garami);
    expect([none.stack, names(none[who + 'Graveyard'])]).toEqual([[], ['Hill Giant', 'Forked-Branch Garami']]);
    expect(lines(none)).toMatch(/\[Trigger\] "Forked-Branch Garami" has no legal target and is removed from the Stack\./);
  });

  it('the human aims it — a changeling card is a Spirit in the graveyard (CR 702.73a) — then may decline the return', () => {
    const thief = card('Thief of Hope', 'player');
    const s = board('player', { seats: humanSeats, playerBattlefield: [thief], playerGraveyard: [card('Grizzly Bears', 'player'), card('Deathknell Kami', 'player'), card('Changeling Outcast', 'player')],
      aiGraveyard: [card('Deathknell Kami', 'ai')] });
    const died = dies(s, 'player', thief);
    expect(died.pendingZoneTarget).toMatchObject({ controller: 'player', sourceCardName: 'Thief of Hope' });
    const item = died.stack.find(i => i.instanceId === died.pendingZoneTarget.stackItemId);
    // Its own graveyard only: neither an opponent's Kami nor the Thief itself (mana value 3).
    expect(names(zoneTargetCandidates(died, announcedTriggerSpec(item), 'player'))).toEqual(['Deathknell Kami', 'Changeling Outcast']);
    const asked = drain(chooseZoneTriggerTarget(died, died.playerGraveyard.find(c => c.name === 'Changeling Outcast').instanceId));
    expect(asked.pendingResolutionChoice).toMatchObject({ who: 'player', labels: ['Return Changeling Outcast', 'Do not return'] });
    const done = drain(answerResolutionChoice(asked, 0, ctx));
    expect([names(done.playerHand), done.stack, fallback(done)]).toEqual([['Changeling Outcast'], [], false]);
    const kept = drain(answerResolutionChoice(asked, 1, ctx));
    expect([names(kept.playerHand), names(kept.playerGraveyard).includes('Changeling Outcast'), kept.stack]).toEqual([[], true, []]);
    expect(lines(kept)).toMatch(/\[Trigger\] "Thief of Hope": return declined\./);
  });
});

describe('Replicate {cost} (EDHREC cluster 538)', () => {
  it('reads the cost off the line; the line itself charges nothing and the spell text stands', () => {
    expect(['Shattering Spree', 'Gigadrowse', 'Train of Thought', 'Pyromatics', 'Hatchery Sliver', 'Changing Loyalty', 'Grizzly Bears'].map(n => replicateManaCost(card(n, 'ai')))).toEqual(['{R}', '{U}', '{1}{U}', '{1}{R}', '{1}{G}', '{2}', null]);
    const abs = compileAbilities(card('Shattering Spree', 'ai'));
    expect(abs.map(a => [a.kind, a.keyword, a.effects.map(e => e.kind)])).toEqual([['additionalCost', 'replicate', []], ['spell', undefined, ['destroy']]]);
  });

  it.each(ENGINE)('%s: Shattering Spree is paid {R} twice more for the two further artifacts its opponents control, and its copies destroy them; its own Ornithopter is no target', who => {
    const [foe, other] = foesOf(who);
    const s = board(who, { [who + 'Hand']: [card('Shattering Spree', who)], [who + 'Battlefield']: [...lands(who, 'Mountain', 5), card('Ornithopter', who)],
      [foe + 'Battlefield']: [card('Sol Ring', foe), card('Ornithopter', foe)], [other + 'Battlefield']: [card('Sol Ring', other)] });
    const done = play(s, who);
    expect(lines(done)).toMatch(/\[Replicate\] AI pays \{R\} 2 extra time\(s\) for "Shattering Spree"\./);
    expect([names(done[foe + 'Battlefield']), names(done[other + 'Battlefield']), names(done[who + 'Battlefield']).filter(n => n !== 'Mountain'), names(done[who + 'Graveyard']),
      done[who + 'Battlefield'].filter(c => c.tapped).length, fallback(done)]).toEqual([[], [], ['Ornithopter'], ['Shattering Spree'], 3, false]);
  });

  it.each(ENGINE)('%s: Train of Thought has no target, so every payment it can make is a card; one opposing artifact is no reason to replicate the Spree', who => {
    const [foe] = foesOf(who);
    const train = play(board(who, { [who + 'Hand']: [card('Train of Thought', who)], [who + 'Battlefield']: lands(who, 'Island', 7), [who + 'Library']: lands(who, 'Forest', 9) }), who);
    expect([names(train[who + 'Hand']), train[who + 'Battlefield'].filter(c => c.tapped).length, names(train[who + 'Graveyard'])]).toEqual([['Forest', 'Forest', 'Forest'], 6, ['Train of Thought']]);
    const spree = play(board(who, { [who + 'Hand']: [card('Shattering Spree', who)], [who + 'Battlefield']: lands(who, 'Mountain', 5), [foe + 'Battlefield']: [card('Sol Ring', foe)] }), who);
    expect([names(spree[foe + 'Battlefield']), spree[who + 'Battlefield'].filter(c => c.tapped).length]).toEqual([[], 1]);
    expect(lines(spree)).not.toMatch(/\[Replicate\]/);
  });

  it.each(ENGINE)('%s: Pyromatics at a player sends its copies at that player’s creatures; a replicated Hatchery Sliver’s copies become tokens', who => {
    const [foe] = foesOf(who);
    const fire = play(board(who, { [who + 'Hand']: [card('Pyromatics', who)], [who + 'Battlefield']: lands(who, 'Mountain', 6), [foe + 'Battlefield']: [card('Grizzly Bears', foe), card('Hill Giant', foe)] }), who);
    expect([fire[foe + 'Life'], fire[foe + 'Battlefield'].map(c => c.damageMarked || 0)]).toEqual([39, [1, 1]]);
    const hatch = play(board(who, { [who + 'Hand']: [card('Hatchery Sliver', who)], [who + 'Battlefield']: lands(who, 'Forest', 6) }), who);
    expect(hatch[who + 'Battlefield'].filter(c => c.name === 'Hatchery Sliver').map(c => !!c.isToken).sort()).toEqual([false, true, true]);
  });

  it.each(ENGINE)('%s: Gigadrowse taps three opposing permanents for {U}{U}{U}; Super Combo, with no second creature of its own to aim a copy from, and an Aura it cannot judge are cast once', who => {
    const [foe, other] = foesOf(who);
    const theirs = { [foe + 'Battlefield']: [card('Grizzly Bears', foe), card('Hill Giant', foe)], [other + 'Battlefield']: [card('Craw Wurm', other)] };
    const drowse = play(board(who, { [who + 'Hand']: [card('Gigadrowse', who)], [who + 'Battlefield']: lands(who, 'Island', 4), ...theirs }), who);
    expect([...drowse[foe + 'Battlefield'], ...drowse[other + 'Battlefield']].map(c => c.tapped)).toEqual([true, true, true]);
    const combo = play(board(who, { [who + 'Hand']: [card('Super Combo', who)], [who + 'Battlefield']: [...lands(who, 'Forest', 8), card('Craw Wurm', who)], ...theirs }), who);
    expect([names(combo[other + 'Battlefield']), names(combo[other + 'Graveyard']), combo[who + 'Battlefield'].filter(c => c.tapped).length]).toEqual([[], ['Craw Wurm'], 2]);
    const aura = play(board(who, { [who + 'Hand']: [card('Changing Loyalty', who)], [who + 'Battlefield']: lands(who, 'Island', 8), [who + 'ManaPool']: { W: 0, U: 0, B: 1, R: 0, G: 0, C: 0 }, ...theirs }), who);
    expect([lines(combo) + lines(aura), fallback(combo)]).toEqual([expect.not.stringMatching(/\[Replicate\]/), false]);
  });

  it('the human’s copies each ask for a target: keep the original’s, or name another artifact; a spell cast without the cost paid has no trigger', () => {
    const spree = card('Shattering Spree', 'player');
    const s = board('player', { seats: humanSeats, playerHand: [spree], playerBattlefield: lands('player', 'Mountain', 3), aiBattlefield: [card('Sol Ring', 'ai'), card('Ornithopter', 'ai')], ai2Battlefield: [card('Sol Ring', 'ai2')] });
    const cast = act(s, 'player', { type: 'CAST_SPELL', cardId: spree.instanceId, targetCardId: s.aiBattlefield[0].instanceId });
    expect(cast.stack.map(i => [i.card.name, i.replicateCount ?? i.card.copyInstruction?.count])).toEqual([['Shattering Spree', 2], ['Shattering Spree Replicate', 2]]);
    const first = drain(cast);
    expect(first.pendingResolutionChoice).toMatchObject({ who: 'player', sourceCardName: 'Shattering Spree Replicate',
      labels: ['Keep all original targets', 'Keep target 1: Sol Ring', 'Target Ornithopter (AI)', 'Target Sol Ring (AI2)'] });
    expect(first.pendingResolutionChoice.choiceNote).toMatch(/^Replicate: 2 copies remaining\./);
    const second = answerResolutionChoice(first, 2, ctx);
    expect(second.pendingResolutionChoice.choiceNote).toMatch(/^Replicate: 1 copy remaining\./);
    const done = drain(answerResolutionChoice(second, 3, ctx));
    expect([names(done.aiBattlefield), names(done.ai2Battlefield), names(done.playerGraveyard), done.stack, fallback(done)]).toEqual([[], [], ['Shattering Spree'], [], false]);
    // One Mountain pays the Spree alone: no replicate cost, no trigger.
    const bare = act({ ...s, playerBattlefield: lands('player', 'Mountain', 1) }, 'player', { type: 'CAST_SPELL', cardId: spree.instanceId, targetCardId: s.aiBattlefield[0].instanceId });
    expect(bare.stack.map(i => i.card.name)).toEqual(['Shattering Spree']);
  });
});

describe('Enlist (EDHREC cluster 538)', () => {
  it('reads an attack trigger whose cost is the tap of an idle creature; "enlists a creature" is its own event', () => {
    expect(compileAbilities(card('Yavimaya Steelcrusher', 'ai')).find(a => a.keyword === 'enlist')).toMatchObject({ kind: 'triggered', trigger: 'Whenever this creature attacks', effects: [{ kind: 'enlist' }], confidence: 'exact' });
    expect(compileAbilities(card('Guardian of New Benalia', 'ai')).map(a => [a.keyword || a.kind, a.trigger || null]).slice(0, 2))
      .toEqual([['enlist', 'Whenever this creature attacks'], ['triggered', 'Whenever this creature enlists a creature']]);
  });

  it.each(ENGINE)('%s: Yavimaya Steelcrusher enlists the Hill Giant — not the summoning-sick Wurm, not the Bears attacking beside it — and hits for 5 until end of turn', who => {
    const [foe] = foesOf(who);
    const crusher = card('Yavimaya Steelcrusher', who), bears = card('Grizzly Bears', who), giant = card('Hill Giant', who), elves = card('Llanowar Elves', who);
    const s = board(who, { [who + 'Battlefield']: [crusher, bears, card('Craw Wurm', who, { summoningSickness: true }), elves, giant] });
    expect(names(enlistCandidates(s, who, crusher))).toEqual(['Grizzly Bears', 'Llanowar Elves', 'Hill Giant']);
    const declared = attack(s, who, foe, [crusher, bears]);
    expect(declared.stack.map(i => [i.card.name, i.card.ability?.keyword])).toEqual([['Yavimaya Steelcrusher Attack Trigger', 'enlist']]);
    const done = drain(declared);
    expect([power(done, crusher), done[who + 'Battlefield'].filter(c => c.tapped).map(c => c.name), done.stack, fallback(done)]).toEqual([5, ['Yavimaya Steelcrusher', 'Grizzly Bears', 'Hill Giant'], [], false]);
    expect(lines(done)).toMatch(/\[Enlist\] \w+ taps "Hill Giant" — "Yavimaya Steelcrusher" gets \+3\/\+0 until end of turn\./);
    expect(power(clearCleanupEffects({ ...done, currentPhase: 'cleanup' }), crusher)).toBe(2);
  });

  it.each(ENGINE)('%s: Guardian of New Benalia scries 2 when it enlists; with only an Ornithopter (power 0) or nothing idle it enlists no creature and never scries', who => {
    const [foe] = foesOf(who);
    const guardian = card('Guardian of New Benalia', who);
    const done = drain(attack(board(who, { [who + 'Battlefield']: [guardian, card('Hill Giant', who)], [who + 'Library']: lands(who, 'Forest', 4) }), who, foe, [guardian]));
    expect(lines(done)).toMatch(/\[Trigger\] "Guardian of New Benalia" enlists a creature — Guardian of New Benalia trigger\(s\) go on the Stack\.\n\[Trigger\] "Guardian of New Benalia": scry 2\./);
    expect([power(done, guardian), done.stack]).toEqual([5, []]);
    for (const idle of [[card('Ornithopter', who)], []]) {
      const none = drain(attack(board(who, { [who + 'Battlefield']: [guardian, ...idle], [who + 'Library']: lands(who, 'Forest', 4) }), who, foe, [guardian]));
      expect([power(none, guardian), none[who + 'Battlefield'].filter(c => c.tapped).map(c => c.name), none.stack]).toEqual([2, ['Guardian of New Benalia'], []]);
      expect(lines(none)).toMatch(/\[Enlist\] \w+ enlists no creature for "Guardian of New Benalia"\./);
      expect(lines(none)).not.toMatch(/scry/i);
    }
  });

  it('the human is shown the idle creatures and may tap one, or none', () => {
    const crusher = card('Yavimaya Steelcrusher', 'player'), giant = card('Hill Giant', 'player'), elves = card('Llanowar Elves', 'player');
    const s = board('player', { seats: humanSeats, playerBattlefield: [crusher, giant, elves, card('Craw Wurm', 'player', { summoningSickness: true })] });
    const asked = drain(attack(s, 'player', 'ai', [crusher]));
    expect(asked.pendingResolutionChoice).toMatchObject({ kind: 'cards', who: 'player', sourceCardName: 'Yavimaya Steelcrusher', min: 0, max: 1, selectableIds: [giant.instanceId, elves.instanceId] });
    const done = answerResolutionChoice(asked, [elves.instanceId], ctx);
    expect([power(done, crusher), done.playerBattlefield.filter(c => c.tapped).map(c => c.name), done.stack, done.pendingResolutionChoice ?? null, fallback(done)])
      .toEqual([3, ['Yavimaya Steelcrusher', 'Llanowar Elves'], [], null, false]);
    const declined = answerResolutionChoice(asked, [], ctx);
    expect([power(declined, crusher), declined.playerBattlefield.filter(c => c.tapped).map(c => c.name), declined.stack]).toEqual([2, ['Yavimaya Steelcrusher'], []]);
    // The Wurm was never offered, and an answer naming it is refused.
    expect(answerResolutionChoice(asked, [s.playerBattlefield[3].instanceId], ctx)).toBe(asked);
  });
});

describe('Champion an [object] (EDHREC cluster 538)', () => {
  const pool = { W: 0, U: 6, B: 0, R: 6, G: 0, C: 0 };
  const cast = (s, who, c) => drain(act(s, who, { type: 'CAST_SPELL', cardId: c.instanceId }));
  const exiledBy = (s, seat) => s[seat + 'Exile'].map(c => [c.name, c.exiledBy?.name]);

  it('reads two linked triggers: the entry’s exile-or-sacrifice with its types, and the leave trigger that returns the exiled card', () => {
    expect(compileAbilities(card('Wanderwine Prophets', 'ai')).filter(a => a.keyword === 'champion').map(a => [a.trigger, a.effects])).toEqual([
      ['When this creature enters', [{ kind: 'champion', types: ['Merfolk'] }]], ['When this creature leaves the battlefield', [{ kind: 'returnLinkedExiles' }]]]);
    expect(['Champion a Faerie', 'Champion a Goblin or Shaman', 'Champion a creature', 'Champion an Elf', 'Champion two Elves'].map(championTypesOf))
      .toEqual([['Faerie'], ['Goblin', 'Shaman'], ['creature'], ['Elf'], null]);
    expect(compileAbilities(card('Lightning Crafter', 'ai'))[0].effects[0].types).toEqual(['Goblin', 'Shaman']);
  });

  it.each(ENGINE)('%s: Wanderwine Prophets exiles the cheapest other Merfolk — a changeling is one, the Bears are not — and it comes back when the Prophets die', who => {
    const prophets = card('Wanderwine Prophets', who);
    const s = board(who, { [who + 'Hand']: [prophets], [who + 'Battlefield']: [card('Grizzly Bears', who), card('Changeling Berserker', who), card('Merfolk of the Pearl Trident', who)], [who + 'ManaPool']: pool });
    expect(names(championCandidates(s, who, prophets, ['Merfolk']))).toEqual(['Changeling Berserker', 'Merfolk of the Pearl Trident']);
    const done = cast(s, who, prophets);
    expect([names(done[who + 'Battlefield']), exiledBy(done, who), done.stack, fallback(done)]).toEqual([['Grizzly Bears', 'Changeling Berserker', 'Wanderwine Prophets'], [['Merfolk of the Pearl Trident', 'Wanderwine Prophets']], [], false]);
    const left = drain(dies(done, who, done[who + 'Battlefield'][2]));
    expect([names(left[who + 'Battlefield']), left[who + 'Exile'], names(left[who + 'Graveyard'])]).toEqual([['Grizzly Bears', 'Changeling Berserker', 'Merfolk of the Pearl Trident'], [], ['Wanderwine Prophets']]);
    expect(left[who + 'Battlefield'][2].exiledBy).toBeUndefined();
  });

  it.each(ENGINE)('%s: with no Merfolk the seat holds the Prophets; put on the stack anyway it is sacrificed, and its leave trigger returns nothing', who => {
    const prophets = card('Wanderwine Prophets', who);
    const s = board(who, { [who + 'Hand']: [prophets], [who + 'Battlefield']: [card('Grizzly Bears', who)], [who + 'ManaPool']: pool });
    expect(plan(s, who)).toEqual([]);
    const done = cast(s, who, prophets);
    expect([names(done[who + 'Battlefield']), names(done[who + 'Graveyard']), done[who + 'Exile'], done.stack]).toEqual([['Grizzly Bears'], ['Wanderwine Prophets'], [], []]);
    expect(lines(done)).toMatch(/\[Champion\] \w+ exiles nothing — "Wanderwine Prophets" is sacrificed\./);
    expect(plan({ ...s, [who + 'Battlefield']: [card('Merfolk of the Pearl Trident', who)] }, who).map(a => a.type)).toEqual(['CAST_SPELL']);
  });

  it.each(ENGINE)('%s: Lightning Crafter takes a Goblin or a Shaman; Changeling Berserker any creature, and a creature it only controls returns to its owner when the Berserker is bounced', who => {
    const [foe] = foesOf(who);
    const crafter = card('Lightning Crafter', who), berserker = card('Changeling Berserker', who);
    const goblins = board(who, { [who + 'Hand']: [crafter], [who + 'Battlefield']: [card('Hill Giant', who), card('Raging Goblin', who)], [who + 'ManaPool']: pool });
    expect(exiledBy(cast(goblins, who, crafter), who)).toEqual([['Raging Goblin', 'Lightning Crafter']]);
    const stolen = board(who, { [who + 'Hand']: [berserker], [who + 'Battlefield']: [card('Grizzly Bears', foe)], [who + 'ManaPool']: pool });
    const done = cast(stolen, who, berserker);
    expect([exiledBy(done, foe), names(done[who + 'Battlefield'])]).toEqual([[['Grizzly Bears', 'Changeling Berserker']], ['Changeling Berserker']]);
    const bounced = drain(applyMutations(done, [{ type: 'MOVE_CARD', cardId: berserker.instanceId, to: 'hand' }], who, ctx));
    expect([names(bounced[foe + 'Battlefield']), names(bounced[who + 'Battlefield']), names(bounced[who + 'Hand']), bounced[foe + 'Exile']]).toEqual([['Grizzly Bears'], [], ['Changeling Berserker'], []]);
  });

  it('the human chooses the Faerie to exile under Mistbind Clique, or none and sacrifices it; a Clique that left before its trigger resolved exiles nothing', () => {
    const clique = card('Mistbind Clique', 'player'), outcast = card('Changeling Outcast', 'player');
    const s = board('player', { seats: humanSeats, playerHand: [clique], playerBattlefield: [card('Grizzly Bears', 'player'), outcast], playerManaPool: pool });
    const asked = cast(s, 'player', clique);
    expect(asked.pendingResolutionChoice).toMatchObject({ kind: 'cards', who: 'player', sourceCardName: 'Mistbind Clique', min: 0, max: 1, selectableIds: [outcast.instanceId] });
    expect(asked.pendingResolutionChoice.prompt).toMatch(/^Champion: exile another Faerie you control/);
    const kept = drain(answerResolutionChoice(asked, [outcast.instanceId], ctx));
    expect([names(kept.playerBattlefield), exiledBy(kept, 'player'), kept.stack, fallback(kept)]).toEqual([['Grizzly Bears', 'Mistbind Clique'], [['Changeling Outcast', 'Mistbind Clique']], [], false]);
    const sacrificed = drain(answerResolutionChoice(asked, [], ctx));
    expect([names(sacrificed.playerBattlefield), names(sacrificed.playerGraveyard), sacrificed.playerExile]).toEqual([['Grizzly Bears', 'Changeling Outcast'], ['Mistbind Clique'], []]);
    // Destroyed in response: the entry trigger finds no Clique and asks nothing.
    const entering = act(s, 'player', { type: 'CAST_SPELL', cardId: clique.instanceId });
    const onField = resolveScriptedItem(entering, entering.stack.at(-1), ctx).state;
    const gone = drain(dies(onField, 'player', onField.playerBattlefield.find(c => c.name === 'Mistbind Clique')));
    expect([gone.pendingResolutionChoice ?? null, names(gone.playerBattlefield), gone.playerExile]).toEqual([null, ['Grizzly Bears', 'Changeling Outcast'], []]);
    expect(lines(gone)).toMatch(/\[Champion\] "Mistbind Clique" is no longer on the battlefield — nothing is exiled\./);
  });
});

describe('Phasing (EDHREC cluster 538)', () => {
  const libraries = Object.fromEntries(SEATS.map(seat => [seat + 'Library', lands(seat, 'Forest', 6)]));
  // The turn passes from the seat before `who` to `who`: its untap step, done.
  const untapOf = (s, who) => { const prev = SEATS[(SEATS.indexOf(who) + 3) % 4]; const n = progressPhase({ ...s, activePlayer: prev, priorityPlayer: prev, currentPhase: 'end', stack: [] });
    expect([n.activePlayer, n.currentPhase]).toEqual([who, 'untap']); return n; };
  const zones = (s, who) => [names(s[who + 'Battlefield']), names(s[who + 'PhasedOut'] || [])];

  it('reads the keyword off the permanents the active player controls', () => {
    const s = board('ai', { aiBattlefield: [card('Sandbar Crocodile', 'ai'), card('Grizzly Bears', 'ai'), card("Teferi's Isle", 'ai')], ai2Battlefield: [card('Taniwha', 'ai2')] });
    expect([phasingPermanentIds(s, 'ai').length, phasingPermanentIds(s, 'ai2').length, phasingPermanentIds(s, 'ai3'), phasingPermanentIds(board('ai', { aiBattlefield: [card('Grizzly Bears', 'ai')] }), 'ai')]).toEqual([2, 1, [], []]);
  });

  it.each(ENGINE)('%s: Sandbar Crocodile and Teferi’s Isle phase out in its untap step, sit out other players’ turns, and phase in — untapped — in its next, the Bears untapping throughout', who => {
    const [foe] = foesOf(who);
    const s = board(who, { ...libraries, [who + 'Battlefield']: [card('Sandbar Crocodile', who), card("Teferi's Isle", who, { tapped: true }), card('Grizzly Bears', who, { tapped: true })], turnNumber: 6 });
    const out = untapOf(s, who);
    expect([zones(out, who), out[who + 'Battlefield'].map(c => c.tapped)]).toEqual([[['Grizzly Bears'], ['Sandbar Crocodile', "Teferi's Isle"]], [false]]);
    expect(lines(out)).toMatch(/\[Phasing\] \w+'s "Sandbar Crocodile" phases out\.\n\[Phasing\] \w+'s "Teferi's Isle" phases out\./);
    // Another player's untap step moves nothing of this seat's.
    expect(zones(untapOf(out, foe), who)).toEqual([['Grizzly Bears'], ['Sandbar Crocodile', "Teferi's Isle"]]);
    const back = untapOf(out, who);
    expect([zones(back, who), back[who + 'Battlefield'].map(c => c.tapped), fallback(back)]).toEqual([[['Grizzly Bears', 'Sandbar Crocodile', "Teferi's Isle"], []], [false, false, false], false]);
    // …and out again the turn after.
    expect(zones(untapOf(back, who), who)).toEqual([['Grizzly Bears'], ['Sandbar Crocodile', "Teferi's Isle"]]);
  });

  it('the human’s Taniwha phases out with no question asked, and back in a turn later', () => {
    const s = board('player', { ...libraries, seats: humanSeats, playerBattlefield: [card('Taniwha', 'player'), card('Grizzly Bears', 'player')], turnNumber: 6 });
    const out = untapOf(s, 'player');
    expect([zones(out, 'player'), out.pendingResolutionChoice ?? null, out.stack]).toEqual([[['Grizzly Bears'], ['Taniwha']], null, []]);
    expect(zones(untapOf(out, 'player'), 'player')).toEqual([['Grizzly Bears', 'Taniwha'], []]);
  });
});

describe('Reinforce N—{cost} (EDHREC cluster 538)', () => {
  const reinforce = c => compileAbilities(c).find(a => a.keyword === 'reinforce');
  const activate = (s, who, c, target) => ({ type: 'CYCLE_CARD', cardId: c.instanceId, abilityId: reinforce(c).id, targetCardId: target.instanceId });

  it('reads the ability it abbreviates — a mana cost, the card’s own discard, N counters on target creature, from the hand; an X is not read', () => {
    expect(reinforce(card('Brighthearth Banneret', 'ai'))).toMatchObject({ kind: 'activated', activationZone: 'hand', timing: 'instant',
      costs: [{ kind: 'mana', cost: { generic: 1, pips: { R: 1 } } }, { kind: 'discard', self: true, amount: 1 }], effects: [{ kind: 'counter', amount: 1, counterType: '+1/+1', target: 'target creature' }] });
    expect([reinforce(card('Hunting Triad', 'ai')).effects[0].amount, reinforce(card('Break Ties', 'ai')).costs[0].cost.pips.W, handActivatableAbilities(card('Hunting Triad', 'ai')).map(a => a.keyword)]).toEqual([3, 1, ['reinforce']]);
    expect([reinforce(card("Wren's Run Hydra", 'ai')), compileAbilities(card("Wren's Run Hydra", 'ai')).at(-1).confidence]).toEqual([undefined, 'unparsed']);
  });

  it.each(ENGINE)('%s: Hunting Triad is discarded for {3}{G} and its Hill Giant takes three counters; the seat itself casts the Triad when it can', who => {
    const [foe] = foesOf(who);
    const triad = card('Hunting Triad', who), giant = card('Hill Giant', who);
    const s = board(who, { [who + 'Hand']: [triad], [who + 'Battlefield']: [giant, ...lands(who, 'Forest', 4)], [foe + 'Battlefield']: [card('Grizzly Bears', foe)] });
    expect(validate(s, who, activate(s, who, triad, giant)).ok).toBe(true);
    const done = drain(act(s, who, activate(s, who, triad, giant)));
    expect([done[who + 'Battlefield'][0].counters, done[who + 'Battlefield'].filter(c => c.tapped).length, names(done[who + 'Graveyard']), done[who + 'Hand'], done.stack, fallback(done)])
      .toEqual([{ '+1/+1': 3 }, 4, ['Hunting Triad'], [], [], false]);
    // Cast instead, the sorcery resolves from its own text: three Elf Warriors.
    const castIt = play(s, who);
    expect([plan(s, who).map(a => a.type), names(castIt[who + 'Battlefield']).filter(n => n !== 'Forest'), names(castIt[who + 'Graveyard']), fallback(castIt)])
      .toEqual([['CAST_SPELL'], ['Hill Giant', 'Elf Warrior Token', 'Elf Warrior Token', 'Elf Warrior Token'], ['Hunting Triad'], false]);
    // Three Forests do not pay it: the card stays in hand and nothing goes on the stack.
    const short = act({ ...s, [who + 'Battlefield']: s[who + 'Battlefield'].slice(0, 4) }, who, activate(s, who, triad, giant));
    expect([names(short[who + 'Hand']), short.stack, short[who + 'Battlefield'][0].counters]).toEqual([['Hunting Triad'], [], {}]);
  });

  it.each(ENGINE)('%s: at instant speed in another player’s turn Break Ties puts its counter on a creature for {W}, and Brighthearth Banneret for {1}{R}', who => {
    const [foe] = foesOf(who);
    const ties = card('Break Ties', who), banneret = card('Brighthearth Banneret', who), bears = card('Grizzly Bears', who);
    const s = { ...board(foe, { [who + 'Hand']: [ties, banneret], [who + 'Battlefield']: [bears], [who + 'ManaPool']: { W: 1, U: 0, B: 0, R: 2, G: 0, C: 0 } }), priorityPlayer: who };
    const one = drain(act(s, who, activate(s, who, ties, bears)));
    const two = drain(act(one, who, activate(one, who, banneret, bears)));
    expect([two[who + 'Battlefield'][0].counters, names(two[who + 'Graveyard']), two[who + 'Hand'], Object.values(two[who + 'ManaPool']).reduce((n, v) => n + v, 0)]).toEqual([{ '+1/+1': 2 }, ['Break Ties', 'Brighthearth Banneret'], [], 0]);
  });

  it('the human’s hand shows the ability; its target is any creature, an opponent’s included, and the discard is paid even when the target is gone by resolution', () => {
    const triad = card('Hunting Triad', 'player'), bears = card('Grizzly Bears', 'ai');
    const s = board('player', { seats: humanSeats, playerHand: [triad], playerBattlefield: lands('player', 'Forest', 4), aiBattlefield: [bears] });
    expect(handActivatableAbilities(triad).map(a => [a.keyword, a.activationZone])).toEqual([['reinforce', 'hand']]);
    const onStack = act(s, 'player', activate(s, 'player', triad, bears));
    expect([onStack.stack.map(i => [i.card.name, i.targetCardId]), names(onStack.playerGraveyard), onStack.playerHand]).toEqual([[['Hunting Triad Ability', bears.instanceId]], ['Hunting Triad'], []]);
    expect(drain(onStack).aiBattlefield[0].counters).toEqual({ '+1/+1': 3 });
    const fizzled = drain(dies(onStack, 'ai', bears));
    expect([names(fizzled.playerGraveyard), fizzled.stack, fizzled.aiBattlefield]).toEqual([['Hunting Triad'], [], []]);
  });
});

describe('Rampage N (EDHREC cluster 538)', () => {
  // `attacker` of `who` at `foe`, blocked by `blockers`: the declaration's triggers, resolved.
  const blocked = (who, foe, attacker, blockers, over = {}) => drain(finishBlockDeclarations({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'declareBlockers' }), blocksDeclared: true,
    [who + 'Battlefield']: [{ ...attacker, attacking: true, tapped: true, attackingPlayer: foe, blockedBy: blockers.map(b => b.instanceId) }],
    [foe + 'Battlefield']: blockers.map(b => ({ ...b, blocking: attacker.instanceId })), ...over }, ctx));
  const stats = (s, c) => { const e = effectiveStats(s, SEATS.flatMap(x => s[x + 'Battlefield']).find(x => x.instanceId === c.instanceId)); return [e.power, e.toughness]; };

  it('reads the becomes-blocked trigger and its N', () => {
    expect(compileAbilities(card('Craw Giant', 'ai')).find(a => a.keyword === 'rampage')).toMatchObject({ kind: 'triggered', trigger: 'Whenever this creature becomes blocked', effects: [{ kind: 'rampagePump', amount: 2 }], confidence: 'exact' });
    expect(compileAbilities(card('Chromium', 'ai')).find(a => a.keyword === 'rampage').effects[0].amount).toBe(2);
  });

  it.each(ENGINE)('%s: Craw Giant blocked by three creatures gets +4/+4 until end of turn; by one, or by none, nothing', who => {
    const [foe] = foesOf(who);
    const giant = card('Craw Giant', who);
    const three = blocked(who, foe, giant, [card('Grizzly Bears', foe), card('Hill Giant', foe), card('Llanowar Elves', foe)]);
    expect([stats(three, giant), three.stack, fallback(three)]).toEqual([[10, 8], [], false]);
    expect(lines(three)).toMatch(/\[Rampage\] "Craw Giant" is blocked by 3 creatures and gets \+4\/\+4 until end of turn\./);
    expect(stats(clearCleanupEffects({ ...three, currentPhase: 'cleanup' }), giant)).toEqual([6, 4]);
    const one = blocked(who, foe, giant, [card('Grizzly Bears', foe)]);
    expect([stats(one, giant), one.stack]).toEqual([[6, 4], []]);
    expect(lines(one)).toMatch(/\[Rampage\] "Craw Giant": no creature blocks it beyond the first\./);
    const none = blocked(who, foe, giant, []);
    expect([stats(none, giant), lines(none)]).toEqual([[6, 4], expect.not.stringMatching(/Rampage/)]);
  });

  it('the human’s Chromium asks nothing: two blockers, +2/+2; a blocker that left before the trigger resolved is not counted', () => {
    const chromium = card('Chromium', 'player'), bears = card('Grizzly Bears', 'ai'), elves = card('Llanowar Elves', 'ai');
    const two = blocked('player', 'ai', chromium, [bears, elves], { seats: humanSeats });
    expect([stats(two, chromium), two.pendingResolutionChoice ?? null, two.stack]).toEqual([[9, 9], null, []]);
    const declared = finishBlockDeclarations({ ...fourSeatState({ activePlayer: 'player', priorityPlayer: 'player', currentPhase: 'declareBlockers' }), seats: humanSeats, blocksDeclared: true,
      playerBattlefield: [{ ...chromium, attacking: true, tapped: true, attackingPlayer: 'ai', blockedBy: [bears.instanceId, elves.instanceId] }],
      aiBattlefield: [bears, elves].map(b => ({ ...b, blocking: chromium.instanceId })) }, ctx);
    const gone = drain(dies(declared, 'ai', elves));
    expect(stats(gone, chromium)).toEqual([7, 7]);
  });
});
