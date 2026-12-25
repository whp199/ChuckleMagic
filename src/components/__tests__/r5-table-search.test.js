// The search window: what it says when a card has to be found, and its cards by keyboard.
// Markup through react-dom/server (no DOM runner), handlers in the source; tried in the running app too.
import { describe, it, expect } from 'vitest';
import { createElement as h } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import LibrarySearchModal from '../LibrarySearchModal';

const read = name => readFileSync(fileURLToPath(new URL(`../${name}`, import.meta.url)), 'utf8');
const words = html => html.replace(/<!-- -->/g, '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');

describe('a search that has to find a card (CR 701.23d)', () => {
  const library = ['Forest', 'Sol Ring'].map((name, i) => ({ name, instanceId: `c${i}`, typeLine: name === 'Forest' ? 'Basic Land — Forest' : 'Artifact', counters: {} }));
  const drawn = props => renderToStaticMarkup(h(LibrarySearchModal, { isOpen: true, library, sourceCardName: 'Demonic Tutor', slotConfig: [{ id: 'hand', label: 'To Hand', count: 1 }], cardFilter: { any: true }, onComplete() {}, ...props }));
  it('says so, and only then', () => {
    expect(words(drawn({ mustFind: true }))).toContain('Choose a card. This search always finds one.');
    expect(words(drawn({ mustFind: true, slotConfig: [{ id: 'hand', label: 'To Hand', count: 2 }] }))).toContain('Choose 2 cards. This search always finds that many.');
    expect(words(drawn({}))).not.toContain('This search always finds');
  });
  it('its cards are reached and taken with the keyboard', () => {
    const tiles = drawn({ mustFind: true }).match(/<div data-search-card="[^>]*>/g);
    expect(tiles).toHaveLength(2);
    for (const tile of tiles) expect(tile).toMatch(/role="button" tabindex="0" aria-label="(?:Forest|Sol Ring)" aria-disabled="false"/i);
    expect(read('LibrarySearchModal.jsx')).toContain("onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); handleSelectCard(card); } }}");
  });
});
