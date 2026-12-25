import { useState, useEffect } from 'react';
import { X, Library, Trash2, Check, Plus, Pencil, Star } from 'lucide-react';
import { listDecks, rememberDeck, deleteDeck, renameDeck, touchDeck } from '../services/deckLibrary';
import { PRESETS } from '../services/presetDecks';
import { parseDecklist } from '../services/decklist';
import { storageAdvice } from '../services/savedData';
import SavedDataNotice from './SavedDataNotice';
import { toast } from './Toast';

// The deck box (0.6.1). One shelf of decks, opened for ONE seat at a time —
// the title says which — plus a paste panel for a new list. Replaces the two
// side-by-side textareas that used to be the whole home screen.
//
// Four-seat series, step 5B (§0.4 M28): `seatId` is the seat the pick is
// for (`player` is yours); `persona` — the seated persona, passed only for a
// pod's opponent cards — names the seat in the title and on the button
// ("Give to Liliana"). Without it the copy is the duel's.
//
// Nothing here fetches from Scryfall; picking a deck hands its text back to
// the home screen, which resolves it in the slot. Keeps the modal instant.

// Card counts are the EXPANDED count ("13 Forest" is 13 cards, not one line),
// so the number here matches the one the deck slot shows after import. The
// stored `cardCount` on older library entries counted lines, so it is
// recomputed rather than trusted.
const countCards = (text) => parseDecklist(text).length;

const PIP = { W: '#f9fafb', U: '#3b82f6', B: '#6b7280', R: '#ef4444', G: '#10b981' };

const BUILT_INS = Object.entries(PRESETS).map(([key, preset]) => ({
  id: `preset:${key}`,
  name: preset.commander,
  subtitle: preset.name,
  // Official precons name their product; the two house decks say so instead of
  // pretending to be from a set that never printed them.
  origin: preset.set || 'built for ChuckleMagic',
  blurb: preset.blurb,
  colors: preset.colors || [],
  decklistText: preset.decklist,
  cardCount: countCards(preset.decklist),
  builtIn: true
}));

export default function DeckBoxModal({ seatId, persona = null, onClose, onPick }) {
  const [decks, setDecks] = useState([]);
  const [tab, setTab] = useState('shelf'); // shelf | paste
  const [draft, setDraft] = useState('');
  const [draftName, setDraftName] = useState('');
  const [renaming, setRenaming] = useState(null); // { id, value }
  const [notice, setNotice] = useState('');
  const [problem, setProblem] = useState(''); // the last change that was not saved

  // A shelf that could not be read is not shown as an empty one: what went
  // wrong is on `SavedDataNotice`, above the built-in decks.
  const refresh = () => listDecks().then(setDecks).catch(() => {});
  const failed = (result, what) => {
    const bad = result?.ok === false;
    setProblem(bad ? `${what} ${storageAdvice(result.error)}` : '');
    return bad;
  };
  useEffect(() => { refresh(); }, []);
  // Escape closes the box, unless it only ended a renaming, or would throw a pasted list away.
  const pasted = !!draft.trim();
  useEffect(() => {
    const onKey = e => { if (e.key === 'Escape' && !e.defaultPrevented && !pasted) onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose, pasted]);

  const forYou = seatId === 'player';
  const accent = forYou ? '#38bdf8' : (persona?.accent || '#c084fc');
  const heading = forYou ? 'Choose YOUR deck' : persona ? `Choose ${persona.short.toUpperCase()}'S deck` : "Choose the OPPONENT'S deck";
  const give = persona ? `Give to ${persona.short}` : 'Give to AI';

  const pick = async (entry) => {
    // Only its place on the shelf is at stake: the deck is played either way,
    // and Start remembers it again, out loud if it cannot.
    if (!entry.builtIn) await touchDeck(entry.id);
    onPick({ name: entry.name, text: entry.decklistText, source: entry.builtIn ? 'preset' : 'saved', id: entry.id });
  };

  const commitPasted = async ({ save }) => {
    const text = draft.trim();
    if (!text) { setNotice('Paste a decklist first.'); return; }
    const name = draftName.trim() || `Pasted deck (${countCards(text)} cards)`;
    const kept = save ? await rememberDeck({ name, decklistText: text }) : null;
    // It still takes its seat, list and all, and is remembered again at Start.
    if (kept?.ok === false) toast(`“${name}” is in the seat, but it was not saved to your deck box. ${storageAdvice(kept.error)}`, 'warn');
    onPick({ name, text, source: save ? 'saved' : 'custom' });
  };

  const saveOnly = async () => {
    const text = draft.trim();
    if (!text) { setNotice('Paste a decklist first.'); return; }
    const kept = await rememberDeck({ name: draftName.trim() || `Pasted deck (${countCards(text)} cards)`, decklistText: text });
    if (failed(kept, 'Not saved.')) return;
    setDraft(''); setDraftName('');
    setNotice('Saved to your deck box.');
    setTab('shelf');
    refresh();
  };

  const commitRename = async () => {
    if (!renaming) return;
    if (renaming.value.trim() && failed(await renameDeck(renaming.id, renaming.value), 'Not renamed.')) return;
    setRenaming(null);
    refresh();
  };

  const row = (entry) => {
    const isRenaming = renaming?.id === entry.id;
    return (
      <div key={entry.id} style={{
        display: 'flex', alignItems: 'center', gap: '10px',
        padding: '10px 12px', borderRadius: '10px',
        background: entry.builtIn ? 'rgba(139, 92, 246, 0.07)' : 'rgba(255,255,255,0.025)',
        border: `1px solid ${entry.builtIn ? 'rgba(139, 92, 246, 0.2)' : 'rgba(255,255,255,0.06)'}`
      }}>
        <div style={{ flex: 1, minWidth: 0 }}>
          {isRenaming ? (
            <input
              autoFocus
              value={renaming.value}
              onChange={e => setRenaming({ ...renaming, value: e.target.value })}
              onKeyDown={e => { if (e.key === 'Enter') commitRename(); if (e.key === 'Escape') { e.preventDefault(); setRenaming(null); } }}
              onBlur={commitRename}
              style={{
                width: '100%', background: 'rgba(0,0,0,0.5)', color: 'var(--text-heading)',
                border: '1px solid rgba(139,92,246,0.5)', borderRadius: '6px',
                padding: '4px 8px', fontSize: '0.82rem', fontFamily: 'Outfit', outline: 'none'
              }}
            />
          ) : (
            <div style={{
              fontSize: '0.86rem', fontWeight: 700, color: 'var(--text-heading)',
              whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis',
              display: 'flex', alignItems: 'center', gap: '7px'
            }}>
              {entry.builtIn && <Star size={11} style={{ color: '#c084fc', flexShrink: 0 }} />}
              {entry.name}
            </div>
          )}
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginTop: '3px' }}>
            {entry.colors?.length > 0 && (
              <span style={{ display: 'flex', gap: '2px', flexShrink: 0 }}>
                {entry.colors.map(c => (
                  <span key={c} title={c} style={{
                    width: '8px', height: '8px', borderRadius: '50%', background: PIP[c],
                    border: '1px solid rgba(0,0,0,0.55)', display: 'inline-block'
                  }} />
                ))}
              </span>
            )}
            <span style={{
              fontSize: '0.66rem', color: 'var(--text-muted)', fontWeight: 600,
              whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis'
            }}>
              {countCards(entry.decklistText)} cards
              {entry.builtIn
                ? ` · ${entry.subtitle} · ${entry.origin}`
                : entry.lastUsedAt ? ` · last used ${new Date(entry.lastUsedAt).toLocaleDateString()}` : ''}
            </span>
          </div>
          {entry.blurb && (
            <div style={{ fontSize: '0.68rem', color: 'var(--text-secondary)', marginTop: '3px', lineHeight: 1.4 }}>
              {entry.blurb}
            </div>
          )}
        </div>

        {!entry.builtIn && (
          <>
            <button
              onClick={() => setRenaming({ id: entry.id, value: entry.name })}
              title="Rename"
              className="btn-secondary"
              style={{ padding: '5px 8px', color: 'var(--text-secondary)' }}
            >
              <Pencil size={12} />
            </button>
            <button
              onClick={async () => { if (!failed(await deleteDeck(entry.id), `“${entry.name}” was not removed.`)) refresh(); }}
              title="Remove from deck box"
              className="btn-secondary"
              style={{ padding: '5px 8px', color: '#fb7185', borderColor: 'rgba(244, 63, 94, 0.25)' }}
            >
              <Trash2 size={12} />
            </button>
          </>
        )}
        <button
          onClick={() => pick(entry)}
          className="btn-premium"
          style={{ padding: '6px 14px', fontSize: '0.72rem', fontWeight: 800, whiteSpace: 'nowrap' }}
        >
          <Check size={12} />
          {forYou ? 'Play this' : give}
        </button>
      </div>
    );
  };

  const tabStyle = (id) => ({
    padding: '7px 14px', borderRadius: '8px', cursor: 'pointer', fontSize: '0.75rem',
    fontWeight: 800, letterSpacing: '0.03em', textTransform: 'uppercase',
    border: `1px solid ${tab === id ? `${accent}66` : 'rgba(255,255,255,0.07)'}`,
    background: tab === id ? `${accent}1f` : 'transparent',
    color: tab === id ? accent : 'var(--text-muted)',
    display: 'flex', alignItems: 'center', gap: '6px'
  });

  return (
    <div
      onClick={onClose}
      style={{
        position: 'fixed', inset: 0, zIndex: 450,
        background: 'rgba(6, 4, 11, 0.9)', backdropFilter: 'blur(10px)',
        display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '24px'
      }}
    >
      <div
        onClick={e => e.stopPropagation()}
        className="glass-panel"
        style={{
          width: 'min(760px, 96vw)', maxHeight: '88vh', display: 'flex', flexDirection: 'column',
          padding: '22px 24px', borderRadius: '16px', border: `1px solid ${accent}44`
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '14px' }}>
          <Library size={18} style={{ color: accent }} />
          <h2 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 800, color: 'var(--text-heading)' }}>{heading}</h2>
          <button onClick={onClose} style={{ marginLeft: 'auto', background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', display: 'flex' }}>
            <X size={18} />
          </button>
        </div>

        <div style={{ display: 'flex', gap: '8px', marginBottom: '14px' }}>
          <button onClick={() => setTab('shelf')} style={tabStyle('shelf')}>
            <Library size={12} /> Deck box ({decks.length + BUILT_INS.length})
          </button>
          <button onClick={() => setTab('paste')} style={tabStyle('paste')}>
            <Plus size={12} /> Paste a decklist
          </button>
        </div>

        <SavedDataNotice only={['decks']} style={{ marginBottom: '12px' }} />
        {problem && <p role="alert" data-cm-deckbox-problem="" style={{ margin: '0 0 12px', fontSize: '0.76rem', fontWeight: 600, color: '#fbbf24' }}>{problem}</p>}

        {tab === 'shelf' ? (
          <div style={{ overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '7px', paddingRight: '4px' }}>
            {decks.map(d => row({ ...d, builtIn: false }))}
            {BUILT_INS.map(row)}
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', minHeight: 0 }}>
            <input
              value={draftName}
              onChange={e => setDraftName(e.target.value)}
              placeholder="Deck name (optional)"
              style={{
                background: 'rgba(0,0,0,0.5)', border: '1px solid rgba(139,92,246,0.25)',
                borderRadius: '9px', padding: '9px 12px', color: 'var(--text-heading)',
                fontSize: '0.85rem', outline: 'none', fontFamily: 'Outfit'
              }}
            />
            <textarea
              value={draft}
              onChange={e => { setDraft(e.target.value); setNotice(''); }}
              placeholder={'1 Sol Ring\n1 Command Tower\n30 Forest\n…\n\nOne card per line. "1x", set codes, foil markers and\ndouble-faced names are all handled.'}
              style={{
                height: '240px', resize: 'none',
                background: 'rgba(4, 2, 7, 0.85)', border: '1px solid rgba(139, 92, 246, 0.18)',
                borderRadius: '10px', padding: '12px', color: 'var(--text-primary)',
                fontFamily: 'monospace', fontSize: '0.78rem', lineHeight: 1.5, outline: 'none'
              }}
            />
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <span style={{ fontSize: '0.7rem', color: notice ? '#34d399' : 'var(--text-muted)', fontWeight: 600, flex: 1 }}>
                {notice || `${countCards(draft)} cards`}
              </span>
              <button onClick={saveOnly} className="btn-secondary" style={{ padding: '9px 16px', fontSize: '0.78rem' }}>
                Save to deck box
              </button>
              <button onClick={() => commitPasted({ save: true })} className="btn-premium" style={{ padding: '9px 18px', fontSize: '0.78rem' }}>
                <Check size={14} />
                Save &amp; use
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
