// EDHREC cluster 451 — Maze's End: "{3}, {T}, Return this land to its owner's
// hand: Search your library for a Gate card, put it onto the battlefield,
// then shuffle. If you control ten or more Gates with different names, you
// win the game." Real Scryfall text.
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-maze-451.json';
import { fourSeatState, SEATS } from './deckd.fixture';
import { resolveScriptedItem } from '../resolution';
import { compileAbilities } from '../abilities';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';

let seq = 0;
const printed = name => { const c = fixture.cards.find(x => x.name === name); if (!c) throw new Error(`no fixture card ${name}`); return c; };
const card = (name, owner, extra = {}) => ({ ...printed(name), instanceId: `${owner}_mz_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, tapped: false, ...extra });
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionChoice && !n.gameOver; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const ENGINE = SEATS.filter(s => s !== 'player');
const pool = over => ({ W: 0, U: 0, B: 0, R: 0, G: 0, C: 0, ...over });
const act = (s, who, a) => drain(fromView(applyAiAction(viewFor(s, who), swapAction(a, who, 'ai')).state, who));
const GATES = ['Azorius', 'Boros', 'Dimir', 'Golgari', 'Gruul', 'Izzet', 'Orzhov', 'Rakdos', 'Selesnya', 'Simic'].map(g => `${g} Guildgate`);

describe("Maze's End (EDHREC cluster 451)", () => {
  it.each(ENGINE)('%s: the tenth Gate with a different name wins the game; a repeated name does not', who => {
    const run = libraryGate => {
      const maze = card("Maze's End", who), search = compileAbilities(maze).find(a => a.effects?.[0]?.kind === 'search');
      const s = { ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }), [who + 'ManaPool']: pool({ C: 3 }),
        [who + 'Battlefield']: [maze, ...GATES.slice(0, 9).map(g => card(g, who))], [who + 'Library']: [card(libraryGate, who), card('Plains', who)] };
      return act(s, who, { type: 'ACTIVATE_ABILITY', cardId: maze.instanceId, abilityId: search.id });
    };
    const won = run('Simic Guildgate');
    expect(won[who + 'Hand'].map(c => c.name)).toContain("Maze's End");
    expect(won.gameOver).toMatchObject({ over: true, winner: who });
    const repeated = run('Azorius Guildgate');
    expect(repeated[who + 'Battlefield'].filter(c => c.name === 'Azorius Guildgate')).toHaveLength(2);
    expect(repeated.gameOver).toBeFalsy();
  });
});
