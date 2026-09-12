import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';

/**
 * The hovered planeswalker, large, following the cursor. 0.6.4.
 *
 * The sibling of `CardPreview` (0.4.4 A6) and deliberately the same gesture:
 * hovering a small image anywhere in the app pops a readable copy near the
 * pointer. The portraits are 768x1024 and the places they are shown are 34px
 * to 58px across, so almost none of what makes them worth having is visible
 * until you do this.
 *
 * Two differences from CardPreview, both forced by where this one is used:
 *
 *   * It mounts only WHILE hovered, because unlike the table's single
 *     always-mounted CardPreview these hang off individual portraits and there
 *     can be eight on screen at once. A permanent mousemove listener per
 *     portrait is not worth the popup.
 *   * That means it has no cursor position on its first frame, which would
 *     show nothing until the pointer moved a pixel — so the opening position
 *     is handed in from the mouseenter event that mounted it.
 *
 * It renders through a PORTAL to `document.body`, which is not decoration. Its
 * host `OpponentPortrait` clips to a circle with `overflow: hidden`, and dims
 * inactive roster tiles with a `filter` — and a filtered ancestor becomes the
 * containing block for `position: fixed`, so an in-tree popup would be clipped
 * to a 54px circle on exactly the tiles the roster spends most of its time
 * showing. The portal makes it immune to whatever any host does.
 */
const W = 330;                 // 3:4 at this width is 440 tall — readable, not a wall
const H = Math.round(W * 4 / 3);
const GAP = 18;

export default function PortraitPreview({ opponent, url, initialPos = null }) {
  const [pos, setPos] = useState(initialPos);

  useEffect(() => {
    const onMove = (e) => setPos({ x: e.clientX, y: e.clientY });
    window.addEventListener('mousemove', onMove);
    return () => window.removeEventListener('mousemove', onMove);
  }, []);

  if (!opponent || !pos) return null;

  const accent = opponent.accent;
  const total = H + 86;                 // portrait plus the caption block below it

  // Flip to whichever side of the cursor has room, and never run off the top or
  // bottom — the roster sits low on the home screen and the nameplate sits hard
  // against the top of the table, so both edges are real cases.
  const spaceRight = window.innerWidth - pos.x;
  const left = spaceRight > W + GAP * 2 ? pos.x + GAP : Math.max(GAP, pos.x - W - GAP);
  const top = Math.min(
    Math.max(GAP, pos.y - total / 2),
    Math.max(GAP, window.innerHeight - total - GAP)
  );

  return createPortal(
    <div
      aria-hidden="true"
      style={{
        position: 'fixed', left, top, width: W, zIndex: 3200,
        pointerEvents: 'none',           // never eat a click meant for the tile
        borderRadius: '16px', overflow: 'hidden',
        border: `1px solid ${accent}66`,
        background: 'linear-gradient(180deg, rgba(12,8,20,0.97), rgba(6,4,11,0.99))',
        boxShadow: `0 18px 48px rgba(0,0,0,0.9), 0 0 34px ${accent}2e`,
        fontFamily: 'Outfit, Inter, sans-serif'
      }}
    >
      {url ? (
        <img
          src={url}
          alt=""
          style={{ width: '100%', height: H, objectFit: 'cover', objectPosition: 'center top', display: 'block' }}
        />
      ) : (
        <div style={{
          width: '100%', height: H, display: 'flex', alignItems: 'center', justifyContent: 'center',
          background: `radial-gradient(circle at 50% 30%, ${accent}38, rgba(8,5,14,0.95) 70%)`
        }}>
          <span style={{
            fontSize: '7rem', fontWeight: 900, color: accent, letterSpacing: '-0.04em',
            textShadow: `0 0 40px ${accent}66`, lineHeight: 1
          }}>
            {opponent.short.slice(0, 1)}
          </span>
        </div>
      )}

      <div style={{ padding: '11px 14px 13px' }}>
        <div style={{ display: 'flex', alignItems: 'baseline', gap: '8px', flexWrap: 'wrap' }}>
          <span style={{ fontSize: '1.02rem', fontWeight: 900, color: 'var(--text-heading)', letterSpacing: '-0.02em' }}>
            {opponent.name}
          </span>
          <span style={{
            fontSize: '0.6rem', fontWeight: 800, color: accent,
            textTransform: 'uppercase', letterSpacing: '0.08em'
          }}>
            {opponent.style}
          </span>
        </div>
        <div style={{ fontSize: '0.76rem', color: 'var(--text-secondary)', marginTop: '3px', lineHeight: 1.4 }}>
          {opponent.tagline}
        </div>
      </div>
    </div>,
    document.body
  );
}
