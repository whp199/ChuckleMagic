import { Feather, ArrowUpToLine, Sword, Skull, Footprints, Zap, Hourglass } from 'lucide-react';

// 0.51.0 — draws one creature's live view (keywordBadges.js): the keyword /
// status strip and the live P/T chip, both inside the card's own `.mtg-card`
// box so they scale and rotate with it.
//
// WHERE. Every corner of the 130×182 card already carries something (combat
// and tapped badges on top, counter chips bottom-left, loyalty, Class level,
// PAIRED and SUSPECTED bottom-right). The one free band is the bottom of the
// art box, left side: the strip's first row sits at y80–100, four chips wide
// (maxWidth 86, clear of the transformed ⇄ chip at the right edge), and a
// fifth chip wraps UPWARD. The P/T chip sits over the art's printed P/T box —
// what it replaces — and moves left of the loyalty circle on a
// creature-planeswalker (`walker`).
//
// TAPPED. `.mtg-card.tapped` turns the whole box 90°, so every chip is turned
// back (-90°) to keep its glyph upright; the square keyword chips keep their
// footprint. The P/T chip pivots on its bottom-left corner and slides one
// width right, which stands it up inside the card's bottom-right corner, so
// an attacker's P/T reads the right way up in the combat it tapped for.
// (0.51.0 fix pass: standing, it runs up the right edge, so CardWidget lifts
// the SUSPECTED and PAIRED labels above it on a tapped creature.)
//
// 0.51.0 (fix pass) — SIZE. The strip and the P/T chip are scaled by the
// lane's `--cm-chip-k` (keywordBadges.js `chipScale`, set per permanent by
// SeatLane), so they keep a legible size on a lane fitted down to 0.44; the
// strip wraps sooner as its chips grow. Off a lane the factor is 1. A
// face-down card's strip hangs below its "Face down" label instead of over
// it, and a Class's P/T chip stands above its "Level N" badge.
//
// The chips keep pointer events, unlike the status banners, so the native
// `title` explains each glyph; a click or a pointerdown bubbles to the card
// and its lane wrapper (menu, drag, capture-phase targeting) as before.
//
// No hooks: LiteCard (SeatLane.jsx) draws this too, and must stay cheap.

// First strike is one sword; double strike is two side by side — not the
// crossed swords the attacking badge wears.
function DoubleSword({ size, strokeWidth }) {
  return (
    <span style={{ position: 'relative', display: 'block', width: size + 3, height: size }}>
      <Sword size={size - 2} strokeWidth={strokeWidth} style={{ position: 'absolute', left: -1, top: 2 }} />
      <Sword size={size - 2} strokeWidth={strokeWidth} style={{ position: 'absolute', left: 5, top: 0 }} />
    </span>
  );
}

const ICONS = {
  flying: Feather,
  reach: ArrowUpToLine,
  'double-strike': DoubleSword,
  'first-strike': Sword,
  deathtouch: Skull,
  trample: Footprints,
  haste: Zap,
  sick: Hourglass
};

const COLOR = {
  flying: '#7dd3fc',
  reach: '#86efac',
  'double-strike': '#fbbf24',
  'first-strike': '#fde68a',
  deathtouch: '#d8b4fe',
  trample: '#fdba74',
  haste: '#fca5a5',
  sick: '#cbd5e1'
};

const PT_BORDER = { up: '#34d399', down: '#f87171', mixed: '#fbbf24', same: 'rgba(226, 232, 240, 0.7)' };
const PT_NUMBER = { up: '#6ee7b7', down: '#fca5a5', same: '#f8fafc' };

// The lane's on-screen chip factor (1 off a lane).
const K = 'var(--cm-chip-k, 1)';

export default function KeywordBadges({ view, tapped = false, walker = false }) {
  if (!view) return null;
  const chips = [...(view.status ? [view.status] : []), ...view.keywords];
  const pt = view.pt;
  return (
    <>
      {chips.length > 0 && (
        <div
          data-cm-keywords={chips.map(c => c.slug).join(' ')}
          role="group"
          aria-label={`Keywords and status: ${chips.map(c => c.label).join(', ')}`}
          style={{
            position: 'absolute', left: 4,
            ...(view.faceDown ? { top: 90 } : { bottom: 82 }),
            maxWidth: `min(86px, calc(122px / ${K}))`,
            display: 'flex', flexWrap: view.faceDown ? 'wrap' : 'wrap-reverse', gap: 2, zIndex: 7,
            transform: `scale(${K})`, transformOrigin: view.faceDown ? '0 0' : '0 100%'
          }}
        >
          {chips.map(chip => {
            const Icon = ICONS[chip.slug];
            const sick = chip.slug === 'sick';
            return (
              <span
                key={chip.slug}
                data-cm-kw={chip.slug}
                role="img"
                aria-label={chip.label}
                title={chip.title}
                style={{
                  width: 20, height: 20, boxSizing: 'border-box', borderRadius: 5,
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  background: sick ? 'rgba(30, 41, 59, 0.92)' : 'rgba(10, 12, 20, 0.88)',
                  border: `1.5px ${sick ? 'dashed' : 'solid'} ${COLOR[chip.slug]}`,
                  color: COLOR[chip.slug],
                  opacity: chip.dim ? 0.6 : 1,
                  boxShadow: '0 1px 3px rgba(0, 0, 0, 0.7)',
                  transform: tapped ? 'rotate(-90deg)' : undefined
                }}
              >
                {Icon && <Icon size={13} strokeWidth={2.5} />}
              </span>
            );
          })}
        </div>
      )}
      {pt && (
        <div
          data-cm-live-pt={`${pt.power}/${pt.toughness}`}
          data-cm-pt-tone={pt.tone}
          role="img"
          aria-label={pt.title}
          title={pt.title}
          style={{
            position: 'absolute', right: walker ? 34 : 4, bottom: view.classLevel ? 26 : 4,
            minWidth: 34, height: 20, boxSizing: 'border-box', padding: '0 5px', borderRadius: 6,
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            background: 'rgba(10, 12, 20, 0.92)', border: `1.5px solid ${PT_BORDER[pt.tone]}`,
            fontFamily: 'Outfit', fontWeight: 900, fontSize: 13, lineHeight: 1, color: '#f8fafc',
            whiteSpace: 'nowrap', boxShadow: '0 1px 4px rgba(0, 0, 0, 0.75)', zIndex: 9,
            // Scaled about the corner it stands in; tapped, scaled first and
            // then stood up, so it keeps to that corner at every size.
            ...(tapped
              ? { transformOrigin: '0% 100%', transform: `translateX(100%) rotate(-90deg) scale(${K})` }
              : { transformOrigin: '100% 100%', transform: `scale(${K})` })
          }}
        >
          <span style={{ color: PT_NUMBER[pt.powerTone] }}>{pt.power}</span>
          /
          <span data-cm-pt-toughness={pt.shownToughness} style={{ color: PT_NUMBER[pt.toughnessTone] }}>{pt.shownToughness}</span>
        </div>
      )}
    </>
  );
}
