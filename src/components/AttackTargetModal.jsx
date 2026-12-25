import { Swords, User, X } from 'lucide-react';
import { loyaltyOf } from '../engine/planeswalkers';
import { defenseOf } from '../engine/battles';
import CardHover from './CardHover';
import ChoiceOverlay from './ChoiceOverlay';

/**
 * Whom does this creature attack? (CR 508.1b, 903.2 — Commander's default is
 * the attack-multiple-players option; plan §6.4.)
 *
 * Until the four-seat series this asked one question — "the opponent, or one
 * of their planeswalkers?" — and only when the sole opponent actually
 * controlled a walker. A pod asks the real one: each attacking creature
 * chooses ONE player or planeswalker, and with three opponents that is a
 * choice on every swing.
 *
 * `rows` is one row per LIVE OPPONENT the creature may attack
 * (`canAttackSeat`), built by Tabletop:
 *
 *   { seat, name, sub, walkers: [card…] }
 *
 * `name` is the persona's short name (or "The opponent" at two seats — the
 * string this modal always used), `sub` the line under it (life, untapped
 * blockers, commander damage from you, the tax that seat would charge). Each
 * opponent's planeswalkers are indented UNDER that opponent's row, because a
 * walker belongs to a seat and the attack is at that seat's board either way.
 *
 * `onChoose({ defender, walkerId })` — `walkerId` null for the player row.
 * `sticky` / `onSticky` are the "same target for the rest of this
 * declaration" tick: the first pick of a combat sets the declaration's
 * default defender, and later Swords clicks take it silently (Tabletop keeps
 * the flag; this only draws it). The tick is hidden when there is nothing to
 * choose between, and Tabletop's "Change Target" button drops it again.
 *
 * AT TWO SEATS WITH NO WALKER Tabletop never opens this: one row is not a
 * question. With a walker it opens exactly as it always did — one opponent
 * row reading "The opponent", the walkers under it, the tick withheld — the
 * 0.3.0 R5 flow, click for click. The one visible change there is the SEAT
 * row's id: `btn-attack-target-player` became `btn-attack-target-<seat id>`
 * (lines below say why), which nothing outside this file reads.
 */
export default function AttackTargetModal({
  attackerName, rows = [], onChoose, onCancel, sticky = false, onSticky = null
}) {
  if (!attackerName) return null;

  const row = (key, label, sub, icon, onClick, indent = false) => (
    <button
      key={key}
      id={`btn-attack-target-${key}`}
      onClick={onClick}
      style={{
        display: 'flex', alignItems: 'center', gap: '12px', textAlign: 'left', width: '100%',
        background: 'rgba(244, 63, 94, 0.08)', border: '1px solid rgba(244, 63, 94, 0.28)',
        borderRadius: '10px', padding: '12px 14px', cursor: 'pointer', color: 'var(--text-primary)',
        ...(indent ? { marginLeft: '22px', width: 'calc(100% - 22px)' } : null)
      }}
      onMouseEnter={(e) => { e.currentTarget.style.background = 'rgba(244, 63, 94, 0.18)'; }}
      onMouseLeave={(e) => { e.currentTarget.style.background = 'rgba(244, 63, 94, 0.08)'; }}
    >
      {icon}
      <span style={{ flex: 1 }}>
        <span style={{ display: 'block', fontWeight: 800, fontSize: '0.82rem', color: '#fda4af' }}>{label}</span>
        <span style={{ display: 'block', fontSize: '0.72rem', color: 'var(--text-secondary)', marginTop: '2px' }}>{sub}</span>
      </span>
    </button>
  );

  return (
    <ChoiceOverlay label={`${attackerName} attacks`} onCancel={onCancel} style={{
      position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
      backgroundColor: 'rgba(7, 5, 12, 0.9)', backdropFilter: 'blur(12px)',
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      zIndex: 2400, color: 'var(--text-heading)', fontFamily: 'Outfit, Inter, sans-serif'
    }}>
      <div style={{
        width: 'min(520px, 92vw)', background: 'rgba(15, 12, 24, 0.96)',
        border: '1px solid rgba(244, 63, 94, 0.3)', borderRadius: '14px',
        padding: '22px 24px', boxShadow: '0 24px 60px rgba(0,0,0,0.6)'
      }}>
        <div style={{
          display: 'flex', justifyContent: 'space-between', alignItems: 'baseline',
          borderBottom: '1px solid rgba(244,63,94,0.2)', paddingBottom: '12px', marginBottom: '16px'
        }}>
          <span style={{
            fontSize: '1rem', fontWeight: 800, letterSpacing: '0.05em',
            textTransform: 'uppercase', color: '#fb7185'
          }}>
            {attackerName}
          </span>
          <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)', fontWeight: 600 }}>
            what is it attacking?
          </span>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', maxHeight: '52vh', overflowY: 'auto' }}>
          {rows.map(r => (
            <div key={r.seat} style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {/* The seat itself, keyed by SEAT ID: `btn-attack-target-ai`,
                  `-ai2`, `-ai3`. The 0.3.0 R5 id was `btn-attack-target-player`
                  for a row that meant "the opponent" — a name that becomes a
                  lie the moment there are three of them, and that nothing
                  outside this file reads (no driver, no test). A walker row
                  keeps its instance id, as before. */}
              {r.canAttackPlayer !== false && row(r.seat, r.name, r.sub, <User size={16} style={{ color: '#fb7185' }} />,
                () => onChoose({ defender: r.seat, walkerId: null }))}
              {(r.walkers || []).map(w =>
                row(w.instanceId, <CardHover card={w} className="cm-hover-name" />, `Planeswalker · ${loyaltyOf(w)} loyalty${r.walkerTax > 0 ? ` · attacking costs {${r.walkerTax}}` : ''}`,
                  <Swords size={16} style={{ color: '#fb7185' }} />,
                  () => onChoose({ defender: r.seat, walkerId: w.instanceId }),
                  rows.length > 1))}
              {/* EDHREC cluster 544 — a battle this seat protects (CR 310.8):
                  the attack is at the battle, and this player may block it. */}
              {(r.battles || []).map(b =>
                row(b.card.instanceId, <CardHover card={b.card} className="cm-hover-name" />, `Battle · ${defenseOf(b.card)} defense · ${b.whose} · ${r.name} protects it`,
                  <Swords size={16} style={{ color: '#fb7185' }} />,
                  () => onChoose({ defender: r.seat, walkerId: b.card.instanceId }),
                  rows.length > 1))}
            </div>
          ))}
        </div>

        {/* §6.4 — the first pick of a combat is the declaration's default;
            later Swords clicks apply it silently until "Change Target" in
            the attackers panel drops the tick and this opens again. (§6.4
            asks for a per-card chevron instead; the card art belongs to 5A,
            so the escape is a panel button for now — recorded as a
            deviation.) Only worth offering when there is more than one seat
            to choose between. */}
        {rows.length > 1 && onSticky && (
          <label
            htmlFor="chk-attack-target-sticky"
            style={{
              display: 'flex', alignItems: 'center', gap: '8px', marginTop: '14px',
              fontSize: '0.72rem', color: 'var(--text-secondary)', cursor: 'pointer'
            }}
          >
            <input
              id="chk-attack-target-sticky"
              type="checkbox"
              checked={!!sticky}
              onChange={(e) => onSticky(e.target.checked)}
            />
            Same target for the rest of this declaration
          </label>
        )}

        <button
          onClick={onCancel}
          className="btn-secondary"
          style={{ marginTop: '18px', display: 'flex', alignItems: 'center', gap: '6px', padding: '7px 16px', fontSize: '0.72rem' }}
        >
          <X size={13} /> Cancel
        </button>
      </div>
    </ChoiceOverlay>
  );
}
