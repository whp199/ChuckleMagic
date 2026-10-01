import { RotateCw } from 'lucide-react';
import CardWidget from './CardWidget';

// 0.51.0 — a card in a choice dialog's tile (CostChoiceModal, the zone
// browser, the karoo land bounce): UPRIGHT and centred, a tapped permanent
// marked with a small TAPPED chip instead of turned.
//
// A tile is portrait. A tapped permanent drawn as it lies on the battlefield
// (`.mtg-card.tapped`, rotate(90deg)) came out landscape inside it, clipped
// at the tile's left edge with its P/T cut off — Annihilator's sacrifice
// dialog showed Archfiend of Despair that way — and every card sat at the
// left of its ~150px tile, an empty strip on the right and the focus ring
// lopsided round it. The dialog is about WHICH card, not its orientation, so
// the card is drawn untapped and the state is said in words.
//
// Every prop but `card` goes to CardWidget unchanged (onHover,
// canInteract, showActionsMenu, zone, …). The chip sits at the right, on the
// top of the art under the name bar on a card with art, and over the mana
// cost in the name row of a text-only card (whose type line is right under
// its name) — clear of the type line, the counters and the P/T.
export default function DialogCard({ card, ...props }) {
  const tapped = !!card?.tapped;
  return (
    <div data-cm-dialog-card={card?.instanceId} style={{ position: 'relative', width: '130px', height: '182px', margin: '0 auto' }}>
      <CardWidget card={tapped ? { ...card, tapped: false } : card} {...props} />
      {tapped && (
        <span data-cm-dialog-tapped="1" title="Tapped" style={{
          position: 'absolute', top: card.imageUrl ? '26px' : '4px', right: '4px', zIndex: 12, pointerEvents: 'none',
          display: 'flex', alignItems: 'center', gap: '3px', padding: '1px 6px', borderRadius: '6px',
          background: 'rgba(127, 29, 29, 0.92)', border: '1px solid #ef4444', color: '#fee2e2',
          fontFamily: 'Outfit', fontSize: '0.56rem', fontWeight: 800, letterSpacing: '0.06em', textTransform: 'uppercase',
          boxShadow: '0 1px 4px rgba(0, 0, 0, 0.6)'
        }}>
          <RotateCw size={9} aria-hidden="true" />
          Tapped
        </span>
      )}
    </div>
  );
}
