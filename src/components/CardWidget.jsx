import { useState, useRef } from 'react';
import { RotateCw, RefreshCw, Plus, Minus, Trash2, Play, Shield, CornerUpLeft, Swords, Recycle, Hourglass } from 'lucide-react';
import {suspendCost} from '../engine/suspend';
import { normalizeCounters, counterTypeMeta } from '../services/rules';
import { activatableAbilities, orphanedManaAbilities, handActivatableAbilities, describeCost } from '../engine/abilities';
import { isPlaneswalker, loyaltyOf } from '../engine/planeswalkers';
import {classLevelOf,isClass} from '../engine/classLevels';
import {modalLandFaces} from '../engine/modalFaces';

export default function CardWidget({ 
  card, 
  onHover, 
  onClick, 
  canInteract = true, 
  showActionsMenu = true,
  onTapToggle,
  onAddCounter,
  onRemoveCounter,
  onMoveToZone, // callback: (cardId, from, to)
  onActivateAbility, // callback: (card)
  onCycle, // callback: (card) — hand-activated abilities (cycling, typecycling)
  onSuspend,
  landPlayOnly = false,
  canPlayLand = true,
  zone = 'battlefield'
}) {
  const { name = 'Unknown Card', imageUrl = '', backImageUrl = '', rulesText = '', backRulesText = '', typeLine = 'Unknown', manaCost = '', power = null, toughness = null, tapped = false, instanceId } = card || {};
  const counterMap = normalizeCounters(card);
  const counterEntries = Object.entries(counterMap);
  
  // 0.3.0 R2: the ability compiler decides what's activatable. It already
  // classifies mana abilities separately (they resolve immediately and never
  // use the stack), so the old startsWith('{t}: add') heuristic is gone.
  // 0.7.3 S5(a) — the WIDGET asks a wider question than canRespond does:
  // an orphaned mana ability (a Treasure's sac-for-mana, Lotus Petal,
  // Ashnod's Altar) is activatable BY A CLICK even though it is not a
  // response. The handler behind this button has unioned the orphan set
  // since 0.4.2 Y1c; no human control ever reached it. Do not widen
  // activatableAbilities itself — a mana ability is not a response
  // (CR 605.3), and canRespond reads that list.
  const hasActivatedAbility = zone === 'battlefield' &&
                              (activatableAbilities(card).length > 0 ||
                               orphanedManaAbilities(card).length > 0);
  // 0.7.19 — the HAND surface, the exact mirror of the battlefield question
  // above. `handActivatableAbilities` is its own list on purpose: it never
  // widens `activatableAbilities`, which `canRespond` reads. A ghost card (a
  // graveyard/exile entry rendered in the fan) gets no button because the
  // handler is not passed — it is not in hand to discard.
  const handAbilities = zone === 'hand' ? handActivatableAbilities(card) : [];
  const backLand=zone==='hand'&&canPlayLand?modalLandFaces(card).find(face=>face.index===1):null;
  const [flipped, setFlipped] = useState(false);
  const [showMenu, setShowMenu] = useState(false);
  // 0.7.5 U2 — when the menu OPENED, so its buttons can refuse the second
  // click of the very gesture that opened it (see the menu's onClickCapture).
  const menuOpenedAtRef = useRef(0);

  const activeImage = flipped && backImageUrl ? backImageUrl : imageUrl;
  // 0.7.12 — `rulesText` is the FRONT face only now (services/scryfall.js), so
  // the text frame follows the flip the way the art already does. Without this
  // the other face would be unreadable in the app for a card with no image.
  const activeRules = flipped && backRulesText ? backRulesText : rulesText;

  const handleTap = (e) => {
    e.stopPropagation();
    if (onTapToggle) onTapToggle(instanceId);
  };

  const handleFlip = (e) => {
    e.stopPropagation();
    setFlipped(!flipped);
  };

  const handleIncrement = (e) => {
    e.stopPropagation();
    if (onAddCounter) onAddCounter(instanceId);
  };

  const handleDecrement = (e) => {
    e.stopPropagation();
    if (onRemoveCounter) onRemoveCounter(instanceId);
  };

  const handleAction = (e, actionType) => {
    e.stopPropagation();
    setShowMenu(false);
    if (onClick) onClick(card, actionType);
  };

  // Determine what type of card it is to color-code fallback cards
  const getCardBg = () => {
    const type = (typeLine || '').toLowerCase();
    if (type.includes('land')) return 'linear-gradient(135deg, #2e2824 0%, #171311 100%)';
    if (type.includes('creature')) return 'linear-gradient(135deg, #1e293b 0%, #0f172a 100%)';
    if (type.includes('instant') || type.includes('sorcery')) return 'linear-gradient(135deg, #311c1c 0%, #160a0a 100%)';
    return 'linear-gradient(135deg, #1e1b4b 0%, #0c0a1c 100%)';
  };

  return (
    <div 
      className="mtg-card-container" 
      // 0.7.6 V0 — nothing inside a card may start a NATIVE drag; the S8
      // pointer drag owns the gesture. draggable={false} on the art covers
      // the common case, this covers anything else the frame ever holds.
      onDragStart={(e) => e.preventDefault()}
      style={{ width: '130px', height: '182px', position: 'relative' }}
      onMouseEnter={() => onHover && onHover({ ...card, activeFaceFlipped: flipped })}
      onMouseLeave={() => onHover && onHover(null)}
      onClick={() => canInteract && setShowMenu(v => {
        if (!v) menuOpenedAtRef.current = performance.now();   // 0.7.5 U2
        return !v;
      })}
      onDoubleClick={(e) => {
        e.stopPropagation();
        if (canInteract) {
          setShowMenu(false);
          if (zone === 'hand') {
            if (onClick) onClick(card, landPlayOnly && backLand ? 'play_land_back' : (typeLine || '').toLowerCase().includes('land') ? 'play_land' : 'cast');
          } else if (zone === 'battlefield') {
            if (onTapToggle) onTapToggle(instanceId);
          }
        }
      }}
    >
      <div 
        className={`mtg-card ${tapped ? 'tapped' : ''}`}
        style={{
          width: '100%',
          height: '100%',
          boxSizing: 'border-box',
          borderRadius: '8px',
          overflow: 'hidden',
          transition: 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
          // 0.7.3 S6 — a token wears a dashed silver frame even when it has
          // real art, so a Rite of Replication copy is never mistaken for
          // the original permanent. Combat states still outrank it.
          border: card?.attacking 
            ? '2px solid #ef4444' 
            : card?.blocking 
              ? '2px solid #3b82f6' 
              : card?.isToken
                ? '1.5px dashed rgba(203, 213, 225, 0.6)'
                : '1px solid rgba(255,255,255,0.08)',
          boxShadow: card?.attacking 
            ? '0 0 16px rgba(239, 68, 68, 0.85), inset 0 0 8px rgba(239, 68, 68, 0.4)' 
            : card?.blocking 
              ? '0 0 16px rgba(59, 130, 246, 0.85), inset 0 0 8px rgba(59, 130, 246, 0.4)' 
              : 'none'
        }}
      >
        {activeImage ? (
          /* Actual High-Res Scryfall Card Image Render */
          <img 
            src={activeImage} 
            alt={name} 
            className="card-art-img"
            /* 0.7.6 V0 — an <img> is NATIVELY draggable in Chromium, so a
               pointerdown-then-move on the card art started the BROWSER's
               own image drag, which captures the gesture: the S8 pointer
               listeners never see another move, and on Wayland the attempt
               dies outright ("Invalid state when trying to start drag").
               Reported live on Linux — drag was dead on the whole platform. */
            draggable={false}
            style={{ width: '100%', height: '100%', objectFit: 'fill' }}
            loading="lazy"
          />
        ) : (
          /* Robust CSS Fallback Card Frame if Scryfall Image fails */
          <div style={{
            width: '100%',
            height: '100%',
            background: getCardBg(),
            display: 'flex',
            flexDirection: 'column',
            padding: '6px',
            boxSizing: 'border-box',
            fontSize: '0.7rem'
          }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 'bold', borderBottom: '1px solid rgba(255,255,255,0.1)', paddingBottom: '3px', marginBottom: '4px' }}>
              <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: '80px' }}>{name}</span>
              <span style={{ color: '#fbbf24', fontSize: '0.62rem' }}>{manaCost}</span>
            </div>
            <div style={{ fontSize: '0.58rem', color: 'var(--text-secondary)', fontStyle: 'italic', marginBottom: '4px' }}>
              {typeLine}
            </div>
            {zone==='battlefield'&&card.permanentAddedTypes?.length>0&&(
              <div data-added-types={card.permanentAddedTypes.join(' ')} title={`Granted creature types: ${card.permanentAddedTypes.join(', ')}`}
                style={{padding:'2px 4px',marginBottom:3,borderRadius:3,background:'#291a3b',color:'#e9d5ff',fontSize:9}}>
                + {card.permanentAddedTypes.join(', ')}
              </div>
            )}
            <div style={{ flex: 1, fontSize: '0.54rem', color: 'var(--text-soft)', overflow: 'hidden', lineHeight: '1.2' }}>
              {activeRules}
            </div>
            {power !== null && toughness !== null && (
              <div style={{ alignSelf: 'flex-end', background: 'rgba(0,0,0,0.5)', padding: '1px 4px', borderRadius: '4px', border: '1px solid rgba(255,255,255,0.1)', fontWeight: 'bold', fontSize: '0.62rem', marginTop: '4px' }}>
                {power}/{toughness}
              </div>
            )}
          </div>
        )}

        {/* 0.7.3 S6 — the token marker. Rules the engine already enforces
            (a token ceases to exist on zone change) read differently for a
            card that LOOKS identical to a real permanent. */}
        {card?.isToken && (
          <div style={{
            position: 'absolute', bottom: '4px', left: '50%', transform: 'translateX(-50%)',
            background: 'rgba(15, 23, 42, 0.88)', border: '1px solid rgba(203, 213, 225, 0.55)',
            color: 'var(--text-soft)', borderRadius: '6px', padding: '0px 6px',
            fontSize: '0.46rem', fontWeight: 800, textTransform: 'uppercase',
            letterSpacing: '0.1em', fontFamily: 'Outfit', pointerEvents: 'none', zIndex: 5
          }}>
            Token
          </div>
        )}

        {isClass(card) && zone === 'battlefield' && (
          <div data-class-level={classLevelOf(card)} title={`Class level ${classLevelOf(card)}`}
            style={{position:'absolute',bottom:'4px',right:'4px',background:'var(--bg-dark)',
              color:'var(--text-heading)',border:'1px solid #cbd5e1',borderRadius:'5px',padding:'2px 5px',fontWeight:800,fontSize:'0.64rem'}}>
            Level {classLevelOf(card)}
          </div>
        )}

        {zone === 'battlefield' && card.chosenCardName && (
          <div data-chosen-card-name={card.chosenCardName} title={`Named: ${card.chosenCardName}`}
            style={{ position: 'absolute', left: 4, right: 4, top: 28, padding: '3px 5px', borderRadius: 4,
              background: 'rgba(30,16,48,.96)', color: '#e9d5ff', fontSize: 9, fontWeight: 700,
              whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', pointerEvents: 'none', zIndex: 4 }}>
            Named: {card.chosenCardName}
          </div>
        )}
        {activeImage&&zone==='battlefield'&&card.permanentAddedTypes?.length>0&&(
          <div data-added-types={card.permanentAddedTypes.join(' ')} title={`Granted creature types: ${card.permanentAddedTypes.join(', ')}`}
            style={{position:'absolute',left:4,right:4,top:48,padding:'2px 5px',borderRadius:4,
              background:'rgba(30,16,48,.96)',color:'#e9d5ff',fontSize:9,pointerEvents:'none',zIndex:4}}>
            + {card.permanentAddedTypes.join(', ')}
          </div>
        )}

        {/* Loyalty badge (0.3.0 R5) — a planeswalker's life total, bottom-right
            like the printed card, so it reads at a glance during combat. */}
        {isPlaneswalker(card) && zone === 'battlefield' && (
          <div
            id={`loyalty-${instanceId}`}
            title={`${loyaltyOf(card)} loyalty`}
            style={{
              position: 'absolute', bottom: '4px', right: '4px',
              backgroundColor: 'rgba(15, 23, 42, 0.92)', border: '2px solid #e2e8f0',
              borderRadius: '50%', minWidth: '26px', height: '26px', padding: '0 4px',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              color: 'var(--text-heading)', fontWeight: 900, fontSize: '0.74rem',
              boxShadow: '0 2px 8px rgba(0,0,0,0.6)'
            }}
          >
            {loyaltyOf(card)}
          </div>
        )}

        {/* Small Tapped indicator overlay badge (redundant to rotation for extra accessibility) */}
        {tapped && (
          <div style={{
            position: 'absolute',
            top: '4px',
            right: '4px',
            backgroundColor: 'rgba(239, 68, 68, 0.85)',
            border: '1px solid #ef4444',
            borderRadius: '50%',
            width: '18px',
            height: '18px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: 'white'
          }}>
            <RotateCw size={10} />
          </div>
        )}

        {/* Attacking Swords Badge Overlay */}
        {(card?.attacking || card?.proposedAttack) && (
          <div style={{
            position: 'absolute',
            top: '4px',
            left: '4px',
            // 0.7.20 ZC — a MARKED attacker (not yet declared) wears the badge
            // hollow: it has not tapped and nothing has triggered.
            backgroundColor: card?.attacking ? 'rgba(239, 68, 68, 0.95)' : 'rgba(239, 68, 68, 0.25)',
            border: card?.attacking ? '1.5px solid #ef4444' : '1.5px dashed #fca5a5',
            borderRadius: '50%',
            width: '20px',
            height: '20px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: 'white',
            boxShadow: card?.attacking ? '0 0 8px #ef4444' : 'none',
            zIndex: 10
          }} title={card?.attacking ? 'Attacking' : 'Marked to attack — confirm attackers to declare'}>
            <Swords size={11} />
          </div>
        )}

        {/* Blocking Shield Badge Overlay */}
        {card?.blocking && (
          <div style={{
            position: 'absolute',
            top: '4px',
            left: '4px',
            backgroundColor: 'rgba(59, 130, 246, 0.95)',
            border: '1.5px solid #3b82f6',
            borderRadius: '50%',
            width: '20px',
            height: '20px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: 'white',
            boxShadow: '0 0 8px #3b82f6',
            zIndex: 10
          }} title="Blocking">
            <Shield size={11} />
          </div>
        )}

        {/* Counter chips: one per counter type (+1/+1 green, −1/−1 red,
            time amber, charge purple…). +/− buttons adjust +1/+1 only. */}
        {counterEntries.length > 0 && (
          <div 
            onClick={(e) => e.stopPropagation()} 
            style={{
              position: 'absolute',
              bottom: '6px',
              left: '6px',
              display: 'flex',
              flexDirection: 'column',
              gap: '3px',
              zIndex: 10
            }}
          >
            {counterEntries.map(([type, n]) => {
              const meta = counterTypeMeta(type);
              return (
                <div key={type} style={{
                  backgroundColor: meta.color,
                  border: `1.5px solid ${meta.border}`,
                  boxShadow: `0 0 10px ${meta.color}66`,
                  borderRadius: '6px',
                  padding: '2px 4px',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '3px',
                  color: 'white',
                  fontSize: '0.68rem',
                  fontWeight: 800,
                  fontFamily: 'Outfit'
                }} title={`${n} ${type} counter(s)`}>
                  {type === '+1/+1' ? `+${n}` : `${meta.abbrev} ${n}`}
                  {type === '+1/+1' && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '1px' }}>
                      <button onClick={handleIncrement} style={{ background: 'none', border: 'none', color: 'white', padding: 0, cursor: 'pointer', display: 'flex' }}>
                        <Plus size={8} />
                      </button>
                      <button onClick={handleDecrement} style={{ background: 'none', border: 'none', color: 'white', padding: 0, cursor: 'pointer', display: 'flex' }}>
                        <Minus size={8} />
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Self-Contained Premium Card Actions Bubble Toolbar */}
      {canInteract && showMenu && showActionsMenu && (
        <div
          // 0.7.5 U2 — the menu mounts UNDER an in-flight double-click: click
          // 1 opens it, React's discrete flush renders the buttons before
          // click 2 lands, and for a hand LAND the Discard icon starts 5px
          // right of the card's centerline — so "I played Arcane Sanctum and
          // it went to the graveyard" (and 0.7.1's unreproducible Foreboding
          // Ruins). Reproduced with real CDP double-clicks at a 3ms gap.
          // Swallowing any menu click within 300ms of the menu's own opening
          // leaves the button mounted, so the native dblclick bubbles to the
          // container and the gesture completes as the user INTENDED — the
          // accidental discard becomes the play. The S8 drag-suppression
          // disarm is the precedent for time-bounded click swallowing.
          onClickCapture={(e) => {
            // 0.7.5 review — swallow ONCE per opening: a double-click has
            // exactly one trailing click, and eating every click for the
            // whole window made a deliberate fast press dead twice over.
            if (menuOpenedAtRef.current !== 0 &&
                performance.now() - menuOpenedAtRef.current < 250) {
              menuOpenedAtRef.current = 0;
              e.stopPropagation();
            }
          }}
          style={{
          position: 'absolute',
          bottom: '8px', // Positioned inside the card boundary to prevent container overflow clipping
          left: '50%',
          transform: 'translateX(-50%)',
          backgroundColor: 'rgba(10, 6, 18, 0.96)',
          backdropFilter: 'blur(8px)',
          border: '1.5px solid rgba(139, 92, 246, 0.6)',
          borderRadius: '20px',
          padding: '4px 8px',
          display: 'flex',
          gap: '10px',
          ...(backLand?{width:'170px',flexWrap:'wrap',justifyContent:'center'}:{}),
          zIndex: 90,
          boxShadow: '0 4px 15px rgba(0, 0, 0, 0.65)'
        }}>
          {zone === 'hand' ? (
            <>
              {/* Play / Cast Button */}
              {(!landPlayOnly || /\bland\b/i.test(typeLine)) && <button
                onClick={(e) => handleAction(e, (typeLine || '').toLowerCase().includes('land') ? 'play_land' : 'cast')} 
                title={(typeLine || '').toLowerCase().includes('land') ? "Play Land" : "Cast Spell"}
                id={`btn-cast-${instanceId}`}
                style={{
                  background: 'none',
                  border: 'none',
                  color: '#34d399',
                  padding: '2px',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center'
                }}
              >
                <Play size={14} />
              </button>}

              {backLand && (
                <button onClick={e=>handleAction(e,'play_land_back')}
                  id={`btn-play-back-${instanceId}`} title={`Play ${backLand.name}`} aria-label={`Play ${backLand.name}`}
                  style={{background:'none',border:'none',color:'var(--text-main)',padding:'2px 4px',cursor:'pointer',fontSize:'0.7rem',whiteSpace:'normal',flexBasis:'100%',order:-1}}>
                  Play {backLand.name}
                </button>
              )}
              {/* Flip Button (Double-sided preview in hand) */}
              {(backImageUrl || backRulesText) && (
                <button 
                  onClick={handleFlip} 
                  title="Preview Back Face"
                  id={`btn-flip-${instanceId}`}
                  style={{
                    background: 'none',
                    border: 'none',
                    color: '#38bdf8',
                    padding: '2px',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center'
                  }}
                >
                  <RefreshCw size={14} />
                </button>
              )}

              {/* 0.7.19 — Cycle / typecycle. The card's own printed cost is on
                  the tooltip (describeCost reads the compiled atoms), so the
                  player is never asked to pay a number this button invented. */}
              {onCycle && handAbilities.length > 0 && (
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    setShowMenu(false);
                    onCycle(card);
                  }}
                  title={`${handAbilities[0].keyword === 'transmute' ? 'Transmute' : handAbilities[0].keyword === 'landcycling' ? 'Landcycle' : handAbilities[0].keyword === 'channel' ? 'Channel' : handAbilities[0].keyword === 'ninjutsu' ? 'Ninjutsu' : handAbilities[0].kind === 'mana' ? 'Exile for mana' : handAbilities[0].keyword === 'cycling' ? 'Cycle' : 'Activate from hand'} — ${describeCost(handAbilities[0]) || 'no cost'}`}
                  id={`btn-cycle-${instanceId}`}
                  style={{
                    background: 'none',
                    border: 'none',
                    color: '#c084fc',
                    padding: '2px',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center'
                  }}
                >
                  <Recycle size={14} />
                </button>
              )}

              {/* Discard Button */}
              {onSuspend&&suspendCost(card)&&(
                <button id={`btn-suspend-${instanceId}`} title={`Suspend ${suspendCost(card).count} — ${suspendCost(card).manaCost}`}
                  onClick={e=>{e.stopPropagation();setShowMenu(false);onSuspend(card);}}
                  style={{background:'none',border:'none',color:'#fbbf24',padding:'2px',cursor:'pointer',display:'flex',alignItems:'center'}}>
                  <Hourglass size={14}/>
                </button>
              )}
              {onMoveToZone && (
                <button 
                  onClick={(e) => {
                    e.stopPropagation();
                    setShowMenu(false);
                    onMoveToZone(instanceId, 'hand', 'graveyard');
                  }} 
                  title="Discard Card"
                  id={`btn-discard-${instanceId}`}
                  style={{
                    background: 'none',
                    border: 'none',
                    color: '#fb7185',
                    padding: '2px',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center'
                  }}
                >
                  <Trash2 size={14} />
                </button>
              )}
            </>
          ) : (
            <>
              {/* Tap Button */}
              <button 
                onClick={handleTap} 
                title={tapped ? "Untap Card" : "Tap Card"}
                id={`btn-tap-${instanceId}`}
                style={{
                  background: 'none',
                  border: 'none',
                  color: '#a78bfa',
                  padding: '2px',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center'
                }}
              >
                <RotateCw size={14} />
              </button>

              {/* Combat Attack Option (Creatures only) */}
              {(typeLine || '').toLowerCase().includes('creature') && (
                <button 
                  onClick={(e) => handleAction(e, 'attack')} 
                  title={card?.attacking ? "Attacking (declared)" : card?.proposedAttack ? "Unmark attack" : "Mark to attack"}
                  id={`btn-attack-${instanceId}`}
                  style={{
                    background: 'none',
                    border: 'none',
                    color: card?.attacking ? '#ef4444' : card?.proposedAttack ? '#fbbf24' : '#f43f5e',
                    padding: '2px',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center'
                  }}
                >
                  <Swords size={14} />
                </button>
              )}

              {/* Combat Block Option (Creatures only) */}
              {(typeLine || '').toLowerCase().includes('creature') && (
                <button 
                  onClick={(e) => handleAction(e, 'block')} 
                  title={card?.blocking ? "Cancel Block" : "Declare Block"}
                  id={`btn-block-${instanceId}`}
                  style={{
                    background: 'none',
                    border: 'none',
                    color: card?.blocking ? '#3b82f6' : '#60a5fa',
                    padding: '2px',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center'
                  }}
                >
                  <Shield size={14} />
                </button>
              )}
              
              {/* Flip Button (Double-sided cards only) */}
              {(backImageUrl || backRulesText) && (
                <button 
                  onClick={handleFlip} 
                  title="Flip Card"
                  id={`btn-flip-${instanceId}`}
                  style={{
                    background: 'none',
                    border: 'none',
                    color: '#38bdf8',
                    padding: '2px',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center'
                  }}
                >
                  <RefreshCw size={14} />
                </button>
              )}

              {/* Activate Ability Button */}
              {hasActivatedAbility && onActivateAbility && (
                <button 
                  onClick={(e) => {
                    e.stopPropagation();
                    setShowMenu(false);
                    onActivateAbility(card);
                  }} 
                  title="Activate Ability"
                  id={`btn-activate-${instanceId}`}
                  style={{
                    background: 'none',
                    border: 'none',
                    color: '#a78bfa',
                    padding: '2px',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center'
                  }}
                >
                  <Play size={14} style={{ fill: 'currentColor' }} />
                </button>
              )}

              {/* Add Counter Button */}
              <button 
                onClick={handleIncrement} 
                title="Add +1/+1 Counter"
                id={`btn-counter-${instanceId}`}
                style={{
                  background: 'none',
                  border: 'none',
                  color: '#34d399',
                  padding: '2px',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center'
                }}
              >
                <Plus size={14} />
              </button>

              {/* Return to Hand Button */}
              {onMoveToZone && (
                <button 
                  onClick={(e) => {
                    e.stopPropagation();
                    setShowMenu(false);
                    onMoveToZone(instanceId, 'battlefield', 'hand');
                  }} 
                  title="Return to Hand"
                  id={`btn-bounce-${instanceId}`}
                  style={{
                    background: 'none',
                    border: 'none',
                    color: 'var(--text-soft)',
                    padding: '2px',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center'
                  }}
                >
                  <CornerUpLeft size={14} />
                </button>
              )}

              {/* Exile Button */}
              {onMoveToZone && (
                <button 
                  onClick={(e) => {
                    e.stopPropagation();
                    setShowMenu(false);
                    onMoveToZone(instanceId, 'battlefield', 'exile');
                  }} 
                  title="Exile Card"
                  id={`btn-exile-${instanceId}`}
                  style={{
                    background: 'none',
                    border: 'none',
                    color: '#fbbf24',
                    padding: '2px',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center'
                  }}
                >
                  <Shield size={14} />
                </button>
              )}

              {/* Graveyard Button (Destroy) */}
              {onMoveToZone && (
                <button 
                  onClick={(e) => {
                    e.stopPropagation();
                    setShowMenu(false);
                    onMoveToZone(instanceId, 'battlefield', 'graveyard');
                  }} 
                  title="Destroy Card"
                  id={`btn-destroy-${instanceId}`}
                  style={{
                    background: 'none',
                    border: 'none',
                    color: '#f43f5e',
                    padding: '2px',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center'
                  }}
                >
                  <Trash2 size={14} />
                </button>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}
