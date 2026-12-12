// 0.51.0 (fix pass) — the lane's drawn details, as markup (react-dom/server
// in the node environment, like keyword-badges-render.test.js): a tucked
// attachment that follows its host's scale and hangs from a zero-size anchor,
// keyword chips and the live P/T scaled by the lane's `--cm-chip-k`, the
// strip clear of a face-down label, the P/T clear of a Class's level badge,
// and SUSPECTED / PAIRED lifted above a tapped creature's standing P/T chip.
import { describe, it, expect } from 'vitest';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import AttachmentFan from '../AttachmentFan';
import CardWidget from '../CardWidget';
import KeywordBadges from '../KeywordBadges.jsx';
import { badgesFor, chipScale, CHIP_MIN_PX, CHIP_MAX_K } from '../keywordBadges';
import { DENSITY, tuckBox } from '../laneDensity';

const h = React.createElement;
const creature = (extra = {}) => ({
  instanceId: 'c1', name: 'Grizzly Bears', typeLine: 'Creature — Bear', power: '2', toughness: '2',
  counters: {}, keywords: ['Flying'], rulesText: 'Flying', ...extra
});
const greaves = { instanceId: 'g1', name: 'Lightning Greaves', typeLine: 'Artifact — Equipment', attachedTo: 'c1', counters: {} };

describe('the collapsed attachment tuck follows its host', () => {
  const tuck = (hostFit) => renderToStaticMarkup(h(AttachmentFan, {
    host: creature(), attached: [greaves], fanned: false, onToggle: () => {}, onHover: () => {},
    targeting: null, onTarget: () => {}, sideOf: () => 'player', ...(hostFit ? { hostFit } : {})
  }));

  it('hangs from a zero-size anchor, so the host\'s slot is no wider and no taller', () => {
    const html = tuck(DENSITY[5].nonland);
    expect(html).toMatch(/data-cm-tuck="c1"[^>]*style="position:relative;width:0;height:0;cursor:pointer"/);
  });

  it('is scaled by the host\'s drawn scale (0.42 fixed before), and placed on the band tuckBox gives', () => {
    for (const fit of [DENSITY[0].nonland, DENSITY[5].nonland, DENSITY.at(-1).nonland]) {
      const box = tuckBox(fit);
      const html = tuck(fit);
      expect(html).toContain(`transform:scale(${box.k})`);
      expect(html).not.toContain('scale(0.42)');
      const style = /data-cm-tuck-card="g1"[^>]*style="([^"]*)"/.exec(html)[1];
      expect(style).toContain('position:absolute');
      expect(style).toContain(`top:${box.top}px`);
      expect(style).toContain(`width:${box.width}px`);
      expect(style).toContain('overflow:hidden');
    }
    // the default host is the old fixed 0.85
    expect(tuck(null)).toContain(`transform:scale(${tuckBox({ s: 0.85, my: -10 }).k})`);
  });

  it('on a 0.44 host covers well under half of the card (it covered all of it)', () => {
    const fit = DENSITY[5].nonland;
    const box = tuckBox(fit);
    const card = { w: 130 * fit.s, h: 182 * fit.s };
    expect((box.width * box.height) / (card.w * card.h)).toBeLessThan(0.15);
  });
});

describe('keyword chips and the live P/T keep a legible size on a fitted lane', () => {
  it('chipScale: 1 at the old 0.85, enough for CHIP_MIN_PX on screen when smaller, capped', () => {
    expect(chipScale(0.85)).toBe(1);
    expect(chipScale(0.7)).toBe(1);
    expect(20 * 0.44 * chipScale(0.44)).toBeGreaterThanOrEqual(CHIP_MIN_PX - 0.2);
    expect(20 * 0.5 * chipScale(0.5)).toBeGreaterThanOrEqual(CHIP_MIN_PX - 0.2);
    expect(chipScale(0.2)).toBe(CHIP_MAX_K);
    expect(chipScale(0)).toBe(1);
  });

  it('the strip and the P/T chip scale by the lane\'s --cm-chip-k (1 off a lane)', () => {
    const html = renderToStaticMarkup(h(KeywordBadges, { view: badgesFor(creature(), null) }));
    expect(html).toMatch(/data-cm-keywords="flying"[^>]*transform:scale\(var\(--cm-chip-k, 1\)\);transform-origin:0 100%/);
    expect(html).toMatch(/max-width:min\(86px, calc\(122px \/ var\(--cm-chip-k, 1\)\)\)/);
    expect(html).toMatch(/data-cm-live-pt="2\/2"[^>]*transform-origin:100% 100%;transform:scale\(var\(--cm-chip-k, 1\)\)/);
    const tapped = renderToStaticMarkup(h(KeywordBadges, { view: badgesFor(creature(), null), tapped: true }));
    expect(tapped).toContain('transform-origin:0% 100%;transform:translateX(100%) rotate(-90deg) scale(var(--cm-chip-k, 1))');
  });

  it('a face-down creature\'s strip hangs below its "Face down" label (it sat on it)', () => {
    const view = badgesFor(creature({ faceDown: true, summoningSickness: true, keywords: [] }), null, { active: true });
    expect(view.faceDown).toBe(true);
    const html = renderToStaticMarkup(h(KeywordBadges, { view }));
    expect(html).toMatch(/data-cm-keywords="sick"[^>]*style="position:absolute;left:4px;top:90px;/);
    expect(html).toContain('transform-origin:0 0');
    expect(renderToStaticMarkup(h(KeywordBadges, { view: badgesFor(creature(), null) }))).toMatch(/data-cm-keywords="flying"[^>]*bottom:82px/);
  });

  it('a Class creature\'s P/T stands above its "Level N" badge', () => {
    const view = badgesFor(creature({ typeLine: 'Enchantment Creature — Class', keywords: [] }), null);
    expect(view.classLevel).toBe(true);
    expect(renderToStaticMarkup(h(KeywordBadges, { view }))).toMatch(/data-cm-live-pt="2\/2"[^>]*right:4px;bottom:26px/);
    expect(renderToStaticMarkup(h(KeywordBadges, { view: badgesFor(creature(), null) }))).toMatch(/data-cm-live-pt="2\/2"[^>]*right:4px;bottom:4px/);
  });

  it('the memo signature carries the new flags', () => {
    expect(badgesFor(creature({ faceDown: true }), null).sig).not.toBe(badgesFor(creature(), null).sig);
  });
});

describe('SUSPECTED and PAIRED sit above a tapped creature\'s standing P/T chip', () => {
  const draw = (card) => renderToStaticMarkup(h(CardWidget, { card, zone: 'battlefield', live: badgesFor(card, null) }));
  it('lifted on a tapped creature with a live P/T, where they were before otherwise', () => {
    const tapped = draw(creature({ tapped: true, suspected: true, pairedWith: { id: 'x' } }));
    expect(tapped).toMatch(/data-suspected="1"[^>]*bottom:calc\(22px \+ 44px \* var\(--cm-chip-k, 1\)\)/);
    expect(tapped).toMatch(/data-paired="x"[^>]*bottom:calc\(6px \+ 44px \* var\(--cm-chip-k, 1\)\)/);
    const untapped = draw(creature({ suspected: true }));
    expect(untapped).toMatch(/data-suspected="1"[^>]*bottom:24px/);
  });
});

