import { RING_ABILITY_TEXT } from '../engine/theRing';
// EDHREC cluster 131 — the Ring's level and the abilities its Ring-bearer has.
const ringTitle = e => `The Ring tempted this seat ${e.tempted || 0} time(s). ${[1,2,3,4].filter(n => n <= (e.tempted || 0)).map(n => RING_ABILITY_TEXT[n]).join(' ')}`;
import React from 'react';
import CardHover from './CardHover';
import { dungeonMapText } from '../engine/dungeons';
// EDHREC cluster 555 — the initiative and a seat's dungeon (engine/initiative.js,
// engine/venture.js): the dungeon and the room its venture marker is on, the
// map on hover, and the dungeons it has completed.
const INITIATIVE_TITLE = 'The initiative: whenever this player takes it, and at the beginning of their upkeep, they venture into Undercity. Combat damage to them hands it to the attacking player.';
const dungeonShown = d => !!d && (!!d.dungeon || (d.completed || []).length > 0);
const dungeonLabel = d => d.dungeon ? `⛫ ${d.room}` : `⛫ ${d.completed.length} completed`;
const dungeonTitle = d => [d.dungeon ? `${d.dungeon} — venture marker on ${d.room}.\n\n${dungeonMapText(d.dungeon)}` : null,
  (d.completed || []).length ? `Completed: ${d.completed.join(', ')}.` : null].filter(Boolean).join('\n\n');

// 5A (the four-seat series, plan §10.2) — THE SCOREBOARD, one row per seat.
//
// At two seats this is the sidebar's slim life readout, byte for byte: the
// two rows Tabletop has always built (`rows[0]` you, `rows[1]` the opponent)
// with the `VS` between them — the N=2 DOM dump is this step's gate, so that
// branch is the old JSX moved here unchanged. In a pod (`pod`) the panel is a
// TABLE: one row per seat in turn order (accent dot glowing when active, a ▶
// priority marker, the name, the life, the curse chip searched across every
// OTHER seat's field), eliminated rows struck through, and under them the
// COMMANDER-DAMAGE MATRIX (rows = defender, columns = each seat's commander
// as a thumbnail; amber at 15, red `OUT` at 21; a departed seat's row and
// column dropped).
//
// It OWNS NO STATE. `rows`, `matrix` and `prompt` are derived by Tabletop
// during render; the only things it does back are the two clicks: a row
// answering a "choose a player" prompt (`prompt.onPick`) and nothing else.
//
//   rows    — [{ id, label, color, life, active, curses: [card], hasPriority,
//               eliminated: { turn, reason } | null, isMine }] in turn order
//   matrix  — { columns: [{ commanderId, seat, name, imageUrl, color, short }],
//               cells: { [defenderId]: { [commanderId]: n } } } | null
//   prompt  — { among: [seatId], hotkeys: { [seatId]: '1' }, onPick } | null
export default function PodScoreboard({ rows = [], pod = false, matrix = null, prompt = null }) {
  if (!pod) {
    return (
      // 0.51.0 — a long persona name ("Elara the Artificer") is cut to one
      // line with its full text on hover; it wrapped onto three lines in the
      // 320px sidebar at 1366. A GRID, not a flex row: each side's track is
      // `minmax(0, max-content)`, so the room is shared out evenly up to
      // what each side needs — a short name ("Jace") keeps all of its width
      // and only the long one is cut. A flex row shrank both in proportion
      // and squeezed "Jace" to nothing.
      <div className="glass-panel" style={{
        padding: '10px 18px',
        flexShrink: 0,
        display: 'grid',
        gridTemplateColumns: 'minmax(0, max-content) auto minmax(0, max-content)',
        alignItems: 'center',
        justifyContent: 'space-around',
        gap: '10px',
        border: '1.5px solid rgba(255, 255, 255, 0.06)',
        backgroundColor: 'rgba(12, 8, 18, 0.85)'
      }}>
        {rows.map((row, i) => {
          const curses = row.curses || [];
          return (
          <React.Fragment key={row.id}>
            {i === 1 && (
              <span style={{ fontSize: '0.72rem', fontWeight: 800, color: '#334155', fontFamily: 'Outfit' }}>VS</span>
            )}
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
              <span style={{
                width: '9px', height: '9px', borderRadius: '50%', flexShrink: 0,
                backgroundColor: row.color,
                boxShadow: row.active ? `0 0 10px ${row.color}` : 'none',
                opacity: row.active ? 1 : 0.5
              }} />
              <span data-cm-score-name={row.id} title={row.label} style={{ fontSize: '0.78rem', fontWeight: 800, color: 'var(--text-soft)', fontFamily: 'Outfit', minWidth: 0, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                {row.label}
              </span>
              {row.cityBlessing && <span data-city-blessing-seat={row.id} style={{ color: '#c4b5fd', fontSize: '0.65rem' }}>City's blessing</span>}
              {row.enduringStory && <span data-enduring-story-seat={row.id} title="Storied: this player controlled three or more artifacts, legendaries and/or Sagas, and has an enduring story for the rest of the game." style={{ color: '#fdba74', fontSize: '0.65rem' }}>Enduring story</span>}
              {row.speed > 0 && <span data-speed-seat={row.id} data-speed={row.speed} title="Speed (start your engines!): it rises once on each of this player's turns when an opponent loses life. Max speed is 4." style={{ color: row.speed >= 4 ? '#fca5a5' : '#93c5fd', fontSize: '0.65rem' }}>{row.speed >= 4 ? 'Max speed' : `Speed ${row.speed}`}</span>}
              {(row.emblems||[]).map(e=>(e.kind==='theRing'?<span key={e.id} data-emblem-seat={row.id} data-ring-seat={row.id} data-ring-level={Math.min(4,e.tempted||0)} title={ringTitle(e)} style={{color:'#fcd34d',fontSize:'0.65rem'}}>The Ring {Math.min(4,e.tempted||0)}/4</span>:<span key={e.id} data-emblem-seat={row.id} title={e.text||undefined} style={{color:'#fcd34d',fontSize:'0.65rem'}}>{e.name}</span>))}
              {row.monarch && <span data-monarch-seat={row.id} style={{ color: '#fde68a', fontSize: '0.65rem' }}>♛ Monarch</span>}
              {row.initiative && <span data-initiative-seat={row.id} title={INITIATIVE_TITLE} style={{ color: '#fca5a5', fontSize: '0.65rem', whiteSpace: 'nowrap' }}>⚑ Initiative</span>}
              {dungeonShown(row.dungeon) && <span data-dungeon-seat={row.id} data-dungeon-room={row.dungeon.room || ''} data-dungeon={row.dungeon.dungeon || ''} title={dungeonTitle(row.dungeon)} style={{ color: '#a5b4fc', fontSize: '0.65rem', whiteSpace: 'nowrap' }}>{dungeonLabel(row.dungeon)}</span>}
              {curses.length > 0 && (
                <span
                  title={curses.map(c => `${c.name} (enchanting you)`).join('\n')}
                  style={{
                    fontSize: '0.5rem', fontWeight: 900, color: '#e879f9',
                    background: 'rgba(232, 121, 249, 0.12)', border: '1px solid rgba(232, 121, 249, 0.4)',
                    padding: '1px 6px', borderRadius: '8px', textTransform: 'uppercase', letterSpacing: '0.05em',
                    cursor: 'default'
                  }}>
                  ☠ Cursed{curses.length > 1 ? ` ×${curses.length}` : ''}
                </span>
              )}
              <span style={{
                fontSize: '1.55rem', fontWeight: 900, fontFamily: 'Outfit', color: row.color,
                textShadow: `0 0 12px ${row.color}55`, minWidth: '40px', textAlign: 'center'
              }}>
                {row.life}
              </span>
            </div>
          </React.Fragment>
          );
        })}
      </div>
    );
  }

  const columns = (matrix?.columns || []);
  const cells = matrix?.cells || {};
  const liveRows = rows.filter(r => !r.eliminated);
  const anyDamage = liveRows.some(r => columns.some(c => (cells[r.id]?.[c.commanderId] || 0) > 0));

  return (
    <div className="glass-panel" data-cm-scoreboard="pod" style={{
      padding: '10px 14px',
      flexShrink: 0,
      display: 'flex',
      flexDirection: 'column',
      gap: '6px',
      border: '1.5px solid rgba(255, 255, 255, 0.06)',
      backgroundColor: 'rgba(12, 8, 18, 0.85)'
    }}>
      {rows.map(row => {
        const curses = row.curses || [];
        const choosable = !!prompt && (prompt.among || []).includes(row.id);
        const hotkey = choosable ? prompt.hotkeys?.[row.id] : null;
        const out = !!row.eliminated;
        return (
          <div
            key={row.id}
            data-cm-score-row={row.id}
            role={choosable ? 'button' : undefined}
            onClick={choosable ? () => prompt.onPick(row.id) : undefined}
            title={choosable
              ? `Choose ${row.label}${hotkey ? ` (key ${hotkey})` : ''}`
              : (out ? `Out${row.eliminated.turn != null ? ` — turn ${row.eliminated.turn}` : ''}${row.eliminated.label ? ` · ${row.eliminated.label}` : ''}` : undefined)}
            style={{
              display: 'flex', alignItems: 'center', gap: '8px',
              padding: '3px 6px', borderRadius: '8px',
              opacity: out ? 0.45 : 1,
              textDecoration: out ? 'line-through' : 'none',
              cursor: choosable ? 'pointer' : 'default',
              border: choosable ? '1px solid rgba(253, 230, 138, 0.7)' : '1px solid transparent',
              background: choosable ? 'rgba(253, 230, 138, 0.08)' : (row.active ? `${row.color}12` : 'transparent')
            }}
          >
            <span style={{
              width: '9px', height: '9px', borderRadius: '50%', flexShrink: 0,
              backgroundColor: row.color,
              boxShadow: row.active ? `0 0 10px ${row.color}` : 'none',
              opacity: row.active ? 1 : 0.5
            }} />
            <span style={{ width: '10px', fontSize: '0.6rem', color: row.color, flexShrink: 0 }}>
              {row.hasPriority && !out ? '▶' : ''}
            </span>
            <span data-cm-score-name={row.id} title={choosable || out ? undefined : row.label} style={{ fontSize: '0.78rem', fontWeight: 800, color: out ? 'var(--text-muted)' : 'var(--text-soft)', fontFamily: 'Outfit', minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', flex: 1 }}>
              {row.label}
              {row.model && <small data-cm-score-model={row.id} title={row.model} style={{display:'block',fontSize:'.59rem',fontWeight:500,color:'var(--text-secondary)',overflow:'hidden',textOverflow:'ellipsis'}}>{row.model}</small>}
            </span>
            {row.cityBlessing && !out && <span data-city-blessing-seat={row.id} style={{ color: '#c4b5fd', fontSize: '0.65rem' }}>City's blessing</span>}
            {row.enduringStory && !out && <span data-enduring-story-seat={row.id} title="Storied: this player controlled three or more artifacts, legendaries and/or Sagas, and has an enduring story for the rest of the game." style={{ color: '#fdba74', fontSize: '0.65rem' }}>Enduring story</span>}
            {row.speed > 0 && !out && <span data-speed-seat={row.id} data-speed={row.speed} title="Speed (start your engines!): it rises once on each of this player's turns when an opponent loses life. Max speed is 4." style={{ color: row.speed >= 4 ? '#fca5a5' : '#93c5fd', fontSize: '0.65rem' }}>{row.speed >= 4 ? 'Max speed' : `Speed ${row.speed}`}</span>}
            {!out&&(row.emblems||[]).map(e=>(e.kind==='theRing'?<span key={e.id} data-emblem-seat={row.id} data-ring-seat={row.id} data-ring-level={Math.min(4,e.tempted||0)} title={ringTitle(e)} style={{color:'#fcd34d',fontSize:'0.65rem'}}>The Ring {Math.min(4,e.tempted||0)}/4</span>:<span key={e.id} data-emblem-seat={row.id} title={e.text||undefined} style={{color:'#fcd34d',fontSize:'0.65rem'}}>{e.name}</span>))}
            {row.monarch && !out && <span data-monarch-seat={row.id} style={{ color: '#fde68a', fontSize: '0.65rem' }}>♛ Monarch</span>}
            {row.initiative && !out && <span data-initiative-seat={row.id} title={INITIATIVE_TITLE} style={{ color: '#fca5a5', fontSize: '0.65rem', whiteSpace: 'nowrap' }}>⚑ Initiative</span>}
            {dungeonShown(row.dungeon) && !out && <span data-dungeon-seat={row.id} data-dungeon-room={row.dungeon.room || ''} data-dungeon={row.dungeon.dungeon || ''} title={dungeonTitle(row.dungeon)} style={{ color: '#a5b4fc', fontSize: '0.65rem', whiteSpace: 'nowrap' }}>{dungeonLabel(row.dungeon)}</span>}
            {curses.length > 0 && !out && (
              <span
                title={curses.map(c => `${c.name} (enchanting ${row.isMine ? 'you' : row.label})`).join('\n')}
                style={{
                  fontSize: '0.5rem', fontWeight: 900, color: '#e879f9',
                  background: 'rgba(232, 121, 249, 0.12)', border: '1px solid rgba(232, 121, 249, 0.4)',
                  padding: '1px 6px', borderRadius: '8px', textTransform: 'uppercase', letterSpacing: '0.05em',
                  cursor: 'default'
                }}>
                ☠ Cursed{curses.length > 1 ? ` ×${curses.length}` : ''}
              </span>
            )}
            {choosable && (
              <span style={{ fontSize: '0.52rem', fontWeight: 900, color: '#fde68a', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                choose{hotkey ? ` · ${hotkey}` : ''}
              </span>
            )}
            <span style={{
              fontSize: '1.25rem', fontWeight: 900, fontFamily: 'Outfit', color: out ? 'var(--text-muted)' : row.color,
              textShadow: out ? 'none' : `0 0 12px ${row.color}55`, minWidth: '36px', textAlign: 'right'
            }}>
              {out ? 'OUT' : row.life}
            </span>
          </div>
        );
      })}

      {anyDamage && columns.length > 0 && (
        <div data-cm-cmd-matrix="1" style={{ marginTop: '2px', borderTop: '1px solid rgba(255,255,255,0.06)', paddingTop: '6px' }}>
          <div style={{ fontSize: '0.52rem', fontWeight: 800, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: '4px', fontFamily: 'Outfit' }}>
            Commander damage
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: `minmax(64px, 1fr) repeat(${columns.length}, 28px)`, gap: '2px 4px', alignItems: 'center' }}>
            <span />
            {columns.map(col => (
              <CardHover as="span" card={col.card || null} key={col.commanderId} title={`${col.name || 'commander'} (${col.short})`} style={{ display: 'flex', justifyContent: 'center' }}>
                {col.imageUrl
                  ? <img src={col.imageUrl} alt={col.name || ''} style={{ width: '18px', height: '18px', borderRadius: '4px', objectFit: 'cover', objectPosition: 'center 20%', border: `1px solid ${col.color}88` }} />
                  : <span style={{ width: '18px', height: '18px', borderRadius: '4px', background: `${col.color}44`, border: `1px solid ${col.color}88`, fontSize: '0.5rem', color: col.color, display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 900 }}>{(col.short || '?').slice(0, 1)}</span>}
              </CardHover>
            ))}
            {liveRows.map(row => (
              <React.Fragment key={row.id}>
                <span style={{ fontSize: '0.6rem', fontWeight: 700, color: 'var(--text-secondary)', fontFamily: 'Outfit', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  {row.label}
                </span>
                {columns.map(col => {
                  const n = cells[row.id]?.[col.commanderId] || 0;
                  const own = col.seat === row.id;
                  const color = n >= 21 ? '#fb7185' : n >= 15 ? '#fbbf24' : n > 0 ? '#cbd5e1' : '#334155';
                  return (
                    <span key={col.commanderId} data-cm-cmd-cell={`${row.id}:${col.commanderId}`} style={{ textAlign: 'center', fontSize: '0.62rem', fontWeight: 800, color: own ? '#1f2937' : color, fontFamily: 'Outfit' }}>
                      {own ? '·' : n >= 21 ? 'OUT' : n}
                    </span>
                  );
                })}
              </React.Fragment>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
