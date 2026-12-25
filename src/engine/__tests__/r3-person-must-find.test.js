// "Search your library for a card" finds one: only a search for a stated
// quality may come up empty (CR 701.23b, 701.23d). And a card that is to be
// taken out of a graveyard without "you may" is taken (CR 609.3). The person's
// windows offered "no card" for all of them.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { card, table, spell, fires, resolve } from './r3-person.fixture';
import { returnIsMandatory, searchMustFind } from '../mustChoose';
import LibrarySearchModal from '../../components/LibrarySearchModal';
import ZoneBrowserModal from '../../components/ZoneBrowserModal';

const lib = ['Forest', 'Shock', 'Grizzly Bears'];
const search = (name) => {
  if (name !== 'Vile Entomber') return resolve({ state: table({ player: { lib } }), item: spell(name) }).requests[0];
  const s = table({ player: { bf: [name], lib } });
  return resolve(fires(s, name)).requests[0];
};
const windowFor = (request, over = {}) => renderToStaticMarkup(createElement(LibrarySearchModal, { isOpen: true,
  library: lib.map(n => card(n)), sourceCardName: request.sourceCardName, cardFilter: request.cardFilter, slotConfig: request.slotConfig,
  optional: !!request.optional, mustFind: !!request.mustFind, onHover: () => {}, onComplete: () => {}, ...over }));
const buttons = (html) => [...html.matchAll(/<button([^>]*)>(.*?)<\/button>/gs)].map(([, tag, text]) => ({ off: /\bdisabled\b/.test(tag), text: text.replace(/<[^>]*>/g, '').trim() }));

describe('a search that has to find a card', () => {
  it.each(['Demonic Tutor', 'Grim Tutor', 'Vile Entomber'])('%s offers no way out without one', (name) => {
    const request = search(name);
    expect(request).toMatchObject({ type: 'search', mustFind: true });
    const shown = buttons(windowFor(request));
    expect(shown.some(b => /fail to find|don.t|decline|nothing/i.test(b.text))).toBe(false);
    expect(shown.find(b => /confirm/i.test(b.text))).toMatchObject({ off: true });
  });
  it('Worldly Tutor\'s "a creature card" may still come up empty', () => {
    const request = search('Worldly Tutor');
    expect(request.mustFind).toBeFalsy();
    const shown = buttons(windowFor(request));
    expect(shown.some(b => /fail to find/i.test(b.text) && !b.off)).toBe(true);
    expect(shown.find(b => /confirm/i.test(b.text)).off).toBe(false);
  });
  it('an empty library holds nobody up', () => {
    const shown = buttons(windowFor(search('Demonic Tutor'), { library: [] }));
    expect(shown.find(b => /confirm/i.test(b.text)).off).toBe(false);
  });
  it('"up to three cards" and "a card not named …" are no such search', () => {
    expect(searchMustFind({ filter: { any: true }, amount: 1 })).toBe(true);
    expect(searchMustFind({ filter: { any: true }, amount: 3 })).toBe(false);
    expect(searchMustFind({ filter: { types: ['creature'] }, amount: 1 })).toBe(false);
  });
});

describe('a card that is to be returned from the graveyard', () => {
  const picker = (required, cards = [card('Hill Giant')]) => buttons(renderToStaticMarkup(createElement(ZoneBrowserModal, { isOpen: true,
    cards, side: 'player', zoneName: 'graveyard', pickMode: { sourceCardName: 'Corpse Churn', destination: 'hand', required, onPick: () => {} }, onHover: () => {}, onClose: () => {} })));
  it('the printed words say whether one may be left there', () => {
    expect(returnIsMandatory('Put target creature card from a graveyard onto the battlefield under your control.')).toBe(true);
    expect(returnIsMandatory(card('Corpse Churn').rulesText)).toBe(false); // "then you may return a creature card …"
    expect(returnIsMandatory(card('Eternal Witness').rulesText)).toBe(false);
    expect(returnIsMandatory(card('Demonic Tutor').rulesText)).toBe(false);
  });
  it('and the request says it: Necromancy and Regrowth take one, Corpse Churn may leave it', () => {
    const gy = ['Hill Giant', 'Shock'];
    expect(resolve(fires(table({ player: { bf: ['Necromancy'], gy } }), 'Necromancy')).requests[0]).toMatchObject({ type: 'graveyardPick', required: true });
    expect(resolve({ state: table({ player: { gy } }), item: spell('Regrowth') }).requests[0]).toMatchObject({ type: 'graveyardPick', required: true });
    const churn = resolve({ state: table({ player: { gy, lib } }), item: spell('Corpse Churn') });
    expect((churn.requests || []).some(r => r.required)).toBe(false);
  });
  it('the table hands both answers on to its windows', () => {
    const source = readFileSync('src/components/Tabletop.jsx', 'utf8');
    for (const words of ['mustFind: !!activeReq.mustFind', 'mustFind={!!librarySearch.mustFind}', 'required: !!activeReq.required', 'required: !!reanimatePick.required']) expect(source).toContain(words);
  });
  it('the window closes without a card only then', () => {
    expect(picker(false).some(b => b.text === 'Close')).toBe(true);
    expect(picker(true).some(b => b.text === 'Close')).toBe(false);
    expect(picker(true, []).some(b => b.text === 'Close')).toBe(true);
  });
});
