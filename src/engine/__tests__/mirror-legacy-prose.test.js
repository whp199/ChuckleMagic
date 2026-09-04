// The (player, ai) log translation, and the prose it kept getting wrong.
//
// TRIAGE PASS, 0.9.2 — reported by the wave-3 adversarial review of `5bb24cc`
// (P3), where it was recorded as pre-existing and left alone; and paid for
// once already by step 4B, whose fix round 1 had to route ONE rung's log line
// around it (`theSeat`, engine/resolution.js) after the wrong seat was named
// in `davros-villainous-ai-facing`.
//
// WHY IT IS A TWO-SEAT DEFECT, not a prompt-only cosmetic. `swapLogLine` is
// documented as "text only; never written back to the state", and that is
// true of `promptViewOf`. It is NOT true of the other caller: `chairUpdate`
// (services/tableSeats.js) runs an update on a seat's VIEW, relabels every
// line the view appended, and writes the result INTO `logHistory`. Two seats
// reach that path in the shipped "let an AI play my seat" mode, where every
// write for the human's chair goes through `chairUpdate(prev, 'player',
// 'ai', …)`. A mistranslated line is then what the game log says.
//
// THE MECHANISM. The legacy branch swapped the LABELS first and the PROSE
// second, so each pass fed the other:
//
//   'the AI …'     → 'the PLAYER …' (label pass) → matched by the prose pass'
//                    case-insensitive `the player` → back to 'the AI …'.
//                    A NO-OP: the line kept naming the seat it named in the
//                    view, which is the other seat in the real state.
//   'the PLAYER …' → 'the AI …' (label pass) → matched by the prose pass'
//                    `the AI` → 'the player …'. Swapped TWICE, and inverted.
//
// The non-legacy branch has always taken the prose OUT first (`@@P@@`). The
// legacy branch now does the same, which restores the property the mirror is
// defined by: it is its own inverse.

import { describe, it, expect } from 'vitest';
import { swapLogLine, mirrorLogLine } from '../mirror';
import { chairUpdate } from '../../services/tableSeats';
import { twoSeatState } from './seats-statics.fixture';

describe('swapLogLine — the (player, ai) prose survives exactly one swap', () => {
  it.each([
    ['the AI attacks', 'the player attacks'],
    ['the player draws a card.', 'the AI draws a card.'],
    ['the AI attacks the player', 'the player attacks the AI'],
    ["look at the AI's hand and choose 1 card(s)", "look at the player's hand and choose 1 card(s)"],
    // The label pass still runs, and still runs on the line the prose pass
    // has been taken out of.
    ['PLAYER casts "Bolt". AI passes priority.', 'AI casts "Bolt". PLAYER passes priority.'],
    ['the AI faces the villainous choice and takes "x".', 'the player faces the villainous choice and takes "x".'],
    // The 4B case, from the other side: a line that carried the bare label
    // inside the prose form used to be swapped twice and arrive inverted.
    ['the PLAYER faces the villainous choice', 'the AI faces the villainous choice']
  ])('%s → %s', (line, expected) => {
    expect(swapLogLine(line, 'player', 'ai')).toBe(expected);
    expect(mirrorLogLine(line)).toBe(expected);
  });

  it('is its own inverse, which "the AI …" was not', () => {
    for (const line of [
      'the AI attacks the player',
      'the player attacks the AI',
      'the AI draws a card.',
      'PLAYER discards 1 card(s): "Grizzly Bears". AI passes priority.'
    ]) {
      expect(mirrorLogLine(mirrorLogLine(line))).toBe(line);
    }
  });

  it('leaves every OTHER pair exactly as it was — the prose belongs to (player, ai) alone', () => {
    expect(swapLogLine('the AI draws. AI draws.', 'ai2', 'ai')).toBe('the AI draws. AI2 draws.');
    expect(swapLogLine('the player draws. the AI draws.', 'player', 'ai2')).toBe('the player draws. the AI draws.');
    expect(swapLogLine('AI2 attacks AI3. AI passes.', 'ai', 'ai3')).toBe('AI2 attacks AI. AI3 passes.');
  });
});

describe('applied state — a line written on the human chair’s view names the human chair', () => {
  // The shape the shipped "let an AI play my seat" mode runs every write in:
  // the machinery thinks as `ai` for the seat `player`, and `chairUpdate`
  // relabels what it wrote on the way back into the real state.
  const twoSeatAiInChair = () => twoSeatState({
    seats: { player: { kind: 'ai', personaId: 'nissa' }, ai: { kind: 'ai', personaId: 'jace' } },
    logHistory: ['PLAYER casts "Bolt".']
  });

  it('two seats: the prose form is translated, not returned unchanged', () => {
    const after = chairUpdate(twoSeatAiInChair(), 'player', 'ai', view => ({
      ...view,
      // What the rung writes on the view, where the acting seat IS `ai`.
      logHistory: [...view.logHistory, 'the AI faces the villainous choice and takes "that player discards a card".']
    }));
    expect(after.logHistory).toEqual([
      'PLAYER casts "Bolt".',
      // …and in the real state that seat is the human's chair.
      'the player faces the villainous choice and takes "that player discards a card".'
    ]);
  });

  it('two seats: a bare label written on the view is unaffected by the change', () => {
    const after = chairUpdate(twoSeatAiInChair(), 'player', 'ai', view => ({
      ...view,
      logHistory: [...view.logHistory, 'AI sacrifices "PLAYER Beast 1".']
    }));
    expect(after.logHistory[1]).toBe('PLAYER sacrifices "AI Beast 1".');
  });

  it('the identity chair is untouched, so a normal two-player game cannot see any of this', () => {
    const state = twoSeatState({ logHistory: ['the AI attacks the player'] });
    const after = chairUpdate(state, 'ai', 'ai', view => ({
      ...view, logHistory: [...view.logHistory, 'the AI attacks the player']
    }));
    expect(after.logHistory).toEqual(['the AI attacks the player', 'the AI attacks the player']);
  });
});
