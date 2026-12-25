import { publicExileCard } from '../engine/concealedCard';
import CommandZoneView from './CommandZoneView';
import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Eye, RefreshCw, Shuffle, Pin } from 'lucide-react';
import CardWidget from './CardWidget';
import KeywordBadges from './KeywordBadges.jsx';
import AttachmentFan from './AttachmentFan';
import PlayerNameplate from './PlayerNameplate';
import { PLAYER_COUNTER_NOTES, otherPlayerCounters } from './playerCounterChips';
import { MANA_COLORS, normalizeCounters, counterTypeMeta, counterChipLabel } from '../services/rules';
import { isPlaneswalker, loyaltyOf } from '../engine/planeswalkers';
import { isBattle, defenseOf, protectorOf } from '../engine/battles';
import { stackPermanents } from '../services/stackPermanents';
import { isAura } from '../engine/auras';
import { isEquipment } from '../engine/equipment';
import { labelFor } from '../engine/seats';
import { hoverSourceProps } from './hoverGuard';
import CardHover from './CardHover';
import { DENSITY, POD_DENSITY, POD_METRICS, BOARD_LAYOUT_EVENT, LANE_SETTLE_MS, chipScale, laneDensity, sameFieldBox, settler, tapPad } from './laneDensity';

// 0.9.0 W1 1G — ONE lane for every seat at the table (the four-seat plan,
// §10.1 and §10.6 item 1).
//
// Until this step the AI opponent's row and the player's row were two copies
// of the same ~550 lines inside Tabletop.jsx, different only in their tint,
// their third column (the opponent's hand vs the sandbox actions), the
// player's drag/draw/shuffle affordances and the position of the nameplate.
// A pod needs the opponent row three times, so the row becomes a component
// rendered once per seat, and the two-player screen is that component
// rendered twice — PIXEL-IDENTICAL to what the two rows drew (the gate for
// this step is a DOM dump diff against the wave-1 baseline, so every style
// object below keeps its keys in the order the rows had them, and every
// attribute keeps its position).
//
// The seat's STATE stays in Tabletop (architecture rule 3: extract AROUND the
// state model). This component takes:
//   - `seatId`             — the seat it draws ('player' | 'ai' | 'ai2' | …);
//                            every handler that needs a side gets THIS id
//   - `variant`            — 'mine' (the seat the camera sits at) or
//                            'opponent'; every visual difference between the
//                            two rows branches on the variant, never on the id
//   - the seat's slices of game state, each passed as the SAME reference the
//     state holds (battlefield, hand, library, graveyard, exile, command
//     zone, mana pool, protection) plus a few plain scalars (life, counts)
//   - `fields`             — every seat's battlefield as `[{ seat, cards }]`
//                            in seat order, memoised by Tabletop: an Aura you
//                            put on another seat's permanent sits on YOUR
//                            battlefield (0.7.21 ZI), so "what is attached to
//                            this host" is a question over every field
//   - `handlers`           — a STABLE bag of functions (Tabletop holds it in a
//                            ref; each function reads Tabletop's latest
//                            closures, the `liveFor` pattern), so the memo
//                            below can skip a lane whose props did not change
//
// `React.memo` is the point: Tabletop re-renders on every `setGameState`, and
// a priority pass that changed only `priorityPlayer` used to re-render every
// CardWidget in every lane. With every input a prop and the handler bag
// stable, a lane whose slices kept their identity is skipped. Nothing this
// component RENDERS from may be read through the bag — a handler reads the
// live state only when an event fires; a render-time read through a ref
// would be stale under the memo.
//
// 5A (the four-seat series, plan §10.1, §10.6 item 5) — FOUR LAYOUTS, one
// component. `layout` picks them:
//   'column' — today's row (the 300px | 1fr | 120px grid): the seat the camera
//              sits at always, and the ONE opponent of a two-seat table. Its
//              JSX is untouched — the N=2 DOM dump is this step's gate.
//              (0.51.0: my lane drops the third column outside sandbox, and
//              the column battlefield's scales fit its box, laneDensity.js.)
//   'lane'   — a pod opponent: a HEADER band (nameplate with the `hand N`
//              chip, a mini zone strip of 36×50 piles, the legal-target count
//              in crosshair mode, the stack badge, the pin) over the
//              BATTLEFIELD lane (non-lands never-shrink, lands pinned at the
//              bottom, the persona watermark at the right edge). Scales
//              0.72/0.36 focused, 0.56/0.30 unfocused (`focused`) — 0.51.0
//              (fix pass): the top of its own ladder, POD_DENSITY; a busy
//              lane steps down it to fit, like a column lane.
//   'rail'   — the same seat collapsed to 64px below a 1280px board column:
//              portrait, life, hand count, a thumbnail column that keeps the
//              `[data-cm-card]` wrappers and `onClickCapture`, so targeting
//              and block lines keep working; click focuses.
//   'out'    — an eliminated seat: a 44px rail for the rest of the game
//              (greyed portrait, `OUT · turn 7 · Chandra's commander`), no
//              CardWidget mounted.
// `newSince` (a pod only) is the entry ordinal the human last held priority
// at: a permanent that entered after it wears a brief "new" ring (§0.4 P3),
// read off the `enteredAt` stamp every permanent already carries.
// `targetCount` (a pod only, crosshair mode) is the number of legal targets
// on this lane; a lane that holds NONE dims to 0.5 in every layout (§10.3,
// §0.4 P5 — fix round 2, problem 1), so the eye goes to the lanes that can
// answer the spell. Null when there is no crosshair or the count is unknown.
// `liveViews` (0.51.0) is the seat's creature views — instance id → the
// keyword/status strip and live P/T (components/keywordBadges.js) — built by
// Tabletop once per game state and handed over as the SAME Map while nothing
// drawn changed, so it never defeats the memo. A permanent with no entry (a
// land, an artifact, a phased-out card) draws nothing new; the rail's
// thumbnails draw none.

// Tiny top-card preview for graveyard/exile piles; falls back to a name label
// when the card has no image (tokens, offline-database cards).
// 5A (§10.6 item 5) — `lazy` puts `loading="lazy"` on the art; only the pod
// layouts pass it (a rail's thumbnail row, a lane's piles), so the two-seat
// column layout's DOM keeps the attribute-less <img> it always had.
function ZonePreview({ card, filter, lazy = false }) {
  card = publicExileCard(card, 'player');
  if (card?.imageUrl) {
    return (
      <img
        src={card.imageUrl}
        style={{ width: '100%', height: '100%', objectFit: 'fill', filter }}
        alt={card.name || 'card'}
        {...(lazy ? { loading: 'lazy' } : {})}
      />
    );
  }
  return (
    <div style={{
      width: '100%', height: '100%',
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      padding: '3px', boxSizing: 'border-box',
      backgroundColor: 'rgba(15, 10, 25, 0.92)',
      color: 'var(--text-secondary)', fontSize: '0.44rem', fontWeight: 700,
      textAlign: 'center', overflow: 'hidden'
    }}>
      {card?.name || ''}
    </div>
  );
}

// 0.51.0 — a graveyard or exile pile's top card drives the hover preview. The
// MASKED card (publicExileCard), so a face-down exile is never revealed.
function PileTop({ card, ...rest }) {
  return (
    <CardHover as="div" card={publicExileCard(card, 'player')} style={{ width: '100%', height: '100%' }}>
      <ZonePreview card={card} {...rest} />
    </CardHover>
  );
}

// --- Aura grouping (0.2.1 P4) ---
// Auras attached to a host permanent render nested beneath it, not as
// standalone cards. Curses (attachedToPlayer) stay in the top-level list on
// their controller's side (they sit on the battlefield per the real rule).
// Attached equipment nests under its host exactly like an aura.
const isAttached = (c) => (isAura(c) || isEquipment(c)) && !!c.attachedTo;
// Top-level permanents = everything EXCEPT auras/equipment attached to a host
const topLevel = (cards) => (cards || []).filter(c => !isAttached(c));
// Split lands and non-lands for the two rows of the battlefield lane
const filterBattlefield = (cards, landsOnly) => {
  if (!cards || !Array.isArray(cards)) return [];
  return cards.filter(c => {
    if (!c) return false;
    const isLand = (c.typeLine || '').toLowerCase().includes('land');
    return landsOnly ? isLand : !isLand;
  });
};

// 6A (plan §10.6 item 5) — LOWER FIDELITY OFF FOCUS. A pod lane that is
// neither focused nor under the pointer draws each permanent as THIS instead
// of a CardWidget: the same 130×182 box (so the lane's scale and margins are
// untouched), the art (lazy), the tapped rotation and badge, the attacking /
// blocking frame and badge, the token marker, the loyalty and the counter
// chips — every fact a glance at an unfocused board needs — and none of the
// per-render work a CardWidget does for a card nobody is about to click: no
// ability compile (`activatableAbilities` + `orphanedManaAbilities` per
// render, uncached), no action menu, no flip button, no counter buttons.
// The lane's own `onMouseEnter` (hover focuses a lane, and the lane also
// remembers `hovered` itself, for a pinned table) swaps the full widgets in
// before any click can land, so nothing a person does on a lane changes;
// the `[data-cm-card]` wrapper with its `onClickCapture` (targeting, block
// lines) is the lane's and stays. The card preview on hover stays too. A
// two-seat table has no 'lane' layout, so its DOM never sees this.
// 0.51.0 — `live` is the card's keyword/status/P-T view (KeywordBadges is
// hook-free and pure, so the lite path still compiles no ability).
function LiteCard({ card, live, onHover }) {
  const counters = Object.entries(normalizeCounters(card));
  const walker = isPlaneswalker(card);
  return (
    <div
      className="mtg-card-container"
      data-cm-card-lite="1"
      {...(onHover ? hoverSourceProps(card) : null)}
      onDragStart={(e) => e.preventDefault()}
      style={{ width: '130px', height: '182px', position: 'relative' }}
      onMouseEnter={() => onHover && onHover(card)}
      onMouseLeave={() => onHover && onHover(null)}
    >
      <div
        className={`mtg-card ${card.tapped ? 'tapped' : ''}`}
        style={{
          width: '100%', height: '100%', boxSizing: 'border-box', borderRadius: '8px', overflow: 'hidden',
          border: card.attacking ? '2px solid #ef4444' : card.blocking ? '2px solid #3b82f6'
            : card.isToken ? '1.5px dashed rgba(203, 213, 225, 0.6)' : '1px solid rgba(255,255,255,0.08)',
          boxShadow: card.attacking ? '0 0 16px rgba(239, 68, 68, 0.85), inset 0 0 8px rgba(239, 68, 68, 0.4)'
            : card.blocking ? '0 0 16px rgba(59, 130, 246, 0.85), inset 0 0 8px rgba(59, 130, 246, 0.4)' : 'none'
        }}
      >
        {card.imageUrl ? (
          <img src={card.imageUrl} alt={card.name || 'card'} className="card-art-img" draggable={false} loading="lazy" style={{ width: '100%', height: '100%', objectFit: 'fill' }} />
        ) : (
          <div style={{ width: '100%', height: '100%', display: 'flex', flexDirection: 'column', padding: '6px', boxSizing: 'border-box', fontSize: '0.7rem', background: 'linear-gradient(160deg, #1e1b2e, #0f0b14)', color: 'var(--text-primary)' }}>
            <div style={{ fontWeight: 'bold', borderBottom: '1px solid rgba(255,255,255,0.1)', paddingBottom: '3px', marginBottom: '4px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{card.name || 'Unknown Card'}</div>
            <div style={{ fontSize: '0.58rem', color: 'var(--text-secondary)', fontStyle: 'italic', flex: 1 }}>{card.typeLine || ''}</div>
            {card.power != null && card.toughness != null && !live?.pt && (
              <div style={{ alignSelf: 'flex-end', background: 'rgba(0,0,0,0.5)', padding: '1px 4px', borderRadius: '4px', border: '1px solid rgba(255,255,255,0.1)', fontWeight: 'bold', fontSize: '0.62rem' }}>{card.power}/{card.toughness}</div>
            )}
          </div>
        )}
        {card.isToken && (
          <div style={{ position: 'absolute', bottom: '4px', left: '50%', transform: 'translateX(-50%)', background: 'rgba(15, 23, 42, 0.88)', border: '1px solid rgba(203, 213, 225, 0.55)', color: 'var(--text-soft)', borderRadius: '6px', padding: '0px 6px', fontSize: '0.46rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.1em', fontFamily: 'Outfit', pointerEvents: 'none', zIndex: 5 }}>Token</div>
        )}
        {/* EDHREC cluster 544 — a battle's protector, as the full widget names it. */}
        {isBattle(card) && protectorOf(card) && (
          <div data-battle-protector={card.protector} data-battle-defense={defenseOf(card)} title={`Battle — ${defenseOf(card)} defense. Protected by ${labelFor(card.protector)}.`}
            style={{ position: 'absolute', left: '50%', transform: 'translateX(-50%)', top: 4, padding: '1px 6px', borderRadius: 8, whiteSpace: 'nowrap', background: 'rgba(12,45,72,.95)', border: '1px solid #7dd3fc', color: '#e0f2fe', fontSize: 9, fontWeight: 800, letterSpacing: '0.04em', pointerEvents: 'none', zIndex: 5 }}>
            Protector: {labelFor(card.protector)}
          </div>
        )}
        {walker && (
          <div title={`${loyaltyOf(card)} loyalty`} style={{ position: 'absolute', bottom: '4px', right: '4px', backgroundColor: 'rgba(15, 23, 42, 0.92)', border: '2px solid #e2e8f0', borderRadius: '50%', minWidth: '26px', height: '26px', padding: '0 4px', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-heading)', fontWeight: 900, fontSize: '0.74rem', boxShadow: '0 2px 8px rgba(0,0,0,0.6)' }}>{loyaltyOf(card)}</div>
        )}
        {card.tapped && (
          <div style={{ position: 'absolute', top: '4px', right: '4px', backgroundColor: 'rgba(239, 68, 68, 0.85)', border: '1px solid #ef4444', borderRadius: '50%', width: '18px', height: '18px' }} />
        )}
        {(card.attacking || card.blocking) && (
          <div title={card.attacking ? 'Attacking' : 'Blocking'} style={{ position: 'absolute', top: '4px', left: '4px', backgroundColor: card.attacking ? 'rgba(239, 68, 68, 0.95)' : 'rgba(59, 130, 246, 0.95)', border: `1.5px solid ${card.attacking ? '#ef4444' : '#3b82f6'}`, borderRadius: '50%', width: '20px', height: '20px', boxShadow: `0 0 8px ${card.attacking ? '#ef4444' : '#3b82f6'}`, zIndex: 10 }} />
        )}
        {counters.length > 0 && (
          <div style={{ position: 'absolute', bottom: '6px', left: '6px', display: 'flex', flexDirection: 'column', gap: '3px', zIndex: 10 }}>
            {counters.map(([type, n]) => {
              const meta = counterTypeMeta(type);
              return (
                <div key={type} title={`${n} ${type} counter(s)`} style={{ backgroundColor: meta.color, border: `1.5px solid ${meta.border}`, borderRadius: '6px', padding: '2px 4px', color: 'white', fontSize: '0.68rem', fontWeight: 800, fontFamily: 'Outfit' }}>
                  {counterChipLabel(type, n)}
                </div>
              );
            })}
          </div>
        )}
        {live && <KeywordBadges view={live} tapped={card.tapped} walker={walker} />}
      </div>
    </div>
  );
}

// The two tints, exactly as the two rows had them: the opponent's row is the
// arena purple, mine is cyan. Nothing else about the frame differs.
// 0.51.0 — the active frame's second pixel is a 1px box-shadow ring
// (`activeRing`), not a 2px border: the border went 1px → 2px whenever the
// turn passed, which shrank the battlefield box by 2px, so a board fitted
// within 2px of a level boundary re-levelled — every card jumping a size —
// at every turn change. The ring draws outside the box and moves nothing.
const THEMES = {
  opponent: {
    activeBorder: '1px solid rgba(192, 132, 252, 0.7)',
    activeRing: '0 0 0 1px rgba(192, 132, 252, 0.7)',
    idleBorder: '1px solid rgba(139, 92, 246, 0.25)',
    activeShadow: 'inset 0 0 30px rgba(192, 132, 252, 0.15), 0 0 25px rgba(192, 132, 252, 0.25), 0 8px 32px rgba(0, 0, 0, 0.4)',
    idleShadow: 'inset 0 0 30px rgba(139, 92, 246, 0.06), 0 8px 32px rgba(0, 0, 0, 0.4)',
    laneGlow: 'radial-gradient(circle at 50% 50%, rgba(139, 92, 246, 0.02) 0%, transparent 80%)',
    landRule: '1px solid rgba(139, 92, 246, 0.12)'
  },
  mine: {
    activeBorder: '1px solid rgba(6, 182, 212, 0.7)',
    activeRing: '0 0 0 1px rgba(6, 182, 212, 0.7)',
    idleBorder: '1px solid rgba(6, 182, 212, 0.25)',
    activeShadow: 'inset 0 0 30px rgba(6, 182, 212, 0.15), 0 0 25px rgba(6, 182, 212, 0.25), 0 8px 32px rgba(0, 0, 0, 0.4)',
    idleShadow: 'inset 0 0 30px rgba(6, 182, 212, 0.04), 0 8px 32px rgba(0, 0, 0, 0.4)',
    laneGlow: 'radial-gradient(circle at 50% 50%, rgba(6, 182, 212, 0.02) 0%, transparent 80%)',
    landRule: '1px solid rgba(6, 182, 212, 0.12)'
  }
};

// The drop-zone highlight the player's two battlefield rows show while one
// of their own cards is being dragged (0.7.6 V0).
const DRAG_HIGHLIGHT = {
  outline: '2px dashed rgba(6, 182, 212, 0.45)', outlineOffset: '-4px',
  borderRadius: '10px', background: 'rgba(6, 182, 212, 0.05)'
};

// The dev render counter (plan §10.6 item 7): `window.__chuckle.perf` is
// `{ rendersByLane: { [seatId]: n }, lastCommitMs }`. Tabletop installs the
// same object and writes `lastCommitMs`; this lane bumps its own count after
// every commit it took part in (a memo-skipped lane never runs the effect).
// StrictMode double-invokes effects on MOUNT in dev, so a lane's first count
// is 2; compare deltas across transitions, not absolutes. DEV only — the
// whole branch is stripped from a production build.
const devPerf = () => {
  const root = (window.__chuckle = window.__chuckle || {});
  if (!root.perf) root.perf = { rendersByLane: {}, lastCommitMs: 0 };
  return root.perf;
};

function SeatLane({
  seatId,
  variant,
  isActive,
  persona = null,          // the roster record behind an opponent lane; null for mine
  playerProfile = null,
  portraitUrl = null,      // the opponent's watermark AND avatar; my avatar
  life,
  protection = null,
  phasedOutCount = 0,
  commandZone,
  cmdDamage = 0,
  poison = 0,
  // EDHREC cluster 297 — the seat's other player counters (energy, rad).
  playerCounters = null,
  manaPool,
  library,
  graveyard,
  exile,
  hand = [],               // opponent: drawn as card backs, or face-up when revealed
  handRevealed = false,
  revealedHandIds = [],
  field,                   // this seat's battlefield
  fields,                  // every seat's battlefield, [{ seat, cards }]
  targeting = null,
  activeBlockingCreatureId = null,
  fannedStackId = null,
  fannedHostId = null,
  dragUi = null,           // mine: { from } while one of my cards is being dragged
  libraryToolsOpen = false,
  libraryLocked = false,   // mine: a library search / brainstorm is in progress
  commanderRecoverable = false,
  thinking = false,        // opponent: the AI is deciding or executing
  modelLabel = '',
  offline = null,          // opponent: { title, detail } while the backend is down
  fallbackAnswered = false,
  fallbackOpponent = false,
  suppressDragClickRef,    // mine: the drag-end click suppressor (a ref, stable)
  handlers,
  // 5A — see the header: the layout, the focus, and the per-seat HUD facts
  // the pod layouts show (every one absent at a two-seat table).
  layout = 'column',
  focused = false,
  pinned = false,
  hasPriority = false,
  stackCount = 0,          // objects on the stack this seat controls
  targetCount = null,      // crosshair mode: legal targets on this lane, else null
  eliminated = null,       // { turn, reason, label } for the 'out' rail
  newSince = null,         // the entry ordinal the human last held priority at (a pod)
  cmdRows = null,          // the commander-damage popover rows (a pod)
  prompt = null,           // { hotkey, onPick, label } while a choose-player prompt names this seat
  dropSeat = false,        // a pod: the lane is a drop target for "attack this player"
  sandbox = false,         // 0.28.0 — sandbox mode: the card menu's manual tools
  liveViews = null         // 0.51.0 — instance id → creature view (see the header), identity-stable
}) {
  const mine = variant === 'mine';
  const theme = THEMES[variant];
  const podLane = layout === 'lane' || layout === 'rail';
  // 6A (§10.6 item 5) — is the pointer over this lane? Hover already asks
  // Tabletop to focus the lane (`hoverSeat`), but a PINNED table keeps its
  // focus elsewhere, so the lane remembers the hover itself: full widgets
  // whenever it is focused OR under the pointer, `LiteCard`s otherwise.
  const [hovered, setHovered] = useState(false);
  const lite = layout === 'lane' && !focused && !hovered;

  useEffect(() => {
    if (!import.meta.env.DEV) return;
    const perf = devPerf();
    perf.rendersByLane[seatId] = (perf.rendersByLane[seatId] || 0) + 1;
  });

  // What is attached to whom, and which seat's field a card sits on — over
  // EVERY field (0.7.21 ZI), rebuilt only when a battlefield changes identity.
  const attachments = useMemo(() => {
    const seatById = new Map();
    const byHost = new Map();
    for (const { seat, cards } of fields || []) {
      for (const c of cards || []) {
        seatById.set(c.instanceId, seat);
        if (isAttached(c)) {
          const list = byHost.get(c.attachedTo) || [];
          list.push(c);
          byHost.set(c.attachedTo, list);
        }
      }
    }
    return {
      attachedTo: (hostId) => byHost.get(hostId) || [],
      sideOf: (c) => seatById.get(c?.instanceId) || seatId
    };
  }, [fields, seatId]);
  const { attachedTo, sideOf } = attachments;

  // 0.7.13 — identical tokens render as ONE card with a count. The grouping
  // is a pure function of what the lane is about to draw
  // (services/stackPermanents.js); a stack is a VIEW, so every interaction
  // below still resolves to one real card. Lands stack too, and this is
  // where most of the screen space is: five untapped Forests are five slots
  // showing one fact. Tapping one splits it, because `tapped` is a field.
  const nonlandGroups = useMemo(() => stackPermanents(filterBattlefield(topLevel(field), false), field), [field]);
  const landGroups = useMemo(() => stackPermanents(filterBattlefield(topLevel(field), true), field), [field]);

  // 0.51.0 — the column layout's board FITS its lane (laneDensity.js). The
  // battlefield's box is measured — a ResizeObserver on the scroll
  // container, which the lane's grid sizes, never its cards, so a scale
  // change cannot feed back into the measurement — and the first DENSITY
  // level whose rows fit it is drawn. Level 0 is the 0.85 / 0.68 the lane
  // always used, so a small board's DOM is unchanged. Above the early
  // returns: they are hooks.
  // 0.51.0 (fix pass) — a pod lane fits too: its ladder is POD_DENSITY,
  // whose level 0 is the old focused / unfocused `podScale` (a busy
  // opponent clipped its creatures and hid its lands). The rail keeps its
  // thumbnail column.
  // 0.51.0 — A POD LANE IS FITTED TO THE BOX IT SETTLES IN. A hover moves the
  // focus, and the pod row slides its columns to the new widths over 0.4 s
  // (Tabletop's grid-template-columns transition): the observer fired on every
  // frame of the slide, so every pod lane re-rendered — every CardWidget — and
  // re-levelled about a dozen times per focus change, the cards pumping
  // through two to four sizes on the way. A pod lane's measurements now wait
  // until its box has held still for LANE_SETTLE_MS (each frame of the slide
  // pushes the commit back), and the box carries the focus it was measured
  // for (`fieldBox.focused`): the ladder flips with the settled box, not the
  // moment the pointer arrives, so a focus change costs ONE re-level. The
  // column lane keeps its immediate fit. `focusRef` and `settleRef` are only
  // read and written in effects and in the observer, never during render.
  const fieldRef = useRef(null);
  const [fieldBox, setFieldBox] = useState(null);
  const focusRef = useRef(focused);
  const settleRef = useRef(null);
  useLayoutEffect(() => {
    focusRef.current = focused;
    if (layout !== 'lane') return;
    settleRef.current?.();
  }, [focused, layout]);
  useLayoutEffect(() => {
    if ((layout !== 'column' && layout !== 'lane') || !fieldRef.current) return undefined;
    const el = fieldRef.current;
    const measure = () => {
      const next = { w: el.clientWidth, h: el.clientHeight, focused: focusRef.current };
      setFieldBox(prev => (sameFieldBox(prev, next) ? prev : next));
    };
    measure();
    const settle = layout === 'lane' ? settler(measure, LANE_SETTLE_MS) : null;
    settleRef.current = settle || measure;
    if (typeof ResizeObserver === 'undefined') return () => { settle?.cancel(); settleRef.current = null; };
    const ro = new ResizeObserver(settle || measure);
    ro.observe(el);
    return () => { ro.disconnect(); settle?.cancel(); settleRef.current = null; };
  }, [layout]);
  const density = useMemo(() => {
    const ladder = layout === 'lane' ? POD_DENSITY[(fieldBox ? fieldBox.focused : focused) ? 'focused' : 'unfocused'] : DENSITY;
    if ((layout !== 'column' && layout !== 'lane') || !fieldBox) return ladder[0];
    // What the rows will really hold: a fanned stack's members one by one,
    // otherwise one slot per group; a tapped card's wider slot; a grouped
    // land's offset backs and ×N button; a fanned-out host's open panel (a
    // collapsed tuck sits inside its host's card and costs nothing).
    const items = (groups) => groups.flatMap(g => (fannedStackId === g.rep.instanceId ? g.members : [g.rep])
      .map(card => ({
        tapped: !!card.tapped,
        grouped: fannedStackId !== g.rep.instanceId && g.count > 1,
        fan: fannedHostId === card.instanceId ? attachedTo(card.instanceId).length : 0
      })));
    return ladder[laneDensity({ width: fieldBox.w, height: fieldBox.h, nonland: items(nonlandGroups), lands: items(landGroups),
      ladder, metrics: layout === 'lane' ? POD_METRICS : undefined })];
  }, [layout, focused, fieldBox, nonlandGroups, landGroups, fannedStackId, fannedHostId, attachedTo]);
  // 0.51.0 (fix pass) — a re-level, a lane that changed size (the stack
  // panel, the combat bar, a window resize) or a board that changed moves
  // cards without the window resizing — and the block, attack and
  // stack-target lines measured them before the move, so they pointed at
  // where the cards used to be. After the commit that moved them, the board
  // overlays are told to re-measure (BlockAssignmentLines, AttackLines,
  // StackTargetLines listen for BOARD_LAYOUT_EVENT).
  useLayoutEffect(() => {
    if (layout !== 'column' && layout !== 'lane') return;
    window.dispatchEvent(new Event(BOARD_LAYOUT_EVENT));
  }, [layout, density, fieldBox, nonlandGroups, landGroups, fannedHostId, fannedStackId]);

  const floating = MANA_COLORS.filter(c => (manaPool?.[c] || 0) > 0).map(c => ({ color: c, count: manaPool[c] }));

  // One permanent on the battlefield lane: the card, its badges, its
  // attachment fan. `lands` picks the land row's scale and titles.
  //
  // The block-target branch: a click on a card while one of my creatures is
  // choosing what to block picks THAT card as the attacker. Both non-land
  // rows have it; of the LAND rows only the opponent's does (0.7.13 — an
  // animated manland keeps "Land" in its type line and renders there while
  // being a creature; the attackers I block are always on an opponent's
  // lane, so my own land row never needed the branch and keeps its plain
  // cursor).
  // 5A — the pod lane's card scale was focused 0.72/0.36, unfocused
  // 0.56/0.30 (§10.1); 0.51.0 (fix pass) — that is POD_DENSITY's level 0
  // now, and a busy pod lane steps down its ladder like a column lane.

  const renderPermanent = (lands, { rep, count: groupCount, members: stackMembers }, card, fanIndex) => {
    const attached = attachedTo(card.instanceId);
    const blockable = lands ? !mine : true;
    const isNew = newSince !== null && Number.isFinite(card.enteredAt) && card.enteredAt > newSince;
    const crosshair = lands
      ? (targeting || (blockable && activeBlockingCreatureId)) ? 'crosshair' : 'default'
      : (targeting || activeBlockingCreatureId) ? 'crosshair' : 'default';
    const live = liveViews?.get(card.instanceId) || null;
    // 0.51.0 — the scale comes from the lane's density level (DENSITY in a
    // column lane, POD_DENSITY in a pod lane); a tapped card gets `tapPad`
    // more margin on each side, the room its 90° rotation overhangs (it used
    // to cover its neighbours: the AI's attackers in your block step, lands
    // after paying). 0.51.0 (fix pass) — and `--cm-chip-k`, the factor that
    // keeps its keyword chips and live P/T legible at that scale.
    const fit = lands ? density.land : density.nonland;
    const tp = card.tapped ? tapPad(fit.s) : 0;
    return (
      <div key={card.instanceId} className={isNew ? 'cm-new-ring' : undefined} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center',
        ...(lands&&groupCount>1&&fannedStackId!==rep.instanceId?{position:'relative',paddingRight:8,paddingBottom:5}:{}) }}>
      <div
        data-cm-card={card.instanceId}
        onPointerDown={mine
          ? (e) => handlers.beginCardDrag(e, card, lands ? 'land' : 'nonland', (fannedStackId === rep.instanceId ? [card.instanceId] : stackMembers.map(m => m.instanceId)))
          : undefined}
        onClickCapture={(e) => {
          if (mine && suppressDragClickRef.current) {
            suppressDragClickRef.current = false;
            e.stopPropagation();
            return;
          }
          if (targeting) {
            e.stopPropagation();
            handlers.targetSelected(card, seatId);
            return;
          }
          if (blockable && activeBlockingCreatureId) {
            e.stopPropagation();
            handlers.blockTargetSelected(card.instanceId);
          }
        }}
        style={{
          transform: `scale(${fit.s})`,
          transformOrigin: 'center center',
          margin: `${fit.my}px ${fit.mx + tp}px`,
          cursor: crosshair,
          position: 'relative',
          '--cm-chip-k': chipScale(fit.s)
        }}
      >
        {/* 0.51.0 — a tapped group's offset backs turn with its card. */}
        {lands&&groupCount>1&&fannedStackId!==rep.instanceId&&Array.from({length:Math.min(groupCount-1,2)},(_,index)=>(
          <div key={`fan-${index}`} aria-hidden="true" data-cm-land-fan="1" style={{
            position:'absolute',inset:0,transform:`translate(${(index+1)*8}px, ${(index+1)*5}px)${rep.tapped?' rotate(90deg) scale(0.92)':''}`,
            border:'2px solid #64748b',borderRadius:10,background:'#172335',pointerEvents:'none',
            boxShadow:'2px 2px 4px rgba(0,0,0,0.45)',zIndex:-index-1
          }} />
        ))}
        {lite ? <LiteCard key={card.instanceId} card={card} live={live} onHover={handlers.hover} /> : (
        <CardWidget
          key={card.instanceId}
          card={card}
          onHover={handlers.hover}
          // 0.28.0 — the land row too: an animated manland attacks and
          // blocks from it, and the card menu decides what is offered.
          onClick={(c, action) => handlers.battlefieldCardAction(c, action, seatId)}
          onTapToggle={(id) => handlers.tapToggle(id, seatId)}
          onAddCounter={(id) => handlers.addCounter(id, seatId)}
          onRemoveCounter={(id) => handlers.removeCounter(id, seatId)}
          onMoveToZone={(id, from, to) => handlers.moveToZone(id, from, to, seatId)}
          onActivateAbility={mine ? handlers.activateAbility : undefined}
          onTurnFaceUp={mine ? handlers.turnFaceUp : undefined}
          onUnlockDoor={mine ? handlers.unlockDoor : undefined}
          onTriggerByHand={mine ? handlers.triggerByHand : undefined}
          zone="battlefield"
          seat={seatId}
          menuContext={handlers.menuContext}
          sandbox={sandbox}
          live={live}
        />
        )}
        {attached.length > 0 && (
          <span
            title={`${attached.map(a => a.name).join(', ')} — click to ${fannedHostId === card.instanceId ? 'collapse' : 'fan out'}`}
            onClick={(e) => { e.stopPropagation(); handlers.setFannedHost(prev => (prev === card.instanceId ? null : card.instanceId)); }}
            style={{
              position: 'absolute', top: '2px', right: '2px', zIndex: 3, cursor: 'pointer',
              background: attached.some(a => sideOf(a) !== sideOf(card)) ? 'rgba(239, 68, 68, 0.92)' : 'rgba(139, 92, 246, 0.9)',
              color: 'white', fontSize: '0.56rem', fontWeight: 900, padding: '1px 5px',
              borderRadius: '8px', boxShadow: '0 1px 4px rgba(0,0,0,0.6)'
            }}>
            ✦{attached.length}
          </span>
        )}
        {!lands && groupCount > 1 && fannedStackId !== rep.instanceId && (
          <span onClick={(e) => { e.stopPropagation(); handlers.setFannedStack(rep.instanceId); }} title={lands ? `${groupCount} identical permanents — click to fan them out` : `${groupCount} identical tokens — click to fan them out and act on any of them`} style={{
            position: 'absolute', bottom: '2px', left: '2px', zIndex: 3,
            background: 'rgba(15, 23, 42, 0.92)', color: 'var(--text-primary)',
            fontSize: '0.58rem', fontWeight: 900, padding: '1px 6px',
            borderRadius: '8px', border: '1px solid rgba(148, 163, 184, 0.5)',
            boxShadow: '0 1px 4px rgba(0,0,0,0.7)', cursor: 'pointer'
          }}>
            x{groupCount}
          </span>
        )}
        {fannedStackId === rep.instanceId && fanIndex === 0 && (
          <span
            onClick={(e) => { e.stopPropagation(); handlers.setFannedStack(null); }}
            title={`Collapse the ${groupCount} identical permanents back into a stack`}
            style={{
              position: 'absolute', bottom: '2px', left: '2px', zIndex: 3, cursor: 'pointer',
              background: 'rgba(15, 23, 42, 0.92)', color: 'var(--text-primary)',
              fontSize: '0.58rem', fontWeight: 900, padding: '1px 6px',
              borderRadius: '8px', border: '1px solid rgba(148, 163, 184, 0.5)',
              boxShadow: '0 1px 4px rgba(0,0,0,0.7)'
            }}>
            ▲ x{groupCount}
          </span>
        )}
      </div>
      {/* The land group's count. 0.51.0 (fix pass) — on the card's bottom
          edge, over its offset backs, not under the card: a row of 26px
          more for every lane holding a group was what pushed a short lane's
          lands past its edge (laneDensity's GROUP_H). */}
      {lands&&groupCount>1&&fannedStackId!==rep.instanceId&&(
        <button type="button" data-cm-land-count={groupCount}
          aria-label={`Expand ${groupCount} ${card.name} lands`}
          title={`${groupCount} lands in this group — click to show each card`}
          onClick={e=>{e.stopPropagation();handlers.setFannedStack(rep.instanceId);}}
          style={{position:'absolute',zIndex:4,left:'calc(50% - 4px)',bottom:0,transform:'translateX(-50%)',padding:'2px 7px',borderRadius:8,boxShadow:'0 1px 4px rgba(0,0,0,0.7)',
            background:'#172335',border:'1px solid #64748b',color:'var(--text-heading)',fontSize:'0.7rem',fontWeight:800,cursor:'pointer'}}>
          ×{groupCount}
        </button>
      )}
      <AttachmentFan
        host={card}
        attached={attached}
        hostFit={fit}
        fanned={fannedHostId === card.instanceId}
        onToggle={() => handlers.setFannedHost(prev => (prev === card.instanceId ? null : card.instanceId))}
        onHover={handlers.hover}
        targeting={targeting}
        onTarget={(aura, side) => handlers.targetSelected(aura, side)}
        sideOf={sideOf}
        ownSeat={mine ? seatId : 'player'}
        cardProps={() => {
          const ownerSeat = mine ? seatId : 'player';
          return {
            onClick: (c, action) => handlers.battlefieldCardAction(c, action, ownerSeat),
            onTapToggle: (id) => handlers.tapToggle(id, ownerSeat),
            onActivateAbility: handlers.activateAbility,
            menuContext: handlers.menuContext, sandbox
          };
        }}
      />
      </div>
    );
  };

  const renderRow = (lands) => {
    const groups = lands ? landGroups : nonlandGroups;
    if (groups.length === 0) {
      // 0.51.0 — plain words (they read "No resource zones deployed" and
      // "No active permanents").
      return lands
        ? <div style={{ fontSize: '0.65rem', color: 'var(--text-muted)', fontStyle: 'italic', paddingLeft: '8px' }}>No lands</div>
        : <div style={{ fontSize: '0.65rem', color: 'var(--text-muted)', fontStyle: 'italic', paddingLeft: '8px' }}>No permanents</div>;
    }
    return groups.flatMap((group) =>
      (fannedStackId === group.rep.instanceId ? group.members : [group.rep])
        .map((card, fanIndex) => renderPermanent(lands, group, card, fanIndex)));
  };

  // "Browse your graveyard" / "Browse AI graveyard" — the label is the seat's
  // log label, so a third seat reads `Browse AI2 graveyard` without an edit.
  // 5A (fix round 1, problem 8) — a POD lane names the persona instead
  // (`Browse Liliana's grave`), as the zone browser's picker does; the
  // two-seat column layout keeps the log label it always had.
  const zoneOwner = mine ? 'your' : (podLane && persona?.short ? `${persona.short}'s` : labelFor(seatId));

  // ── 5A — the pod layouts (never at a two-seat table) ─────────────────────
  const accent = persona?.accent || '#c084fc';
  const seatTitle = persona ? `${persona.short} — ${persona.title}` : labelFor(seatId);
  const focusHandlers = {
    onMouseEnter: () => { setHovered(true); handlers.hoverSeat?.(seatId); },
    onMouseLeave: () => { setHovered(false); handlers.hoverSeat?.(null); }
  };

  // An ELIMINATED seat: 44px, greyed, the reason it left, nothing mounted.
  if (layout === 'out') {
    return (
      <div
        data-cm-seat-lane={seatId}
        data-cm-seat-out="1"
        title={`${persona?.short || labelFor(seatId)} — out of the game${eliminated?.label ? ` (${eliminated.label})` : ''}`}
        style={{
          position: 'relative', width: '44px', minWidth: '44px', overflow: 'hidden',
          display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '8px', padding: '8px 0',
          border: '1px solid rgba(255,255,255,0.06)', borderRadius: '14px',
          background: 'rgba(0, 0, 0, 0.25)', opacity: 0.55, filter: 'grayscale(0.85)'
        }}
      >
        <div data-cm-seat={seatId} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '4px' }}>
          {portraitUrl
            ? <img src={portraitUrl} alt={persona?.short || ''} style={{ width: '30px', height: '30px', borderRadius: '50%', objectFit: 'cover', objectPosition: 'center top', border: '2px solid rgba(148, 163, 184, 0.4)' }} />
            : <div style={{ width: '30px', height: '30px', borderRadius: '50%', background: 'rgba(148, 163, 184, 0.2)' }} />}
        </div>
        <span style={{
          writingMode: 'vertical-rl', transform: 'rotate(180deg)', fontSize: '0.56rem', fontWeight: 800,
          color: 'var(--text-secondary)', fontFamily: 'Outfit', letterSpacing: '0.08em', textTransform: 'uppercase', whiteSpace: 'nowrap'
        }}>
          {`OUT${eliminated?.turn != null ? ` · turn ${eliminated.turn}` : ''}${eliminated?.label ? ` · ${eliminated.label}` : ''}`}
        </span>
      </div>
    );
  }

  // The RAIL: the seat collapsed to 64px — portrait, life, hand, thumbnails.
  // One thumbnail per stacked group (0.7.13: identical permanents draw as
  // one), and — fix round 2, problem 4 — the group's count on it, so a
  // rail's reader can count lands the way the lane's `x2` badge lets them.
  if (layout === 'rail') {
    const groups = [...nonlandGroups, ...landGroups];
    return (
      <div
        data-cm-seat-lane={seatId}
        data-cm-seat-rail="1"
        onClick={() => handlers.focusSeat?.(seatId)}
        title={`${seatTitle} — click to focus`}
        {...focusHandlers}
        style={{
          position: 'relative', width: '64px', minWidth: '64px', overflow: 'hidden', cursor: 'pointer',
          display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '6px', padding: '8px 0',
          border: isActive ? `1px solid ${accent}b3` : `1px solid ${accent}40`,
          boxShadow: isActive ? `0 0 0 1px ${accent}b3, 0 0 18px ${accent}40` : 'none',
          borderRadius: '14px', background: 'rgba(0, 0, 0, 0.22)',
          opacity: targetCount === 0 ? 0.5 : (isActive ? 1 : 0.8)
        }}
      >
        <div data-cm-seat={seatId} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '3px' }}>
          {portraitUrl
            ? <img src={portraitUrl} alt={persona?.short || ''} className={`avatar-badge${thinking ? ' is-thinking' : ''}${hasPriority ? ' is-priority' : ''}`} style={{ width: '36px', height: '36px', '--plate-accent': `${accent}99`, '--plate-glow': `${accent}4d` }} />
            : <div className={`avatar-badge${hasPriority ? ' is-priority' : ''}`} style={{ width: '36px', height: '36px', background: `${accent}44`, color: accent, '--plate-accent': `${accent}99`, '--plate-glow': `${accent}4d` }}>{(persona?.short || '?').slice(0, 1)}</div>}
          <span style={{ fontSize: '0.9rem', fontWeight: 900, fontFamily: 'Outfit', color: life <= 10 ? '#fb7185' : accent, lineHeight: 1 }}>{life}</span>
          {poison > 0 && <span data-cm-poison={seatId} title="Ten or more poison counters causes a loss."
            style={{fontSize:'0.52rem',fontWeight:800,color:'#a3e635'}}>Poison {poison}/10</span>}
          {otherPlayerCounters(playerCounters).map(([kind, n]) => <span key={kind} data-cm-player-counter={`${seatId}:${kind}`}
            title={PLAYER_COUNTER_NOTES[kind] || `${n} ${kind} counter${n === 1 ? '' : 's'}`}
            style={{fontSize:'0.52rem',fontWeight:800,color:kind === 'rad' ? '#fde047' : '#e2e8f0'}}>{kind[0].toUpperCase() + kind.slice(1)} {n}</span>)}
          <span style={{ fontSize: '0.56rem', fontWeight: 700, color: 'var(--text-muted)' }}>hand {hand.length}</span>
          {prompt && (
            <span className="nameplate-chip" data-cm-choose-seat={seatId}
              onClick={(e) => { e.stopPropagation(); prompt.onPick?.(); }}
              style={{ color: '#fde68a', border: '1px solid rgba(253, 230, 138, 0.7)', background: 'rgba(253, 230, 138, 0.12)', fontWeight: 900, cursor: 'pointer' }}>
              {prompt.hotkey || '✓'}
            </span>
          )}
        </div>
        {stackCount > 0 && (
          <span title={`${stackCount} object${stackCount === 1 ? '' : 's'} on the stack`} style={{ fontSize: '0.56rem', fontWeight: 900, color: '#fbbf24', border: '1px solid rgba(251, 191, 36, 0.4)', borderRadius: '8px', padding: '0 5px' }}>⚡{stackCount}</span>
        )}
        {targetCount !== null && (
          <span data-cm-target-count={targetCount} style={{ fontSize: '0.56rem', fontWeight: 900, color: targetCount > 0 ? '#fde68a' : 'var(--text-subtle)', border: `1px solid ${targetCount > 0 ? 'rgba(253, 230, 138, 0.5)' : 'rgba(255,255,255,0.08)'}`, borderRadius: '8px', padding: '0 5px' }}>{targetCount} tgt</span>
        )}
        {/* §10.6 item 5 — a scroll container that skips the layout and paint
            of what is scrolled out of view (`content-visibility: auto`), and
            thumbnails that load lazily. */}
        <div style={{ flex: 1, minHeight: 0, overflowY: 'auto', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '3px', width: '100%', contentVisibility: 'auto' }}>
          {groups.map(({ rep: card, count }) => (
            <div
              key={card.instanceId}
              data-cm-card={card.instanceId}
              title={count > 1 ? `${card.name} ×${count}` : card.name}
              onClickCapture={(e) => {
                if (targeting) { e.stopPropagation(); handlers.targetSelected(card, seatId); return; }
                if (activeBlockingCreatureId) { e.stopPropagation(); handlers.blockTargetSelected(card.instanceId); }
              }}
              {...hoverSourceProps(card)}
              onMouseEnter={() => handlers.hover?.(card)}
              onMouseLeave={() => handlers.hover?.(null)}
              style={{
                position: 'relative',
                width: '39px', height: '55px', borderRadius: '4px', overflow: 'hidden', flexShrink: 0,
                border: card.attacking ? '1.5px solid #ef4444' : '1px solid rgba(255,255,255,0.12)',
                transform: card.tapped ? 'rotate(12deg)' : 'none',
                cursor: (targeting || activeBlockingCreatureId) ? 'crosshair' : 'default'
              }}
            >
              <ZonePreview card={card} filter={card.tapped ? 'brightness(0.65)' : undefined} lazy />
              {count > 1 && (
                <span data-cm-stack-count={count} style={{
                  position: 'absolute', bottom: '1px', left: '1px', zIndex: 2,
                  background: 'rgba(15, 23, 42, 0.92)', color: 'var(--text-primary)',
                  fontSize: '0.56rem', fontWeight: 900, padding: '0 3px', borderRadius: '3px',
                  border: '1px solid rgba(148, 163, 184, 0.5)', lineHeight: 1.4
                }}>
                  x{count}
                </span>
              )}
            </div>
          ))}
        </div>
      </div>
    );
  }

  // The LANE: header band over the battlefield.
  if (layout === 'lane') {
    const pile = (label, count, onClick, child, extraStyle = {}) => (
      <div onClick={onClick} title={`Browse ${zoneOwner} ${label.toLowerCase()}`} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '2px', cursor: onClick ? 'pointer' : 'default' }}>
        <div className={onClick ? 'zone-pile-clickable' : undefined} style={{ width: '36px', height: '50px', borderRadius: '4px', overflow: 'hidden', position: 'relative', border: '1px solid rgba(255,255,255,0.1)', backgroundColor: 'rgba(0,0,0,0.3)', ...extraStyle }}>
          {child}
          {Number.isFinite(count) && (
            <span style={{ position: 'absolute', bottom: '1px', right: '1px', background: 'rgba(0,0,0,0.85)', color: 'var(--text-primary)', fontSize: '0.56rem', fontWeight: 900, padding: '0 3px', borderRadius: '3px' }}>{count}</span>
          )}
        </div>
        <span style={{ fontSize: '0.56rem', color: 'var(--text-muted)', fontWeight: 600 }}>{label}</span>
      </div>
    );
    return (
      <div
        data-cm-seat-lane={seatId}
        data-cm-seat-focus={focused ? '1' : '0'}
        {...focusHandlers}
        style={{
          position: 'relative',
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
          minWidth: 0,
          // 0.51.0 — one border width active or not; the ring is the second pixel (see THEMES).
          border: isActive ? `1px solid ${accent}b3` : `1px solid ${accent}40`,
          boxShadow: isActive
            ? `0 0 0 1px ${accent}b3, inset 0 0 30px ${accent}26, 0 0 25px ${accent}40, 0 8px 32px rgba(0, 0, 0, 0.4)`
            : `inset 0 0 30px ${accent}0f, 0 8px 32px rgba(0, 0, 0, 0.4)`,
          borderRadius: '16px',
          opacity: targetCount === 0 ? 0.5 : (isActive ? 1.0 : (focused ? 0.9 : 0.7)),
          transition: 'all 0.4s cubic-bezier(0.16, 1, 0.3, 1)'
        }}>
        {portraitUrl && (
          <img src={portraitUrl} alt="" aria-hidden="true" className={`opponent-watermark${isActive ? ' is-active' : ''}`} />
        )}
        {offline && !fallbackAnswered && (
          <div data-cm-ai-offline-banner="1" style={{
            position: 'absolute', bottom: '10px', left: '50%', transform: 'translateX(-50%)', zIndex: 40, maxWidth: '96%',
            display: 'flex', alignItems: 'center', gap: '8px', padding: '8px 10px', borderRadius: '10px',
            background: 'rgba(76, 5, 25, 0.92)', border: '1px solid rgba(244, 63, 94, 0.55)', boxShadow: '0 6px 24px rgba(0,0,0,0.45)'
          }}>
            <div style={{ minWidth: 0 }}>
              <div style={{ color: '#fecdd3', fontWeight: 800, fontSize: '0.7rem', lineHeight: 1.3 }}>{offline.title}</div>
              <div style={{ color: '#fda4af', fontSize: '0.62rem', lineHeight: 1.35, marginTop: '2px' }}>{offline.detail}</div>
            </div>
            <div style={{ display: 'flex', gap: '6px', flexShrink: 0 }}>
              <button onClick={handlers.acceptPracticeFallback} style={{ background: 'rgba(52, 211, 153, 0.16)', color: '#6ee7b7', border: '1px solid rgba(52, 211, 153, 0.5)', borderRadius: '7px', padding: '5px 8px', fontSize: '0.62rem', fontWeight: 800, cursor: 'pointer', whiteSpace: 'nowrap' }}>Use built-in</button>
              <button onClick={handlers.dismissPracticeOffer} style={{ background: 'transparent', color: '#fda4af', border: '1px solid rgba(244, 63, 94, 0.35)', borderRadius: '7px', padding: '5px 8px', fontSize: '0.62rem', fontWeight: 700, cursor: 'pointer', whiteSpace: 'nowrap' }}>Keep trying</button>
            </div>
          </div>
        )}

        {/* HEADER band */}
        <div style={{
          position: 'relative', zIndex: 30, display: 'flex', alignItems: 'center', gap: '10px',
          padding: '6px 10px', borderBottom: '1px solid rgba(255,255,255,0.05)', backgroundColor: 'rgba(0, 0, 0, 0.18)', flexWrap: 'wrap'
        }}>
          <div data-cm-seat={seatId} onClick={() => handlers.focusSeat?.(seatId)} style={{ cursor: 'pointer' }}>
            <PlayerNameplate
              modelLabel={modelLabel}
              side={seatId}
              name={persona.short}
              subtitle={persona.title}
              accent={persona.accent}
              avatarUrl={portraitUrl}
              previewOpponent={persona}
              thinking={thinking}
              offline={offline}
              fallbackOpponent={fallbackOpponent}
              life={life}
              isActive={isActive}
              protection={protection}
              phasedOut={phasedOutCount}
              tax={commandZone.additional?.length ? 0 : commandZone.taxCount}
              cmdDamage={cmdDamage}
              poison={poison}
              counters={playerCounters}
              floating={floating}
              onLifeChange={(amt) => handlers.lifeChange(seatId, amt)}
              hasPriority={hasPriority}
              handCount={hand.length}
              cmdRows={cmdRows}
              prompt={prompt}
            />
          </div>
          <div style={{ display: 'flex', gap: '6px', alignItems: 'flex-start' }}>
            {pile('Library', library.length, undefined, <div className="card-back" style={{ width: '100%', height: '100%' }} />)}
            <CommandZoneView zone={commandZone} compact handlers={handlers} />
            {pile('Grave', graveyard.length, () => handlers.openZoneBrowser(seatId, 'graveyard'),
              graveyard.length > 0 ? <PileTop card={graveyard[graveyard.length - 1]} filter="grayscale(0.3)" lazy /> : null)}
            {pile('Exile', exile.length, () => handlers.openZoneBrowser(seatId, 'exile'),
              exile.length > 0 ? <PileTop card={exile[exile.length - 1]} filter="sepia(0.4) saturate(1.2)" lazy /> : null,
              { border: '1px solid rgba(244, 63, 94, 0.35)' })}
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', marginLeft: 'auto', alignItems: 'flex-end' }}>
            <div style={{ display: 'flex', gap: '4px', alignItems: 'center' }}>
              {stackCount > 0 && (
                <span data-cm-stack-count={stackCount} title={`${stackCount} object${stackCount === 1 ? '' : 's'} on the stack`} style={{ fontSize: '0.55rem', fontWeight: 900, color: '#fbbf24', border: '1px solid rgba(251, 191, 36, 0.45)', background: 'rgba(251, 191, 36, 0.1)', borderRadius: '8px', padding: '1px 6px' }}>⚡ {stackCount} on stack</span>
              )}
              {targetCount !== null && (
                <span data-cm-target-count={targetCount} title="Legal targets on this lane" style={{ fontSize: '0.55rem', fontWeight: 900, color: targetCount > 0 ? '#fde68a' : 'var(--text-subtle)', border: `1px solid ${targetCount > 0 ? 'rgba(253, 230, 138, 0.5)' : 'rgba(255,255,255,0.08)'}`, borderRadius: '8px', padding: '1px 6px' }}>{targetCount} target{targetCount === 1 ? '' : 's'}</span>
              )}
              <button
                onClick={() => handlers.pinSeat?.(pinned ? null : seatId)}
                title={pinned ? 'Unpin — let the focus follow the game again' : 'Pin this lane as the focused one'}
                style={{ background: pinned ? `${accent}33` : 'none', border: `1px solid ${pinned ? accent : 'rgba(255,255,255,0.1)'}`, color: pinned ? accent : 'var(--text-muted)', cursor: 'pointer', padding: '2px 4px', borderRadius: '6px', display: 'flex', alignItems: 'center' }}
              >
                <Pin size={10} />
              </button>
            </div>
            {handRevealed && (
              <span style={{ fontSize: '0.56rem', color: '#fbbf24', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.06em' }}>hand revealed</span>
            )}
          </div>
        </div>

        {/* A revealed hand fans as an overlay strip */}
        {(handRevealed || revealedHandIds.length > 0) && hand.length > 0 && (
          <div style={{ position: 'relative', zIndex: 20, display: 'flex', gap: '2px', padding: '4px 10px', overflowX: 'auto', background: 'rgba(0,0,0,0.35)', borderBottom: '1px solid rgba(251, 191, 36, 0.2)' }}>
            {hand.filter(c => handRevealed || revealedHandIds.includes(c.instanceId)).map((c) => (
              <div key={c.instanceId} title={c.name} style={{ transform: 'scale(0.34)', transformOrigin: 'top left', width: '130px', height: '182px', marginRight: '-86px', marginBottom: '-120px', borderRadius: '6px', boxShadow: c.revealed ? '0 0 8px rgba(251, 191, 36, 0.5)' : 'none' }}>
                <CardWidget card={c} onHover={handlers.hover} canInteract={false} showActionsMenu={false} />
              </div>
            ))}
          </div>
        )}

        {/* BATTLEFIELD lane — §10.6 item 5: `content-visibility: auto` on
            the scroll container (what is scrolled out of view is neither
            laid out nor painted); the CardWidgets' art is already
            `loading="lazy"` and their action menus already wait for a hover
            (CardWidget.jsx: `canInteract && showMenu && showActionsMenu`).
            0.51.0 (fix pass) — the box POD_DENSITY is fitted to (`fieldRef`),
            with the column lane's stable gutter, so a level never flips on the
            scrollbar it caused. */}
        <div ref={fieldRef} data-cm-battlefield={seatId} style={{ flex: 1, minHeight: 0, padding: '8px 10px', display: 'flex', flexDirection: 'column', gap: '6px', overflowY: 'auto', scrollbarGutter: 'stable', background: theme.laneGlow, position: 'relative', zIndex: 1, contentVisibility: 'auto' }}>
          {/* 0.51.0 (fix pass) — 40px, not 60: the row grows to fill anyway,
              and a floor taller than a fitted card row only pushed a short
              lane's lands out (laneDensity's POD_METRICS.nonlandMin). */}
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', flex: '1 0 auto', alignContent: 'flex-start', minHeight: '40px' }}>
            {renderRow(false)}
          </div>
          <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', borderTop: theme.landRule, paddingTop: '6px', minHeight: '30px' }}>
            {renderRow(true)}
          </div>
        </div>
      </div>
    );
  }

  // 0.51.0 (fix pass) — the side column holds the plate's band (70px for
  // me, 84px for an opponent's bigger badge, measured) and the piles: two
  // rows of 54x76 piles on my lane (the library's tools make it wide), one
  // on an opponent's. A shorter lane draws them in one row at 40x56
  // (`compactPiles`), and a lane a stack panel squeezes at 34x48 (`tight`).
  const roomH = fieldBox ? fieldBox.h : Infinity;
  const compactPiles = roomH < (mine ? 290 : 200);
  const tightPiles = roomH < (mine ? 158 : 172);
  const pileW = tightPiles ? '34px' : compactPiles ? '40px' : '54px';
  const pileH = tightPiles ? '48px' : compactPiles ? '56px' : '76px';

  return (
    // 0.51.0 — my lane's third column is the sandbox's Untap all, and only
    // in sandbox: Exit and Appearance & profile moved to the header's table
    // menu, so with the rules on the battlefield gets the 120px back. An
    // inactive lane dims to 0.9, not 0.65 — your own board stayed hard to
    // read for the whole of an opponent's turn.
    // 0.51.0 (fix pass) — the lane's one row is clamped to the lane
    // (`minmax(0, 1fr)`): as an implicit `auto` row it grew to the side
    // column's content, so on a short lane the battlefield box ran past the
    // lane's bottom edge — its land row cut off where it could not be
    // scrolled to, and laneDensity fitting cards to a height nobody saw.
    <div className={mine ? 'glass-panel' : undefined} data-cm-seat-lane={dropSeat ? seatId : undefined} style={{
      position: 'relative',
      display: 'grid',
      gridTemplateColumns: mine && !sandbox ? '300px 1fr' : '300px 1fr 120px',
      gridTemplateRows: 'minmax(0, 1fr)',
      overflow: 'hidden',
      border: isActive ? theme.activeBorder : theme.idleBorder,
      boxShadow: isActive ? `${theme.activeRing}, ${theme.activeShadow}` : theme.idleShadow,
      borderRadius: '16px',
      opacity: targetCount === 0 ? 0.5 : (isActive ? 1.0 : 0.9),
      transition: 'all 0.4s cubic-bezier(0.16, 1, 0.3, 1)'
    }}>
      {/* The opponent's portrait, watermarked across their half of the
          table (0.6.1). Behind the cards, never clickable, and brighter
          while it is their turn — the point of the redesign is that you
          are playing a named planeswalker, not "the AI". */}
      {!mine && portraitUrl && (
        <img
          src={portraitUrl}
          alt=""
          aria-hidden="true"
          className={`opponent-watermark${isActive ? ' is-active' : ''}`}
        />
      )}

      {/* 0.7.16 — the OFFER. A banner rather than a modal, deliberately:
          a modal stops the game to tell you the opponent stopped playing,
          and the pass is legal, so the notice must not be more disruptive
          than the fault. A banner is unmissable, non-blocking, and stays
          actionable for as long as the problem lasts — which a toast
          (4.2s, pointer-events none) and a scrolling log line are not. */}
      {!mine && offline && !fallbackAnswered && (
        <div
          data-cm-ai-offline-banner="1"
          style={{
            // BOTTOM of the AI's half, not the top: the top-left of this
            // container is the opponent's nameplate, and a banner anchored
            // there covers their life total and the offline chip itself —
            // hiding the state to show the offer.
            position: 'absolute', bottom: '10px', left: '50%', transform: 'translateX(-50%)',
            zIndex: 40, maxWidth: '620px',
            display: 'flex', alignItems: 'center', gap: '12px',
            padding: '10px 14px', borderRadius: '10px',
            background: 'rgba(76, 5, 25, 0.92)',
            border: '1px solid rgba(244, 63, 94, 0.55)',
            boxShadow: '0 6px 24px rgba(0,0,0,0.45)'
          }}
        >
          <div style={{ minWidth: 0 }}>
            <div style={{ color: '#fecdd3', fontWeight: 800, fontSize: '0.78rem', lineHeight: 1.3 }}>
              {offline.title}
            </div>
            <div style={{ color: '#fda4af', fontSize: '0.68rem', lineHeight: 1.35, marginTop: '2px' }}>
              {offline.detail} Until then your opponent passes every turn.
            </div>
          </div>
          <div style={{ display: 'flex', gap: '6px', flexShrink: 0 }}>
            <button
              onClick={handlers.acceptPracticeFallback}
              style={{
                background: 'rgba(52, 211, 153, 0.16)', color: '#6ee7b7',
                border: '1px solid rgba(52, 211, 153, 0.5)', borderRadius: '7px',
                padding: '6px 10px', fontSize: '0.68rem', fontWeight: 800, cursor: 'pointer', whiteSpace: 'nowrap'
              }}
            >
              Use Practice for all seats
            </button>
            <button
              onClick={handlers.dismissPracticeOffer}
              style={{
                background: 'transparent', color: '#fda4af',
                border: '1px solid rgba(244, 63, 94, 0.35)', borderRadius: '7px',
                padding: '6px 10px', fontSize: '0.68rem', fontWeight: 700, cursor: 'pointer', whiteSpace: 'nowrap'
              }}
            >
              Keep trying
            </button>
          </div>
        </div>
      )}

      {/* 0.51.0 (fix pass) — THE SIDE COLUMN: the nameplate and the zone
          piles, in flow. The plate was absolutely placed over the corner,
          about 350px wide in a 300px column, so it covered the first card of
          my lane's bottom row at every window size (and, in a pod at 1366,
          the piles and a card); the piles were padded 76px to clear it, which
          made a short lane overflow. Now the plate takes its own band (the
          bottom of my column, the top of an opponent's) and is held to the
          column's width — its name and title shorten with an ellipsis and
          keep a tooltip — and the piles get what is left, drawn smaller on a
          short lane (`compactPiles`), so neither covers the other or a card. */}
      <div data-cm-lane-side={seatId} style={{
        display: 'flex', flexDirection: 'column', minHeight: 0, minWidth: 0,
        borderRight: '1px solid rgba(255,255,255,0.05)',
        backgroundColor: 'rgba(0, 0, 0, 0.15)'
      }}>
      {/* Nameplate HUD — avatar, life orb, status chips. Top-left for an
          opponent, bottom-left for me: the plates face the table's middle. */}
      {/* 4A — `data-cm-seat` is the seat's ANCHOR POINT: the one element
          AttackLines.jsx measures to draw "this creature is attacking that
          player". One additive attribute (SeatLane is 5A's file otherwise);
          the walker cards it also measures already carry `data-cm-card`. */}
      <div
        data-cm-seat={seatId}
        style={{
          order: mine ? 1 : 0, flex: 'none', position: 'relative', zIndex: 30,
          display: 'flex', minWidth: 0, padding: mine ? '0 8px 6px' : '8px 8px 0'
        }}>
        <PlayerNameplate
          modelLabel={modelLabel}
          side={seatId}
          name={mine ? (playerProfile?.name || 'You') : persona.short}
          subtitle={mine ? playerProfile?.title : persona.title}
          accent={mine ? undefined : persona.accent}
          avatarUrl={portraitUrl}
          previewOpponent={mine ? undefined : persona}
          thinking={mine ? undefined : thinking}
          offline={offline}
          fallbackOpponent={mine ? undefined : fallbackOpponent}
          life={life}
          isActive={isActive}
          protection={protection}
          phasedOut={phasedOutCount}
          tax={commandZone.additional?.length ? 0 : commandZone.taxCount}
          cmdDamage={cmdDamage}
          poison={poison}
          counters={playerCounters}
          floating={floating}
          onLifeChange={(amt) => handlers.lifeChange(seatId, amt)}
          hasPriority={hasPriority}
          cmdRows={cmdRows}
          prompt={prompt}
        />
      </div>
      {/* Zone decks — 0.51.0 (fix pass): beside the plate's band, never
          under it; centred while they fit, from the top (`safe`) when a
          very short lane cannot hold them. */}
      {/* 0.51.0 — my lane's full-size piles are TWO ROWS OF TWO (Library |
          Command, Grave | Exile), the two rows the side column is sized for:
          wrapped, the library's tools made the first row three wide and
          Exile dropped alone onto a second at 1600 and 1920. A shorter lane
          (`compactPiles`) and an opponent's draw one row, as before. */}
      <div data-cm-zone-piles={seatId} data-cm-pile-grid={mine && !compactPiles ? '2x2' : undefined} style={{
        flex: '1 1 auto', minHeight: 0,
        padding: tightPiles ? '3px 6px' : compactPiles ? '6px' : '10px',
        ...(mine && !compactPiles
          ? { display: 'grid', gridTemplateColumns: 'repeat(2, auto)', alignContent: 'safe center', justifyItems: 'center', gap: '12px 20px' }
          : { display: 'flex', flexWrap: 'wrap', alignContent: 'safe center', gap: compactPiles ? '8px' : '12px' }),
        alignItems: 'center',
        justifyContent: 'center'
      }}>

        {/* Library — a count for an opponent; for me a pile with the
            shuffle and the scry/surveil/mill tools beside it. 0.51.0 — a
            click on the pile draws in sandbox only; with the rules on it
            opens the library tools (a stray click drew a card, and the
            manual draw is the tools' first row now). */}
        {mine ? (
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '4px', position: 'relative' }}>
            <div
              onClick={sandbox ? handlers.manualDraw : handlers.toggleLibraryTools}
              title={sandbox ? 'Draw a card' : 'Library tools'}
              className="card-back"
              style={{
                width: pileW,
                height: pileH,
                borderRadius: '6px',
                cursor: libraryLocked ? 'not-allowed' : 'pointer',
                opacity: libraryLocked ? 0.55 : 1,
                transition: 'all 0.2s ease'
              }}
            >
              <div className="card-back-pattern" style={{ fontSize: '0.75rem', fontWeight: 800, color: 'var(--text-muted)' }}>
                {library.length}
              </div>
            </div>
            <div style={{ display: 'flex', gap: '6px', alignItems: 'center', marginTop: '2px' }}>
              <span style={{ fontSize: '0.62rem', color: 'var(--text-muted)', fontWeight: 600 }}>{sandbox ? 'Draw' : 'Library'}</span>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  handlers.manualShuffle();
                }}
                style={{
                  background: 'none',
                  border: 'none',
                  color: '#c084fc',
                  cursor: 'pointer',
                  padding: '2px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  borderRadius: '4px',
                  transition: 'all 0.2s',
                }}
                title="Shuffle Library"
                className="hover-scale"
              >
                <Shuffle size={11} style={{ filter: 'drop-shadow(0 0 2px rgba(192, 132, 252, 0.4))' }} />
              </button>

              {/* 0.4.4 A4 — scry / surveil / mill by hand. The pile could
                  already be clicked to draw at any time and that was its
                  only verb, which left "I'll resolve this trigger myself"
                  impossible for most of the cards that need it. */}
              <button
                onClick={(e) => { e.stopPropagation(); handlers.toggleLibraryTools(); }}
                style={{
                  background: 'none', border: 'none', color: '#38bdf8', cursor: 'pointer',
                  padding: '2px', display: 'flex', alignItems: 'center', borderRadius: '4px'
                }}
                title="Library tools — scry, surveil, mill"
                className="hover-scale"
              >
                <Eye size={11} style={{ filter: 'drop-shadow(0 0 2px rgba(56, 189, 248, 0.4))' }} />
              </button>
            </div>

            {/* 0.51.0 — the popover opens BESIDE the pile (it hung below
                it, and on my lane, whose piles sit above the nameplate, the
                lane's overflow clipped its last rows), and its first row is
                the manual draw the pile's click used to be. */}
            {libraryToolsOpen && (
              <div data-cm-library-tools="1" style={{
                position: 'absolute', zIndex: 60, top: 0, left: 'calc(100% + 8px)',
                background: 'rgba(10, 8, 16, 0.97)', border: '1px solid rgba(56, 189, 248, 0.3)',
                borderRadius: '10px', padding: '8px', display: 'flex', flexDirection: 'column', gap: '6px',
                boxShadow: '0 10px 30px rgba(0,0,0,0.6)'
              }}>
                <button
                  data-cm-library-draw="1"
                  onClick={(e) => {
                    e.stopPropagation();
                    handlers.manualDraw();
                    handlers.toggleLibraryTools();
                  }}
                  disabled={library.length === 0 || libraryLocked}
                  title="Draw the top card by hand — for an effect the engine did not apply"
                  style={{
                    background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(226, 232, 240, 0.25)',
                    borderRadius: '6px', padding: '3px 8px', color: 'var(--text-primary)',
                    fontSize: '0.62rem', fontWeight: 800, whiteSpace: 'nowrap',
                    cursor: library.length === 0 || libraryLocked ? 'not-allowed' : 'pointer',
                    opacity: library.length === 0 || libraryLocked ? 0.4 : 1
                  }}
                >
                  Draw 1 (manual)
                </button>
                {[
                  { key: 'scry', label: 'Scry', color: '#38bdf8' },
                  { key: 'surveil', label: 'Surveil', color: '#c084fc' },
                  { key: 'mill', label: 'Mill', color: '#f87171' }
                ].map(tool => (
                  <div key={tool.key} style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
                    <span style={{
                      fontSize: '0.58rem', fontWeight: 800, color: tool.color,
                      width: '44px', textTransform: 'uppercase', letterSpacing: '0.05em'
                    }}>
                      {tool.label}
                    </span>
                    {[1, 2, 3, 5].map(n => (
                      <button
                        key={n}
                        onClick={(e) => {
                          e.stopPropagation();
                          handlers.libraryTool(tool.key, n);
                        }}
                        disabled={library.length === 0}
                        style={{
                          width: '19px', height: '19px', borderRadius: '5px',
                          background: 'rgba(255,255,255,0.05)',
                          border: `1px solid ${tool.color}44`, color: tool.color,
                          fontSize: '0.6rem', fontWeight: 800,
                          cursor: library.length === 0 ? 'not-allowed' : 'pointer',
                          opacity: library.length === 0 ? 0.4 : 1
                        }}
                        title={`${tool.label} ${n}`}
                      >
                        {n}
                      </button>
                    ))}
                  </div>
                ))}
              </div>
            )}
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '4px' }}>
            <div className="card-back" style={{ width: pileW, height: pileH, borderRadius: '6px' }}>
              <div className="card-back-pattern" style={{ fontSize: '0.75rem', fontWeight: 800, color: 'var(--text-muted)' }}>
                {library.length}
              </div>
            </div>
            <span style={{ fontSize: '0.62rem', color: 'var(--text-muted)', fontWeight: 600 }}>Library</span>
          </div>
        )}

        <CommandZoneView zone={commandZone} mine={mine} compact={compactPiles} recoverable={commanderRecoverable} handlers={handlers} />

        {/* Graveyard */}
        <div
          onClick={() => handlers.openZoneBrowser(seatId, 'graveyard')}
          title={`Browse ${zoneOwner} graveyard`}
          style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '4px', cursor: 'pointer' }}
        >
          {graveyard.length > 0 ? (
            <div className="zone-pile-clickable" style={{
              width: pileW,
              height: pileH,
              overflow: 'hidden',
              borderRadius: '6px',
              position: 'relative',
              border: '1px solid rgba(255,255,255,0.1)',
              transition: 'box-shadow 0.15s ease, transform 0.15s ease'
            }}>
              <PileTop card={graveyard[graveyard.length - 1]} filter="grayscale(0.3)" />
              <span style={{ position: 'absolute', bottom: '2px', right: '2px', background: 'rgba(0,0,0,0.85)', color: 'var(--text-primary)', fontSize: '0.5rem', fontWeight: 900, padding: '1px 3px', borderRadius: '3px' }}>
                {graveyard.length}
              </span>
            </div>
          ) : (
            <div className="zone-pile-clickable" style={{ width: pileW, height: pileH, border: '1px solid rgba(255,255,255,0.04)', borderRadius: '6px', backgroundColor: 'rgba(0,0,0,0.3)', transition: 'box-shadow 0.15s ease' }} />
          )}
          <span style={{ fontSize: '0.62rem', color: 'var(--text-muted)', fontWeight: 600 }}>Grave ({graveyard.length})</span>
        </div>

        {/* Exile */}
        <div
          onClick={() => handlers.openZoneBrowser(seatId, 'exile')}
          title={`Browse ${zoneOwner} exile`}
          style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '4px', cursor: 'pointer' }}
        >
          {exile.length > 0 ? (
            <div className="zone-pile-clickable" style={{
              width: pileW,
              height: pileH,
              overflow: 'hidden',
              borderRadius: '6px',
              position: 'relative',
              border: '1px solid var(--accent-rose)',
              transition: 'box-shadow 0.15s ease, transform 0.15s ease'
            }}>
              <PileTop card={exile[exile.length - 1]} filter="sepia(0.4) saturate(1.2)" />
              <span style={{ position: 'absolute', bottom: '2px', right: '2px', background: 'rgba(0,0,0,0.85)', color: '#f43f5e', fontSize: '0.5rem', fontWeight: 900, padding: '1px 3px', borderRadius: '3px' }}>
                {exile.length}
              </span>
            </div>
          ) : (
            <div className="zone-pile-clickable" style={{ width: pileW, height: pileH, border: '1px dashed rgba(244, 63, 94, 0.15)', borderRadius: '6px', backgroundColor: 'rgba(244, 63, 94, 0.02)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'rgba(244, 63, 94, 0.3)', fontSize: '0.56rem', fontWeight: 700, transition: 'box-shadow 0.15s ease' }}>
              EXILE
            </div>
          )}
          <span style={{ fontSize: '0.62rem', color: 'var(--text-muted)', fontWeight: 600 }}>Exile ({exile.length})</span>
        </div>
      </div>
      </div>

      {/* Battlefield lane — 0.51.0: the box the DENSITY level is fitted
          to (`fieldRef`). The stable scrollbar gutter keeps its width the
          same whether or not a scrollbar shows, so a level never flips on
          the scrollbar it caused. */}
      <div ref={fieldRef} data-cm-battlefield={seatId} style={{
        padding: '12px',
        display: 'flex',
        flexDirection: 'column',
        gap: '8px',
        overflowY: 'auto',
        scrollbarGutter: 'stable',
        background: theme.laneGlow
      }}>

        {/* Non-lands */}
        <div
          data-cm-lane={mine ? 'nonland' : undefined}
          style={{
            /* 0.7.13 — `flex: '1 0 auto'`, and the 0 is the whole fix.

             `flex: 1` is `grow:1 shrink:1 basis:0%`, and the explicit
             minHeight overrides the min-height:auto that would otherwise
             stop a flex item shrinking below its content. So this row was
             squeezed to 237px while holding 287px of cards, and
             `alignContent: center` put half the overflow ABOVE the box.
             Overflow toward the block-start is not scrollable in any
             browser, and because the row is not itself a scroll container
             the lane's scrollHeight never learned about it — measured
             `maxScroll: 0` at every card count. EIGHT permanents were
             permanently unreachable on the reported board, and the cliff
             is hard: it appears on the first wrap (9 non-lands at
             1920x1080, FOUR at 1366x768).

             Never-shrink means centre and start coincide, so a small
             board is pixel-identical (measured) and a big one scrolls.
             The LAND rows are deliberately untouched: they have no
             alignContent, their overflow goes downward only, and they
             already scroll — changing them is the second failure
             direction. */
            /* 0.51.0 (fix pass) — minHeight 40px, not 80: the row grows to
               fill anyway, and a floor taller than a row of 0.32 cards (62px)
               only pushed a squeezed lane's lands out of sight
               (laneDensity's COLUMN_METRICS.nonlandMin). */
            display: 'flex', gap: '12px', flexWrap: 'wrap', flex: '1 0 auto', alignContent: 'center', minHeight: '40px',
            ...(mine && dragUi && (dragUi.from === 'hand' || dragUi.from === 'nonland') ? DRAG_HIGHLIGHT : {})
          }}>
          {renderRow(false)}
        </div>

        {/* Lands */}
        <div
          data-cm-lane={mine ? 'land' : undefined}
          style={{
          display: 'flex',
          gap: '8px',
          flexWrap: 'wrap',
          borderTop: theme.landRule,
          paddingTop: '8px',
          minHeight: '40px',
          ...(mine && dragUi && (dragUi.from === 'hand' || dragUi.from === 'land') ? DRAG_HIGHLIGHT : {})
        }}>
          {renderRow(true)}
        </div>
      </div>

      {mine ? (
        /* 0.51.0 — the sandbox's Untap all, in sandbox only (with the rules
           on it untapped everything and emptied the pool on one stray
           click). Exit and Appearance & profile live in the header's table
           menu now; their names stay in the lane handler bag. */
        sandbox ? (
          <div style={{ borderLeft: '1px solid rgba(255,255,255,0.05)', padding: '10px', display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: '10px', backgroundColor: 'rgba(0, 0, 0, 0.1)' }}>
            <button
              onClick={handlers.untapAll}
              disabled={libraryLocked}
              className="btn-secondary"
              title="Untap every permanent you control and empty your mana pool (sandbox)"
              style={{
                fontSize: '0.65rem',
                padding: '6px 8px',
                display: 'flex',
                alignItems: 'center',
                gap: '4px',
                border: '1px solid rgba(6, 182, 212, 0.2)',
                width: '100%',
                justifyContent: 'center',
                textAlign: 'center',
                opacity: libraryLocked ? 0.5 : 1,
                cursor: libraryLocked ? 'not-allowed' : 'pointer'
              }}
            >
              <RefreshCw size={10} style={{ color: '#06b6d4', flexShrink: 0 }} />
              Untap all (sandbox)
            </button>
          </div>
        ) : null
      ) : (
        /* Hand — card backs, or face-up CardWidgets when revealed */
        <div style={{ borderLeft: '1px solid rgba(255,255,255,0.05)', padding: '10px', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '4px', backgroundColor: 'rgba(0, 0, 0, 0.1)', minWidth: '70px', maxWidth: handRevealed ? '300px' : 'none' }}>
          {handRevealed || revealedHandIds.length > 0 ? (
            <div style={{ display: 'flex', gap: '4px', flexWrap: 'wrap', justifyContent: 'center', maxWidth: '290px' }}>
              {hand.filter(c => handRevealed || revealedHandIds.includes(c.instanceId)).map((c) => (
                <div
                  key={c.instanceId}
                  style={{
                    transform: 'scale(0.38)',
                    transformOrigin: 'top left',
                    width: '130px',
                    height: '182px',
                    marginRight: '-81px',
                    marginBottom: '-113px',
                    borderRadius: '6px',
                    boxShadow: c.revealed ? '0 0 8px rgba(251, 191, 36, 0.5)' : 'none'
                  }}
                  title={c.revealed ? `${c.name} (revealed)` : undefined}
                >
                  <CardWidget
                    card={c}
                    onHover={handlers.hover}
                    canInteract={false}
                    showActionsMenu={false}
                  />
                </div>
              ))}
            </div>
          ) : (
            <div style={{ display: 'flex', gap: '-15px', position: 'relative', width: '60px', height: '80px' }}>
              {hand.map((_, i) => (
                <div
                  key={i}
                  className="card-back"
                  style={{
                    position: 'absolute',
                    left: `${i * 4}px`,
                    top: `${i * 2}px`,
                    width: '45px',
                    height: '63px',
                    borderRadius: '4px',
                    boxShadow: '0 4px 6px rgba(0,0,0,0.3)',
                    zIndex: i
                  }}
                />
              ))}
            </div>
          )}
          <span style={{ fontSize: '0.68rem', fontWeight: 800, color: '#c084fc', fontFamily: 'Outfit', marginTop: '6px' }}>
            {hand.length} cards{!handRevealed && revealedHandIds.length > 0 ? ` · ${hand.length - revealedHandIds.length} hidden` : ''}
          </span>
          <span style={{ fontSize: '0.55rem', color: 'var(--text-muted)', fontWeight: 600 }}>
            {persona.short}&apos;s hand{handRevealed ? ' · REVEALED' : ''}
          </span>
        </div>
      )}
    </div>
  );
}

export default React.memo(SeatLane);
