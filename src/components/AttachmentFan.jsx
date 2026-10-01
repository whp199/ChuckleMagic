import CardWidget from './CardWidget';
import { hoverSourceProps } from './hoverGuard';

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
export default function AttachmentFan({
  host, attached, fanned, onToggle, onHover, targeting, onTarget, sideOf,
  // EDHREC cluster 219 — the viewer's own attachments, fanned out, keep their
  // card menu: an attached Equipment's abilities (reconfigure's unattach,
  // Umezawa's Jitte, Lion Sash) are activated from here.
  ownSeat = null, cardProps = null
}) {
  if (!attached || attached.length === 0) return null;
  const hostSide = sideOf(host);
  const foreign = attached.some(a => sideOf(a) !== hostSide);

  if (!fanned) {
    return (
      <div
        role="button"
        title={`${attached.map(a => a.name).join(', ')} — click to fan out`}
        onClick={(e) => { e.stopPropagation(); onToggle(); }}
        style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', cursor: 'pointer' }}
      >
        {attached.map((aura, i) => (
          <div key={aura.instanceId}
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
              transform: 'scale(0.42)', transformOrigin: 'top center',
              marginTop: i === 0 ? '-96px' : '-118px', marginBottom: '-78px', zIndex: 2 + i,
              borderRadius: '6px',
              boxShadow: sideOf(aura) === hostSide ? '0 2px 8px rgba(139,92,246,0.45)' : '0 2px 8px rgba(239,68,68,0.55)',
              cursor: targeting ? 'crosshair' : 'pointer'
            }}>
            <CardWidget card={aura} onHover={onHover} canInteract={false} showActionsMenu={false} zone="battlefield" />
          </div>
        ))}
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
