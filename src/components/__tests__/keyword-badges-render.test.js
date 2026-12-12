// 0.51.0 — the keyword/status strip and live P/T chip as markup. The
// components have no DOM runner, but `react-dom/server` renders them in the
// node environment, which is enough to read what CardWidget and
// KeywordBadges draw: the strip only on a battlefield card that was handed a
// live view, the printed fallback P/T giving way to the live chip, the
// glyphs turned upright on a tapped card, the dimmed sick chip.
import { describe, it, expect } from 'vitest';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import CardWidget from '../CardWidget';
import KeywordBadges from '../KeywordBadges.jsx';
import { badgesFor } from '../keywordBadges';

const h = React.createElement;
const bear = (extra = {}) => ({
  instanceId: 'b1', name: 'Grizzly Bears', typeLine: 'Creature — Bear', power: '2', toughness: '2',
  counters: {}, keywords: ['Flying', 'Deathtouch'], rulesText: 'Flying, deathtouch', ...extra
});
// the card's view on its controller's turn, with no statics on the board
const liveOf = (card) => badgesFor(card, null, { active: true });

describe('CardWidget draws the live view on the battlefield only', () => {
  it('a battlefield creature with a live view: the strip, its labelled chips, the live P/T', () => {
    const card = bear({ summoningSickness: true, counters: { '+1/+1': 1 } });
    const html = renderToStaticMarkup(h(CardWidget, { card, zone: 'battlefield', live: liveOf(card) }));
    expect(html).toContain('data-cm-keywords="sick flying deathtouch"');
    expect(html).toMatch(/<span data-cm-kw="flying" role="img" aria-label="Flying" title="Flying — can be blocked only by creatures with flying or reach\."/);
    expect(html).toContain('aria-label="Keywords and status: Summoning sick, Flying, Deathtouch"');
    expect(html).toContain('data-cm-live-pt="3/3"');
    expect(html).toContain('data-cm-pt-tone="up"');
    expect(html).toContain('<svg');   // the lucide glyphs
  });

  it('the hand, and a battlefield card with no live view, draw nothing new', () => {
    const card = bear({ summoningSickness: true });
    for (const html of [
      renderToStaticMarkup(h(CardWidget, { card, zone: 'hand', live: liveOf(card) })),
      renderToStaticMarkup(h(CardWidget, { card, zone: 'battlefield' }))
    ]) {
      expect(html).not.toContain('data-cm-keywords');
      expect(html).not.toContain('data-cm-live-pt');
    }
  });

  it('the no-image frame trades its printed P/T for the live chip', () => {
    const card = bear({ counters: { '+1/+1': 1 } });
    const printed = renderToStaticMarkup(h(CardWidget, { card, zone: 'battlefield' }));
    expect(printed).toContain('margin-top:4px">2/2</div>');
    const live = renderToStaticMarkup(h(CardWidget, { card, zone: 'battlefield', live: liveOf(card) }));
    expect(live).not.toContain('>2/2</div>');
    expect(live).toContain('data-cm-live-pt="3/3"');
  });
});

describe('KeywordBadges', () => {
  it('turns every glyph upright on a tapped card, and stands the P/T chip up in its corner', () => {
    const html = renderToStaticMarkup(h(KeywordBadges, { view: liveOf(bear()), tapped: true }));
    expect(html.match(/transform:rotate\(-90deg\)/g)?.length).toBe(2);   // flying, deathtouch
    expect(html).toContain('transform-origin:0% 100%;transform:translateX(100%) rotate(-90deg)');
    const upright = renderToStaticMarkup(h(KeywordBadges, { view: liveOf(bear()) }));
    expect(upright).not.toContain('rotate(-90deg)');
  });

  it('moves the P/T chip left of a creature-planeswalker\'s loyalty', () => {
    expect(renderToStaticMarkup(h(KeywordBadges, { view: liveOf(bear()), walker: true }))).toMatch(/data-cm-live-pt="2\/2"[^>]*right:34px/);
    expect(renderToStaticMarkup(h(KeywordBadges, { view: liveOf(bear()) }))).toMatch(/data-cm-live-pt="2\/2"[^>]*right:4px/);
  });

  it('dims the sick chip off its controller\'s turn, dashed', () => {
    const view = badgesFor(bear({ keywords: [], summoningSickness: true }), null, { active: false });
    const html = renderToStaticMarkup(h(KeywordBadges, { view }));
    expect(html).toMatch(/data-cm-kw="sick"[^>]*border:1.5px dashed #cbd5e1[^>]*opacity:0.6/);
  });

  it('shows the toughness left when damage is marked, in red', () => {
    const view = badgesFor(bear({ keywords: [], power: '3', toughness: '3', damageMarked: 2 }), null);
    const html = renderToStaticMarkup(h(KeywordBadges, { view }));
    expect(html).toContain('data-cm-live-pt="3/3"');
    expect(html).toMatch(/<span data-cm-pt-toughness="1" style="color:#fca5a5">1<\/span>/);
    expect(html).not.toContain('data-cm-keywords');
  });

  it('draws nothing without a view', () => {
    expect(renderToStaticMarkup(h(KeywordBadges, { view: null }))).toBe('');
  });
});
