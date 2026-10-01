import { useSyncExternalStore } from 'react';
import { readPokerFace, writePokerFace, subscribePokerFace } from './pokerFaceStore';

// 0.51.0 — the AI POKER FACE row of the Settings & Judge panel's "The table"
// section, drawn like the rows beside it (Tabletop.jsx, the response-windows
// row). Its own component so a toggle re-renders the row without a hook in
// the table; the setting itself is pokerFaceStore.js's.
const TITLE = 'AI seats pause as if deciding even when they have nothing to do, so how fast they pass never reveals their hand. Turn off for faster AI turns.';
const OPTIONS = [{ value: true, label: 'on' }, { value: false, label: 'off' }];

export default function PokerFaceSetting() {
  const on = useSyncExternalStore(subscribePokerFace, readPokerFace, readPokerFace);
  return (
    <div data-cm-setting="pokerFace" title={TITLE} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
      <span style={{ color: 'var(--text-soft)', fontSize: '0.64rem', fontWeight: 700, fontFamily: 'Outfit' }}>AI poker face</span>
      <div style={{ display: 'flex', gap: '3px', flexWrap: 'wrap', justifyContent: 'flex-end' }}>
        {OPTIONS.map(opt => {
          const selected = opt.value === on;
          return (
            <button
              key={opt.label}
              aria-pressed={selected}
              onClick={() => writePokerFace(opt.value)}
              style={{
                fontSize: '0.58rem', fontWeight: 700, fontFamily: 'Outfit',
                padding: '3px 7px', borderRadius: '6px', cursor: 'pointer',
                background: selected ? 'rgba(167, 139, 250, 0.18)' : 'rgba(255,255,255,0.03)',
                border: selected ? '1px solid rgba(167, 139, 250, 0.5)' : '1px solid rgba(255,255,255,0.08)',
                color: selected ? '#c4b5fd' : 'var(--text-muted)'
              }}
            >
              {opt.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
