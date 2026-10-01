import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { BOARD_LAYOUT_EVENT } from './laneDensity';
import { combatBarHole } from './combatBarModel';

/**
 * Arena-style block assignment lines (0.4.3).
 *
 * Reported from live play: with several attackers coming in, the block
 * assignments were invisible. Clicking a blocker and then an attacker already
 * worked — what was missing was any way to SEE what you had assigned, or to
 * tell two assignments apart before committing to damage.
 *
 * This draws one line per declared block, blocker → attacker, over the whole
 * viewport. It is purely a read of the board: it owns no game state, decides
 * nothing, and is never on the path that resolves combat. If it fails to find
 * a card's element it simply draws no line for it.
 *
 * Its own hooks live here rather than in Tabletop deliberately — architecture
 * rule 3, and the standing HMR gotcha that changing Tabletop's hook count
 * mid-game resets the match.
 *
 * Positions come from `[data-cm-card="<instanceId>"]` on the battlefield card
 * wrappers, measured with getBoundingClientRect and refreshed on scroll,
 * resize, and whenever the assignments change.
 *
 * 0.51.0 — the armed blocker's ring is a dashed frame round the card's DRAWN
 * box (it was a circle of fixed radius, 30–38px: wider than the card on a
 * lane fitted down at 1366, over its name and P/T, and smaller than it at
 * 1920, through its keyword chips). And no line strikes through the combat
 * bar: the layer sits above the board (zIndex 1400), so an arrow from an
 * opponent's attacker to my blocker crossed the bar's hint text; the bar's
 * box is cut out of the layer (`combatBarHole`, a mask), so the arrow passes
 * under it.
 */
export default function BlockAssignmentLines({ pairs = [], activeBlockerId = null }) {
  const [segments, setSegments] = useState([]);
  const [hole, setHole] = useState(null);
  const frame = useRef(0);

  // The effects depend on this string, NOT on `pairs`. The caller derives the
  // array during render, so it is a new reference every time; depending on the
  // reference re-runs the effect on every render, and since the effect calls
  // setSegments with a fresh array that is a render loop.
  const pairKey = pairs.map(p => `${p.blockerId}>${p.attackerId}`).join('|');

  // The measurement, re-run whenever anything could have moved it.
  useLayoutEffect(() => {
    const measure = () => {
      const centerOf = (instanceId) => {
        const el = document.querySelector(`[data-cm-card="${cssEscape(instanceId)}"]`);
        if (!el) return null;
        const r = el.getBoundingClientRect();
        if (r.width === 0 && r.height === 0) return null;
        // 0.51.0 — and the card's drawn box, for the armed ring.
        const d = (el.querySelector('.mtg-card') || el).getBoundingClientRect();
        return { x: r.left + r.width / 2, y: r.top + r.height / 2, box: { l: d.left, t: d.top, w: d.width, h: d.height } };
      };

      const next = [];
      pairs.forEach(({ blockerId, attackerId }) => {
        const from = centerOf(blockerId);
        const to = centerOf(attackerId);
        if (from && to) next.push({ key: `${blockerId}->${attackerId}`, from, to });
      });

      const active = activeBlockerId ? centerOf(activeBlockerId) : null;
      setSegments(next.map(s => ({ ...s, active: false })).concat(
        active ? [{ key: `active:${activeBlockerId}`, from: active, to: active, active: true }] : []
      ));
      setHole(combatBarHole());
    };

    // rAF-coalesced, because scroll fires far more often than the layout
    // changes. Only for scroll/resize: the FIRST measurement runs
    // synchronously, since useLayoutEffect already runs after layout is
    // committed. Waiting a frame for it would show a frame without lines, and
    // rAF does not fire at all in a page that is not compositing.
    const schedule = () => {
      cancelAnimationFrame(frame.current);
      frame.current = requestAnimationFrame(measure);
    };

    measure();
    window.addEventListener('scroll', schedule, true);
    window.addEventListener('resize', schedule);
    // 0.51.0 (fix pass) — a lane re-levelled or resized (SeatLane.jsx): the
    // cards moved with no window resize, so measure again.
    window.addEventListener(BOARD_LAYOUT_EVENT, schedule);
    return () => {
      cancelAnimationFrame(frame.current);
      window.removeEventListener('scroll', schedule, true);
      window.removeEventListener('resize', schedule);
      window.removeEventListener(BOARD_LAYOUT_EVENT, schedule);
    };
  }, [pairKey, activeBlockerId]);  // eslint-disable-line react-hooks/exhaustive-deps

  // Cards animate in, so the first measurement can catch them mid-transition.
  // A timer rather than rAF, for the same reason as above.
  useEffect(() => {
    const t = setTimeout(() => window.dispatchEvent(new Event('resize')), 150);
    return () => clearTimeout(t);
  }, [pairKey]);

  if (segments.length === 0) return null;

  return (
    <svg
      aria-hidden="true"
      style={{
        position: 'fixed', inset: 0, width: '100vw', height: '100vh',
        pointerEvents: 'none', zIndex: 1400
      }}
    >
      <defs>
        <marker id="cm-block-arrow" markerWidth="8" markerHeight="8" refX="6" refY="3"
          orient="auto" markerUnits="strokeWidth">
          <path d="M0,0 L0,6 L7,3 z" fill="#38bdf8" />
        </marker>
        {hole && <BarHoleMask id="cm-block-hole" hole={hole} />}
      </defs>
      <g mask={hole ? 'url(#cm-block-hole)' : undefined}>
      {segments.map(seg => (
        seg.active
          ? (
            // The blocker waiting for an attacker: a pulsing ring, not a
            // line — 0.51.0: a dashed frame 5px out from the card's drawn
            // box, marching and pulsing, whatever the lane's scale.
            <rect
              key={seg.key}
              data-cm-armed-ring="1"
              x={seg.from.box.l - 5} y={seg.from.box.t - 5}
              width={seg.from.box.w + 10} height={seg.from.box.h + 10}
              rx={Math.max(6, Math.round(seg.from.box.w * 0.09))}
              fill="none" stroke="#facc15" strokeWidth="3" strokeDasharray="6 5" opacity="0.95"
            >
              <animate attributeName="stroke-dashoffset" values="0;-22" dur="1.4s" repeatCount="indefinite" />
              <animate attributeName="opacity" values="0.95;0.55;0.95" dur="1.4s" repeatCount="indefinite" />
            </rect>
          )
          : (
            <g key={seg.key}>
              {/* A dark under-stroke keeps the line readable over card art. */}
              <line
                x1={seg.from.x} y1={seg.from.y} x2={seg.to.x} y2={seg.to.y}
                stroke="rgba(2, 6, 23, 0.85)" strokeWidth="6" strokeLinecap="round"
              />
              <line
                x1={seg.from.x} y1={seg.from.y} x2={seg.to.x} y2={seg.to.y}
                stroke="#38bdf8" strokeWidth="2.5" strokeLinecap="round"
                markerEnd="url(#cm-block-arrow)"
              />
              <circle cx={seg.from.x} cy={seg.from.y} r="5" fill="#38bdf8" stroke="rgba(2,6,23,0.85)" strokeWidth="2" />
            </g>
          )
      ))}
      </g>
    </svg>
  );
}

/** 0.51.0 — an SVG mask: everything, less the combat bar's box (`combatBarHole`, rounded like the bar). */
export function BarHoleMask({ id, hole }) {
  return (
    <mask id={id} maskUnits="userSpaceOnUse" x="0" y="0" width="100%" height="100%">
      <rect x="0" y="0" width="100%" height="100%" fill="white" />
      <rect data-cm-bar-hole="1" x={hole.x} y={hole.y} width={hole.w} height={hole.h} rx="12" fill="black" />
    </mask>
  );
}

// instanceIds are generated, but a selector is a selector: escape rather than
// trust the id never grows a character CSS treats as syntax.
const cssEscape = (value) =>
  (window.CSS && window.CSS.escape) ? window.CSS.escape(value) : String(value).replace(/["\\]/g, '\\$&');
