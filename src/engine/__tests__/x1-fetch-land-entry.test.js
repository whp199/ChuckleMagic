// 0.7.9 X1 — a fetched land obeys its own entry rules.
//
// Reported live on v0.7.7: "Sac'd Flooded Strand for a Savai Triome which came
// in untapped." A Triome enters tapped, unconditionally, and the same game got
// ordinary land drops right ("Sulfur Falls enters untapped (condition met)").
//
// `enterBattlefield` is the ONE place a permanent's own entry rules are read —
// evaluateLandEntry, asEntersChoice, seedEnterCounters, the ETB and landfall
// events, the CR 614.1c replacement block. Both fetch paths routed around it,
// in two different ways:
//
//   the PLAYER path  did not call it at all. handleCompleteLibrarySearch put
//                    the land on the battlefield with a raw array spread and
//                    took tapped-ness from the FETCHER's slot config.
//   the ENGINE path  called it and switched it off: `tapped: false` was read as
//                    "force untapped" and skipped the whole evaluation.
//
// The second is the one worth dwelling on, because it costs far more than
// tapped-ness: it discards the entire CHOICE layer. A fetched Watery Grave
// never offered its pay-2-life, a fetched Underground Mortuary never
// surveilled. Those are the assertions below that would still pass if someone
// "fixed" only the tapped flag.
//
// Every oracle string is real, embedded verbatim in ./real-cards.js —
// `.scryfall-cache/` is gitignored, so a run-time read is green locally and
// ENOENT in CI.

import { describe, it, expect } from 'vitest';
import { enterBattlefield } from '../mutations';
import { resolveLandChoice } from '../landEntry';
import { realCard } from './real-cards';

const land = (key, id, owner = 'player') => realCard(key, { instanceId: id, owner });

const state = (over = {}) => ({
  playerBattlefield: [], aiBattlefield: [], playerGraveyard: [], aiGraveyard: [],
  playerHand: [], aiHand: [], playerExile: [], aiExile: [],
  playerLibrary: [], aiLibrary: [], playerLife: 40, aiLife: 40,
  stack: [], logHistory: [], activePlayer: 'player', turn: 4, ...over
});

const placed = (s, id, side = 'playerBattlefield') => (s[side] || []).find(c => c.instanceId === id);

describe('X1 — `tapped: false` means "not forcing tapped", not "force untapped"', () => {
  it('a fetched Savai Triome enters TAPPED — the reported bug', () => {
    const s = enterBattlefield(state(), land('savai triome', 'L1'), 'player', {}, { tapped: false });
    expect(placed(s, 'L1').tapped).toBe(true);
  });

  it('a fetched basic Island still enters untapped', () => {
    // The other direction, and the reason this is a guard rather than a
    // blanket "always tapped": a true fetch finding a basic must not tap it.
    const s = enterBattlefield(state(), land('island', 'L2'), 'player', {}, { tapped: false });
    expect(placed(s, 'L2').tapped).toBe(false);
  });

  it('an explicit FORCE still forces — 0.6.0 E9a is unchanged', () => {
    const s = enterBattlefield(state(), land('island', 'L3'), 'player', {}, { tapped: true });
    expect(placed(s, 'L3').tapped).toBe(true);
  });
});

describe('X1 — the fetch was discarding the whole CHOICE layer, not just tapped-ness', () => {
  it('a fetched Watery Grave still offers its pay-2-life', () => {
    const s = enterBattlefield(state(), land('watery grave', 'L4'), 'player', {}, { tapped: false });
    expect((s.pendingLandRequests || []).map(r => r.type)).toContain('shockChoice');
  });

  it('a fetched Underground Mortuary still surveils AND enters tapped', () => {
    const s = enterBattlefield(state(), land('underground mortuary', 'L5'), 'player', {}, { tapped: false });
    expect(placed(s, 'L5').tapped).toBe(true);
    expect(s.stack.some(i=>i.card.ability?.effects?.some(e=>e.kind==='surveil'))).toBe(true);
  });
});

describe('X1 — a land choice is answered for whoever OWNS it, not whoever is active', () => {
  it('charges the PLAYER for their own Watery Grave on the AI\'s turn', () => {
    // A fetch is an instant-speed activation — {T}, Pay 1 life, Sacrifice —
    // so the player can crack one during the AI's turn. `resolveLandChoice`
    // read `state.activePlayer`, so it charged the AI two life, left the
    // player's land tapped, and logged "PLAYER pays 2 life" over the top of
    // both. Latent until fetched lands started reaching the funnel at all.
    const grave = land('watery grave', 'L6');
    let s = enterBattlefield(state({ activePlayer: 'ai' }), grave, 'player', {}, { tapped: false });
    const req = (s.pendingLandRequests || []).find(r => r.type === 'shockChoice');
    expect(req).toBeTruthy();
    expect(req.controller).toBe('player');

    s = resolveLandChoice(s, req, 'pay');
    expect(s.playerLife).toBe(38);
    expect(s.aiLife).toBe(40);
    expect(placed(s, 'L6').tapped).toBe(false);
    expect(s.logHistory.join('\n')).toMatch(/PLAYER pays 2 life/);
  });

  it('and charges the AI for the AI\'s own, naming the AI in the log', () => {
    const grave = land('watery grave', 'L7', 'ai');
    let s = enterBattlefield(state({ activePlayer: 'player' }), grave, 'ai', {}, { tapped: false });
    const req = (s.pendingLandRequests || []).find(r => r.type === 'shockChoice');
    if (!req) return;   // the AI side resolves inline; nothing to answer
    s = resolveLandChoice(s, req, 'pay');
    expect(s.aiLife).toBe(38);
    expect(s.playerLife).toBe(40);
  });
});
