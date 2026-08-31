// 0.7.10 Y4 — the enactor can hand a choice back.
//
// This is the structural ceiling the 0.7.9 X5 note named and could not fix:
//
//   "…the prompt is a single PRE-resolution snapshot whose graveyard listing
//    predates the mill, the opponent's library is not in it at all, and there
//    is no verb for handing a choice back to the human. So the model obeyed
//    'emit the part you CAN' and narrated the rest."
//
// Breach the Multiverse is the card that proved it. Both mills landed for
// real; "a creature or planeswalker from each graveyard is returned to the
// battlefield under Player's control" was prose over an unchanged board, with
// a milled Valgavoth and four milled AI creatures sitting there legal.
//
// THE SNAPSHOT PROBLEM IS WHY THE LIVENESS CHECK LIVES IN THE APPLIER. The
// validator runs once, before anything resolves, so a request that reads a
// graveyard the same resolution is about to fill cannot be pool-checked there.
// The last describe block is that ordering, executed.

import { describe, it, expect } from 'vitest';
import { applyMutations } from '../mutations';
import { poolFor, pickActionMutations, rankForAi, zoneAllowsAction } from '../cardPick';
import { realCard } from './real-cards';

const card = (key, id, owner = 'player') => realCard(key, { instanceId: id, owner });

const state = (over = {}) => ({
  playerBattlefield: [], aiBattlefield: [], playerGraveyard: [], aiGraveyard: [],
  playerHand: [], aiHand: [], playerExile: [], aiExile: [],
  playerLibrary: [], aiLibrary: [], playerLife: 40, aiLife: 40,
  stack: [], logHistory: [], activePlayer: 'player', turn: 7, ...over
});

describe('Y4 — the player is ASKED instead of being told', () => {
  it('opens a picker over the opponent\'s graveyard — the Breach shape', () => {
    const s = applyMutations(
      state({ aiGraveyard: [card('archon of cruelty', 'archon', 'ai'), card('sol ring', 'ring', 'ai')] }),
      [{
        type: 'REQUEST_CHOICE', controller: 'player', zone: 'aiGraveyard',
        action: 'returnToBattlefield', count: 1, min: 1, filterTypes: ['creature'],
        sourceName: 'Breach the Multiverse', prompt: 'Choose a creature card to return'
      }], 'player', {});
    const req = s.pendingCardPick;
    expect(req, 'the engine must ASK, not narrate').toBeTruthy();
    expect(req.zone).toBe('aiGraveyard');
    expect(req.action).toBe('returnToBattlefield');
    expect(req.sourceCardName).toBe('Breach the Multiverse');
    expect(req.label).toBe('Choose a creature card to return');
    // The type filter is a real restriction: a Sol Ring is not a candidate.
    expect(poolFor(s, req).map(c => c.name)).toEqual(['Archon of Cruelty']);
  });

  it('does NOT open a picker over an empty pool', () => {
    // An unanswerable request is worse than no request: `pendingCardPick`
    // holds the step funnel, so it would stop the turn.
    const s = applyMutations(state(),
      [{ type: 'REQUEST_CHOICE', controller: 'player', zone: 'playerGraveyard', action: 'returnToBattlefield', sourceName: 'Zombify' }],
      'player', {});
    expect(s.pendingCardPick).toBeFalsy();
    expect(s.logHistory.join('\n')).toMatch(/no legal card to choose/);
  });

  it('captions the picker correctly when the model supplies no prompt', () => {
    // CostChoiceModal's own fallback reads "choose N card(s) from the AI's
    // hand" — right for the request it was written for, a lie over the
    // graveyard where enactor requests mostly point. The applier must never
    // leave the label null.
    const s = applyMutations(
      state({ aiGraveyard: [card('archon of cruelty', 'archon', 'ai')] }),
      [{ type: 'REQUEST_CHOICE', controller: 'player', zone: 'aiGraveyard', action: 'returnToBattlefield', count: 1 }],
      'player', {});
    expect(s.pendingCardPick.label).toBe("choose 1 card in the opponent's graveyard to be returned to the battlefield");
  });

  it('a request arriving while one is OPEN chains, and the link remounts the modal', () => {
    // Two contracts in one: an unanswered pick is never clobbered even
    // across separate resolutions (the review's F2, which also holds within
    // one batch — pinned below), and the chained link carries a DISTINCT
    // pickId so the modal remounts per question (0.6.0 E8c-2: a reused id
    // means the second choice answers the first question's selection state).
    const base = state({
      playerGraveyard: [card('grizzly bears', 'b1')],
      aiGraveyard: [card('archon of cruelty', 'a1', 'ai')]
    });
    const one = applyMutations(base, [{ type: 'REQUEST_CHOICE', controller: 'player', zone: 'playerGraveyard', action: 'toHand' }], 'player', {});
    const two = applyMutations(one, [{ type: 'REQUEST_CHOICE', controller: 'player', zone: 'aiGraveyard', action: 'returnToBattlefield' }], 'player', {});
    expect(two.pendingCardPick.pickId).toBe(one.pendingCardPick.pickId);   // the open question is untouched
    expect(two.pendingCardPick.then.zone).toBe('aiGraveyard');             // the new one waits behind it
    expect(two.pendingCardPick.then.pickId).not.toBe(two.pendingCardPick.pickId);
  });
});

describe('Y4 — the AI answers its own side without a modal', () => {
  it('takes the best card and actually moves it', () => {
    const s = applyMutations(
      state({ aiGraveyard: [card('grizzly bears', 'bear', 'ai'), card('archon of cruelty', 'archon', 'ai')] }),
      [{ type: 'REQUEST_CHOICE', controller: 'ai', zone: 'aiGraveyard', action: 'returnToBattlefield', count: 1, filterTypes: ['creature'], sourceName: 'Zombify' }],
      'ai', {});
    expect(s.pendingCardPick).toBeFalsy();
    expect(s.aiBattlefield.map(c => c.name)).toEqual(['Archon of Cruelty']);
    expect(s.aiGraveyard.map(c => c.name)).toEqual(['Grizzly Bears']);
    expect(s.logHistory.join('\n')).toMatch(/AI chooses "Archon of Cruelty"/);
  });

  it('ranks by mana value — the reanimate entry\'s rule, stated once', () => {
    // Archon 8, Bears 2, Sol Ring 1 — mana value, not "how good it feels".
    const pool = [card('grizzly bears', 'b'), card('sol ring', 'r'), card('archon of cruelty', 'a')];
    expect(rankForAi(pool).map(c => c.name)).toEqual(['Archon of Cruelty', 'Grizzly Bears', 'Sol Ring']);
  });

  it('a taken card keeps its OWNER — architecture rule 8', () => {
    let s = applyMutations(
      state({ playerGraveyard: [card('archon of cruelty', 'archon', 'player')] }),
      [{ type: 'REQUEST_CHOICE', controller: 'ai', zone: 'playerGraveyard', action: 'returnToBattlefield', filterTypes: ['creature'] }],
      'ai', {});
    const taken = s.aiBattlefield.find(c => c.instanceId === 'archon');
    expect(taken).toBeTruthy();
    expect(taken.owner).toBe('player');
    // It goes home when it dies, not into the thief's pile.
    s = applyMutations(s, [{ type: 'MOVE_CARD', cardId: 'archon', to: 'graveyard', controller: 'ai' }], 'ai', {});
    expect(s.playerGraveyard.map(c => c.instanceId)).toContain('archon');
  });
});

describe('Y4 — one definition of what an action DOES', () => {
  // The point of engine/cardPick: Tabletop's completion handler and the AI
  // branch above build their mutations from the same function, so the two
  // answers cannot drift the way freshOnEntry and cleanBattlefield did.
  it('returnToBattlefield gives control to the chooser', () => {
    expect(pickActionMutations('returnToBattlefield', [{ instanceId: 'x' }], { controller: 'ai' }))
      .toEqual([{ type: 'MOVE_CARD', cardId: 'x', to: 'battlefield', controller: 'ai' }]);
  });

  it('an unserved action emits nothing rather than guessing — rule 9', () => {
    expect(pickActionMutations('mindControl', [{ instanceId: 'x' }], {})).toEqual([]);
  });

  it('refuses an action a zone cannot serve', () => {
    // "Destroy" a card sitting in a graveyard is not a thing the rules do, and
    // accepting it would launder graveyard hate through the wrong verb.
    expect(zoneAllowsAction('playerBattlefield', 'destroy')).toBe(true);
    expect(zoneAllowsAction('playerGraveyard', 'destroy')).toBe(false);
    expect(zoneAllowsAction('aiGraveyard', 'returnToBattlefield')).toBe(true);
    expect(zoneAllowsAction('playerLibrary', 'toHand')).toBe(false);
  });
});

describe('Y4 review — the resolving card is disposed of ONCE', () => {
  it('an AI-answered choice does not re-dispose the resolving spell', () => {
    // The pre-tag review's worst finding, confirmed by execution: the AI arm
    // re-enters applyMutations, whose disposal fallback cannot tell "nested"
    // from "outer" — the Breach shape produced THREE graveyard copies of the
    // sorcery sharing one instanceId. The 0.7.9 X6 comment at the fallback
    // predicted exactly this. Disposal belongs to the OUTER call alone, so
    // the nested apply gets resolvingCard: null.
    const breach = card('breach the multiverse', 'the_spell');
    const s = applyMutations(
      state({ aiGraveyard: [card('archon of cruelty', 'a1', 'ai'), card('cityscape leveler', 'a2', 'ai')] }),
      [
        { type: 'REQUEST_CHOICE', controller: 'ai', zone: 'aiGraveyard', action: 'returnToBattlefield', count: 1, filterTypes: ['creature'] },
        { type: 'REQUEST_CHOICE', controller: 'ai', zone: 'aiGraveyard', action: 'returnToBattlefield', count: 1, filterTypes: ['creature'] }
      ], 'ai', { resolvingCard: breach });
    const copies = s.playerGraveyard.filter(c => c.instanceId === 'the_spell');
    expect(copies).toHaveLength(1);
    // And both picks still happened — the fix must not eat the second one.
    expect(s.aiBattlefield.map(c => c.instanceId).sort()).toEqual(['a1', 'a2']);
  });
});

describe('Y4 review — two player-side requests CHAIN instead of clobbering', () => {
  it('the Breach batch keeps both picks, in order, with distinct pickIds', () => {
    // gemini.js itself instructs "for each player, choose…" as TWO mutations,
    // one per zone — so the clobber was reachable by following the release's
    // own prompt. Executed pre-tag: the playerGraveyard pick vanished with no
    // log, no decline, and no [Not applied] note.
    const s = applyMutations(
      state({
        playerGraveyard: [card('grizzly bears', 'p1')],
        aiGraveyard: [card('archon of cruelty', 'a1', 'ai')]
      }),
      [
        { type: 'REQUEST_CHOICE', controller: 'player', zone: 'playerGraveyard', action: 'returnToBattlefield', count: 1 },
        { type: 'REQUEST_CHOICE', controller: 'player', zone: 'aiGraveyard', action: 'returnToBattlefield', count: 1 }
      ], 'player', {});
    const first = s.pendingCardPick;
    expect(first.zone).toBe('playerGraveyard');
    expect(first.then, 'the second request rides the then-chain handleCompleteCardPick already services').toBeTruthy();
    expect(first.then.zone).toBe('aiGraveyard');
    expect(first.then.pickId).not.toBe(first.pickId);
  });

  it('a THIRD request walks to the tail rather than replacing the chain', () => {
    const s = applyMutations(
      state({
        playerGraveyard: [card('grizzly bears', 'p1')],
        aiGraveyard: [card('archon of cruelty', 'a1', 'ai')],
        playerHand: [card('sol ring', 'h1')]
      }),
      [
        { type: 'REQUEST_CHOICE', controller: 'player', zone: 'playerGraveyard', action: 'toHand' },
        { type: 'REQUEST_CHOICE', controller: 'player', zone: 'aiGraveyard', action: 'returnToBattlefield' },
        { type: 'REQUEST_CHOICE', controller: 'player', zone: 'playerHand', action: 'exileCards' }
      ], 'player', {});
    expect(s.pendingCardPick.zone).toBe('playerGraveyard');
    expect(s.pendingCardPick.then.zone).toBe('aiGraveyard');
    expect(s.pendingCardPick.then.then.zone).toBe('playerHand');
  });
});

describe('Y4 review — an omitted controller falls back to the RESOLUTION\'s', () => {
  it('an AI-cast Zombify with no controller stays the AI\'s choice', () => {
    // Confirmed pre-tag: the old default handed the PICKER to the human and
    // put the reanimated Archon under player control — wrong chooser AND
    // wrong controller, from one omitted property. Every sibling two-sided
    // applier already used `mut.controller || controller`.
    const s = applyMutations(
      state({ aiGraveyard: [card('archon of cruelty', 'a1', 'ai')] }),
      [{ type: 'REQUEST_CHOICE', zone: 'aiGraveyard', action: 'returnToBattlefield', filterTypes: ['creature'] }],
      'ai', {});
    expect(s.pendingCardPick, 'the AI must answer inline, not open the human\'s picker').toBeFalsy();
    expect(s.aiBattlefield.map(c => c.instanceId)).toEqual(['a1']);
  });
});

describe('Y4 review — a destructive pick on your OWN pile gives up the least', () => {
  it('the AI answering a forced destroy on its own board keeps its best', () => {
    // 0.6.0 E11b, verbatim: "on your OWN board a mandatory sacrifice must
    // give up the least, or Cancel would eat your best creature." rankForAi
    // was biggest-first unconditionally, and the review executed the result:
    // the AI fed its Archon to its own "each player sacrifices".
    const s = applyMutations(
      state({ aiBattlefield: [
        { ...card('archon of cruelty', 'best', 'ai'), tapped: false },
        { ...card('grizzly bears', 'worst', 'ai'), tapped: false }
      ] }),
      [{ type: 'REQUEST_CHOICE', controller: 'ai', zone: 'aiBattlefield', action: 'destroy', count: 1 }],
      'ai', {});
    expect(s.aiBattlefield.map(c => c.instanceId)).toEqual(['best']);
    expect(s.aiGraveyard.map(c => c.instanceId)).toEqual(['worst']);
  });

  it('but a destructive pick on the OPPONENT\'s pile still takes their best', () => {
    const s = applyMutations(
      state({ playerBattlefield: [
        { ...card('archon of cruelty', 'best', 'player'), tapped: false },
        { ...card('grizzly bears', 'worst', 'player'), tapped: false }
      ] }),
      [{ type: 'REQUEST_CHOICE', controller: 'ai', zone: 'playerBattlefield', action: 'destroy', count: 1 }],
      'ai', {});
    expect(s.playerBattlefield.map(c => c.instanceId)).toEqual(['worst']);
  });

  it('and a BENEFICIAL pick from its own graveyard still takes the best', () => {
    const s = applyMutations(
      state({ aiGraveyard: [card('archon of cruelty', 'best', 'ai'), card('grizzly bears', 'worst', 'ai')] }),
      [{ type: 'REQUEST_CHOICE', controller: 'ai', zone: 'aiGraveyard', action: 'returnToBattlefield', filterTypes: ['creature'] }],
      'ai', {});
    expect(s.aiBattlefield.map(c => c.instanceId)).toEqual(['best']);
  });
});

describe('Y4 — THE ORDERING: a choice reads the zone the same resolution filled', () => {
  it('Breach mills, THEN chooses from what the mill put there', () => {
    // This is the whole reason the empty-pool check is the applier's job and
    // not the validator's. At validation time both these creatures are still
    // in libraries; by the time the request applies they are in graveyards.
    const s = applyMutations(
      state({
        playerLibrary: [card('archon of cruelty', 'lib1'), card('grizzly bears', 'lib2'), card('sol ring', 'lib3')],
        aiLibrary: [card('cityscape leveler', 'lib4', 'ai'), card('sol ring', 'lib5', 'ai')]
      }),
      [
        { type: 'MILL', controller: 'player', amount: 3 },
        { type: 'MILL', controller: 'ai', amount: 2 },
        { type: 'REQUEST_CHOICE', controller: 'player', zone: 'aiGraveyard', action: 'returnToBattlefield', count: 1, filterTypes: ['creature'], sourceName: 'Breach the Multiverse' }
      ], 'player', {});
    expect(s.aiGraveyard.length).toBe(2);
    const req = s.pendingCardPick;
    expect(req, 'the mill must be visible to the choice that follows it').toBeTruthy();
    expect(poolFor(s, req).map(c => c.name)).toEqual(['Cityscape Leveler']);
  });
});
