import { useState } from 'react';
import { X, Plus, Copy } from 'lucide-react';

const QUICK_TOKENS = [
  { name: 'Elf Warrior', power: 1, toughness: 1, rulesText: '1/1 green Elf Warrior creature token.' },
  { name: 'Plant', power: 0, toughness: 1, rulesText: '0/1 green Plant creature token.' },
  { name: 'Insect', power: 1, toughness: 1, rulesText: '1/1 green Insect creature token.' },
  { name: 'Beast', power: 3, toughness: 3, rulesText: '3/3 green Beast creature token.' },
  { name: 'Zombie', power: 2, toughness: 2, rulesText: '2/2 black Zombie creature token.' },
  { name: 'Soldier', power: 1, toughness: 1, rulesText: '1/1 white Soldier creature token.' }
];

// 5A (the four-seat series) — the side picker at a two-seat table, exactly as
// it was. A pod passes `sides` — one entry per seat, labelled by persona
// (`For Liliana`) — and the buttons are that list instead.
const DEFAULT_SIDES = [{ id: 'player', label: 'For You' }, { id: 'ai', label: 'For the AI' }];

/**
 * Manual token creation — the tabletop escape hatch for any token the engine
 * doesn't create automatically. Removal is the card's normal Destroy button
 * (tokens cease to exist when they leave the battlefield).
 */
export default function TokenCreatorModal({ onCreate, onClose, sides = DEFAULT_SIDES }) {
  const [name, setName] = useState('Elf Warrior');
  const [power, setPower] = useState(1);
  const [toughness, setToughness] = useState(1);
  const [count, setCount] = useState(1);
  const [side, setSide] = useState('player');
  const [rulesText, setRulesText] = useState(QUICK_TOKENS[0].rulesText);
  const [isQuickPick, setIsQuickPick] = useState(true);

  const applyQuickPick = (token) => {
    setName(token.name);
    setPower(token.power);
    setToughness(token.toughness);
    setRulesText(token.rulesText);
    setIsQuickPick(true);
  };

  const inputStyle = {
    boxSizing: 'border-box', padding: '8px 10px', borderRadius: '9px',
    border: '1px solid rgba(139, 92, 246, 0.35)', backgroundColor: 'rgba(0,0,0,0.45)',
    color: 'white', fontSize: '0.82rem', outline: 'none'
  };

  const handleCreate = () => {
    onCreate({
      side,
      name: name.trim() || 'Token',
      power: Math.max(0, parseInt(power, 10) || 0),
      toughness: Math.max(1, parseInt(toughness, 10) || 1),
      count: Math.min(20, Math.max(1, parseInt(count, 10) || 1)),
      rulesText,
      // Custom names skip the art-base lookup so e.g. a "Zombie Elf 4/4"
      // doesn't inherit the Elf Warrior's stats and art
      custom: !isQuickPick
    });
    onClose();
  };

  return (
    <div style={{
      position: 'fixed', inset: 0, zIndex: 340,
      backgroundColor: 'rgba(7, 5, 12, 0.88)', backdropFilter: 'blur(10px)',
      display: 'flex', alignItems: 'center', justifyContent: 'center'
    }}>
      <div className="glass-panel" style={{
        width: 'min(480px, 92vw)', padding: '26px', borderRadius: '14px',
        border: '1px solid rgba(139, 92, 246, 0.35)'
      }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px' }}>
          <h2 style={{ margin: 0, fontSize: '1.1rem', fontWeight: 800, color: 'white', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Copy size={17} style={{ color: '#c084fc' }} />
            Create Tokens
          </h2>
          <button onClick={onClose} style={{ background: 'none', border: 'none', color: 'var(--text-secondary)', cursor: 'pointer' }}>
            <X size={18} />
          </button>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginBottom: '14px' }}>
          {QUICK_TOKENS.map(token => (
            <button
              key={token.name}
              onClick={() => applyQuickPick(token)}
              className="btn-secondary"
              style={{
                padding: '5px 10px', fontSize: '0.7rem', fontWeight: 700,
                borderColor: name === token.name && isQuickPick ? '#a78bfa' : undefined
              }}
            >
              {token.power}/{token.toughness} {token.name}
            </button>
          ))}
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr 1fr 1fr', gap: '8px', marginBottom: '10px' }}>
          <div>
            <label style={{ fontSize: '0.62rem', fontWeight: 700, color: 'var(--text-secondary)', display: 'block', marginBottom: '3px' }}>NAME</label>
            <input style={{ ...inputStyle, width: '100%' }} value={name}
              onChange={e => { setName(e.target.value); setIsQuickPick(false); }} />
          </div>
          <div>
            <label style={{ fontSize: '0.62rem', fontWeight: 700, color: 'var(--text-secondary)', display: 'block', marginBottom: '3px' }}>POWER</label>
            <input style={{ ...inputStyle, width: '100%' }} type="number" min={0} value={power}
              onChange={e => { setPower(e.target.value); setIsQuickPick(false); }} />
          </div>
          <div>
            <label style={{ fontSize: '0.62rem', fontWeight: 700, color: 'var(--text-secondary)', display: 'block', marginBottom: '3px' }}>TOUGH.</label>
            <input style={{ ...inputStyle, width: '100%' }} type="number" min={1} value={toughness}
              onChange={e => { setToughness(e.target.value); setIsQuickPick(false); }} />
          </div>
          <div>
            <label style={{ fontSize: '0.62rem', fontWeight: 700, color: 'var(--text-secondary)', display: 'block', marginBottom: '3px' }}>COUNT</label>
            <input style={{ ...inputStyle, width: '100%' }} type="number" min={1} max={20} value={count}
              onChange={e => setCount(e.target.value)} />
          </div>
        </div>

        <div style={{ marginBottom: '12px' }}>
          <label style={{ fontSize: '0.62rem', fontWeight: 700, color: 'var(--text-secondary)', display: 'block', marginBottom: '3px' }}>RULES TEXT (keywords like Flying count in combat)</label>
          <input style={{ ...inputStyle, width: '100%' }} value={rulesText}
            onChange={e => { setRulesText(e.target.value); setIsQuickPick(false); }} placeholder="e.g. Flying, lifelink" />
        </div>

        <div style={{ display: 'flex', gap: '8px', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', gap: '6px' }}>
            {sides.map(({ id: value, label }) => (
              <button
                key={value}
                onClick={() => setSide(value)}
                className="btn-secondary"
                style={{
                  padding: '7px 14px', fontSize: '0.72rem', fontWeight: 700,
                  borderColor: side === value ? '#a78bfa' : undefined,
                  background: side === value ? 'rgba(139, 92, 246, 0.2)' : undefined
                }}
              >
                {label}
              </button>
            ))}
          </div>
          <button onClick={handleCreate} className="btn-premium" style={{ padding: '9px 18px', fontSize: '0.8rem', display: 'flex', alignItems: 'center', gap: '6px' }}>
            <Plus size={14} />
            Create
          </button>
        </div>
      </div>
    </div>
  );
}
