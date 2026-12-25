import { useEffect, useRef, useState } from 'react';
import CardWidget from './CardWidget';
import { Search, X, Check, Shuffle, AlertCircle, BookOpen } from 'lucide-react';
import { shuffle } from '../services/gameEngine';
import { buildSelectableCheck } from './librarySearchFilter';
import { searchSelectionLegal } from '../engine/abilities';
import ChoiceOverlay from './ChoiceOverlay';
import { counted } from '../engine/words';

export default function LibrarySearchModal({
  isOpen,
  library = [],
  sourceCardName = '',
  slotConfig = [], // e.g. [{ id: 'battlefield', label: 'To Battlefield (Tapped)', count: 1 }, { id: 'hand', label: 'To Hand', count: 1 }]
  rulesText = '',
  subtype = '',        // ETB tutors: restrict selectable cards to this subtype (e.g. 'elf')
  fetchSubtypes = null, // fetch lands: array of land subtypes to allow
  basicOnly = false,    // fetch lands: only basic lands
  optional = false,
  // 0.3.4 V1: an EXPLICIT filter from the compiled search rung
  // ({ any } | { types, subtypes, basicOnly }). Everything below it is a chain
  // of heuristics that reads the card's rules text and guesses; when the
  // compiler has already parsed the restriction there is no reason to guess,
  // so this wins outright.
  cardFilter = null, statics = null,
  // 0.6.2 G2 — this modal serves two different actions now, and the copy has
  // to say which. A look-pick is not a search: it never shuffles, and telling
  // the player it does is a lie about where their cards went.
  title = 'Searching Library',
  declineLabel = 'Fail to Find (Shuffle Only)',
  // EDHREC cluster 107 — "library and/or graveyard" (Finale of Devastation):
  // cards from a second zone offered beside the library, badged with where
  // they sit. They are never part of `newLibrary` — the library alone is
  // shuffled; the completion lifts a graveyard pick out of the graveyard.
  extraCards = [],
  extraZoneLabel = 'Graveyard',
  // EDHREC cluster 316 — the cards a limited search may see and find (Aven
  // Mindcensor's top four, none under Ashiok, Dream Render); null is the
  // whole library. The whole library is still shuffled.
  searchableIds = null,
  // The search has to find what is there (engine/mustChoose.js): no way out
  // without a card, except when none may be taken.
  mustFind = false,
  onHover,
  onComplete
}) {
  const extraIds = new Set((extraCards || []).map(c => c.instanceId));
  const offered = [...(searchableIds ? library.filter(c => searchableIds.includes(c.instanceId)) : library), ...(extraCards || [])];
  const [searchTerm, setSearchTerm] = useState('');
  const [validOnly, setValidOnly] = useState(true);
  const [accepted, setAccepted] = useState(!optional);
  // The Tab key starts in the window and stays there. The window itself takes
  // the focus, no card: the next key press must not choose one.
  const dialog = useRef(null);
  useEffect(() => {
    if (!isOpen || !accepted) return undefined;
    const previous = document.activeElement;
    dialog.current?.focus({ preventScroll: true });
    return () => { if (previous?.isConnected) previous.focus(); };
  }, [isOpen, accepted]);
  const keepTab = (event) => {
    if (event.key !== 'Tab') return;
    const controls = [...dialog.current.querySelectorAll('input,button:not(:disabled),[role="button"][tabindex="0"]')];
    const first = controls[0], last = controls.at(-1), at = document.activeElement;
    if (event.shiftKey && (at === first || at === dialog.current)) { event.preventDefault(); last?.focus(); }
    else if (!event.shiftKey && at === last) { event.preventDefault(); first?.focus(); }
  };
  
  // Tracks assignments in each slot: { slotId: [cardObj1, cardObj2, ...] }
  const [assignments, setAssignments] = useState(() => {
    const initial = {};
    slotConfig.forEach(slot => {
      initial[slot.id] = [];
    });
    return initial;
  });

  // Flat list of assigned card instanceIds
  const assignedIds = Object.values(assignments).flatMap(arr => arr.map(c => c.instanceId));

  // 0.6.3 H2 — the rule lives in librarySearchFilter.js so it is testable
  // without rendering this modal.
  const matchesFilter = buildSelectableCheck({
    rulesText, sourceCardName, subtype, fetchSubtypes, basicOnly, cardFilter, statics
  });
  const isSelectable = card => matchesFilter(card) &&
    searchSelectionLegal([...Object.values(assignments).flat(), card], cardFilter);

  // Filtered library list (excluding already selected cards)
  const filteredLibrary = offered.filter(card => {
    // Exclude assigned
    if (assignedIds.includes(card.instanceId)) return false;

    // Filter by selectable cards if enabled
    if (validOnly && !isSelectable(card)) return false;

    // Filter by search name
    if (searchTerm) {
      return (card.name || '').toLowerCase().includes(searchTerm.toLowerCase());
    }

    return true;
  });

  // Click handler to assign a card from grid to slots
  const handleSelectCard = (card) => {
    // Only valid search targets can be selected
    if (!isSelectable(card)) return;

    // 0.6.0 E8c-3 — "that have different names": a second copy of an
    // already assigned name is not assignable.
    if (cardFilter?.distinctNames) {
      const assignedNames = Object.values(assignments).flat().map(c => c.name);
      if (assignedNames.includes(card.name)) return;
    }

    // Find first slot that is not full
    const slotToFill = slotConfig.find(slot => {
      const currentCount = assignments[slot.id]?.length || 0;
      return currentCount < slot.count;
    });

    if (slotToFill) {
      setAssignments(prev => ({
        ...prev,
        [slotToFill.id]: [...(prev[slotToFill.id] || []), card]
      }));
    }
  };

  // Remove card from a slot
  const handleRemoveCard = (card, slotId) => {
    setAssignments(prev => ({
      ...prev,
      [slotId]: prev[slotId].filter(c => c.instanceId !== card.instanceId)
    }));
  };

  // 0.6.0 E8c-3 — an `exact` slot ("search for EXACTLY two") cannot confirm
  // half-filled: zero (fail to find) or full, nothing between.
  const exactBlocked = slotConfig.some(slot => {
    const n = assignments[slot.id]?.length || 0;
    return slot.exact && n > 0 && n < slot.count;
  });

  const findable = mustFind
    ? Math.min(slotConfig.reduce((sum, slot) => sum + (slot.count || 0), 0), offered.filter(matchesFilter).length) : 0;
  const confirmBlocked = exactBlocked || assignedIds.length < findable;

  // Complete search and dispatch selections
  const handleConfirm = () => {
    if (confirmBlocked) return;
    const removals = [...assignedIds];
    
    // Get assignments in format requested
    const results = {};
    slotConfig.forEach(slot => {
      results[slot.id] = assignments[slot.id] || [];
    });

    // Compute new library (excluding assigned cards, shuffled)
    const leftoverCards = library.filter(c => !removals.includes(c.instanceId));
    const newLibrary = shuffle(leftoverCards);

    onComplete({
      assignments: results,
      removedInstanceIds: removals,
      newLibrary
    });
  };

  // Fail to find (valid option in MTG for searching hidden zones)
  const handleFailToFind = () => {
    const newLibrary = shuffle(library);
    onComplete({
      assignments: slotConfig.reduce((acc, slot) => ({ ...acc, [slot.id]: [] }), {}),
      removedInstanceIds: [],
      newLibrary
    });
  };

  const totalAssigned = assignedIds.length;

  if (!isOpen) return null;

  // Choose whether to search before exposing any cards. Declining does not
  // search or shuffle; failing to find after accepting still shuffles.
  if (!accepted) return (
    <ChoiceOverlay label={sourceCardName || title} role="dialog" aria-label="Optional library search" style={{ position: 'fixed', inset: 0,
      zIndex: 2000, background: 'rgba(7, 5, 12, 0.96)', display: 'grid', placeItems: 'center' }}>
      <div style={{ maxWidth: '480px', padding: '24px', color: 'var(--text-heading)',
        background: '#171125', border: '1px solid #6d4c91', borderRadius: '12px' }}>
        <h2>{sourceCardName}</h2>
        <p>You may search your library.</p>
        <div style={{ display: 'flex', gap: '12px', marginTop: '20px' }}>
          <button className="btn-primary" onClick={() => setAccepted(true)}>Search library</button>
          <button className="btn-secondary" onClick={() => onComplete({
            assignments: {}, removedInstanceIds: [], newLibrary: library, declined: true
          })}>Decline search</button>
        </div>
      </div>
    </ChoiceOverlay>
  );

  return (
    <ChoiceOverlay ref={dialog} label={sourceCardName || title} role="dialog" aria-modal="true" aria-label={title} tabIndex={-1} onKeyDown={keepTab} style={{
      outline: 'none',
      position: 'fixed',
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
      backgroundColor: 'rgba(7, 5, 12, 0.96)',
      backdropFilter: 'blur(16px)',
      display: 'flex',
      flexDirection: 'column',
      zIndex: 2000,
      padding: '24px',
      color: 'var(--text-heading)',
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
            background: 'linear-gradient(135deg, #8b5cf6, #d946ef)',
            borderRadius: '8px',
            padding: '8px',
            boxShadow: '0 0 15px rgba(139, 92, 246, 0.45)'
          }}>
            <BookOpen size={22} className="text-white" />
          </div>
          <div>
            <h2 style={{ fontSize: '1.4rem', fontWeight: 800, margin: 0, letterSpacing: '0.02em', background: 'linear-gradient(to right, #ffffff, #c084fc)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>
              {title}
            </h2>
            <p style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', margin: '4px 0 0 0' }}>
              Resolving effect for: <strong style={{ color: '#e9d5ff' }}>{sourceCardName}</strong>
            </p>
            {/* Why there is no way out but a card (CR 701.23d). */}
            {findable > 0 && <p data-cm-must-find={findable} style={{ fontSize: '0.78rem', color: '#fbbf24', fontWeight: 600, margin: '4px 0 0 0' }}>
              {findable === 1 ? 'Choose a card. This search always finds one.' : `Choose ${counted(findable, 'card')}. This search always finds that many.`}
            </p>}
          </div>
        </div>

        {/* Action Controls */}
        <div style={{ display: 'flex', gap: '12px' }}>
          {findable === 0 && <button
            onClick={handleFailToFind}
            style={{
              padding: '8px 16px',
              borderRadius: '8px',
              backgroundColor: 'rgba(239, 68, 68, 0.1)',
              border: '1px solid rgba(239, 68, 68, 0.35)',
              color: '#f87171',
              fontSize: '0.8rem',
              fontWeight: 600,
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              transition: 'all 0.2s ease'
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.backgroundColor = 'rgba(239, 68, 68, 0.2)';
              e.currentTarget.style.borderColor = 'rgba(239, 68, 68, 0.5)';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.backgroundColor = 'rgba(239, 68, 68, 0.1)';
              e.currentTarget.style.borderColor = 'rgba(239, 68, 68, 0.35)';
            }}
          >
            <Shuffle size={14} />
            {declineLabel}
          </button>}
          
          <button
            onClick={handleConfirm}
            disabled={confirmBlocked}
            style={{
              padding: '8px 20px',
              borderRadius: '8px',
              background: 'linear-gradient(135deg, #10b981, #059669)',
              border: 'none',
              color: '#ffffff',
              fontSize: '0.8rem',
              fontWeight: 700,
              opacity: confirmBlocked ? 0.4 : 1,
              cursor: confirmBlocked ? 'not-allowed' : 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              boxShadow: '0 0 15px rgba(16, 185, 129, 0.35)',
              transition: 'all 0.2s ease'
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.transform = 'translateY(-1px)';
              e.currentTarget.style.boxShadow = '0 0 20px rgba(16, 185, 129, 0.5)';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.transform = 'none';
              e.currentTarget.style.boxShadow = '0 0 15px rgba(16, 185, 129, 0.35)';
            }}
          >
            <Check size={14} />
            Confirm Selection ({totalAssigned} card{totalAssigned !== 1 && 's'})
          </button>
        </div>
      </div>

      {/* Assignment Slots Panel */}
      <div style={{
        background: 'rgba(17, 12, 28, 0.65)',
        border: '1.5px solid rgba(139, 92, 246, 0.2)',
        borderRadius: '12px',
        padding: '16px 20px',
        marginBottom: '20px',
        display: 'flex',
        flexWrap: 'wrap',
        gap: '24px',
        boxShadow: 'inset 0 0 15px rgba(0,0,0,0.4)'
      }}>
        {slotConfig.map(slot => {
          const currentList = assignments[slot.id] || [];
          const countLimit = slot.count;
          
          return (
            <div key={slot.id} style={{ display: 'flex', flexDirection: 'column', gap: '8px', flex: '1 1 280px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: '0.85rem', fontWeight: 700, color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <span style={{ width: '6px', height: '6px', borderRadius: '50%', backgroundColor: '#c084fc' }}></span>
                  {slot.label}
                </span>
                <span style={{ fontSize: '0.72rem', color: currentList.length === countLimit ? '#10b981' : 'var(--text-secondary)', fontWeight: 600 }}>
                  {currentList.length} / {countLimit} Assigned
                </span>
              </div>
              <div style={{
                minHeight: '120px',
                backgroundColor: 'rgba(9, 6, 15, 0.75)',
                border: '1px dashed rgba(148, 163, 184, 0.25)',
                borderRadius: '8px',
                padding: '10px',
                display: 'flex',
                gap: '12px',
                alignItems: 'center',
                overflowX: 'auto'
              }}>
                {currentList.length === 0 ? (
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', margin: 'auto', color: 'var(--text-muted)', fontSize: '0.78rem' }}>
                    <AlertCircle size={14} />
                    Click a valid card below to assign here
                  </div>
                ) : (
                  currentList.map(card => (
                    <div key={card.instanceId} style={{ position: 'relative', flexShrink: 0, transform: 'scale(0.8)', transformOrigin: 'top left', width: '130px', height: '145px' }}>
                      <CardWidget
                        card={card}
                        onHover={onHover}
                        canInteract={false}
                        showActionsMenu={false}
                        zone="library"
                      />
                      <button
                        onClick={() => handleRemoveCard(card, slot.id)}
                        aria-label={`Take back ${card.name}`}
                        style={{
                          position: 'absolute',
                          top: '-6px',
                          right: '-6px',
                          backgroundColor: '#ef4444',
                          border: 'none',
                          borderRadius: '50%',
                          width: '20px',
                          height: '20px',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          cursor: 'pointer',
                          color: '#ffffff',
                          boxShadow: '0 2px 5px rgba(0,0,0,0.3)',
                          zIndex: 100
                        }}
                      >
                        <X size={10} />
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Filter and Library Grid Section */}
      <div style={{
        display: 'flex',
        alignItems: 'center',
        gap: '16px',
        marginBottom: '16px'
      }}>
        {/* Search Bar */}
        <div style={{ position: 'relative', flex: 1 }}>
          <Search size={16} style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
          <input
            type="text"
            placeholder="Search cards by name..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            style={{
              // 0.51.0 — border-box: width 100% plus the padding ran the
              // box under the "valid targets only" checkbox beside it.
              width: '100%',
              boxSizing: 'border-box',
              backgroundColor: 'rgba(15, 23, 42, 0.5)',
              border: '1px solid rgba(139, 92, 246, 0.2)',
              borderRadius: '8px',
              padding: '8px 12px 8px 36px',
              fontSize: '0.85rem',
              color: 'var(--text-heading)',
              outline: 'none',
              transition: 'all 0.2s ease',
              fontFamily: 'Outfit'
            }}
            onFocus={(e) => {
              e.currentTarget.style.borderColor = 'rgba(139, 92, 246, 0.5)';
              e.currentTarget.style.boxShadow = '0 0 10px rgba(139, 92, 246, 0.15)';
            }}
            onBlur={(e) => {
              e.currentTarget.style.borderColor = 'rgba(139, 92, 246, 0.2)';
              e.currentTarget.style.boxShadow = 'none';
            }}
          />
        </div>

        {/* Valid targets filter checkbox */}
        <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.82rem', color: 'var(--text-secondary)', cursor: 'pointer', userSelect: 'none' }}>
          <input
            type="checkbox"
            checked={validOnly}
            onChange={(e) => setValidOnly(e.target.checked)}
            style={{
              accentColor: '#8b5cf6',
              width: '15px',
              height: '15px',
              cursor: 'pointer'
            }}
          />
          Show Valid Search Targets Only
        </label>
      </div>

      {/* Library Cards Grid */}
      <div style={{
        flex: 1,
        overflowY: 'auto',
        backgroundColor: 'rgba(9, 6, 16, 0.4)',
        border: '1px solid rgba(139, 92, 246, 0.12)',
        borderRadius: '10px',
        padding: '20px',
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fill, minmax(130px, 1fr))',
        gap: '20px',
        alignContent: 'start',
        // 0.51.0 — each 130px card centred in its (wider) cell: they sat at
        // the cells' left.
        justifyItems: 'center'
      }}>
        {filteredLibrary.length === 0 ? (
          <div style={{ gridColumn: '1 / -1', textAlign: 'center', color: 'var(--text-muted)', padding: '40px', fontSize: '0.88rem' }}>
            No valid target cards matching filters found in library.
          </div>
        ) : (
          filteredLibrary.map(card => {
            const selectable = isSelectable(card);
            return (
              <div
                key={card.instanceId}
                data-search-card={card.name}
                role="button"
                tabIndex={selectable ? 0 : -1}
                aria-label={card.name}
                aria-disabled={!selectable}
                onClick={() => selectable && handleSelectCard(card)}
                onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); handleSelectCard(card); } }}
                style={{
                  cursor: selectable ? 'pointer' : 'not-allowed',
                  opacity: selectable ? 1 : 0.45,
                  transform: 'scale(1)',
                  transition: 'all 0.2s cubic-bezier(0.4, 0, 0.2, 1)',
                  position: 'relative'
                }}
                onMouseEnter={(e) => {
                  if (selectable) {
                    e.currentTarget.style.transform = 'translateY(-4px) scale(1.03)';
                    e.currentTarget.style.filter = 'drop-shadow(0 4px 12px rgba(139, 92, 246, 0.25))';
                  }
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.transform = 'none';
                  e.currentTarget.style.filter = 'none';
                }}
              >
                <CardWidget
                  card={card}
                  onHover={onHover}
                  canInteract={false}
                  showActionsMenu={false}
                  zone="library"
                />
                
                {/* Visual hover layer or selectable target label.
                    0.51.0 — only while the list also shows cards you CANNOT
                    take: with "valid targets only" on, every card is one, and
                    the badge just covered every name. */}
                {selectable && !validOnly && (
                  <div style={{
                    position: 'absolute',
                    top: '6px',
                    left: '6px',
                    backgroundColor: 'rgba(16, 185, 129, 0.95)',
                    color: 'white',
                    fontSize: '0.52rem',
                    fontWeight: 800,
                    padding: '2px 4px',
                    borderRadius: '4px',
                    textTransform: 'uppercase',
                    letterSpacing: '0.04em',
                    boxShadow: '0 2px 4px rgba(0,0,0,0.3)',
                    pointerEvents: 'none'
                  }}>
                    Valid Target
                  </div>
                )}
                {extraIds.has(card.instanceId) && (
                  <div data-search-zone={extraZoneLabel.toLowerCase()} style={{
                    position: 'absolute',
                    bottom: '6px',
                    left: '6px',
                    backgroundColor: 'rgba(139, 92, 246, 0.95)',
                    color: 'white',
                    fontSize: '0.52rem',
                    fontWeight: 800,
                    padding: '2px 4px',
                    borderRadius: '4px',
                    textTransform: 'uppercase',
                    letterSpacing: '0.04em',
                    boxShadow: '0 2px 4px rgba(0,0,0,0.3)',
                    pointerEvents: 'none'
                  }}>
                    From {extraZoneLabel}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </ChoiceOverlay>
  );
}
