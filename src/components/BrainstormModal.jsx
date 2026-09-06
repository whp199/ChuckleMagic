import { useState } from 'react';
import CardWidget from './CardWidget';
import { Layers, Check, AlertCircle, ArrowUp } from 'lucide-react';

/**
 * Select N cards from hand, in order.
 *
 * Brainstorm's put-back is the original use; 0.3.3 U2 reuses it for discard,
 * which is the same interaction with different words, and 0.4.3 Z3 reuses it
 * again for Ponder's "put them back in any order" — where the cards come from
 * the top of the library rather than the hand, and the SELECTION ORDER is the
 * answer rather than incidental. The defaults keep it a Brainstorm modal so
 * the original call sites are unchanged.
 *
 * `secondaryLabel` / `onSecondary` are Ponder's "You may shuffle": a second,
 * legal answer to the same question that is not a selection at all.
 */
export default function BrainstormModal({
  isOpen,
  hand = [],
  onHover,
  onComplete,
  count = 2,
  title = 'Brainstorm',
  instruction = 'from hand to put on top of library',
  confirmLabel = 'Confirm',
  secondaryLabel = null,
  onSecondary = null,
  skipLabel = null,
  onSkip = null
}) {
  // Tracks selected card instanceIds in order of selection
  const [selectedIds, setSelectedIds] = useState([]);

  if (!isOpen) return null;

  const targetCount = Math.min(count, hand.length);

  const handleSelectCard = (card) => {
    const { instanceId } = card;
    if (selectedIds.includes(instanceId)) {
      // Deselect
      setSelectedIds(prev => prev.filter(id => id !== instanceId));
    } else {
      // Select (up to targetCount)
      if (selectedIds.length < targetCount) {
        setSelectedIds(prev => [...prev, instanceId]);
      } else {
        // If already at limit, replace the first selected one
        setSelectedIds(prev => [...prev.slice(1), instanceId]);
      }
    }
  };

  const handleConfirm = () => {
    if (selectedIds.length !== targetCount) return;
    onComplete({ selectedInstanceIds: selectedIds });
  };

  return (
    <div style={{
      position: 'fixed',
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
      backgroundColor: 'rgba(7, 5, 12, 0.96)',
      backdropFilter: 'blur(16px)',
      display: 'flex',
      flexDirection: 'column',
      zIndex: 2500,
      padding: '24px',
      color: '#f8fafc',
      fontFamily: 'Outfit, Inter, sans-serif'
    }}>
      {/* Top Banner */}
      <div style={{
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        borderBottom: '1px solid rgba(139, 92, 246, 0.25)',
        paddingBottom: '16px',
        marginBottom: '20px'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <div style={{
            background: 'linear-gradient(135deg, #a855f7, #6366f1)',
            borderRadius: '8px',
            padding: '8px',
            boxShadow: '0 0 15px rgba(168, 85, 247, 0.45)'
          }}>
            <Layers size={22} className="text-white" />
          </div>
          <div>
            <h2 style={{ fontSize: '1.4rem', fontWeight: 800, margin: 0, letterSpacing: '0.02em', background: 'linear-gradient(to right, #ffffff, #a78bfa)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>
              {title}
            </h2>
            <p style={{ fontSize: '0.78rem', color: '#94a3b8', margin: '4px 0 0 0' }}>
              Select <strong style={{ color: '#c084fc' }}>{targetCount}</strong> card{targetCount !== 1 && 's'} {instruction}
            </p>
          </div>
        </div>

        {/* Action Controls */}
        <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
          {skipLabel && onSkip && <button onClick={onSkip} style={{padding:'10px 16px',borderRadius:'8px',border:'1px solid #64748b',background:'transparent',color:'#e2e8f0',cursor:'pointer'}}>{skipLabel}</button>}
          {secondaryLabel && onSecondary && (
            <button
              onClick={onSecondary}
              style={{
                padding: '10px 18px',
                borderRadius: '8px',
                background: 'rgba(148, 163, 184, 0.12)',
                border: '1px solid rgba(148, 163, 184, 0.35)',
                color: '#cbd5e1',
                fontSize: '0.82rem',
                fontWeight: 600,
                cursor: 'pointer'
              }}
            >
              {secondaryLabel}
            </button>
          )}
          <button
            onClick={handleConfirm}
            disabled={selectedIds.length !== targetCount}
            style={{
              padding: '10px 24px',
              borderRadius: '8px',
              background: selectedIds.length === targetCount 
                ? 'linear-gradient(135deg, #8b5cf6, #6366f1)' 
                : 'rgba(255,255,255,0.05)',
              border: selectedIds.length === targetCount ? 'none' : '1px solid rgba(255,255,255,0.1)',
              color: selectedIds.length === targetCount ? '#ffffff' : '#64748b',
              fontSize: '0.85rem',
              fontWeight: 700,
              cursor: selectedIds.length === targetCount ? 'pointer' : 'not-allowed',
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              boxShadow: selectedIds.length === targetCount ? '0 0 15px rgba(139, 92, 246, 0.35)' : 'none',
              transition: 'all 0.2s ease'
            }}
            onMouseEnter={(e) => {
              if (selectedIds.length === targetCount) {
                e.currentTarget.style.transform = 'translateY(-1px)';
                e.currentTarget.style.boxShadow = '0 0 20px rgba(139, 92, 246, 0.5)';
              }
            }}
            onMouseLeave={(e) => {
              if (selectedIds.length === targetCount) {
                e.currentTarget.style.transform = 'none';
                e.currentTarget.style.boxShadow = '0 0 15px rgba(139, 92, 246, 0.35)';
              }
            }}
          >
            <Check size={14} />
            {confirmLabel} ({selectedIds.length} / {targetCount})
          </button>
        </div>
      </div>

      {/* Main Instructions Panel */}
      <div style={{
        background: 'rgba(17, 12, 28, 0.65)',
        border: '1.5px solid rgba(139, 92, 246, 0.2)',
        borderRadius: '12px',
        padding: '16px 20px',
        marginBottom: '24px',
        display: 'flex',
        alignItems: 'center',
        gap: '12px',
        boxShadow: 'inset 0 0 15px rgba(0,0,0,0.4)',
        color: '#94a3b8',
        fontSize: '0.85rem'
      }}>
        <AlertCircle size={18} style={{ color: '#a78bfa', flexShrink: 0 }} />
        <div>
          The order you select the cards determines how they are placed on your library:
          <div style={{ display: 'flex', gap: '20px', marginTop: '6px', fontSize: '0.78rem' }}>
            <span style={{ display: 'flex', alignItems: 'center', gap: '4px', color: '#c084fc' }}>
              <strong style={{ display: 'inline-block', width: '16px', height: '16px', borderRadius: '50%', backgroundColor: 'rgba(167, 139, 250, 0.2)', textAlign: 'center', lineHeight: '16px', border: '1px solid #c084fc' }}>1</strong>
              First selected: Goes on top of library second (bottom of the two)
            </span>
            <span style={{ display: 'flex', alignItems: 'center', gap: '4px', color: '#38bdf8' }}>
              <strong style={{ display: 'inline-block', width: '16px', height: '16px', borderRadius: '50%', backgroundColor: 'rgba(56, 189, 248, 0.2)', textAlign: 'center', lineHeight: '16px', border: '1px solid #38bdf8' }}>2</strong>
              Second selected: Goes on top of library last (very top, drawn first!)
            </span>
          </div>
        </div>
      </div>

      {/* Hand Cards Grid */}
      <div style={{
        flex: 1,
        overflowY: 'auto',
        backgroundColor: 'rgba(9, 6, 16, 0.4)',
        border: '1px solid rgba(139, 92, 246, 0.12)',
        borderRadius: '10px',
        padding: '24px',
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fill, minmax(130px, 1fr))',
        gap: '24px',
        alignContent: 'start'
      }}>
        {hand.map((card) => {
          const selectIndex = selectedIds.indexOf(card.instanceId);
          const isSelected = selectIndex !== -1;
          
          return (
            <div
              key={card.instanceId}
              data-choice-card-id={card.instanceId}
              onClick={() => handleSelectCard(card)}
              style={{
                cursor: 'pointer',
                transform: isSelected ? 'scale(1.02)' : 'none',
                transition: 'all 0.2s cubic-bezier(0.4, 0, 0.2, 1)',
                position: 'relative'
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.transform = isSelected ? 'translateY(-2px) scale(1.04)' : 'translateY(-4px)';
                e.currentTarget.style.filter = 'drop-shadow(0 4px 12px rgba(168, 85, 247, 0.2))';
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.transform = isSelected ? 'scale(1.02)' : 'none';
                e.currentTarget.style.filter = 'none';
              }}
            >
              <CardWidget
                card={card}
                onHover={onHover}
                canInteract={false}
                showActionsMenu={false}
                zone="hand"
              />

              {/* Selection indicator border */}
              {isSelected && (
                <div style={{
                  position: 'absolute',
                  top: 0,
                  left: 0,
                  right: 0,
                  bottom: 0,
                  border: `3px solid ${selectIndex === 0 ? '#a78bfa' : '#38bdf8'}`,
                  borderRadius: '10px',
                  pointerEvents: 'none',
                  boxShadow: `0 0 15px ${selectIndex === 0 ? 'rgba(167, 139, 250, 0.4)' : 'rgba(56, 189, 248, 0.4)'}`
                }} />
              )}

              {/* Selection order badge */}
              {isSelected && (
                <div style={{
                  position: 'absolute',
                  top: '6px',
                  right: '6px',
                  backgroundColor: selectIndex === 0 ? '#a855f7' : '#0ea5e9',
                  color: 'white',
                  fontSize: '0.65rem',
                  fontWeight: 900,
                  width: '22px',
                  height: '22px',
                  borderRadius: '50%',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  boxShadow: '0 2px 4px rgba(0,0,0,0.3)',
                  pointerEvents: 'none',
                  border: '1.5px solid white'
                }}>
                  {selectIndex + 1}
                </div>
              )}

              {/* Top of Library indicator label */}
              {isSelected && (
                <div style={{
                  position: 'absolute',
                  bottom: '6px',
                  left: '50%',
                  transform: 'translateX(-50%)',
                  backgroundColor: 'rgba(15, 23, 42, 0.85)',
                  color: selectIndex === 0 ? '#c084fc' : '#38bdf8',
                  fontSize: '0.52rem',
                  fontWeight: 800,
                  padding: '2px 6px',
                  borderRadius: '4px',
                  textTransform: 'uppercase',
                  letterSpacing: '0.04em',
                  boxShadow: '0 2px 4px rgba(0,0,0,0.3)',
                  pointerEvents: 'none',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '2px',
                  border: `1px solid ${selectIndex === 0 ? 'rgba(167, 139, 250, 0.3)' : 'rgba(56, 189, 248, 0.3)'}`
                }}>
                  <ArrowUp size={8} />
                  {selectIndex === 0 ? 'Placed Second' : 'On Top (Drawn 1st)'}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
