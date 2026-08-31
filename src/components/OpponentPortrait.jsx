import { useState } from 'react';
import { portraitFor } from '../services/portraits';
import PortraitPreview from './PortraitPreview';

// One opponent's face, wherever it is shown. Renders the generated portrait
// from `src/assets/planeswalkers/` if one has been added, and an accent-tinted
// monogram sigil if not — so an empty portrait folder looks deliberate rather
// than broken. `shape` picks between the circular HUD avatar and the 3:4
// roster tile.
//
// 0.6.4 added the two props that let the portraits actually be seen:
//
//   `fill`    — take the width of the container instead of a fixed `size`, so
//               the home-screen roster grows with the window rather than
//               staying thumbnail-sized on a 27" display. `size` still sets the
//               MINIMUM and still drives the sigil's type scale.
//   `preview` — pop a large cursor-following copy on hover, the same gesture
//               cards already have. The hover state lives here rather than in
//               the screens: `PortraitPreview` mounts only while hovered, and
//               a component that owns its own popup can be dropped anywhere
//               without threading state up (architecture rule 3 — Tabletop's
//               hook list stays alone).
export default function OpponentPortrait({
  opponent,
  size = 48,
  shape = 'circle',
  style = {},
  dim = false,
  fill = false,
  preview = false
}) {
  const [hover, setHover] = useState(null);   // the mouseenter position, or null

  const url = portraitFor(opponent.id);
  const circle = shape === 'circle';
  const width = size;
  const height = circle ? size : Math.round(size * 4 / 3);

  const frame = {
    width: fill ? '100%' : `${width}px`,
    // `size` becomes the FLOOR in fill mode, never the value. Without this a
    // narrow container makes a "fill" portrait smaller than the fixed
    // thumbnail it replaced, which is the opposite of the point.
    minWidth: fill ? `${width}px` : undefined,
    height: fill ? 'auto' : `${height}px`,
    aspectRatio: fill ? (circle ? '1 / 1' : '3 / 4') : undefined,
    borderRadius: circle ? '50%' : '12px',
    overflow: 'hidden',
    flexShrink: 0,
    position: 'relative',
    border: `1.5px solid ${opponent.accent}66`,
    boxShadow: `0 0 ${Math.round(size / 3)}px ${opponent.accent}33`,
    filter: dim ? 'saturate(0.35) brightness(0.7)' : 'none',
    transition: 'filter 0.25s ease, box-shadow 0.25s ease, border-color 0.25s ease',
    ...style
  };

  const hoverProps = preview
    ? {
        onMouseEnter: (e) => setHover({ x: e.clientX, y: e.clientY }),
        onMouseLeave: () => setHover(null)
      }
    : {};

  const popup = preview && hover
    ? <PortraitPreview opponent={opponent} url={url} initialPos={hover} />
    : null;

  if (url) {
    return (
      <div style={frame} {...hoverProps}>
        <img
          src={url}
          alt={opponent.name}
          style={{ width: '100%', height: '100%', objectFit: 'cover', objectPosition: 'center top', display: 'block' }}
        />
        {popup}
      </div>
    );
  }

  return (
    <div
      style={{
        ...frame,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: `radial-gradient(circle at 50% 30%, ${opponent.accent}38, rgba(8, 5, 14, 0.95) 70%)`
      }}
      {...hoverProps}
    >
      <span style={{
        fontFamily: 'Outfit',
        fontWeight: 900,
        fontSize: `${Math.max(11, Math.round(size * 0.42))}px`,
        color: opponent.accent,
        letterSpacing: '-0.04em',
        textShadow: `0 0 ${Math.round(size / 4)}px ${opponent.accent}66`,
        lineHeight: 1
      }}>
        {opponent.short.slice(0, 1)}
      </span>
      {popup}
    </div>
  );
}
