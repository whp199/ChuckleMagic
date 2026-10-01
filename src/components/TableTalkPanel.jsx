import { useState, useRef, useEffect } from 'react';
import { Send, Megaphone, MegaphoneOff, MessageCircle } from 'lucide-react';
import { TALK_LEVEL_LABELS, nextTalkLevel, talkLevelFrom } from '../services/tableTalk';
import OpponentPortrait from './OpponentPortrait';

// Table Talk (0.2.2 Q6, rebuilt 0.6.1; ONE panel for the whole table from 5A
// — the four-seat series, plan §10.4). The opponents' voices at the table:
// their replies to the player, the lines that come back with their plays, and
// the event taunts all land here. ZERO rules authority — every message renders
// as flavor text and never goes near the mutation pipeline.
//
// `isThinking` is an opponent composing a MESSAGE; `isPlaying` is the
// opponent taking their TURN. They read very differently to the player, so
// they show differently: one is a typing line, the other a quiet status.
// 0.8.0 S4 — `playerPersona` is the AI in the player's seat, when there is
// one: its lines post on the player's side under its own name, and the header
// says who is sitting there. A line's `speaker` wins over the role label.
//
// 5A — ONE CONVERSATION, FOUR VOICES. At two seats this renders byte-for-byte
// what `AiChatPanel` rendered (the N=2 DOM dump is the gate): the same
// header, bubbles, typing line and input. A POD (`table` carries two or more
// opponents) gains, and only then:
//   - a header row of every opponent's portrait with a PER-PERSONA mute
//     beside the table-wide one (whose jurisdiction stays "everything
//     unprompted", 0.7.4 T5) — click a portrait to address that persona;
//   - each AI line on the left with a 22px portrait and ITS OWN accent; my
//     lines on the right in cyan; a reply says whom it answers (`→ Jace`);
//   - per-speaker typing lines (`typingSeats`), not one anonymous one;
//   - the ADDRESS CHIP before the input, defaulting to `@Table` — `@Jace`
//     (typed with the sigil, or a header click) makes exactly that persona
//     reply; `@Table` lets the resolver in `services/tableTalk.js` pick ONE.
//
// Entries: `{ seat, role, speaker, to, turn, kind, text }` (§10.4); the
// pre-5A `{ role, text }` shape still renders, through the same fallbacks.
export default function TableTalkPanel({
  history = [], onSend, isThinking = false, isPlaying = false,
  opponent, playerPersona = null, playerProfile = null, tauntsEnabled = true, onToggleTaunts,
  // 0.29.0 — how much the table talks: 'chatty', 'selective' or 'quiet'. The
  // header button cycles it; without it the button is the old mute.
  talkLevel = null,
  // 5A — the OTHER seats' views, in turn order: [{ id, short, name, accent,
  // portraitUrl, persona, eliminated, muted }]. Two or more = a pod.
  table = null,
  typingSeats = [],
  onToggleMute = null,
  address = 'table',
  onAddress = null
}) {
  const [draft, setDraft] = useState('');
  const scrollRef = useRef(null);
  const pod = Array.isArray(table) && table.length > 1;
  const playerLabel = playerPersona?.short || playerProfile?.name || 'You';

  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
  }, [history, isThinking, typingSeats]);

  const submit = () => {
    const text = draft.trim();
    if (!text) return;
    setDraft('');
    onSend(text, pod ? { to: address === 'table' ? null : address } : undefined);
  };

  const accent = opponent.accent;
  const seatOf = (id) => (table || []).find(s => s.id === id) || null;
  const accentOf = (m) => (pod && m.seat && m.role !== 'player' ? (seatOf(m.seat)?.accent || accent) : accent);
  const addressed = pod && address !== 'table' ? seatOf(address) : null;

  // `@jace` typed at the start of the draft (a pod only) is the same address
  // the chip carries — autocomplete on the short so nobody has to spell it.
  const sigil = pod && /^@\w*$/.test(draft) ? draft.slice(1).toLowerCase() : null;
  const suggestions = sigil !== null
    ? [{ id: 'table', short: 'Table' }, ...table.filter(s => !s.eliminated)].filter(s => s.short.toLowerCase().startsWith(sigil))
    : [];

  return (
    <div className="glass-panel cm-table-talk" data-cm-table-talk={pod ? 'pod' : undefined} style={{
      display: 'flex', flexDirection: 'column', height: '100%', boxSizing: 'border-box',
      background: 'rgba(10, 7, 17, 0.72)', borderRadius: '14px',
      border: `1px solid ${accent}33`, overflow: 'hidden'
    }}>
      {/* Who you are talking to */}
      <div style={{
        padding: '9px 12px', borderBottom: `1px solid ${accent}26`,
        display: 'flex', alignItems: 'center', gap: '9px',
        background: `linear-gradient(100deg, ${accent}14, transparent 75%)`
      }}>
        {pod ? (
          // 0.51.0 — the sidebar narrows to 320px below a 1440px window, where
          // three seats and the talk-level button no longer fit on one line:
          // the seats wrap rather than run under the button.
          // 0.51.0 — …and wrapped onto a second row, three seats squeezed the
          // message area of a four-seat table to about 10px at 1366x768 (20
          // measured; 'Say something…' hidden). Three or more seats in a
          // narrow panel (index.css, the `cm-talk` container query) draw as
          // portraits with their mute — the name stays in the title, the
          // scoreboard above and the address chip — so they keep one row.
          <div data-cm-talk-seats={table.length} className={`cm-talk-seats${table.length >= 3 ? ' cm-talk-seats--crowded' : ''}`}
            style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap', flex: 1, minWidth: 0 }}>
            {table.map(seat => (
              <div
                key={seat.id}
                data-cm-talk-seat={seat.id}
                title={seat.eliminated ? `${seat.short} — out of the game` : `${seat.short}${seat.muted ? ' (muted)' : ''} — click to address`}
                onClick={onAddress && !seat.eliminated ? () => onAddress(address === seat.id ? 'table' : seat.id) : undefined}
                style={{
                  position: 'relative', display: 'flex', alignItems: 'center', gap: '4px',
                  padding: '2px 6px 2px 2px', borderRadius: '999px', cursor: seat.eliminated ? 'default' : 'pointer',
                  opacity: seat.eliminated ? 0.35 : (seat.muted ? 0.55 : 1),
                  border: `1px solid ${address === seat.id ? seat.accent : `${seat.accent}33`}`,
                  background: address === seat.id ? `${seat.accent}22` : 'transparent'
                }}
              >
                <OpponentPortrait opponent={seat.persona} size={24} shape="circle" />
                <span className="cm-talk-seat__name" style={{ fontSize: '0.6rem', fontWeight: 800, color: seat.accent, fontFamily: 'Outfit', whiteSpace: 'nowrap' }}>
                  {seat.short}
                </span>
                {onToggleMute && !seat.eliminated && (
                  <button
                    onClick={(e) => { e.stopPropagation(); onToggleMute(seat.id); }}
                    title={seat.muted ? `Unmute ${seat.short}` : `Mute ${seat.short}'s unprompted remarks`}
                    style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 0, color: seat.muted ? 'var(--text-subtle)' : seat.accent, display: 'flex', alignItems: 'center' }}
                  >
                    {seat.muted ? <MegaphoneOff size={10} /> : <Megaphone size={10} />}
                  </button>
                )}
              </div>
            ))}
          </div>
        ) : (
          <>
            <OpponentPortrait opponent={opponent} size={30} shape="circle" preview />
            <div style={{ minWidth: 0, flex: 1 }}>
              <div style={{
                fontSize: '0.8rem', fontWeight: 900, color: accent, fontFamily: 'Outfit',
                letterSpacing: '-0.01em', lineHeight: 1.15, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis'
              }}>
                {opponent.name}
              </div>
              <div style={{ fontSize: '0.57rem', color: 'var(--text-muted)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.07em' }}>
                {isPlaying ? 'taking their turn…' : (playerPersona ? `vs ${playerPersona.short}, who plays your seat` : 'Table Talk · flavor only')}
              </div>
            </div>
          </>
        )}
        {onToggleTaunts && talkLevel && (() => {
          const level = talkLevelFrom(talkLevel);
          const next = nextTalkLevel(level);
          const who = pod ? 'The table' : 'Your opponent';
          const now = level === 'chatty' ? `${who} remarks on every play`
            : level === 'selective' ? `${who} speaks only when a play is worth a remark`
            : `${who} stays quiet unless you speak to them`;
          return (
            <button
              id="btn-table-talk-level"
              data-talk-level={level}
              onClick={onToggleTaunts}
              title={`Table talk: ${TALK_LEVEL_LABELS[level]} — ${now}. Click for ${TALK_LEVEL_LABELS[next]}.`}
              aria-label={`Table talk: ${TALK_LEVEL_LABELS[level]}`}
              style={{
                background: 'none', border: 'none', cursor: 'pointer', padding: 0, gap: '3px', flexShrink: 0,
                color: level === 'quiet' ? 'var(--text-subtle)' : accent, display: 'flex', alignItems: 'center',
                fontSize: '0.55rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.06em'
              }}
            >
              {level === 'chatty' ? <Megaphone size={13} /> : level === 'selective' ? <MessageCircle size={13} /> : <MegaphoneOff size={13} />}
              <span>{level === 'chatty' ? 'Chatty' : level === 'selective' ? 'Selective' : 'Quiet'}</span>
            </button>
          );
        })()}
        {onToggleTaunts && !talkLevel && (
          <button
            onClick={onToggleTaunts}
            title={tauntsEnabled ? (pod ? 'Mute every unprompted remark at the table' : 'Mute their unprompted remarks') : (pod ? 'Unmute the table' : 'Unmute their unprompted remarks')}
            style={{
              background: 'none', border: 'none', cursor: 'pointer', padding: 0,
              color: tauntsEnabled ? accent : 'var(--text-subtle)', display: 'flex', alignItems: 'center'
            }}
          >
            {tauntsEnabled ? <Megaphone size={13} /> : <MegaphoneOff size={13} />}
          </button>
        )}
      </div>

      <div ref={scrollRef} style={{
        flex: 1, overflowY: 'auto', padding: '10px', display: 'flex',
        flexDirection: 'column', gap: '8px', minHeight: 0
      }}>
        {history.length === 0 && (
          <div style={{ color: 'var(--text-subtle)', fontSize: '0.72rem', fontStyle: 'italic', textAlign: 'center', marginTop: '12px' }}>
            {pod ? 'Say something to the table…' : `Say something to ${opponent.short}…`}
          </div>
        )}
        {history.map((m, i) => {
          const tint = accentOf(m);
          const seat = pod && m.role !== 'player' && m.seat ? seatOf(m.seat) : null;
          const to = pod && m.to && m.to !== 'table' ? (m.to === 'player' ? (playerPersona ? playerPersona.short : 'you') : seatOf(m.to)?.short) : null;
          // The label and the text, exactly as the two-seat panel drew them;
          // a pod bubble with a portrait wraps them in one more span so the
          // portrait can sit beside them (never at two seats — the gate).
          const body = (
            <>
              <span style={{
                display: 'block', fontSize: '0.56rem', fontWeight: 800,
                color: m.role === 'player' ? '#22d3ee' : tint,
                textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: '2px'
              }}>
                {m.speaker || (m.role === 'player' ? playerLabel : opponent.short)}
                {to ? <span style={{ color: 'var(--text-muted)', fontWeight: 700 }}> → {to}</span> : null}
              </span>
              {m.text}
            </>
          );
          return (
          <div key={i} data-cm-talk-line={pod ? (m.kind || 'line') : undefined} style={{
            alignSelf: m.role === 'player' ? 'flex-end' : 'flex-start',
            maxWidth: '88%',
            background: m.role === 'player' ? 'rgba(6, 182, 212, 0.14)' : `${tint}1f`,
            border: `1px solid ${m.role === 'player' ? 'rgba(6,182,212,0.28)' : `${tint}3d`}`,
            borderRadius: '10px', padding: '7px 11px',
            color: 'var(--text-primary)', fontSize: '0.76rem', lineHeight: 1.45,
            ...(seat ? { display: 'flex', gap: '8px', alignItems: 'flex-start' } : {})
          }}>
            {seat ? (
              <>
                <span style={{ flexShrink: 0, marginTop: '1px' }}>
                  <OpponentPortrait opponent={seat.persona} size={22} shape="circle" />
                </span>
                <span style={{ minWidth: 0 }}>{body}</span>
              </>
            ) : body}
          </div>
          );
        })}
        {pod ? (
          typingSeats.map(id => {
            const seat = seatOf(id);
            const short = id === 'player' ? playerLabel : (seat?.short || opponent.short);
            return (
              <div key={id} data-cm-typing={id} style={{ alignSelf: 'flex-start', color: 'var(--text-muted)', fontSize: '0.7rem', fontStyle: 'italic' }}>
                {short} is typing…
              </div>
            );
          })
        ) : isThinking && (
          <div style={{ alignSelf: 'flex-start', color: 'var(--text-muted)', fontSize: '0.7rem', fontStyle: 'italic' }}>
            {opponent.short} is typing…
          </div>
        )}
      </div>

      {pod && suggestions.length > 0 && (
        <div data-cm-talk-suggest="1" style={{ display: 'flex', gap: '4px', padding: '4px 8px 0', flexWrap: 'wrap' }}>
          {suggestions.map(s => (
            <button
              key={s.id}
              onClick={() => { onAddress?.(s.id); setDraft(''); }}
              style={{
                background: 'rgba(255,255,255,0.05)', border: `1px solid ${s.accent || '#94a3b8'}55`, color: s.accent || 'var(--text-soft)',
                borderRadius: '999px', padding: '2px 8px', fontSize: '0.6rem', fontWeight: 800, cursor: 'pointer', fontFamily: 'Outfit'
              }}
            >
              @{s.short}
            </button>
          ))}
        </div>
      )}

      <div style={{ display: 'flex', gap: '6px', padding: '8px', borderTop: `1px solid ${accent}26` }}>
        {pod && (
          <button
            data-cm-talk-address={address}
            onClick={() => {
              // Cycle: Table → each live opponent in turn order → Table.
              const live = table.filter(s => !s.eliminated);
              const idx = live.findIndex(s => s.id === address);
              const next = idx < 0 ? (live[0]?.id || 'table') : (idx + 1 < live.length ? live[idx + 1].id : 'table');
              onAddress?.(next);
            }}
            title={addressed ? `Addressing ${addressed.short} — only they will answer. Click to change.` : 'Addressing the table — one persona answers. Click to pick one.'}
            style={{
              flexShrink: 0, background: addressed ? `${addressed.accent}22` : 'rgba(255,255,255,0.05)',
              border: `1px solid ${addressed ? addressed.accent : 'rgba(255,255,255,0.14)'}`,
              color: addressed ? addressed.accent : 'var(--text-secondary)',
              borderRadius: '7px', padding: '0 9px', fontSize: '0.66rem', fontWeight: 800, cursor: 'pointer', fontFamily: 'Outfit', whiteSpace: 'nowrap'
            }}
          >
            @{addressed ? addressed.short : 'Table'}
          </button>
        )}
        <input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter') submit(); }}
          placeholder={pod ? (addressed ? `Talk to ${addressed.short}…` : 'Talk to the table…') : `Talk to ${opponent.short}…`}
          style={{
            flex: 1, minWidth: 0, background: 'rgba(255,255,255,0.05)', border: `1px solid ${accent}3d`,
            borderRadius: '7px', padding: '7px 10px', color: 'var(--text-heading)',
            fontSize: '0.74rem', outline: 'none', fontFamily: 'Outfit'
          }}
        />
        <button
          onClick={submit}
          disabled={isThinking || !draft.trim()}
          style={{
            background: `linear-gradient(135deg, ${accent}, ${accent}bb)`, border: 'none',
            borderRadius: '7px', padding: '7px 12px', color: '#0c0a14',
            cursor: 'pointer', display: 'flex', alignItems: 'center',
            opacity: (isThinking || !draft.trim()) ? 0.45 : 1
          }}
        >
          <Send size={13} />
        </button>
      </div>
    </div>
  );
}
