// 0.7.9 X2 — a choice the engine cannot OFFER is visible, not silent.
//
// Reported live: "Serra's Emissary did ETB with no option to pick what card
// type I and my creatures gain protection from (I would have picked
// Creatures)." It is a genuine CR 614.12 as-enters choice; `asEntersChoice`
// serves three domains (creature type, colour, named mode) and "choose a card
// type" is none of them, so the whole choice block is skipped and the card
// enters in silence.
//
// THIS FILE PINS THE REFUSAL, NOT A FIX, and the second describe block is why.
// Serra's payoff is "protection from the chosen card type", and protection is
// implemented for COLOURS only. Offering the prompt without the payoff would
// be a modal that changes nothing — and would score a coverage point, because
// the report marks an as-enters clause served on `asEntersChoice() != null`
// alone. The honest move is to claim nothing and say so.
//
// If protection-by-card-type is ever built, the tests below invert: delete the
// second block's assertions and this file becomes the fix's regression guard.

import { describe, it, expect } from 'vitest';
import { enterBattlefield } from '../mutations';
import { asEntersChoice } from '../asEnters';
import { protectionFrom } from '../targeting';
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
  // All three corpus cards whose domain falls outside the supported set.
  [
    ['serra\'s emissary', 'a card type'],
    ['phyrexian revoker', 'a nonland card name'],
    ['sewer nemesis', 'a player']
  ].forEach(([key, domain]) => {
    it(`names the unserved choice on entry — ${key} (${domain})`, () => {
      const card = mk(key, 'x_' + key.replace(/\W/g, ''));
      expect(asEntersChoice(card)).toBeNull();
      const s = enterBattlefield(state(), card, 'player', {});
      expect(s.logHistory.join('\n')).toMatch(/asks you to choose as it enters/);
      // It must NOT invent an answer, and must NOT open a prompt it cannot
      // populate — a half-offered choice is the thing being avoided.
      expect(s.pendingAsEntersChoice).toBeFalsy();
    });
  });

  it('stays quiet for the choices it DOES serve', () => {
    // Cavern of Souls (creature type) and Outpost Siege (mode) both get a real
    // prompt; neither should pick up the refusal line.
    ['cavern of souls', 'outpost siege'].forEach(key => {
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

describe('X2 — why this is a refusal and not a prompt', () => {
  // These assertions exist to stop someone shipping the choice on its own.
  // Every one of them must be made FALSE by a real implementation; until then
  // they are the argument, written down and executable.
  const serra = mk('serra\'s emissary', 'se');

  it('protection is implemented for COLOURS only, so a chosen type reads as nothing', () => {
    expect(protectionFrom(serra)).toEqual([]);
    expect(protectionFrom({ ...serra, chosenCardType: 'creature' })).toEqual([]);
  });

  it('and the printed branch cannot even be reached for this card', () => {
    // `protectionFrom`'s printed arm is gated on hasKeyword(card,'protection'),
    // and rules.js returns false the moment a card has a `keywords` array
    // lacking the word — Scryfall gives Serra's Emissary ["Flying"]. The gate
    // is deliberate (0.6.3 H4, so a GRANTER does not read as a HAVER); Serra
    // is both, which is why it misfires here.
    expect(serra.keywords).toContain('Flying');
    expect(hasKeyword(serra, 'protection')).toBe(false);
  });
});
