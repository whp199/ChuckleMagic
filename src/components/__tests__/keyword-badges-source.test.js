// 0.51.0 — how the keyword/status strip reaches the lanes, pinned as text
// (the lanes have no DOM runner). The point is the memo: `React.memo(SeatLane)`
// skips a lane only while every prop keeps its identity, and a statics-derived
// view built inline would be a fresh Map on every commit and every hover. So
// Tabletop builds it through the per-state cache AND the content-signature
// stabiliser, and hands it to every lane; SeatLane looks each card up and
// passes it to both card renderers, never to the rail's thumbnails.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const dir = fileURLToPath(new URL('..', import.meta.url));
const code = (name) => readFileSync(`${dir}/${name}`, 'utf8')
  .split('\n').filter(l => !/^\s*(\/\/|\*|\/\*)/.test(l)).join('\n');

const TABLETOP = code('Tabletop.jsx');
const LANE = code('SeatLane.jsx');
const WIDGET = code('CardWidget.jsx');

describe('Tabletop builds the views once per state and keeps them stable', () => {
  it('caches per state, stabilises by content, and passes them to every lane', () => {
    expect(TABLETOP).toContain('live: new Map()');
    expect(TABLETOP).toMatch(/^const stableLiveViews = createLiveViewMemo\(\);$/m);
    expect(TABLETOP).toContain('const liveViewsOf = (seatId) => cachedView(laneViews.live, seatId, () => stableLiveViews(seatId, liveViewsForSeat(gameState, computeStatics(gameState), seatId)));');
    const laneProps = TABLETOP.slice(TABLETOP.indexOf('const laneProps = (seatId) => {'), TABLETOP.indexOf('const activeSeatView'));
    expect(laneProps).toContain('liveViews: liveViewsOf(seatId),');
    expect(TABLETOP).toContain("liveViews={liveViewsOf('ai')}");
    expect(TABLETOP).toContain("liveViews={liveViewsOf('player')}");
    // never built inline
    expect(TABLETOP.match(/liveViewsForSeat\(/g)).toHaveLength(1);
  });

  it('the draw-revealed hand ids are cached per state too (they defeated every opponent lane\'s memo)', () => {
    expect(TABLETOP).toContain('revealed: new Map()');
    expect(TABLETOP).toContain('revealedHandIds: revealedIdsOf(seatId),');
    expect(TABLETOP).toContain("revealedHandIds={revealedIdsOf('ai')}");
    expect(TABLETOP).not.toMatch(/revealedHandIds[:=]\{?\(gameState/);
  });
});

describe('SeatLane hands each card its view', () => {
  it('looks the card up and passes it to LiteCard and CardWidget', () => {
    expect(LANE).toContain('const live = liveViews?.get(card.instanceId) || null;');
    expect(LANE).toContain('<LiteCard key={card.instanceId} card={card} live={live} onHover={handlers.hover} />');
    const widget = LANE.slice(LANE.indexOf('<CardWidget\n          key={card.instanceId}'), LANE.indexOf('{attached.length > 0 && ('));
    expect(widget).toContain('live={live}');
    expect(LANE).toContain('{live && <KeywordBadges view={live} tapped={card.tapped} walker={walker} />}');
  });

  it('the rail\'s thumbnails draw none', () => {
    const rail = LANE.slice(LANE.indexOf("if (layout === 'rail')"), LANE.indexOf("if (layout === 'lane')"));
    expect(rail.length).toBeGreaterThan(100);
    expect(rail).not.toContain('KeywordBadges');
    expect(rail).not.toContain('liveViews');
  });
});

describe('CardWidget and the renderer', () => {
  it('CardWidget draws the badges on the battlefield only', () => {
    expect(WIDGET).toContain("{zone === 'battlefield' && live && <KeywordBadges view={live} tapped={tapped} walker={isPlaneswalker(card)} />}");
    expect(WIDGET).toContain("!(zone === 'battlefield' && live?.pt)");
  });

  it('KeywordBadges is hook-free (LiteCard draws it) and the model has no React', () => {
    expect(code('KeywordBadges.jsx')).not.toMatch(/\buse[A-Z]\w*\(/);
    expect(readFileSync(`${dir}/keywordBadges.js`, 'utf8')).not.toMatch(/from 'react'/);
  });
});
