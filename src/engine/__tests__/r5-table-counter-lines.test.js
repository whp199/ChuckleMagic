// What the log says of counters: the name of the card and never its number in
// the engine, with a real singular and plural.
import { describe, it, expect } from 'vitest';
import { applyMutations } from '../mutations';
import { applyAiAction } from '../aiExecutor';
import { card, table } from './play-table.fixture';

const said = (before, after) => after.logHistory.slice(before.logHistory.length);

describe('counters in the log', () => {
  const put = (s, type, amount, cardId = s.aiBattlefield[0].instanceId) => said(s, applyMutations(s, [{ type, cardId, counterType: 'slumber', amount }], 'ai', {}));
  it('names the card, with a real singular and plural', () => {
    const s = table({ ai: { bf: [card('Grizzly Bears', 'ai', { counters: { slumber: 5 } })] } });
    expect(put(s, 'ADD_COUNTER', 1)).toEqual(['Placed 1 slumber counter on "Grizzly Bears".']);
    expect(put(s, 'ADD_COUNTER', 2)).toEqual(['Placed 2 slumber counters on "Grizzly Bears".']);
    expect(put(s, 'REMOVE_COUNTER', 1)).toEqual(['Removed 1 slumber counter from "Grizzly Bears".']);
    expect(put(s, 'REMOVE_COUNTER', 'all')).toEqual(['Removed all slumber counters from "Grizzly Bears".']);
  });
  // CR 406.3: a card exiled face down is not known to the table.
  it('does not name a card that lies face down', () => {
    const s = table({ ai: { ex: [card('Shock', 'ai', { faceDown: true })] } }), id = s.aiExile[0].instanceId;
    expect(put(s, 'ADD_COUNTER', 1, id)).toEqual(['Placed 1 slumber counter on a face-down card.']);
    expect(put({ ...s, aiExile: [{ ...s.aiExile[0], counters: { slumber: 1 } }] }, 'REMOVE_COUNTER', 1, id)).toEqual(['Removed 1 slumber counter from a face-down card.']);
  });
  it('and a creature turned face down by the name everybody sees', () => {
    const s = table({ ai: { bf: [card('Grizzly Bears', 'ai', { name: 'Face-down creature', faceDown: true, faceDownFront: { name: 'Grizzly Bears' } })] } });
    expect(put(s, 'ADD_COUNTER', 1)).toEqual(['Placed 1 slumber counter on "Face-down creature".']);
  });
  it('a card that is not where a computer seat wants it from has no number either', () => {
    const s = table(), after = applyAiAction(s, { type: 'MOVE_ZONE', cardId: 'ai_my2j9ahz31_2rd0pt', from: 'graveyard', to: 'exile' }, { tokensData: {} }).state;
    expect(said(s, after)).toEqual(['AI moves a card from GRAVEYARD to EXILE.']);
  });
});
