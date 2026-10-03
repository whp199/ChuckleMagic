import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-top-dead-rows-266.json';
import { fourSeatState, human, SEATS } from './deckd.fixture';
import { compileAbilities, compiledSpellTargetSpec, triggerTargetSpec } from '../abilities';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';
import { resolveScriptedItem } from '../resolution';
import { resumeRequest } from '../requests';
import { emitEvent } from '../events';
import { computeStatics } from '../statics';
import { protectionFrom, hasProtectionFromSource } from '../targeting';

let seq = 0;
const card = (name, owner, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${owner}_dr_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, ...extra });
const act = (s, who, action) => fromView(applyAiAction(viewFor(s, who), swapAction(action, who, 'ai')).state, who);
const drain = s => { let n = s; for (let i = 0; i < 16 && n.stack.length && !n.pendingResolutionChoice && !n.pendingResolutionCast; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const pool = over => ({ W: 0, U: 0, B: 0, R: 0, G: 0, C: 0, ...over });
const board = (who, over = {}) => ({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }),
  ...Object.fromEntries(SEATS.map(s => [s + 'Library', Array.from({ length: 8 }, () => card('Island', s))])), ...over });
const live = (s, id) => SEATS.flatMap(seat => s[seat + 'Battlefield'] || []).find(c => c.instanceId === id);
const ENGINE = SEATS.filter(s => s !== 'player');
const foeOf = who => who === 'ai' ? 'ai2' : 'ai';

describe('the reads (EDHREC cluster 266)', () => {
  it('reads Electrodominance, Giver of Runes, Mishra\'s Bauble and Thassa', () => {
    expect(compileAbilities(card('Electrodominance', 'ai'))[0].effects).toMatchObject([{ kind: 'damage', amount: 'X' }, { kind: 'castFromHandFree', maxManaValue: 'X' }]);
    expect(compiledSpellTargetSpec(card('Electrodominance', 'ai'))).toMatchObject({ zone: 'damageTargets', handCastDamage: true });
    expect(compiledSpellTargetSpec(card('Blaze', 'ai'))).toMatchObject({ zone: 'damageTargets', spellDamageTarget: true });
    expect(compileAbilities(card('Giver of Runes', 'ai'))[0].effects[0]).toMatchObject({ kind: 'chosenColorProtection', colorless: true });
    expect(compileAbilities(card('Giver of Runes', 'ai'))[0].effects[0].target).toMatch(/^another creature you control$/i);
    expect(compileAbilities(card("Mishra's Bauble", 'ai'))[0].effects.map(e => e.kind)).toEqual(['peekTopTargetPlayer', 'delayedUpkeepDraw']);
    const thassa = compileAbilities(card('Thassa, Deep-Dwelling', 'ai')).find(a => a.kind === 'triggered');
    expect(thassa.effects[0]).toMatchObject({ kind: 'blinkTarget', targetMin: 0 });
    expect(triggerTargetSpec(thassa)).toMatchObject({ min: 0, max: 1, ownSideOnly: true });
  });
});

describe('X damage to any target and Electrodominance (EDHREC cluster 266)', () => {
  it.each(ENGINE)('%s: Blaze for 3 reaches a player', who => {
    const foe = foeOf(who), blaze = card('Blaze', who);
    const s = board(who, { [who + 'Hand']: [blaze], [who + 'ManaPool']: pool({ R: 1, C: 3 }) });
    const done = drain(act(s, who, { type: 'CAST_SPELL', cardId: blaze.instanceId, targetCardId: foe, xValue: 3 }));
    expect(done[foe + 'Life']).toBe(37);
  });

  it.each(ENGINE)('%s: Electrodominance for 3 burns a player, then casts the Grizzly Bears free (the Dragon costs too much)', who => {
    const foe = foeOf(who), electro = card('Electrodominance', who), bears = card('Grizzly Bears', who), dragon = card('Shivan Dragon', who);
    const s = board(who, { [who + 'Hand']: [electro, bears, dragon], [who + 'ManaPool']: pool({ R: 2, C: 3 }) });
    const done = drain(act(s, who, { type: 'CAST_SPELL', cardId: electro.instanceId, targetCardId: foe, xValue: 3 }));
    expect(done[foe + 'Life']).toBe(37);
    expect(live(done, bears.instanceId)).toBeTruthy();
    expect(done[who + 'Hand'].map(c => c.name)).toEqual(['Shivan Dragon']);
    expect(done[who + 'Graveyard'].map(c => c.name)).toContain('Electrodominance');
  });

  it('Electrodominance at a creature; a human is offered the spells that fit X', () => {
    const electro = card('Electrodominance', 'player'), giant = card('Hill Giant', 'ai'), bears = card('Grizzly Bears', 'player'), angel = card('Serra Angel', 'player');
    const s = human(board('player', { playerHand: [electro, bears, angel], playerManaPool: pool({ R: 2, C: 3 }), aiBattlefield: [giant] }), 'player');
    const done = drain(act(s, 'player', { type: 'CAST_SPELL', cardId: electro.instanceId, targetCardId: giant.instanceId, xValue: 3 }));
    expect(done.aiGraveyard.map(c => c.instanceId)).toContain(giant.instanceId);
    expect(done.pendingResolutionCast).toMatchObject({ controller: 'player', cardIds: [bears.instanceId] });
  });
});

describe('Brainsurge (EDHREC cluster 266)', () => {
  it.each(ENGINE)('%s: draws four and puts two back on top', who => {
    const surge = card('Brainsurge', who), lib = ['Forest', 'Forest', 'Shivan Dragon', 'Mulldrifter', 'Island', 'Island'].map(n => card(n, who));
    const s = board(who, { [who + 'Hand']: [surge], [who + 'Library']: lib, [who + 'ManaPool']: pool({ U: 1, C: 2 }) });
    const done = drain(act(s, who, { type: 'CAST_SPELL', cardId: surge.instanceId }));
    expect(done[who + 'Hand']).toHaveLength(2);
    expect(done[who + 'Library']).toHaveLength(4);
    expect(done.logHistory.some(l => /"Brainsurge" resolves: draw 4, put 2 back\./.test(l))).toBe(true);
  });

  it('a human gets the Brainstorm put-back with four drawn', () => {
    const surge = card('Brainsurge', 'player');
    const s = human(board('player', { playerHand: [surge], playerManaPool: pool({ U: 1, C: 2 }) }), 'player');
    const cast = act(s, 'player', { type: 'CAST_SPELL', cardId: surge.instanceId });
    const r = resolveScriptedItem(cast, cast.stack.at(-1));
    expect(r.requests?.[0]).toMatchObject({ type: 'brainstorm', draw: 4 });
  });
});

describe('Giver of Runes (EDHREC cluster 266)', () => {
  it.each(ENGINE)('%s: another creature gains protection from colorless against an artifact board', who => {
    const foe = foeOf(who), giver = card('Giver of Runes', who), bears = card('Grizzly Bears', who), memnite = card('Memnite', foe);
    const s = board(who, { [who + 'Battlefield']: [giver, bears], [foe + 'Battlefield']: [memnite] });
    const ability = compileAbilities(giver)[0];
    const done = drain(act(s, who, { type: 'ACTIVATE_ABILITY', cardId: giver.instanceId, abilityId: ability.id, targetCardId: bears.instanceId }));
    const protectedBears = live(done, bears.instanceId);
    expect(protectionFrom(protectedBears, computeStatics(done))).toContain('colorless');
    expect(hasProtectionFromSource(protectedBears, memnite, computeStatics(done))).toBe(true);
    // It cannot aim at itself.
    const self = act(s, who, { type: 'ACTIVATE_ABILITY', cardId: giver.instanceId, abilityId: ability.id, targetCardId: giver.instanceId });
    expect(live(self, giver.instanceId).tapped).toBeFalsy();
  });

  it('a human is offered colorless beside the five colors', () => {
    const giver = card('Giver of Runes', 'player'), bears = card('Grizzly Bears', 'player');
    const s = human(board('player', { playerBattlefield: [giver, bears] }), 'player');
    const ability = compileAbilities(giver)[0];
    const activated = act(s, 'player', { type: 'ACTIVATE_ABILITY', cardId: giver.instanceId, abilityId: ability.id, targetCardId: bears.instanceId });
    const r = resolveScriptedItem(activated, activated.stack.at(-1));
    expect(r.requests?.[0]?.labels?.slice().sort()).toEqual(['Black', 'Blue', 'Colorless', 'Green', 'Red', 'White']);
  });
});

describe("Mishra's Bauble (EDHREC cluster 266)", () => {
  it.each(ENGINE)('%s: looks at a player\'s top card without naming it and draws at the next upkeep', who => {
    const foe = foeOf(who), bauble = card("Mishra's Bauble", who), top = card('Shivan Dragon', foe);
    const s = board(who, { [who + 'Battlefield']: [bauble], [foe + 'Library']: [top, card('Island', foe)] });
    const ability = compileAbilities(bauble)[0];
    const done = drain(act(s, who, { type: 'ACTIVATE_ABILITY', cardId: bauble.instanceId, abilityId: ability.id, targetCardId: foe }));
    expect(done[who + 'Graveyard'].map(c => c.name)).toContain("Mishra's Bauble");
    expect(done.logHistory.some(l => /looks at the top card of/.test(l))).toBe(true);
    expect(done.logHistory.some(l => /Shivan Dragon/.test(l))).toBe(false);
    expect(done.delayedDraws).toMatchObject([{ controller: who, amount: 1, sourceName: "Mishra's Bauble" }]);
  });

  it('a human sees the card in a view-only choice, then the ability finishes', () => {
    const bauble = card("Mishra's Bauble", 'player'), top = card('Shivan Dragon', 'ai');
    const s = human(board('player', { playerBattlefield: [bauble], aiLibrary: [top] }), 'player');
    const ability = compileAbilities(bauble)[0];
    const asked = drain(act(s, 'player', { type: 'ACTIVATE_ABILITY', cardId: bauble.instanceId, abilityId: ability.id, targetCardId: 'ai' }));
    expect(asked.pendingResolutionChoice).toMatchObject({ resumeKey: 'peekTop', kind: 'cards', min: 0, max: 0, audience: 'player' });
    expect(asked.pendingResolutionChoice.cards.map(c => c.name)).toEqual(['Shivan Dragon']);
    const done = resumeRequest(asked, asked.pendingResolutionChoice, []).state;
    expect(done.stack).toHaveLength(0);
    expect(done.aiLibrary.map(c => c.name)).toEqual(['Shivan Dragon']);
  });
});

describe('Thassa, Deep-Dwelling (EDHREC cluster 266)', () => {
  it.each(ENGINE)('%s: the end step blinks the Mulldrifter, never Thassa or a creature with nothing to repeat', who => {
    const thassa = card('Thassa, Deep-Dwelling', who), drifter = card('Mulldrifter', who), bears = card('Grizzly Bears', who);
    const s = board(who, { currentPhase: 'end', [who + 'Battlefield']: [thassa, bears, drifter], [who + 'Hand']: [] });
    const fired = emitEvent(s, { type: 'endStep', controller: who }, {}).state;
    expect(fired.stack.some(i => i.card?.originalCard?.instanceId === thassa.instanceId)).toBe(true);
    const done = drain(fired);
    expect(live(done, drifter.instanceId).enteredAt).not.toBe(drifter.enteredAt);
    expect(done[who + 'Hand']).toHaveLength(2);
    expect(live(done, bears.instanceId).enteredAt).toBe(bears.enteredAt);
    const lone = drain(emitEvent(board(who, { currentPhase: 'end', [who + 'Battlefield']: [thassa, bears] }), { type: 'endStep', controller: who }, {}).state);
    expect(live(lone, bears.instanceId).enteredAt).toBe(bears.enteredAt);
  });
});
