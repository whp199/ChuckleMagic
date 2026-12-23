import {secondCommanderChoices,secondCommanderLabel,takesSecondCommander} from '../engine/commanderPermission';
import { useState } from 'react';
import {
  Library, Crown, AlertTriangle, RefreshCw, Bot, FlaskConical, Sparkles,
  UserPlus, Pencil, X, GripVertical, ChevronDown, Dices
} from 'lucide-react';
import OpponentPortrait from './OpponentPortrait';
import DeckSupportNote from './DeckSupportNote';
import { deckColorIdentity, commanderLabel } from '../services/deckImport';
import playerAvatar from '../assets/khan_chuckling.jpg';

// The seat card (four-seat series, step 5B — plan §10.5). One card per seat
// in TURN ORDER when the table seats three or four: seat 1 is "You" (the
// deck slot, the life, the "Let an AI play my seat" toggle, sandbox), the
// others are OPPONENT cards (a persona picker whose roster greys a persona
// already seated elsewhere, a deck slot, a life input, a × to leave). The
// header is the drag handle — drop a card on another to change the turn
// order — and carries the seat's position; the first seat says so unless
// the table rolls for it.
//
// A pod of TWO never mounts this component: HomeScreen renders today's two
// panels verbatim (the wave's DOM gate), and the pieces those panels and
// these cards share — the deck slot, the life input, the two toggles — live
// here as components so the duel's markup is written once and rendered
// byte-identically by both.

const PIP = { W: '#f9fafb', U: '#3b82f6', B: '#6b7280', R: '#ef4444', G: '#10b981' };

// The deck slot's caption per seat — yours at `player`, theirs anywhere else.
const DECK_LABEL = { player: 'Your deck' };

// ------------------------------------------------------------------ deck slot
// Hoisted out of HomeScreen: a component declared inside render is a NEW type
// every render, so React remounts it — which blanks the commander <select>
// mid-interaction and restarts the progress bar's transition on every tick.
export function DeckSlot({ side, s, accent, judge, onOpenDeckBox, onRetry, onCommanderChange, onBackgroundChange }) {
  const commander = s.deck.find(c => c.name === s.commanderName);
  // EDHREC cluster 550 — the second seat holds a Background or a partner,
  // whichever the commander takes, and is labelled by what it holds.
  const backgrounds = secondCommanderChoices(s.deck,commander);
  const secondLabel = secondCommanderLabel(commander);
  const colors = s.status === 'ready' ? deckColorIdentity(s.deck) : [];

  return (
    <div style={{
      background: 'rgba(10, 7, 17, 0.6)',
      border: `1px solid ${accent}2b`,
      borderRadius: '14px', padding: '12px 14px',
      display: 'flex', flexDirection: 'column', gap: '10px'
    }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
        <span style={{
          fontSize: '0.62rem', fontWeight: 800, letterSpacing: '0.1em',
          textTransform: 'uppercase', color: accent
        }}>
          {DECK_LABEL[side] || 'Their deck'}
        </span>
        <button
          onClick={onOpenDeckBox}
          className="btn-secondary"
          style={{ marginLeft: 'auto', padding: '5px 11px', fontSize: '0.68rem', fontWeight: 700, gap: '5px' }}
        >
          <Library size={11} />
          Deck box
        </button>
      </div>

      {s.status === 'loading' ? (
        <div style={{ padding: '6px 0 10px 0' }}>
          <div style={{ fontSize: '0.74rem', color: 'var(--text-soft)', marginBottom: '8px' }}>
            Looking up cards… <span style={{ color: accent, fontFamily: 'monospace' }}>{s.currentCard}</span>
          </div>
          <div style={{ height: '6px', background: 'rgba(0,0,0,0.6)', borderRadius: '50px', overflow: 'hidden' }}>
            <div style={{
              width: `${s.progress}%`, height: '100%', background: accent,
              transition: 'width 0.25s ease', boxShadow: `0 0 10px ${accent}88`
            }} />
          </div>
        </div>
      ) : s.status === 'error' ? (
        <div style={{ display: 'flex', alignItems: 'center', gap: '9px', padding: '4px 0' }}>
          <AlertTriangle size={15} style={{ color: '#fb7185', flexShrink: 0 }} />
          <span style={{ fontSize: '0.73rem', color: '#fda4af', flex: 1, lineHeight: 1.4 }}>{s.error}</span>
          <button onClick={onRetry} className="btn-secondary" style={{ padding: '5px 10px', fontSize: '0.68rem', gap: '5px' }}>
            <RefreshCw size={11} /> Retry
          </button>
        </div>
      ) : (
        <div style={{ display: 'flex', gap: '11px', alignItems: 'flex-start' }}>
          {commander?.imageUrl ? (
            <img src={commander.imageUrl} alt={commander.name}
              style={{ width: '46px', height: '64px', objectFit: 'cover', borderRadius: '6px', flexShrink: 0, border: `1px solid ${accent}44` }} />
          ) : (
            <div style={{
              width: '46px', height: '64px', borderRadius: '6px', flexShrink: 0,
              background: 'rgba(0,0,0,0.45)', border: '1px solid rgba(255,255,255,0.07)',
              display: 'flex', alignItems: 'center', justifyContent: 'center'
            }}>
              <Crown size={15} style={{ color: 'var(--text-subtle)' }} />
            </div>
          )}

          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{
              fontSize: '0.9rem', fontWeight: 800, color: 'var(--text-heading)', fontFamily: 'Outfit',
              whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis'
            }}>
              {s.name}
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '7px', margin: '3px 0 7px 0' }}>
              <span style={{ fontSize: '0.66rem', color: 'var(--text-muted)', fontWeight: 600 }}>
                {s.deck.length} cards
              </span>
              <span style={{ display: 'flex', gap: '3px' }}>
                {colors.map(c => (
                  <span key={c} title={c} style={{
                    width: '9px', height: '9px', borderRadius: '50%', background: PIP[c],
                    border: '1px solid rgba(0,0,0,0.5)', display: 'inline-block'
                  }} />
                ))}
              </span>
            </div>

            <label style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              <Crown size={11} style={{ color: accent, flexShrink: 0 }} />
              <select
                aria-label={`${side} commander`}
                value={s.commanderName}
                onChange={e => onCommanderChange(e.target.value)}
                disabled={s.commanders.length === 0}
                style={{
                  flex: 1, minWidth: 0, background: 'rgba(4, 2, 8, 0.9)',
                  border: `1px solid ${accent}3d`, borderRadius: '7px',
                  color: 'var(--text-primary)', fontSize: '0.74rem', fontWeight: 600,
                  padding: '5px 8px', outline: 'none', cursor: 'pointer', fontFamily: 'Outfit'
                }}
              >
                {s.commanders.length === 0
                  ? <option>No legendary creature found</option>
                  // A declared Rule 0 commander is listed, and its label says so (0.97.0).
                  : s.commanders.map(c => <option key={c.name} value={c.name}>{commanderLabel(c)}</option>)}
              </select>
            </label>
            {takesSecondCommander(commander) && <label style={{display:'flex',flexDirection:'column',gap:5,marginTop:10,fontSize:'0.72rem',color:'var(--text-soft)'}}>
              {secondLabel}
              <select aria-label={`${side} ${secondLabel}`} value={s.backgroundName || ''} onChange={e=>onBackgroundChange(e.target.value)}
                style={{minWidth:0,width:'100%',background:'#0c0814',color:'var(--text-primary)',border:`1px solid ${accent}3d`,borderRadius:7,padding:'6px 8px',font:'inherit'}}>
                <option value="">No second commander</option>
                {backgrounds.map(card=><option key={card.name} value={card.name}>{card.name}</option>)}
              </select>
              <span style={{fontSize:'0.66rem',color:'var(--text-secondary)'}}>Starts in the command zone with its own commander tax.</span>
            </label>}
          </div>
        </div>
      )}
      {/* 0.101.0 — which of these cards the engine does not fully play. */}
      <DeckSupportNote s={s} judge={judge} />
    </div>
  );
}

// ----------------------------------------------------------------- life input
// `onChange` receives the parsed number: at least 1, and 40 when the field
// is cleared (typing a new value goes through an empty string).
export function LifeInput({ value, onChange }) {
  return (
    <label style={{ display: 'flex', alignItems: 'center', gap: '6px', color: 'var(--text-muted)', fontSize: '0.64rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.07em' }}>
      Life
      <input
        type="number" min="1" max="999"
        value={value}
        onChange={e => onChange(Math.max(1, parseInt(e.target.value, 10) || 40))}
        style={{
          width: '52px', background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(148,163,184,0.2)',
          borderRadius: '6px', padding: '4px 6px', color: 'var(--text-primary)', fontSize: '0.8rem',
          fontWeight: 800, textAlign: 'center', outline: 'none', fontFamily: 'Outfit'
        }}
      />
    </label>
  );
}

// ------------------------------------------------------------ seat-AI toggle
// 0.8.0 S2 — hand your seat to an AI: the two-AI table, for watching a deck
// play itself and for testing without playing. In a pod the subtitle says
// what the table becomes ("Watch: every seat is an AI") and the persona
// select greys a persona seated elsewhere (`disabledIds`); at a duel neither
// is passed and the markup is 0.8.0's.
export function SeatAiToggle({
  on, onToggle, persona, personaId, onPersonaChange, roster,
  subtitle = 'Two AIs play the match — watch your deck pilot itself',
  disabledIds = null
}) {
  return (
    <div style={{
      display: 'flex', flexDirection: 'column', gap: '8px',
      padding: '9px 12px', borderRadius: '10px',
      border: `1px solid ${on ? `${persona.accent}66` : 'rgba(255,255,255,0.06)'}`,
      background: on ? `${persona.accent}12` : 'rgba(255,255,255,0.02)'
    }}>
      <button
        onClick={onToggle}
        style={{
          display: 'flex', alignItems: 'center', gap: '9px', cursor: 'pointer', textAlign: 'left',
          background: 'none', border: 'none', padding: 0, color: on ? persona.accent : 'var(--text-secondary)'
        }}
      >
        <Bot size={14} style={{ flexShrink: 0 }} />
        <span style={{ flex: 1 }}>
          <span style={{ display: 'block', fontSize: '0.75rem', fontWeight: 800 }}>Let an AI play my seat</span>
          <span style={{ display: 'block', fontSize: '0.63rem', color: 'var(--text-muted)', marginTop: '1px' }}>
            {subtitle}
          </span>
        </span>
        <span style={{
          width: '30px', height: '17px', borderRadius: '50px', flexShrink: 0, position: 'relative',
          background: on ? `${persona.accent}59` : 'rgba(255,255,255,0.08)'
        }}>
          <span style={{
            position: 'absolute', top: '2px', left: on ? '15px' : '2px',
            width: '13px', height: '13px', borderRadius: '50%',
            background: on ? persona.accent : '#64748b', transition: 'left 0.18s ease'
          }} />
        </span>
      </button>
      {on && (
        <label style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <OpponentPortrait opponent={persona} size={26} shape="circle" />
          <select
            value={personaId}
            onChange={e => onPersonaChange(e.target.value)}
            style={{
              flex: 1, minWidth: 0, background: 'rgba(4, 2, 8, 0.9)',
              border: `1px solid ${persona.accent}3d`, borderRadius: '7px',
              color: 'var(--text-primary)', fontSize: '0.74rem', fontWeight: 600,
              padding: '5px 8px', outline: 'none', cursor: 'pointer', fontFamily: 'Outfit'
            }}
          >
            {roster.map(o => (
              disabledIds && disabledIds.has(o.id)
                ? <option key={o.id} value={o.id} disabled>{o.name}</option>
                : <option key={o.id} value={o.id}>{o.name}</option>
            ))}
          </select>
        </label>
      )}
    </div>
  );
}

// ------------------------------------------------------------ sandbox toggle
export function SandboxToggle({ on, onToggle }) {
  return (
    <button
      onClick={onToggle}
      style={{
        display: 'flex', alignItems: 'center', gap: '9px', cursor: 'pointer',
        padding: '9px 12px', borderRadius: '10px', textAlign: 'left',
        border: `1px solid ${on ? 'rgba(251, 191, 36, 0.4)' : 'rgba(255,255,255,0.06)'}`,
        background: on ? 'rgba(251, 191, 36, 0.09)' : 'rgba(255,255,255,0.02)',
        color: on ? '#fbbf24' : 'var(--text-secondary)'
      }}
    >
      <FlaskConical size={14} style={{ flexShrink: 0 }} />
      <span style={{ flex: 1 }}>
        <span style={{ display: 'block', fontSize: '0.75rem', fontWeight: 800 }}>Sandbox mode</span>
        <span style={{ display: 'block', fontSize: '0.63rem', color: 'var(--text-muted)', marginTop: '1px' }}>
          Rules enforcement off — move anything anywhere
        </span>
      </span>
      <span style={{
        width: '30px', height: '17px', borderRadius: '50px', flexShrink: 0, position: 'relative',
        background: on ? 'rgba(251, 191, 36, 0.35)' : 'rgba(255,255,255,0.08)'
      }}>
        <span style={{
          position: 'absolute', top: '2px', left: on ? '15px' : '2px',
          width: '13px', height: '13px', borderRadius: '50%',
          background: on ? '#fbbf24' : '#64748b', transition: 'left 0.18s ease'
        }} />
      </span>
    </button>
  );
}

// ------------------------------------------------------------------ the card

const ORDINAL = ['1st', '2nd', '3rd', '4th'];

/**
 * One seat of a pod. `variant` is `'you'` (the human's chair, seat id
 * `player`) or `'opponent'`; `index` is its position in turn order.
 *
 * Order: `first` marks the seat that leads unless `rolling` (the "Roll for
 * first" toggle) — then every card says the table rolls. Drag: the header
 * is draggable; `onDragStart(seatId)`, `onDragOver(seatId)` and
 * `onDrop(seatId)` come from HomeScreen, which owns the order; `dragging`
 * and `dropTarget` are the cues.
 *
 * Persona (opponent): `persona` is the seated one; `roster` the choices;
 * `seatedElsewhere` a Set of persona ids at OTHER seats (greyed — the log
 * and the chat name seats by persona, and the entry refuses a persona seated
 * twice); `onPersonaChange(id)`, `onEditPersona(persona)`, `onNewPersona()`.
 * `onRemove` is null when the seat cannot leave (the `ai` chair, which the
 * setup contract requires).
 */
export default function SeatCard({
  seatId, variant, index, first, rolling, playerProfile = {}, modelControl = null,
  s, accent, judge, onOpenDeckBox, onRetry, onCommanderChange, onBackgroundChange,
  life, onLifeChange,
  persona, roster, seatedElsewhere, onPersonaChange, onEditPersona, onNewPersona, onRemove,
  seatAi, onToggleSeatAi, seatPersona, seatPersonaId, onSeatPersonaChange,
  sandboxMode, onToggleSandbox,
  dragging, dropTarget, onDragStart, onDragOver, onDrop, onDragEnd
}) {
  const [open, setOpen] = useState(false);
  const you = variant === 'you';
  const tone = you ? '#38bdf8' : accent;

  return (
    <section
      data-cm-seat-card={seatId}
      data-cm-seat-index={index}
      onDragOver={e => { e.preventDefault(); onDragOver(seatId); }}
      onDrop={e => { e.preventDefault(); onDrop(seatId); }}
      style={{
        background: 'rgba(13, 9, 21, 0.55)',
        border: `1px solid ${dropTarget ? `${tone}99` : `${tone}26`}`,
        borderRadius: '18px', padding: '14px 16px',
        display: 'flex', flexDirection: 'column', gap: '11px',
        minHeight: 0, minWidth: 0, overflowY: 'auto',
        opacity: dragging ? 0.45 : 1,
        transition: 'border-color 0.2s ease, opacity 0.2s ease'
      }}
    >
      {/* header — the drag handle, the position, the title, the life, the × */}
      <div
        draggable
        onDragStart={e => { e.dataTransfer.effectAllowed = 'move'; try { e.dataTransfer.setData('text/plain', seatId); } catch { /* jsdom */ } onDragStart(seatId); }}
        onDragEnd={onDragEnd}
        data-cm-seat-handle={seatId}
        title="Drag to change the turn order"
        style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'grab', minWidth: 0 }}
      >
        <GripVertical size={14} style={{ color: 'var(--text-subtle)', flexShrink: 0 }} />
        <span
          data-cm-seat-order={first && !rolling ? 'first' : ORDINAL[index]}
          title={rolling ? 'The table rolls for first' : first ? 'Goes first' : `${ORDINAL[index]} in turn order`}
          style={{
            display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '3px',
            minWidth: '22px', height: '22px', padding: '0 6px', borderRadius: '50px', flexShrink: 0,
            fontSize: '0.6rem', fontWeight: 900, fontFamily: 'Outfit', letterSpacing: '0.04em',
            color: first && !rolling ? '#0b0712' : 'var(--text-secondary)',
            background: first && !rolling ? tone : 'rgba(255,255,255,0.06)',
            border: `1px solid ${first && !rolling ? tone : 'rgba(255,255,255,0.1)'}`
          }}
        >
          {rolling ? <Dices size={11} /> : first ? 'FIRST' : ORDINAL[index]}
        </span>
        {you ? (
          <img src={playerProfile.portrait || playerAvatar} alt={playerProfile.name || 'You'} style={{
            width: '34px', height: '34px', borderRadius: '50%', objectFit: 'cover', flexShrink: 0,
            border: '1.5px solid rgba(56, 189, 248, 0.5)', boxShadow: '0 0 14px rgba(56,189,248,0.2)'
          }} />
        ) : (
          <Sparkles size={15} style={{ color: accent, flexShrink: 0 }} />
        )}
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontSize: '0.92rem', fontWeight: 900, color: 'var(--text-heading)', fontFamily: 'Outfit', letterSpacing: '-0.01em', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
            {you ? (playerProfile.name || 'You') : 'Opponent'}
          </div>
          <div style={{ fontSize: '0.64rem', color: 'var(--text-muted)', fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
            {you ? (seatAi ? `${seatPersona.short} plays this seat` : 'the deck you’ll be playing') : 'the planeswalker the AI plays as'}
          </div>
        </div>
        <LifeInput value={life} onChange={onLifeChange} />
        {!you && onRemove && (
          <button
            data-cm-seat-remove={seatId}
            onClick={onRemove}
            title="Remove this seat"
            style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', display: 'flex', padding: '2px', flexShrink: 0 }}
          >
            <X size={15} />
          </button>
        )}
      </div>

      {/* persona — the seated one as a strip; click for the roster */}
      {!you && (
        <>
          <button
            data-cm-persona-strip={seatId}
            aria-expanded={open}
            onClick={() => setOpen(v => !v)}
            title={open ? 'Close the roster' : 'Change the persona'}
            style={{
              display: 'flex', gap: '11px', alignItems: 'center', flexShrink: 0, width: '100%',
              padding: '9px 11px', borderRadius: '14px', cursor: 'pointer', textAlign: 'left', color: 'inherit',
              background: `linear-gradient(100deg, ${accent}14, rgba(10,7,17,0.4) 70%)`,
              border: `1px solid ${accent}33`
            }}
          >
            <OpponentPortrait opponent={persona} size={48} shape="circle" />
            <div style={{ minWidth: 0, flex: 1 }}>
              <div style={{ display: 'flex', alignItems: 'baseline', gap: '7px', flexWrap: 'wrap' }}>
                <span style={{ fontSize: '0.98rem', fontWeight: 900, color: 'var(--text-heading)', fontFamily: 'Outfit', letterSpacing: '-0.02em' }}>
                  {persona.name}
                </span>
                <span style={{ fontSize: '0.62rem', fontWeight: 700, color: accent, textTransform: 'uppercase', letterSpacing: '0.07em' }}>
                  {persona.style}
                </span>
              </div>
              <div style={{ fontSize: '0.72rem', color: 'var(--text-secondary)', marginTop: '2px', lineHeight: 1.35, overflow: 'hidden', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical' }}>
                {persona.tagline}
              </div>
            </div>
            <ChevronDown size={15} style={{ color: 'var(--text-muted)', flexShrink: 0, transform: open ? 'rotate(180deg)' : 'none', transition: 'transform 0.2s ease' }} />
          </button>

          {open && (
            <div
              data-cm-persona-grid={seatId}
              style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(64px, 1fr))', gap: '8px', flexShrink: 0 }}
            >
              {roster.map(o => {
                const active = o.id === persona.id;
                const taken = !active && seatedElsewhere.has(o.id);
                return (
                  <button
                    key={o.id}
                    data-cm-persona-pick={o.id}
                    disabled={taken}
                    onClick={() => { onPersonaChange(o.id); setOpen(false); }}
                    title={taken ? `${o.name} is seated elsewhere` : `${o.name} — ${o.tagline}`}
                    style={{
                      display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '4px',
                      padding: '5px 3px', borderRadius: '10px', cursor: taken ? 'not-allowed' : 'pointer', position: 'relative',
                      border: `1px solid ${active ? `${o.accent}99` : 'rgba(255,255,255,0.055)'}`,
                      background: active ? `${o.accent}1a` : 'rgba(255,255,255,0.018)',
                      boxShadow: active ? `0 0 18px ${o.accent}2e` : 'none',
                      opacity: taken ? 0.3 : 1,
                      transition: 'all 0.2s ease'
                    }}
                  >
                    <OpponentPortrait opponent={o} size={44} shape="card" dim={!active} fill />
                    <span style={{
                      fontSize: '0.6rem', fontWeight: 800, fontFamily: 'Outfit',
                      color: active ? o.accent : 'var(--text-muted)', letterSpacing: '0.01em'
                    }}>
                      {o.short}
                    </span>
                    {o.custom && !taken && (
                      <span
                        role="button"
                        title="Edit this persona"
                        onClick={(e) => { e.stopPropagation(); onEditPersona(o); }}
                        style={{
                          position: 'absolute', top: '3px', right: '3px', width: '16px', height: '16px',
                          borderRadius: '50%', background: 'rgba(0,0,0,0.6)', color: 'var(--text-soft)',
                          display: 'flex', alignItems: 'center', justifyContent: 'center'
                        }}
                      >
                        <Pencil size={9} />
                      </span>
                    )}
                  </button>
                );
              })}
              <button
                onClick={onNewPersona}
                title="Add a persona — write one, or import a SillyTavern character card"
                style={{
                  display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '5px',
                  padding: '5px 3px', borderRadius: '10px', cursor: 'pointer', minHeight: '78px',
                  border: '1px dashed rgba(148,163,184,0.3)', background: 'rgba(255,255,255,0.012)', color: 'var(--text-muted)'
                }}
              >
                <UserPlus size={16} />
                <span style={{ fontSize: '0.6rem', fontWeight: 800, fontFamily: 'Outfit' }}>New</span>
              </button>
            </div>
          )}
        </>
      )}

      {!you && modelControl}
      <DeckSlot
        side={seatId}
        s={s}
        accent={tone}
        judge={judge}
        onOpenDeckBox={onOpenDeckBox}
        onRetry={onRetry}
        onCommanderChange={onCommanderChange}
        onBackgroundChange={onBackgroundChange}
      />

      {you && (
        <div style={{ marginTop: 'auto', display: 'flex', flexDirection: 'column', gap: '8px' }}>
          <SeatAiToggle
            on={seatAi}
            onToggle={onToggleSeatAi}
            persona={seatPersona}
            personaId={seatPersonaId}
            onPersonaChange={onSeatPersonaChange}
            roster={roster}
            subtitle={seatAi ? 'Watch: every seat is an AI' : 'Every seat an AI — watch the table play itself'}
            disabledIds={seatedElsewhere}
          />
          {modelControl}
          <SandboxToggle on={sandboxMode} onToggle={onToggleSandbox} />
        </div>
      )}
    </section>
  );
}
