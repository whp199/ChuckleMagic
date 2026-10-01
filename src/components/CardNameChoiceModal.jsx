import { useEffect, useRef, useState } from 'react';
import { Search, Check } from 'lucide-react';
import { autocompleteCardName, fetchCardNameDetails } from '../services/scryfall';
import { cardNameChoicesForCard, normalizeCardName } from '../engine/cardNames';
import ChoiceOverlay from './ChoiceOverlay';

export default function CardNameChoiceModal({ sourceName, options = [], nonland = false, onChoose }) {
  const [query, setQuery] = useState('');
  const [remoteNames, setRemoteNames] = useState([]);
  const [checked, setChecked] = useState(null);
  const [selected, setSelected] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const dialog = useRef(null), generation = useRef(0);
  useEffect(() => {
    const previous = document.activeElement;
    dialog.current?.querySelector('input')?.focus();
    return () => { generation.current += 1; if (previous?.isConnected) previous.focus(); };
  }, []);
  useEffect(() => {
    let active = true;
    if (query.trim().length < 2) return;
    const timer = setTimeout(async () => {
      const names = await autocompleteCardName(query.trim());
      if (active) setRemoteNames(names);
    }, 350);
    return () => { active = false; clearTimeout(timer); };
  }, [query]);

  const updateQuery = value => {
    generation.current += 1;
    setQuery(value); setRemoteNames([]); setSelected(null); setChecked(null); setBusy(false); setError('');
  };
  const inspectName = async name => {
    const known = options.find(option => normalizeCardName(option) === normalizeCardName(name));
    if (known) { setSelected(known); setChecked(null); setError(''); return; }
    const current = ++generation.current;
    setBusy(true); setSelected(null); setChecked(null); setError('');
    const card = await fetchCardNameDetails(name);
    if (current !== generation.current) return;
    setBusy(false);
    if (!card || card.error) {
      setError('Could not check that name. Choose a known card below or try again.');
      return;
    }
    const names = cardNameChoicesForCard(card, { nonland });
    if (!names.length) { setError(nonland ? 'Choose a nonland card name.' : 'Choose a card name.'); return; }
    setChecked({ card, names });
    setSelected(names.find(option => normalizeCardName(option) === normalizeCardName(name)) || (names.length === 1 ? names[0] : null));
  };
  const filtered = [...new Set([...options, ...remoteNames])]
    .filter(name => normalizeCardName(name).includes(normalizeCardName(query))).slice(0, 12);
  const rows = checked?.names || filtered;
  const keyDown = event => {
    if (event.key !== 'Tab') return;
    const controls = [...dialog.current.querySelectorAll('input,button:not(:disabled)')];
    const first = controls[0], last = controls.at(-1);
    if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
    else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
  };
  return (
    <ChoiceOverlay label={sourceName} style={{ position: 'fixed', inset: 0, background: 'rgba(7,5,12,.92)', backdropFilter: 'blur(12px)',
      display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 2500, color: 'var(--text-heading)' }}>
      <section ref={dialog} role="dialog" aria-modal="true" aria-labelledby="card-name-title" onKeyDown={keyDown}
        style={{ width: 'min(520px,92vw)', maxHeight: '85vh', overflowY: 'auto', boxSizing: 'border-box', padding: 24,
          borderRadius: 14, background: '#100d1b', border: '1px solid rgba(167,139,250,.32)', boxShadow: '0 24px 60px rgba(0,0,0,.6)' }}>
        <p style={{ color: '#c4b5fd', margin: '0 0 8px', fontSize: '.85rem' }}>{sourceName}</p>
        <h2 id="card-name-title" style={{ fontSize: '1.4rem', margin: '0 0 12px' }}>Choose a {nonland ? 'nonland ' : ''}card name</h2>
        <p style={{ fontSize: '.9rem', lineHeight: 1.5, color: 'var(--text-soft)' }}>Choose a known card or search for any card name.</p>
        <label htmlFor="card-name-search" style={{ display: 'block', marginBottom: 6, fontSize: '.85rem' }}>Card name</label>
        <div style={{ display: 'flex', gap: 8 }}>
          <input id="card-name-search" value={query} onChange={event => updateQuery(event.target.value)} autoComplete="off"
            onKeyDown={event => { if (event.key === 'Enter' && query.trim() && !busy) { event.preventDefault(); inspectName(query); } }}
            placeholder="Search card names" style={{ minWidth: 0, flex: 1, padding: 11, borderRadius: 8,
              border: '1px solid #6d5987', background: '#090712', color: 'var(--text-heading)', font: 'inherit' }} />
          <button type="button" disabled={!query.trim() || busy} onClick={() => inspectName(query)}
            style={{ padding: '9px 13px', borderRadius: 8, border: '1px solid #6d5987', background: '#31204b',
              color: 'var(--text-heading)', font: 'inherit', cursor: !query.trim() || busy ? 'default' : 'pointer' }}>
            <Search size={16} aria-hidden="true" style={{ verticalAlign: 'middle', marginRight: 5 }} /> Check name
          </button>
        </div>
        <p role="status" aria-live="polite" style={{ minHeight: 20, margin: '10px 0', fontSize: '.85rem', color: error ? '#fda4af' : '#c4b5fd' }}>
          {busy ? 'Checking card name…' : error || (checked ? 'Choose the printed name you want to use.' : '')}
        </p>
        <div style={{ display: 'grid', gap: 6, maxHeight: '36vh', overflowY: 'auto' }}>
          {rows.map(name => (
            <button type="button" key={name} data-card-name-option={name} aria-pressed={selected === name} disabled={busy}
              onClick={() => checked ? setSelected(name) : inspectName(name)}
              style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, textAlign: 'left',
                padding: '11px 13px', borderRadius: 8, border: `1px solid ${selected === name ? '#c4b5fd' : '#443453'}`,
                background: selected === name ? '#35204f' : '#191124', color: 'var(--text-heading)', font: 'inherit', cursor: 'pointer' }}>
              {name}{selected === name && <Check size={17} aria-hidden="true" />}
            </button>
          ))}
          {!rows.length && !busy && <p style={{ color: 'var(--text-secondary)', fontSize: '.85rem' }}>Enter a name and select Check name.</p>}
        </div>
        <button id="btn-card-name-confirm" type="button" disabled={!selected || busy}
          onClick={() => onChoose(selected, checked?.card || null)}
          style={{ marginTop: 18, padding: 12, width: '100%', borderRadius: 8, border: '1px solid #9d75c7',
            background: '#6d3ea0', color: '#fff', font: 'inherit', fontWeight: 700, opacity: !selected || busy ? .45 : 1,
            cursor: selected && !busy ? 'pointer' : 'default' }}>
          {selected ? `Choose ${selected}` : 'Choose name'}
        </button>
      </section>
    </ChoiceOverlay>
  );
}
