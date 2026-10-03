// 0.7.9 X2 — a choice the engine cannot OFFER is visible, not silent.
//
// Reported live: "Serra's Emissary did ETB with no option to pick what card
// type I and my creatures gain protection from (I would have picked
// Creatures)." It is a genuine CR 614.12 as-enters choice; `asEntersChoice`
// served three domains (creature type, colour, named mode) and "choose a card
// type" was none of them, so the whole choice block was skipped and the card
// entered in silence.
//
// This file pinned the REFUSAL while protection was implemented for colours
// only: offering the prompt without the payoff would have been a modal that
// changed nothing. EDHREC cluster 271 built protection from a card type
// (engine/protectionTypes.js), so — as the pin asked — its second block is
// inverted and the file is the fix's regression guard: Serra's Emissary asks,
// and its answer protects its controller's creatures.

import { describe, it, expect } from 'vitest';
import { enterBattlefield } from '../mutations';
import { asEntersChoice } from '../asEnters';
import { protectionFrom } from '../targeting';
import { computeStatics } from '../statics';
import { hasKeyword } from '../../services/rules';
import { realCard } from './real-cards';

const mk = (key, id) => realCard(key, { instanceId: id });

const state = () => ({
  playerBattlefield: [], aiBattlefield: [], playerGraveyard: [], aiGraveyard: [],
  playerHand: [], aiHand: [], playerExile: [], aiExile: [],
  playerLibrary: [], aiLibrary: [], playerLife: 40, aiLife: 40,
  stack: [], logHistory: [], activePlayer: 'player', turn: 4
});

describe('X2 — the engine says when it cannot make an as-enters choice', () => {
  // EDHREC cluster 271 — Serra's Emissary's card type is served now: a real
  // prompt for the human, never the refusal line.
  it("asks Serra's Emissary's card type on entry", () => {
    const card = mk('serra\'s emissary', 'x_serrasemissary');
    expect(asEntersChoice(card)).toEqual({ kind: 'cardType', protects: true });
    const s = enterBattlefield(state(), card, 'player', {});
    expect(s.logHistory.join('\n')).not.toMatch(/asks you to choose as it enters/);
    expect(s.pendingAsEntersChoice).toBeTruthy();
  });

  it('stays quiet for the choices it DOES serve', () => {
    // Cavern of Souls (creature type) and Outpost Siege (mode) both get a real
    // prompt; neither should pick up the refusal line.
    ['cavern of souls', 'outpost siege', 'sewer nemesis', 'phyrexian revoker'].forEach(key => {
      const s = enterBattlefield(state(), mk(key, 'ok_' + key.replace(/\W/g, '')), 'player', {});
      expect(s.logHistory.join('\n')).not.toMatch(/asks you to choose as it enters/);
      expect(s.pendingAsEntersChoice).toBeTruthy();
    });
  });

  it('stays quiet for a card with no as-enters clause at all', () => {
    const s = enterBattlefield(state(), mk('grizzly bears', 'plain'), 'player', {});
    expect(s.logHistory.join('\n')).not.toMatch(/asks you to choose as it enters/);
  });
});

describe('X2 — the payoff the prompt was waiting for (EDHREC cluster 271)', () => {
  const serra = mk('serra\'s emissary', 'se');

  it('a chosen card type protects the creatures its controller controls', () => {
    // A GRANTER is not a HAVER by its printed text (0.6.3 H4): the protection
    // reaches Serra, and every other creature its controller controls,
    // through the statics layer once a type is chosen.
    expect(protectionFrom(serra)).toEqual([]);
    expect(hasKeyword(serra, 'protection')).toBe(false);
    const chosen = { ...serra, chosenType: 'Creature' };
    const bears = mk('grizzly bears', 'gb');
    const s = { ...state(), playerBattlefield: [chosen, bears] };
    const statics = computeStatics(s);
    expect(protectionFrom(chosen, statics)).toEqual(['card type:creature']);
    expect(protectionFrom(bears, statics)).toEqual(['card type:creature']);
    // With no answer yet, nothing is granted.
    expect(protectionFrom(bears, computeStatics({ ...s, playerBattlefield: [serra, bears] }))).toEqual([]);
  });
});
