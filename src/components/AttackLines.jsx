import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { BOARD_LAYOUT_EVENT } from './laneDensity';
import { combatBarHole } from './combatBarModel';
import { BarHoleMask } from './BlockAssignmentLines';

/**
 * Attacker → defender lines (four-seat series, step 4A; plan §6.4).
 *
 * `BlockAssignmentLines` (0.4.3) answers "what is blocking what". At a pod
 * the harder question comes one step earlier: with three opponents, "who is
 * this creature swinging at" is invisible on the board — the only record is
 * `attackingPlayer` on the card, and a marked attacker's is
 * `proposedDefender`, which nothing draws at all. This is the sibling
 * overlay for that half of combat: one line per attacking or marked creature,
 * from the creature to the seat (or the planeswalker) it attacks, with the
 * defender's name at the far end (`→ you` / `→ Liliana`).
 *
 * Deliberately the same shape as its sibling, for the same reasons:
 *
 *  - it OWNS NO GAME STATE. Tabletop derives the list during render from
 *    `attacking`/`attackingPlayer`/`proposedAttack`/`proposedDefender`; a
 *    line whose endpoints cannot be measured is simply not drawn;
 *  - its hooks live here, not in Tabletop (architecture rule 3, and the
 *    standing HMR gotcha that changing Tabletop's hook count mid-game resets
 *    the match);
 *  - positions come from `[data-cm-card="<instanceId>"]` on the battlefield
 *    card wrappers and `[data-cm-seat="<seatId>"]` on each lane's nameplate
 *    (SeatLane.jsx), measured with getBoundingClientRect and refreshed on
 *    scroll, resize and whenever the lines change.
 *
 * AT TWO SEATS IT DRAWS NOTHING. There is only ever one thing to attack, so
 * a line would be decoration, not information — and the wave's N=2 DOM diff
 * is the gate for this step. Tabletop passes an empty list while
 * `liveSeats <= 2`; the component also refuses one itself (`enabled`), so a
 * future caller cannot reintroduce the delta by accident.
 *
 * 0.51.0 — like its sibling, it cuts the combat bar's box out of itself
 * (`combatBarHole`, `BarHoleMask`): a line from a lane above the bar to a
 * seat below it struck through the bar's text.
 */
export default function AttackLines({ lines = [], enabled = true }) {
  const [segments, setSegments] = useState([]);
  const [hole, setHole] = useState(null);
  const frame = useRef(0);

  // The effects depend on this STRING, not on `lines`: the caller derives the
  // array during render, so depending on the reference re-runs the effect on
  // every render, and the effect calls setSegments with a fresh array — a
  // render loop. (The same trap `BlockAssignmentLines` documents.)
  const lineKey = lines.map(l => `${l.attackerId}>${l.walkerId || l.defenderSeat}:${l.label}`).join('|');
  const on = enabled && lines.length > 0;

  useLayoutEffect(() => {
    // Nothing to draw: measure nothing and subscribe to nothing. Whatever
    // was measured last stays in state and is simply not rendered (the
    // `!on` guard below) — clearing it here would be a setState in an
    // effect body, which is a cascading render for no gain.
    if (!on) return undefined;
    const measure = () => {
      const rectOf = (selector) => {
        const el = document.querySelector(selector);
        if (!el) return null;
        const r = el.getBoundingClientRect();
        if (r.width === 0 && r.height === 0) return null;
        return r;
      };
      const cardCenter = (instanceId) => {
        const r = rectOf(`[data-cm-card="${cssEscape(instanceId)}"]`);
        return r ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : null;
      };
      const seatAnchor = (seatId) => {
        const r = rectOf(`[data-cm-seat="${cssEscape(seatId)}"]`);
        return r ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : null;
      };

      const next = [];
      lines.forEach(({ attackerId, defenderSeat, walkerId, label, proposed }) => {
        const from = cardCenter(attackerId);
        const to = (walkerId && cardCenter(walkerId)) || seatAnchor(defenderSeat);
        if (from && to) next.push({ key: `${attackerId}->${walkerId || defenderSeat}`, from, to, label, proposed });
      });
      setSegments(next);
      setHole(combatBarHole());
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

  // Cards animate in, so the first measurement can catch one mid-transition.
  useEffect(() => {
    if (!on) return undefined;
    const t = setTimeout(() => window.dispatchEvent(new Event('resize')), 150);
    return () => clearTimeout(t);
  }, [lineKey, on]);

  if (!on || segments.length === 0) return null;

  return (
    <svg
      aria-hidden="true"
      data-cm-attack-lines="1"
      style={{
        position: 'fixed', inset: 0, width: '100vw', height: '100vh',
        pointerEvents: 'none', zIndex: 1390
      }}
    >
      <defs>
        <marker id="cm-attack-arrow" markerWidth="9" markerHeight="9" refX="7" refY="3.5"
          orient="auto" markerUnits="strokeWidth">
          <path d="M0,0 L0,7 L8,3.5 z" fill="#f43f5e" />
        </marker>
        {hole && <BarHoleMask id="cm-attack-hole" hole={hole} />}
      </defs>
      {segments.map(seg => {
        // The badge sits just short of the defender end, where the eye lands
        // after following the line: "→ you", "→ Liliana".
        const bx = seg.from.x + (seg.to.x - seg.from.x) * 0.72;
        const by = seg.from.y + (seg.to.y - seg.from.y) * 0.72;
        const width = Math.max(38, 7.4 * (seg.label || '').length + 16);
        return (
          <g key={seg.key} opacity={seg.proposed ? 0.75 : 1}>
            {/* 0.51.0 — the line passes under the combat bar; its label stays readable wherever it lands. */}
            <g mask={hole ? 'url(#cm-attack-hole)' : undefined}>
              <line
                x1={seg.from.x} y1={seg.from.y} x2={seg.to.x} y2={seg.to.y}
                stroke="rgba(2, 6, 23, 0.85)" strokeWidth="6" strokeLinecap="round"
              />
              <line
                x1={seg.from.x} y1={seg.from.y} x2={seg.to.x} y2={seg.to.y}
                stroke="#f43f5e" strokeWidth="2.5" strokeLinecap="round"
                strokeDasharray={seg.proposed ? '7 5' : undefined}
                markerEnd="url(#cm-attack-arrow)"
              />
              <circle cx={seg.from.x} cy={seg.from.y} r="5" fill="#f43f5e" stroke="rgba(2,6,23,0.85)" strokeWidth="2" />
            </g>
            {seg.label && (
              <g>
                <rect
                  x={bx - width / 2} y={by - 10} width={width} height="20" rx="6"
                  fill="rgba(7, 5, 12, 0.92)" stroke="rgba(244, 63, 94, 0.5)" strokeWidth="1"
                />
                <text
                  x={bx} y={by + 4} textAnchor="middle"
                  fill="#fda4af" fontSize="11" fontWeight="700"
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

// instanceIds and seat ids are generated or fixed, but a selector is a
// selector: escape rather than trust the value never grows a character CSS
// treats as syntax.
const cssEscape = (value) =>
  (window.CSS && window.CSS.escape) ? window.CSS.escape(value) : String(value).replace(/["\\]/g, '\\$&');
