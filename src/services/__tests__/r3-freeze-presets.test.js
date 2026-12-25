// Every shipped deck played by computer seats for some turns, always the same
// way. Each seat begins with the permanents of its deck that make mana in the
// least simple ways, and with what they store, so that a few turns are enough
// to come to them. A seat whose decision takes too many tries, or a turn that
// does not end, fails here instead of freezing somebody's match.
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { takeMostTries } from '../decisionLimit';
import { parseDecklist } from '../decklist';
import { initializeGameFromSeats } from '../gameEngine';
import { PRESETS } from '../presetDecks';
import { SEATS } from '../../engine/__tests__/deckd.fixture';
import { playTurns } from '../../engine/__tests__/r3-freeze-table.fixture';
import { zoneKey } from '../../engine/seats';
import shared from '../../engine/__tests__/fixtures/included-precons.json';
import others from '../../engine/__tests__/fixtures/r3-freeze-presets.json';

const TURNS = 16, MOST_TRIES = 400, HEAD_START = 6;
const cards = new Map([...shared.cards, ...Object.values(others)].flatMap(c => [[c.name.toLowerCase(), c], [c.name.split(' // ')[0].toLowerCase(), c]]));
let seed = 1, uid = 0;
const next = () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; };
const printed = (name) => {
  const found = cards.get(name.toLowerCase());
  if (!found) throw new Error(`no fixture card "${name}"`);
  return { keywords: [], colors: [], ...found, owner: undefined, instanceId: `card${++uid}` };
};

/** What a permanent has collected before the game begins: three of the counters it puts on itself. */
const stored = (card) => { const kind = /\bPut an? (\w+) counter on this\b/.exec(card.rulesText)?.[1]; return kind ? { [kind]: 3 } : {}; };

beforeAll(() => { vi.spyOn(Math, 'random').mockImplementation(next); });
afterAll(() => { vi.restoreAllMocks(); });

const NAMES = Object.keys(PRESETS), TABLES = [NAMES.slice(0, 4), [...NAMES.slice(4), NAMES[0]].slice(0, 4)];

describe('every shipped deck', () => {
  it('has a seat at one of these tables', () => { expect([...new Set(TABLES.flat())].sort()).toEqual([...NAMES].sort()); });
  it.each(TABLES.map(names => [names.join(', '), names]))('%s: every decision and every turn ends', (_, names) => {
    seed = 13117; uid = 0;
    const seats = names.map((name, i) => ({ id: SEATS[i], kind: 'ai', personaId: 'jace', startingLife: 40,
      deck: parseDecklist(PRESETS[name].decklist).filter(n => n !== PRESETS[name].commander).map(printed), commander: printed(PRESETS[name].commander) }));
    let s = { ...initializeGameFromSeats({ pod: { seats, firstSeat: 'ai' } }), mulliganPhase: false };
    for (const seat of SEATS) {
      const [library, field] = [zoneKey(seat, 'Library'), zoneKey(seat, 'Battlefield')];
      const ahead = s[library].filter(c => /\b(?:Land|Artifact)\b/.test(c.typeLine) && /: Add\b/.test(c.rulesText))
        .sort((a, b) => b.rulesText.length - a.rulesText.length || (a.name < b.name ? -1 : 1)).slice(0, HEAD_START);
      s = { ...s, [library]: s[library].filter(c => !ahead.includes(c)), [field]: ahead.map(c => ({ ...c, tapped: false, counters: stored(c) })), [zoneKey(seat, 'MulliganState')]: 'kept' };
    }
    let turns = 0, plays = 0, tries = 0;
    takeMostTries();
    s = playTurns(s, TURNS, (now, made) => { turns += 1; plays += made; tries = Math.max(tries, takeMostTries()); expect(tries).toBeLessThan(MOST_TRIES); });
    expect(turns === TURNS || !!s.gameOver).toBe(true);
    // the seats really played
    expect(plays).toBeGreaterThan(TURNS);
  }, 60000);
});
