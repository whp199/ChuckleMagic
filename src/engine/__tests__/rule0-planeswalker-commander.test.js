// 0.97.0 — a Rule 0 commander that is a planeswalker and not a creature.
// Brew Night can now hand over a deck led by Tasha, Unholy Archmage (an
// Arena-only planeswalker with no commander line); the home screen seats her
// because the list says so. This follows her into the match: the engine
// never checked a commander's type, and this pins that it still does not —
// she starts in the command zone as the commander, out of the library, is
// cast from there like any commander and enters with her printed loyalty.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { initializeGameFromSeats } from '../../services/gameEngine';
import { startPayload } from '../../services/podSetup';
import { extractCardProperties } from '../../services/scryfall';
import { buildCompleteCard, findCommanders } from '../../services/deckImport';
import { commanderEntries } from '../commandZone';
import { applyAiAction } from '../aiExecutor';
import { validateAiAction } from '../../services/aiValidation';
import { viewFor, fromView } from '../mirror';
import { resolveScriptedItem, resolveWithFallback } from '../resolution';

const RAW = JSON.parse(readFileSync(new URL('../../services/__tests__/fixtures/hangout-rule0.json', import.meta.url), 'utf8')).cards;
const TASHA = 'Tasha, Unholy Archmage';
const tasha = () => buildCompleteCard(TASHA, extractCardProperties(RAW.find(raw => raw.name === TASHA)));
const island = () => buildCompleteCard('Island', { name: 'Island', typeLine: 'Basic Land — Island', rulesText: '({T}: Add {U}.)' });
const deck = () => [tasha(), ...Array.from({ length: 99 }, island)];

const start = () => {
  // As the home screen hands it on: the declared commander, by name.
  const record = { deck: deck(), commanderName: TASHA, backgroundName: '' };
  const payload = startPayload({ sides: { player: record, ai: record }, life: { player: 40, ai: 40 }, opponentId: 'jace' });
  return initializeGameFromSeats({ pod: { seats: [
    { id: 'player', kind: 'human', deck: payload.playerDeck, commander: payload.playerCommander },
    { id: 'ai', kind: 'ai', deck: payload.aiDeck, commander: payload.aiCommander }
  ] } });
};
const resolveTop = (s) => {
  const item = s.stack.at(-1);
  const r = resolveScriptedItem(s, item);
  return r.handled ? r.state : resolveWithFallback(s, item);
};

describe('a planeswalker commander at a Rule 0 table', () => {
  it('is not one the rules let lead, so only a declaration seats her', () => {
    expect(findCommanders(deck())).toEqual([]);
    expect(findCommanders(deck(), [TASHA]).map(c => c.name)).toEqual([TASHA]);
  });

  it('starts in the command zone as the commander, and not in the library', () => {
    const s = start();
    for (const side of ['player', 'ai']) {
      const [entry, ...more] = commanderEntries(s[`${side}CommandZone`]);
      expect(more).toEqual([]);
      expect(entry).toMatchObject({ inZone: true, taxCount: 0 });
      expect(entry.commander).toMatchObject({ name: TASHA, isCommander: true, owner: side });
      expect([...s[`${side}Library`], ...s[`${side}Hand`]].some(c => c.name === TASHA)).toBe(false);
      expect(s[`${side}Library`].length + s[`${side}Hand`].length).toBe(99);
    }
  });

  it('is cast from the command zone with tax counted and enters with her printed loyalty', () => {
    let s = start();
    s.mulliganPhase = false; s.currentPhase = 'main1'; s.activePlayer = 'ai'; s.priorityPlayer = 'ai';
    s.aiHand = []; s.aiManaPool = { U: 4, B: 4 };
    const v = viewFor(s, 'ai');
    const entry = commanderEntries(v.aiCommandZone)[0];
    const action = { type: 'CAST_SPELL', cardId: entry.commander.instanceId };
    expect(validateAiAction(v, action).ok).toBe(true);
    s = fromView(applyAiAction(v, action).state, 'ai');
    expect(commanderEntries(s.aiCommandZone)[0]).toMatchObject({ inZone: false, taxCount: 1 });
    expect(s.stack.at(-1).card).toMatchObject({ name: TASHA, isCommander: true });
    s = resolveTop(s);
    const walker = s.aiBattlefield.find(c => c.name === TASHA);
    expect(walker).toMatchObject({ isCommander: true });
    expect(walker.counters).toMatchObject({ loyalty: 4 });
  });
});
