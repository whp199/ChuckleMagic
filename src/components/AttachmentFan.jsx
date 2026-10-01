import CardWidget from './CardWidget';
import { hoverSourceProps } from './hoverGuard';
import { tuckBox } from './laneDensity';

// 0.7.21 ZI — what is attached to a permanent, shown ON the permanent.
//
// Reported live: "I attached Imprisoned in the Moon to Dr. Eggman but nothing
// indicated other than the game log that it was actually attached." Two
// causes. The host lane only looked at ITS OWN battlefield for attachments,
// so an Aura you put on the opponent's permanent — which sits on YOUR
// battlefield, per the rules — was drawn nowhere at all. And the compact
// column under a host was a 42%-scale sliver with no affordance.
//
// This is the Arena shape: a stack tucked under the host, and a click on the
// ✦ badge (or the stack) fans the attachments out at a readable size, each
// with its name, so a voltron pile can be read at a glance. Purely
// presentational — every card object, hover and targeting click is the same
// one the lane used before.
//
// 0.51.0 (fix pass) — THE TUCK FOLLOWS THE HOST. The collapsed stack was a
// fixed 0.42 scale with margins tuned for a 0.85 host; once the lanes fit
// their boxes (laneDensity.js) a host drew at 0.44 and the thumbnail —
// nearly as big as the card and painted over it — hid the creature: the lane
// read "Lightning Greaves" where Aesi stood. Now `hostFit` (the host's drawn
// scale and vertical margin) places each thumbnail INSIDE the host's drawn
// card, always at the same spot of it: the band under the art (card y
// 100–146 of 182, the type line and the top of the rules text), centred,
// half the card wide, cut to that band so it shows the attachment's name
// bar and art. The host's name, art, keyword strip (y 80–100) and its
// bottom corners (counters, live P/T) stay clear at every scale. The
// thumbnails hang from a zero-size anchor at the host's layout bottom, so
// the tuck adds no width and no height to the host's slot — what
// laneDensity models (`tuckBox` there is the geometry).
//
// 0.51.0 — a second attachment steps right and DOWN (it stepped up, over
// the strip's chips); a TAPPED host's tucks turn with it (the same
// rotate(90deg) scale(0.92) as `.mtg-card.tapped`, about the host's drawn
// centre), so they land on the same band of the card as on an untapped one,
// left of the standing P/T; a FACE-DOWN host's band is above its label,
// clear of the strip that hangs below it.

export default function AttachmentFan({
  host, attached, fanned, onToggle, onHover, targeting, onTarget, sideOf,
  // EDHREC cluster 219 — the viewer's own attachments, fanned out, keep their
  // card menu: an attached Equipment's abilities (reconfigure's unattach,
  // Umezawa's Jitte, Lion Sash) are activated from here.
  ownSeat = null, cardProps = null,
  // 0.51.0 (fix pass) — the host's drawn scale and vertical margin (the
  // lane's DENSITY level, or a pod lane's scale); the default is the old
  // fixed 0.85 host.
  hostFit = { s: 0.85, my: -10 }
}) {
  if (!attached || attached.length === 0) return null;
  const hostSide = sideOf(host);
  const foreign = attached.some(a => sideOf(a) !== hostSide);

  if (!fanned) {
    const opts = { n: attached.length, tapped: !!host.tapped, faceDown: !!host.faceDown };
    const turned = opts.tapped;
    return (
      <div
        role="button"
        data-cm-tuck={host.instanceId}
        title={`${attached.map(a => a.name).join(', ')} — click to fan out`}
        onClick={(e) => { e.stopPropagation(); onToggle(); }}
        style={{ position: 'relative', width: 0, height: 0, cursor: 'pointer' }}
      >
        <div data-cm-tuck-turn={turned ? '1' : '0'} style={{
          position: 'absolute', left: 0, top: 0, width: 0, height: 0,
          transform: turned ? 'rotate(90deg) scale(0.92)' : 'none',
          transformOrigin: `0px ${tuckBox(hostFit).centreY}px`,
          transition: 'transform 0.3s cubic-bezier(0.4, 0, 0.2, 1)'
        }}>
        {attached.map((aura, i) => { const box = tuckBox(hostFit, i, opts); return (
          <div key={aura.instanceId}
            data-cm-tuck-card={aura.instanceId}
            onClickCapture={(e) => {
              if (targeting) {
                e.stopPropagation();
                onTarget(aura, sideOf(aura));
              }
            }}
            {...hoverSourceProps(aura)}
            onMouseEnter={() => onHover(aura)}
            onMouseLeave={() => onHover(null)}
            style={{
              position: 'absolute', left: box.left, top: box.top,
              width: box.width, height: box.height, overflow: 'hidden', zIndex: 2 + i,
              borderRadius: `${Math.max(2, 8 * box.k)}px ${Math.max(2, 8 * box.k)}px 2px 2px`,
              boxShadow: sideOf(aura) === hostSide ? '0 2px 8px rgba(139,92,246,0.45)' : '0 2px 8px rgba(239,68,68,0.55)',
              cursor: targeting ? 'crosshair' : 'pointer'
            }}>
            <div style={{ width: 130, height: 182, transform: `scale(${box.k})`, transformOrigin: 'top left' }}>
              <CardWidget card={aura} onHover={onHover} canInteract={false} showActionsMenu={false} zone="battlefield" />
            </div>
          </div>
        ); })}
        </div>
      </div>
    );
  }

  return (
    <div
      style={{
        display: 'flex', alignItems: 'flex-start', gap: '4px', marginTop: '6px',
        padding: '6px 8px 4px', borderRadius: '10px',
        background: foreign ? 'rgba(239, 68, 68, 0.08)' : 'rgba(139, 92, 246, 0.1)',
        border: `1px solid ${foreign ? 'rgba(239, 68, 68, 0.35)' : 'rgba(139, 92, 246, 0.35)'}`,
        position: 'relative', zIndex: 4
      }}
    >
      {attached.map(aura => (
        <div key={aura.instanceId} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', width: '92px' }}>
          <div
            onClickCapture={(e) => {
              if (targeting) {
                e.stopPropagation();
                onTarget(aura, sideOf(aura));
              }
            }}
            {...hoverSourceProps(aura)}
            onMouseEnter={() => onHover(aura)}
            onMouseLeave={() => onHover(null)}
            title={`${aura.name} (attached to ${host.name})`}
            style={{
              transform: 'scale(0.62)', transformOrigin: 'top center',
              marginBottom: '-62px', cursor: targeting ? 'crosshair' : 'default',
              borderRadius: '6px'
            }}>
            {cardProps && ownSeat && sideOf(aura) === ownSeat && !targeting
              ? <CardWidget card={aura} onHover={onHover} zone="battlefield" seat={ownSeat} {...cardProps(aura)} />
              : <CardWidget card={aura} onHover={onHover} canInteract={false} showActionsMenu={false} zone="battlefield" />}
          </div>
          <div style={{
            fontSize: '0.5rem', fontWeight: 800, color: sideOf(aura) === hostSide ? '#c4b5fd' : '#fca5a5',
            textAlign: 'center', lineHeight: 1.1, marginTop: '4px', maxWidth: '92px'
          }}>
            {aura.name}
            {sideOf(aura) !== hostSide && <div style={{ fontWeight: 600, color: '#f87171' }}>opponent's</div>}
          </div>
        </div>
      ))}
      <button
        onClick={(e) => { e.stopPropagation(); onToggle(); }}
        title="Collapse"
        style={{
          alignSelf: 'flex-start', background: 'rgba(15, 23, 42, 0.9)', color: 'var(--text-primary)',
          border: '1px solid rgba(148, 163, 184, 0.4)', borderRadius: '6px',
          fontSize: '0.55rem', fontWeight: 800, padding: '2px 6px', cursor: 'pointer'
        }}
      >
        ▲
      </button>
    </div>
  );
}
