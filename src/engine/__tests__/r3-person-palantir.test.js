// Palantír of Orthanc: "… and scry 2. Then target opponent may have you draw a
// card. If that player doesn't, you mill X cards … and that player loses life
// equal to the total mana value of those cards." A person scries first (CR
// 608.2c), so the life is counted from the cards that are milled after it.
import { describe, it, expect } from 'vitest';
import { card, table, fires, resolve, names } from './r3-person.fixture';
import { answerResolutionChoice } from '../resolutionChoices';
import { applyMutations } from '../mutations';

const NAME = 'Palantír of Orthanc', ctx = { tokensData: {} };
const scry = () => {
  const s = table({ player: { bf: [card(NAME)], lib: ['Craw Wurm', 'Shock', 'Forest'] } }, { currentPhase: 'end' });
  const fired = fires(s, NAME, { type: 'endStep', subject: null });
  return resolve({ ...fired, item: { ...fired.item, chosenSeat: 'ai' } }, { skipTargeting: true }).state;
};

describe('Palantír of Orthanc for a person', () => {
  it('asks for the scry before anything is milled or lost', () => {
    const s = scry();
    expect(s.pendingResolutionChoice.cards.map(c => c.name)).toEqual(['Craw Wurm', 'Shock']);
    expect(s.aiLife).toBe(40);
    expect(s.playerGraveyard).toHaveLength(0);
  });
  it('counts the card that is milled after the Craw Wurm went to the bottom', () => {
    const s = scry(), done = answerResolutionChoice(s, [s.playerLibrary[0].instanceId], ctx);
    expect(names(done.playerGraveyard)).toEqual(['Shock']);
    expect(done.aiLife).toBe(39);
  });
  it('counts the Craw Wurm when it stays on top', () => {
    const s = answerResolutionChoice(scry(), [], ctx), done = answerResolutionChoice(s, s.pendingResolutionChoice.cards.map(c => c.instanceId), ctx);
    expect(names(done.playerGraveyard)).toEqual(['Craw Wurm']);
    expect(done.aiLife).toBe(34);
  });
  it('a mill that names nobody costs nobody life', () => {
    const s = table({ player: { lib: ['Craw Wurm', 'Shock'] } });
    expect(applyMutations(s, [{ type: 'MILL', controller: 'player', amount: 2 }], 'player', ctx).aiLife).toBe(40);
    expect(applyMutations(s, [{ type: 'MILL', controller: 'player', amount: 2, manaValueLost: { seat: 'ai' } }], 'player', ctx).aiLife).toBe(33);
  });
});
