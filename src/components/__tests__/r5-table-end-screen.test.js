// What the end screen of a table of four says.
// Markup through react-dom/server (no DOM runner), handlers in the source; tried in the running app too.
import { describe, it, expect } from 'vitest';
import { createElement as h } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import GameOverScreen from '../GameOverScreen';

const words = html => html.replace(/<!-- -->/g, '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');

describe('the end screen of a table of four', () => {
  const rows = winner => ['player', 'ai', 'ai2', 'ai3'].map(seat => ({ seat, place: seat === winner ? 1 : 2, life: 0, reason: seat === winner ? null : 'life', turn: seat === winner ? 38 : 36, detail: null }));
  const drawn = winner => words(renderToStaticMarkup(h(GameOverScreen, { gameOver: { over: true, winner, reason: 'life', standings: rows(winner) }, turnNumber: 9, onNewGame() {}, onDismiss() {},
    seatLabel: seat => (seat === 'player' ? 'You' : 'Liliana') })));
  it('You take the table, and another player takes it', () => {
    expect(drawn('player')).toContain('You take the table.');
    expect(drawn('ai')).toContain('Liliana takes the table — you finished 2nd.');
  });
  it('counts turns as the table does: the ninth round, not the 36th turn of anybody', () => {
    expect(drawn('player')).toContain('life · turn 9');
    expect(drawn('player')).not.toContain('36');
  });
});
