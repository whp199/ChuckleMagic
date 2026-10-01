import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { BOARD_LAYOUT_EVENT } from './laneDensity';

/**
 * Stack object → target arrows (2026-09-19).
 *
 * Reported from a four-seat game against Gemini: "it wasn't clear which
 * spells on the stack were targeting which permanents or other spells on the
 * stack". The stack panel's cascade named a target in a 0.42rem strip at the
 * foot of a 90px card, and only when the id sat on the human's or the first
 * AI's battlefield. With three opponents and a counter war the strip is not
 * enough: the eye needs to be led from the spell to the thing.
 *
 * This is the third sibling of `BlockAssignmentLines` (blocker → attacker)
 * and `AttackLines` (attacker → defender): one arrow per target of every
 * object on the stack, from the cascade item to the permanent, the player or
 * the other stack object it is aimed at, in the caster's colour, with a ring
 * around the targeted card. Hovering a cascade item leaves only its arrows
 * bright. Same shape as its siblings, for the same reasons:
 *
 *  - it OWNS NO GAME STATE. Tabletop derives the list during render from
 *    `stackTargetsOf` (engine/stackTargets.js); an arrow whose endpoints
 *    cannot be measured is simply not drawn;
 *  - its hooks live here, not in Tabletop (architecture rule 3, and the
 *    standing HMR gotcha that changing Tabletop's hook count mid-game resets
 *    the match);
 *  - positions come from `[data-cm-stack-item="<instanceId>"]` on the
 *    cascade items, `[data-cm-card="<instanceId>"]` on the battlefield card
 *    wrappers and `[data-cm-seat="<seatId>"]` on each lane's nameplate
 *    (SeatLane.jsx), measured with getBoundingClientRect and refreshed on
 *    scroll, resize and whenever the arrows change.
 *
 * Unlike AttackLines it draws at TWO seats as well: "which permanent" is
 * information at any table size.
 *
 * `lines`: [{ fromStackId, toCardId | toStackId | toSeat, color, top, label }]
 */
export default function StackTargetLines({ lines = [] }) {
  const [segments, setSegments] = useState([]);
  const [hoverId, setHoverId] = useState(null);
  const frame = useRef(0);

  // The effects depend on this STRING, not on `lines`: the caller derives the
  // array during render, so depending on the reference re-runs the effect on
  // every render, and the effect calls setSegments with a fresh array — a
  // render loop. (The trap both siblings document.)
  const lineKey = lines.map(l => `${l.fromStackId}>${l.toCardId || l.toStackId || l.toSeat}:${l.color}:${l.top ? 1 : 0}`).join('|');
  const on = lines.length > 0;

  useLayoutEffect(() => {
    if (!on) return undefined;
    const measure = () => {
      const rectOf = (selector) => {
        const el = document.querySelector(selector);
        if (!el) return null;
        const r = el.getBoundingClientRect();
        if (r.width === 0 && r.height === 0) return null;
        // Scrolled out of the window: an arrow to a point off-screen reads as
        // an arrow to whatever happens to sit at the edge.
        if (r.bottom < 0 || r.right < 0 || r.top > window.innerHeight || r.left > window.innerWidth) return null;
        return r;
      };
      const stackRect = (id) => rectOf(`[data-cm-stack-item="${cssEscape(id)}"]`);
      const cardRect = (id) => rectOf(`[data-cm-card="${cssEscape(id)}"]`);
      const seatRect = (id) => rectOf(`[data-cm-seat="${cssEscape(id)}"]`);

      const next = [];
      lines.forEach(({ fromStackId, toCardId, toStackId, toSeat, color, top, label }) => {
        const fromR = stackRect(fromStackId);
        const toR = toCardId ? cardRect(toCardId) : toStackId ? stackRect(toStackId) : toSeat ? seatRect(toSeat) : null;
        if (!fromR || !toR) return;
        const from = { x: fromR.left + fromR.width / 2, y: fromR.bottom - 4 };
        const toCenter = { x: toR.left + toR.width / 2, y: toR.top + toR.height / 2 };
        // A stack → stack arrow leaves from the top edge and lands on the
        // target's top edge, arcing over the cascade: the items overlap by
        // 24px, so an arrow clipped to a side edge is a 25px stub.
        const start = toStackId ? { x: from.x, y: fromR.top + 4 } : from;
        const to = toStackId ? { x: toCenter.x, y: toR.top - 4 } : clipToRect(toR, start, 5);
        next.push({
          key: `${fromStackId}->${toCardId || toStackId || toSeat}`,
          from: start, to, control: controlPoint(start, to, toCenter, !!toStackId),
          ring: toCardId ? toR : null, color, top, label, fromStackId
        });
      });
      setSegments(next);
    };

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
  }, [lineKey, on]);  // eslint-disable-line react-hooks/exhaustive-deps

  // Cards animate in, and the cascade's top item scales up; the first
  // measurement can catch either mid-transition.
  useEffect(() => {
    if (!on) return undefined;
    const t = setTimeout(() => window.dispatchEvent(new Event('resize')), 220);
    return () => clearTimeout(t);
  }, [lineKey, on]);

  // Hovering a cascade item picks out its arrows. Read off the document so
  // Tabletop needs no state for it.
  useEffect(() => {
    if (!on) return undefined;
    const over = (e) => {
      const item = e.target?.closest?.('[data-cm-stack-item]');
      setHoverId(item ? item.getAttribute('data-cm-stack-item') : null);
    };
    const out = (e) => {
      const item = e.target?.closest?.('[data-cm-stack-item]');
      if (item && !item.contains(e.relatedTarget)) setHoverId(null);
    };
    document.addEventListener('pointerover', over);
    document.addEventListener('pointerout', out);
    return () => {
      document.removeEventListener('pointerover', over);
      document.removeEventListener('pointerout', out);
    };
  }, [on]);

  if (!on || segments.length === 0) return null;

  const colors = [...new Set(segments.map(s => s.color))];

  return (
    <svg
      aria-hidden="true"
      data-cm-stack-lines="1"
      style={{
        position: 'fixed', inset: 0, width: '100vw', height: '100vh',
        pointerEvents: 'none', zIndex: 1388
      }}
    >
      <defs>
        {colors.map(color => (
          <marker key={color} id={markerId(color)} markerWidth="9" markerHeight="9" refX="7" refY="3.5"
            orient="auto" markerUnits="strokeWidth">
            <path d="M0,0 L0,7 L8,3.5 z" fill={color} />
          </marker>
        ))}
      </defs>
      {segments.map(seg => {
        const dim = hoverId !== null && hoverId !== seg.fromStackId;
        const d = `M${seg.from.x},${seg.from.y} Q${seg.control.x},${seg.control.y} ${seg.to.x},${seg.to.y}`;
        const width = Math.max(30, 6.6 * (seg.label || '').length + 14);
        const lx = seg.to.x + (seg.control.x - seg.to.x) * 0.35;
        const ly = seg.to.y + (seg.control.y - seg.to.y) * 0.35;
        return (
          <g key={seg.key} opacity={dim ? 0.22 : (seg.top || hoverId === seg.fromStackId ? 1 : 0.7)}
            style={{ transition: 'opacity 0.15s ease' }}>
            {seg.ring && (
              <rect
                x={seg.ring.left - 3} y={seg.ring.top - 3} width={seg.ring.width + 6} height={seg.ring.height + 6}
                rx="9" fill="none" stroke={seg.color} strokeWidth="2.5" strokeDasharray="8 6"
              >
                <animate attributeName="stroke-dashoffset" from="0" to="-28" dur="1.4s" repeatCount="indefinite" />
              </rect>
            )}
            <path d={d} fill="none" stroke="rgba(2, 6, 23, 0.85)" strokeWidth="6" strokeLinecap="round" />
            <path d={d} fill="none" stroke={seg.color} strokeWidth="2.5" strokeLinecap="round"
              markerEnd={`url(#${markerId(seg.color)})`} />
            <circle cx={seg.from.x} cy={seg.from.y} r="4.5" fill={seg.color} stroke="rgba(2,6,23,0.85)" strokeWidth="2" />
            {seg.label && (
              <g>
                <rect
                  x={lx - width / 2} y={ly - 9} width={width} height="18" rx="6"
                  fill="rgba(7, 5, 12, 0.92)" stroke={seg.color} strokeOpacity="0.55" strokeWidth="1"
                />
                <text
                  x={lx} y={ly + 4} textAnchor="middle"
                  fill={seg.color} fontSize="10" fontWeight="700"
                  fontFamily="Outfit, Inter, sans-serif"
                >
                  {seg.label}
                </text>
              </g>
            )}
          </g>
        );
      })}
    </svg>
  );
}

// The arrowhead stops at the target's edge, a few px short, on the line from
// its centre back toward the arrow's start.
const clipToRect = (rect, from, pad = 0) => {
  const cx = rect.left + rect.width / 2;
  const cy = rect.top + rect.height / 2;
  const dx = from.x - cx;
  const dy = from.y - cy;
  if (dx === 0 && dy === 0) return { x: cx, y: cy };
  const sx = dx !== 0 ? (rect.width / 2 + pad) / Math.abs(dx) : Infinity;
  const sy = dy !== 0 ? (rect.height / 2 + pad) / Math.abs(dy) : Infinity;
  const s = Math.min(sx, sy, 1);
  return { x: cx + dx * s, y: cy + dy * s };
};

// A gentle arc rather than a straight line, so two arrows to neighbouring
// cards stay tellable apart; the stack → stack arc bows upward, over the
// cascade.
const controlPoint = (from, to, toCenter, overCascade) => {
  const mx = (from.x + to.x) / 2;
  const my = (from.y + to.y) / 2;
  if (overCascade) return { x: mx, y: Math.min(from.y, to.y) - Math.max(44, Math.abs(to.x - from.x) * 0.6) };
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const len = Math.hypot(dx, dy) || 1;
  const bow = Math.min(60, len * 0.16);
  // Perpendicular, on the side away from the target's centre line.
  const side = toCenter.x >= from.x ? -1 : 1;
  return { x: mx + (-dy / len) * bow * side, y: my + (dx / len) * bow * side };
};

const markerId = (color) => `cm-stack-arrow-${String(color).replace(/[^a-z0-9]/gi, '')}`;

// instanceIds and seat ids are generated or fixed, but a selector is a
// selector: escape rather than trust the value never grows a character CSS
// treats as syntax.
const cssEscape = (value) =>
  (window.CSS && window.CSS.escape) ? window.CSS.escape(value) : String(value).replace(/["\\]/g, '\\$&');
