// 0.9.2 — the component half of the Roaming Throne fix, pinned in the TEXT
// because `Tabletop.jsx` has no DOM runner. What each half DOES is pinned on
// applied state next door, in engine/__tests__/token-entry-funnel.
//
// Two things the handler had to learn, both of which a two-player game reaches:
//
//   1. A BATCH. `pendingAsEntersChoice` is a single slot and "create two
//      tokens that are copies of Roaming Throne" is two CR 614.12 questions.
//      The handler used to write `pendingAsEntersChoice: null` on every
//      answer, so the second question was dropped — the 0.6.0 E8c shape.
//   2. THE SEAT. The answer was written into a hardcoded `playerBattlefield`.
//      That is still the seat it lands on (the slot is the human chair's and
//      that chair is `player`), but the request now STATES it, so the write
//      and the request cannot disagree.

import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const SRC = readFileSync(fileURLToPath(new URL('../Tabletop.jsx', import.meta.url)), 'utf8');
const CODE = SRC.split('\n').filter(l => !/^\s*(\/\/|\*|\/\*)/.test(l)).join('\n');

describe('answering an as-enters choice promotes the rest of the batch', () => {
  it('closes the slot with `nextAsEntersChoice(req)`, never a bare null', () => {
    expect(CODE).toMatch(/import \{ nextAsEntersChoice \} from '\.\.\/engine\/asEnters'/);
    expect(CODE).toMatch(/pendingAsEntersChoice: nextAsEntersChoice\(req\)/);
    // The line that dropped the remainder is gone. (`pendingAsEntersChoice:
    // null` still appears legitimately nowhere else in this component; if a
    // future writer needs one, it must not be in this handler.)
    expect(CODE).not.toMatch(/pendingAsEntersChoice: null/);
  });

  it('remounts the modal per question, so the previous answer is not preselected', () => {
    // ModalChoiceModal keeps its selection in local state and the slot swaps
    // underneath it when the batch advances.
    expect(CODE).toContain('key={`${tableGenRef.current}:${gameState.pendingAsEntersChoice.cardId}`}');
  });

  it('writes the answer to the seat the request names, defaulting to the human chair', () => {
    expect(CODE).toMatch(/const fieldKey = zoneKey\(asSeat\(req\.controller, 'player'\), 'Battlefield'\)/);
    expect(CODE).toMatch(/\[fieldKey\]: \(prev\[fieldKey\] \|\| \[\]\)\.map/);
    // The old hardcoded write is gone from this handler.
    expect(CODE).not.toMatch(/playerBattlefield: \(prev\.playerBattlefield \|\| \[\]\)\.map\(c =>\s*c\.instanceId === req\.cardId/);
  });

  it('keeps the human’s own log wording untouched', () => {
    // The engine's automatic sibling reads `… — AI chooses.`; this is the one
    // the player's answer writes and it must stay as it was.
    expect(CODE).toMatch(/\[As enters\] "\$\{req\.cardName\}": \$\{answer \|\| req\.chosen\}\$\{changed \? '' : ' \(kept\)'\}\./);
  });
});
