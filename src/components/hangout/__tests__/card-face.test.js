// 0.96.0 — the Brew Night card tile: what it says about a card (cardFace.js),
// what it draws (CardFace.jsx, rendered to static markup — no DOM runner), and
// the one line it must never cross: the room does not touch a card's picture.
import { describe, it, expect } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import CardFace, { CardBack } from '../CardFace.jsx';
import { rarityOf, faceImage, hasTwoFaces, formatUsd, priceLabel, rankLabel, supportMark, frameTint, cornerStat } from '../cardFace';
import { fixtureCard } from '../../../services/__tests__/hangout-fixture';

const here = dirname(fileURLToPath(import.meta.url));
const source = (file) => readFileSync(join(here, '..', file), 'utf8');
const withArt = (card) => ({ ...card, images: { thumb: 'https://img.test/t.webp', grid: 'https://img.test/g.webp', display: 'https://img.test/d.webp' } });
const render = (props) => renderToStaticMarkup(createElement(CardFace, props));

describe('what a tile says about its card', () => {
  it('rarity is a letter and a word, and a card with none still gets a mark', () => {
    expect(rarityOf(fixtureCard('Meren of Clan Nel Toth'))).toEqual({ key: 'mythic', letter: 'M', word: 'Mythic rare' });
    expect(rarityOf({ rarity: 'bonus' }).key).toBe('special');
    expect(rarityOf({}).letter).toBe('·');
  });

  it('writes money with cents under a hundred dollars and none above, and "$?" when there is no price', () => {
    expect(formatUsd(0.39)).toBe('$0.39');
    expect(formatUsd(41)).toBe('$41.00');
    expect(formatUsd(1234.5)).toBe('$1,235');
    expect(formatUsd(null)).toBe('$?');
    expect(priceLabel({ usd: null, usdFoil: 2.5, usdEtched: null })).toBe('$2.50');
    expect(priceLabel(fixtureCard('Swamp'))).toBe('$?');
  });

  it('names how widely a card is played from its rank, and tells unranked from unknown', () => {
    expect(rankLabel({ edhrecRank: 1 })).toMatchObject({ text: '#1', word: 'A staple', tone: 'quiet' });
    expect(rankLabel({ edhrecRank: 700 }).word).toBe('Widely played');
    expect(rankLabel({ edhrecRank: 2410 })).toMatchObject({ text: '#2,410', tone: 'fresh', word: 'Off the beaten path' });
    expect(rankLabel({ edhrecRank: 9000 }).word).toBe('A deep cut');
    // Scryfall knows the card and gives it no rank: almost nobody plays it.
    expect(rankLabel({ edhrecRank: null, known: { rank: true } }).tone).toBe('fresh');
    // The record never carried a rank at all (a card read back from the match cache): not known, not "fresh".
    expect(rankLabel({ edhrecRank: null, known: { rank: false } })).toMatchObject({ text: '#?', tone: 'quiet' });
  });

  it('every engine-support level is a mark, a word and a sentence, and an unheard-of level reads as not measured', () => {
    ['full', 'partial', 'none', 'unknown'].forEach(level => {
      const mark = supportMark(level);
      expect(mark.letter).toBeTruthy();
      expect(mark.word).toBeTruthy();
      expect(mark.detail.endsWith('.')).toBe(true);
    });
    expect(supportMark('nonsense')).toBe(supportMark('unknown'));
  });

  it('picks the picture for the size asked, falls back to the JPEG, and has none to give a card without art', () => {
    const card = withArt(fixtureCard('Sol Ring'));
    expect(faceImage(card, 'grid')).toBe('https://img.test/g.webp');
    expect(faceImage(card, 'display')).toBe('https://img.test/d.webp');
    expect(faceImage({ images: { thumb: '', grid: '', display: '' }, imageUrl: 'https://img.test/old.jpg' }, 'grid')).toBe('https://img.test/old.jpg');
    expect(faceImage(fixtureCard('Sol Ring'), 'grid')).toBe('');
    expect(hasTwoFaces(fixtureCard('Sol Ring'))).toBe(false);
    expect(hasTwoFaces({ backImages: { grid: 'https://img.test/b.webp' } })).toBe(true);
  });

  it('tints a text-drawn card by what it is, and prints its corner box', () => {
    expect(frameTint(fixtureCard('Swamp'))).toBe('land');
    expect(frameTint(fixtureCard('Meren of Clan Nel Toth'))).toBe('multi');
    expect(frameTint(fixtureCard('Sol Ring'))).toBe('none');
    expect(cornerStat(fixtureCard('Meren of Clan Nel Toth'))).toBe('3/4');
    expect(cornerStat(fixtureCard('Sol Ring'))).toBe('');
  });
});

describe('what a tile draws', () => {
  it('draws a card with no picture as text, in the printed reading order', () => {
    const html = render({ card: fixtureCard('Meren of Clan Nel Toth'), width: 104 });
    expect(html).not.toContain('<img');
    expect(html).toContain('cm-brew-face__frame');
    expect(html.indexOf('Meren of Clan Nel Toth')).toBeLessThan(html.indexOf('Legendary Creature'));
    expect(html).toContain('3/4');
    expect(html).toContain('data-rarity="mythic"');
    expect(html).toContain('data-cm-brew-card="Meren of Clan Nel Toth"');
  });

  it('draws the picture when there is one, lazily, and sizes itself by one custom property', () => {
    const html = render({ card: withArt(fixtureCard('Sol Ring')), width: 92 });
    expect(html).toContain('src="https://img.test/g.webp"');
    expect(html).toContain('loading="lazy"');
    expect(html).toContain('--face-w:92px');
    // With no width the tile takes its size from the grid it sits in.
    expect(render({ card: fixtureCard('Sol Ring') })).not.toContain('--face-w');
  });

  it('says a state in words and on the mat, and marks only the engine exceptions', () => {
    const out = render({ card: fixtureCard('Sol Ring'), state: 'out', stateNote: 'over the $1-a-card rule', support: { level: 'none' } });
    expect(out).toContain('data-state="out"');
    expect(out).toContain('over the $1-a-card rule');
    expect(out).toContain('Needs the AI judge');
    const full = render({ card: fixtureCard('Sol Ring'), support: { level: 'full' } });
    // No tag for the common case — but a reader is still told, in the tile's label.
    expect(full).not.toContain('data-tone="good"');
    expect(full).toContain('Engine-run');
  });

  it('gives every action a real button named for the card it acts on', () => {
    const html = render({ card: fixtureCard('Sol Ring'), actions: [{ key: 'add', label: 'Add', onClick: () => {}, primary: true }, { key: 'maybe', label: 'Maybe', onClick: () => {}, disabled: true }] });
    expect(html).toContain('data-cm-brew-act="add"');
    expect(html).toContain('aria-label="Add Sol Ring"');
    expect(html).toMatch(/data-cm-brew-act="maybe"[^>]*disabled/);
  });

  it('is a button only when the card itself can be pressed', () => {
    expect(render({ card: fixtureCard('Sol Ring') })).toContain('role="img"');
    const pressable = render({ card: fixtureCard('Sol Ring'), onActivate: () => {}, activateLabel: 'Turn over' });
    expect(pressable).toContain('<button class="cm-brew-face__mat" type="button"');
    expect(pressable).toContain('aria-label="Turn over: Sol Ring');
  });

  it('draws the room’s own card back, with nothing borrowed', () => {
    const html = renderToStaticMarkup(createElement(CardBack, { width: 80 }));
    expect(html).toContain('cm-brew-back');
    expect(html).toContain('aria-hidden="true"');
    expect(html).not.toContain('<img');
  });
});

// Scryfall's image policy: a card image is not cropped, distorted, blurred or
// colour-shifted. The room's answer is structural — everything it says about
// a card is said around the picture — and these pins are what keep a later
// "just dim it a little" from undoing that.
describe('the picture is never touched', () => {
  it('no card <img> in the tile or the zoom carries an inline style', () => {
    ['CardFace.jsx', 'CardZoom.jsx'].forEach(file => {
      const imgs = source(file).match(/<img\b[^>]*>/g) || [];
      expect(imgs.length).toBeGreaterThan(0);
      imgs.forEach(tag => expect(tag).not.toMatch(/\bstyle=/));
    });
  });

  it('nothing is laid over the picture: the mat holds the card and nothing else', () => {
    // Scryfall's image policy also says a card image is not COVERED. A guest's badge once sat on the
    // mat's top-right corner — over the mana cost. It is said in the line under the picture now.
    const tile = source('CardFace.jsx');
    const mat = tile.slice(tile.indexOf('<CardHover'), tile.indexOf('</CardHover>'));
    expect(mat).toContain('cm-brew-face__img');
    expect(mat).not.toContain('badge');
    const css = source('CardFace.css').replace(/\/\*[^]*?\*\//g, '');
    const badge = (css.match(/\.cm-brew-face__badge\s*\{[^}]*\}/) || [''])[0];
    expect(badge).not.toMatch(/position:\s*absolute/);
    const html = render({ card: withArt(fixtureCard('Sol Ring')), badge: createElement('i', { 'data-who': 'liliana' }), stateNote: 'The deck is short of ramp.' });
    expect(html.indexOf('data-who="liliana"')).toBeGreaterThan(html.indexOf('<img'));
    expect(html).toMatch(/cm-brew-face__note"><span class="cm-brew-face__badge"><i data-who="liliana"><\/i><\/span><span>The deck is short of ramp\.<\/span>/);
  });

  it('a Rule 0 note keeps the note line\'s markup and the mat bare: the longer sentence is a title and a label, never a badge', () => {
    // 0.97.0: a card in by the table's leave carries its reasons as the note's title.
    const html = render({
      card: withArt(fixtureCard('Sol Ring')), stateNote: 'Rule 0 — banned in Commander',
      noteTitle: 'Sol Ring is banned in Commander. It is in under Rule 0: the table has to agree to it.', 'data-cm-brew-rule0-card': ''
    });
    expect(html).toMatch(/<div title="Sol Ring is banned in Commander\. It is in under Rule 0: the table has to agree to it\." class="cm-brew-face__note"><span>Rule 0 — banned in Commander<\/span><\/div>/);
    expect(html).toMatch(/<article data-cm-brew-rule0-card="" class="cm-brew-face"/);
    expect(html).toContain('aria-label="Sol Ring, Uncommon');
    expect(html).toMatch(/aria-label="[^"]*Rule 0 — banned in Commander, Sol Ring is banned in Commander\./);
    // Without one, the line is exactly what it was.
    expect(render({ card: fixtureCard('Sol Ring'), stateNote: 'in the deck' })).toContain('<div class="cm-brew-face__note"><span>in the deck</span></div>');
    const css = source('CardFace.css').replace(/\/\*[^]*?\*\//g, '');
    const rule = (css.match(/\.cm-brew-face\[data-cm-brew-rule0-card\][^{]*\{[^}]*\}/) || [''])[0];
    expect(rule).toContain('var(--brew-warn)');
    expect(rule).not.toMatch(/#[0-9a-f]{3,8}\b|rgba?\(/i);
  });

  it('no stylesheet rule that selects a card picture filters, fades, blends or skews it', () => {
    const css = source('CardFace.css').replace(/\/\*[^]*?\*\//g, '');
    const rules = css.match(/[^{}]+\{[^{}]*\}/g) || [];
    const onPicture = rules.filter(rule => /(__img|__card\s*>\s*img)/.test(rule.split('{')[0]));
    expect(onPicture.length).toBeGreaterThan(0);
    onPicture.forEach(rule => expect(rule.split('{')[1]).not.toMatch(/\b(filter|opacity|mix-blend-mode|object-fit|clip-path|transform)\s*:/));
  });
});
