import { publicExileCard } from '../engine/concealedCard';
import DialogCard from './DialogCard';
import { permissionManaLabel, permissionManaNote } from './cardPermissionText';
import { X, Hand, ArrowDownToLine, Sparkles } from 'lucide-react';
import ChoiceOverlay from './ChoiceOverlay';

// Browsable view of a public zone (graveyard or exile). Both sides' piles are
// clickable; own-side cards offer Return-to-Hand / Return-to-Battlefield
// actions in sandbox mode, and the browser is read-only otherwise.
export default function ZoneBrowserModal({
  isOpen,
  title,
  cards = [],
  side = 'player',
  zoneName = 'graveyard',
  sandboxMode = false,
  pickMode = null, // { sourceCardName, onPick, required } — click a card to choose it; `required` leaves no way out without one
  // 0.6.0 E12a — { canCast(card), onCast(card) }: cards a permission lets
  // this player cast from where they sit (Villainous Wealth's impulse
  // exile). Separate from pickMode, which returns a card to a zone.
  castMode = null,
  activationMode = null, // Printed activated abilities functioning in this zone.
  triggersOf = null, // (card) => the triggers of it the player has to call by hand
  onTriggerByHand,
  // 5A (the four-seat series) — `{ options: [{ id, label, accent }], onPick }`:
  // the SEAT PICKER a pod's browser shows in its header, one button per seat
  // labelled by persona, so the same zone of every seat is one click away.
  // Absent at two seats (the browser opens on the pile you clicked).
  seatPicker = null,
  onHover,
  onReturnToHand,
  onReturnToBattlefield,
  onClose
}) {
  if (!isOpen) return null;

  const accent = zoneName === 'exile' ? '#f43f5e' : pickMode ? '#a78bfa' : '#94a3b8';
  const showActions = sandboxMode && side === 'player' && !pickMode;

  return (
    <ChoiceOverlay label={pickMode?.sourceCardName || title} style={{
      position: 'fixed',
      top: 0, left: 0, right: 0, bottom: 0,
      backgroundColor: 'rgba(7, 5, 12, 0.94)',
      backdropFilter: 'blur(14px)',
      display: 'flex',
      flexDirection: 'column',
      zIndex: 2200,
      padding: '24px 32px',
      color: 'var(--text-heading)',
      fontFamily: 'Outfit, Inter, sans-serif'
    }}>
      {/* Header */}
      <div style={{
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        paddingBottom: '14px',
        borderBottom: `1px solid ${accent}33`,
        marginBottom: '16px',
        flexShrink: 0
      }}>
        <div style={{ display: 'flex', alignItems: 'baseline', gap: '12px' }}>
          <span style={{
            fontSize: '1.1rem', fontWeight: 800, letterSpacing: '0.06em',
            textTransform: 'uppercase', color: accent
          }}>
            {title}
          </span>
          <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', fontWeight: 600 }}>
            {cards.length} card{cards.length === 1 ? '' : 's'}
            {pickMode
              ? ` · click a card to return it to ${pickMode.destination === 'hand' ? 'your hand' : 'the battlefield'} with ${pickMode.sourceCardName}`
              : showActions ? ' · click a button under a card to move it' : ''}
          </span>
        </div>
        {/* 5A — the seat picker sits beside Close only when a pod sent one;
            without it the header is exactly the two-seat header. */}
        {seatPicker && !pickMode && (
          <div data-cm-zone-seats="1" style={{ display: 'flex', gap: '4px', marginLeft: 'auto', marginRight: '10px' }}>
            {seatPicker.options.map(opt => (
              <button
                key={opt.id}
                onClick={() => seatPicker.onPick(opt.id)}
                className="btn-secondary"
                title={`${opt.label}'s ${zoneName}`}
                style={{
                  padding: '5px 10px', fontSize: '0.66rem', fontWeight: 800,
                  borderColor: opt.id === side ? (opt.accent || '#a78bfa') : undefined,
                  color: opt.id === side ? (opt.accent || '#c4b5fd') : undefined,
                  background: opt.id === side ? 'rgba(139, 92, 246, 0.16)' : undefined
                }}
              >
                {opt.label}
              </button>
            ))}
          </div>
        )}
        {!(pickMode?.required && cards.length > 0) && <button
          onClick={onClose}
          className="btn-secondary"
          style={{ display: 'flex', alignItems: 'center', gap: '6px', padding: '6px 14px', fontSize: '0.72rem' }}
        >
          <X size={13} /> Close
        </button>}
      </div>

      {/* Card grid */}
      <div style={{
        flex: 1,
        overflowY: 'auto',
        display: 'flex',
        flexWrap: 'wrap',
        gap: '16px',
        alignContent: 'flex-start',
        justifyContent: cards.length === 0 ? 'center' : 'flex-start',
        alignItems: cards.length === 0 ? 'center' : 'flex-start'
      }}>
        {cards.length === 0 ? (
          <div style={{ color: 'var(--text-subtle)', fontSize: '0.85rem', fontStyle: 'italic' }}>
            This zone is empty.
          </div>
        ) : (
          cards.map((card) => {
            // EDHREC cluster 212 — the human's own foretold card is castable once its turn comes.
            // EDHREC cluster 239 — and a card the human hid away, once its payoff allows it.
            // EDHREC cluster 532 — and a card exiled face down for the human to play (Gonti, Night Minister).
            const castable = (!card.faceDown || !!card.castPermission?.foretell || !!card.hideawayOf || !!card.castPermission?.faceDown) && !pickMode && !!castMode?.canCast?.(card);
            return (
            <div key={card.instanceId} style={{ display: 'flex', flexDirection: 'column', gap: '6px', width: '150px' }}>
              <div
                onClick={pickMode ? () => pickMode.onPick(card) : undefined}
                style={{
                  borderRadius: '8px',
                  overflow: 'hidden',
                  border: pickMode ? '2px solid rgba(167, 139, 250, 0.5)' : '1px solid rgba(255,255,255,0.08)',
                  boxShadow: pickMode ? '0 0 16px rgba(167,139,250,0.3)' : '0 4px 14px rgba(0,0,0,0.5)',
                  cursor: pickMode ? 'pointer' : 'default',
                  transition: 'transform 0.15s ease'
                }}
                onMouseEnter={pickMode ? (e) => { e.currentTarget.style.transform = 'translateY(-4px)'; } : undefined}
                onMouseLeave={pickMode ? (e) => { e.currentTarget.style.transform = 'none'; } : undefined}
              >
                {/* 0.51.0 — upright and centred in its 150px tile (DialogCard.jsx). */}
                <DialogCard
                  card={publicExileCard(card, 'player')}
                  onHover={onHover}
                  canInteract={false}
                  showActionsMenu={false}
                />
              </div>
              {pickMode && (
                <div style={{ textAlign: 'center', fontSize: '0.6rem', color: '#a78bfa', fontWeight: 700, textTransform: 'uppercase' }}>
                  {pickMode.destination === 'hand' ? 'Return to hand' : 'Return to battlefield'}
                </div>
              )}
              {castable && (
                <button
                  id={`zone-cast-${card.instanceId}`}
                  onClick={() => castMode.onCast(card)}
                  title={`${card.castPermission?.sourceName
                    ? `Cast from exile (${card.castPermission.sourceName})` : 'Cast from exile'}. ${permissionManaNote(card.castPermission)}`.trim()}
                  style={{
                    display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '4px',
                    background: 'rgba(251, 113, 133, 0.14)', border: '1px solid rgba(251, 113, 133, 0.5)',
                    color: '#fb7185', borderRadius: '6px', padding: '5px 2px',
                    fontSize: '0.58rem', fontWeight: 800, cursor: 'pointer', textTransform: 'uppercase'
                  }}
                >
                  <Sparkles size={10} /> {card.castPermission?.free ? 'Cast free'
                    : `Cast${permissionManaLabel(card.castPermission) ? ` · ${permissionManaLabel(card.castPermission)}` : ''}`}
                </button>
              )}
              {!pickMode && activationMode?.canActivate(card) && (
                <button data-zone-activate={card.name} onClick={() => activationMode.onActivate(card)}
                  style={{ color: '#d8b4fe', background: 'rgba(192,132,252,0.12)', border: '1px solid #a78bfa',
                    borderRadius: '6px', padding: '6px', cursor: 'pointer' }}>
                  Activate ability
                </button>
              )}
              {!pickMode && (triggersOf?.(card) || []).map(ability => (
                <button key={ability.id} data-zone-trigger={card.name} title={ability.raw} onClick={() => onTriggerByHand?.(card, ability.id)}
                  style={{ color: '#d8b4fe', background: 'rgba(192,132,252,0.12)', border: '1px solid #a78bfa',
                    borderRadius: '6px', padding: '6px', cursor: 'pointer' }}>
                  Do its trigger by hand
                </button>
              ))}
              {showActions && (
                <div style={{ display: 'flex', gap: '4px' }}>
                  <button
                    onClick={() => onReturnToHand && onReturnToHand(card)}
                    title="Return to hand"
                    style={{
                      flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '4px',
                      background: 'rgba(6, 182, 212, 0.12)', border: '1px solid rgba(6, 182, 212, 0.4)',
                      color: '#22d3ee', borderRadius: '6px', padding: '4px 2px',
                      fontSize: '0.55rem', fontWeight: 700, cursor: 'pointer', textTransform: 'uppercase'
                    }}
                  >
                    <Hand size={10} /> Hand
                  </button>
                  <button
                    onClick={() => onReturnToBattlefield && onReturnToBattlefield(card)}
                    title="Return to battlefield"
                    style={{
                      flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '4px',
                      background: 'rgba(52, 211, 153, 0.1)', border: '1px solid rgba(52, 211, 153, 0.4)',
                      color: '#34d399', borderRadius: '6px', padding: '4px 2px',
                      fontSize: '0.55rem', fontWeight: 700, cursor: 'pointer', textTransform: 'uppercase'
                    }}
                  >
                    <ArrowDownToLine size={10} /> Field
                  </button>
                </div>
              )}
            </div>
            );
          })
        )}
      </div>
    </ChoiceOverlay>
  );
}
