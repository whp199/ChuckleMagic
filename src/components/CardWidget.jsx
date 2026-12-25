import { useState, useRef, useEffect, useCallback } from 'react';
import { RotateCw, Plus, Minus, Shield, Swords } from 'lucide-react';
import { normalizeCounters, counterTypeMeta, counterChipLabel } from '../services/rules';
import { isPlaneswalker, loyaltyOf } from '../engine/planeswalkers';
import { isBattle, defenseOf, protectorOf } from '../engine/battles';
import { labelFor } from '../engine/seats';
import {classLevelOf,isClass} from '../engine/classLevels';
import {modalLandFaces} from '../engine/modalFaces';
import CardActionMenu from './CardActionMenu';
import { cardMenuModel } from './cardMenuModel';
import { isRingBearer } from '../engine/theRing';
import { lockedDoors, doorFace } from '../engine/rooms';
import { cardsUnder } from '../engine/mutate';
import KeywordBadges from './KeywordBadges.jsx';
import { useHoverPreview } from './hoverPreview';
import { hoverSourceProps } from './hoverGuard';

// 0.28.0 — the one open card menu: opening another closes this one.
let closeOpenMenu = null;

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
  onActivateAbility, // callback: (card, pick) — pick is { index, id } of the ability
  onCycle, // callback: (card, pick) — hand-activated abilities (cycling, typecycling)
  onSuspend,
  onTurnFaceUp,
  onUnlockDoor, // EDHREC cluster 281 — callback: (card, door) for a Room's locked door
  onTriggerByHand, // callback: (card, abilityId) for a trigger the engine cannot tell the moment of
  onForetell,
  onPlot,
  landPlayOnly = false,
  canPlayLand = true,
  zone = 'battlefield',
  // 0.28.0 — the card menu's context: the seat whose card this is, the live
  // table (`menuContext()` → { state, sandbox, armedBlockerId, nameOf }),
  // the permission zone a hand-fan ghost comes from, and sandbox mode (the
  // counter chip's +/− are manual tools, like the menu's).
  seat = 'player',
  menuContext = null,
  ghostZone = null,
  sandbox = false,
  // 0.51.0 — the live keyword/status/P-T view of a battlefield creature
  // (keywordBadges.js), from SeatLane; absent everywhere else (the hand, the
  // stack, modals, a revealed hand, the attachment fan), which draws nothing new.
  live = null
}) {
  const { name = 'Unknown Card', imageUrl = '', backImageUrl = '', rulesText = '', backRulesText = '', typeLine = 'Unknown', manaCost = '', power = null, toughness = null, tapped = false, instanceId } = card || {};
  const counterMap = normalizeCounters(card);
  const counterEntries = Object.entries(counterMap);
  
  const backLand=zone==='hand'&&canPlayLand?modalLandFaces(card).find(face=>face.index===1):null;
  const [flipped, setFlipped] = useState(false);
  // 0.28.0 — is the card menu open? Its model (cardMenuModel.js) is built
  // from the live table on every render while it is, so what it offers
  // follows the card (it tapped, it was marked to attack); every item's
  // handler re-checks against the live state anyway.
  const [menuOpen, setMenuOpen] = useState(false);
  // 0.7.5 U2 — when the menu OPENED, so its buttons can refuse the second
  // click of the very gesture that opened it (see the menu's onClickCapture).
  const menuOpenedAtRef = useRef(0);
  const containerRef = useRef(null);
  // 0.51.0 — the hover zoom works wherever the card is drawn: no `onHover`
  // (undefined) means the table's own setter, from HoverPreviewContext, so a
  // dialog that renders a CardWidget gets the preview without threading a
  // prop (the cleanup discard had none). An explicit null or false opts out.
  const hoverFromContext = useHoverPreview();
  const hover = onHover === undefined ? hoverFromContext : (onHover || null);

  // 0.51.0 (fix pass) — a bottom-right label's offset on a TAPPED creature
  // with a live P/T chip: the chip stands up the card's right edge there
  // (up to ~44 card px, times the lane's chip factor), so the label sits
  // above it. Untapped, the offset is the label's own.
  const liftOverPt = (bottom) => (tapped && zone === 'battlefield' && live?.pt
    ? `calc(${bottom - 18}px + 44px * var(--cm-chip-k, 1))`
    : bottom);

  const activeImage = flipped && backImageUrl ? backImageUrl : imageUrl;
  // 0.7.12 — `rulesText` is the FRONT face only now (services/scryfall.js), so
  // the text frame follows the flip the way the art already does. Without this
  // the other face would be unreadable in the app for a card with no image.
  const activeRules = flipped && backRulesText ? backRulesText : rulesText;

  const handleIncrement = (e) => {
    e.stopPropagation();
    if (onAddCounter) onAddCounter(instanceId);
  };

  const handleDecrement = (e) => {
    e.stopPropagation();
    if (onRemoveCounter) onRemoveCounter(instanceId);
  };

  // What the menu may offer: an action whose handler this widget was not
  // given (a ghost card cannot be discarded, another seat's permanent has no
  // activation handler) is dropped rather than drawn dead.
  const handlerFor = {
    cast: onClick, cast_face: onClick, cast_face_down: onClick, turn_face_up: onTurnFaceUp, unlock_door: onUnlockDoor, trigger_by_hand: onTriggerByHand, play_land: onClick, play_land_back: onClick, attack: onClick, block: onClick,
    hand_ability: onCycle, suspend: onSuspend, foretell: onForetell, plot: onPlot, flip: true, tap: onTapToggle,
    activate: onActivateAbility, counter_add: onAddCounter, counter_remove: onRemoveCounter,
    move: onMoveToZone, discard: onMoveToZone
  };
  const buildMenu = () => {
    const ctx = menuContext ? menuContext() : null;
    const model = cardMenuModel(ctx?.state || null, {
      card, zone, seat, sandbox: !!ctx?.sandbox, byHand: !!ctx?.byHand, ghostZone, landPlayOnly, canPlayLand,
      armedBlockerId: ctx?.armedBlockerId || null, flipped, nameOf: ctx?.nameOf
    });
    const sections = model.sections
      .map(section => ({ ...section, items: section.items.filter(item => !!handlerFor[item.action.type]) }))
      .filter(section => section.items.length > 0);
    return { ...model, sections };
  };

  // Stable for the widget's life (the first render's function), so the
  // module's one-open-menu slot can hold it and compare against it.
  const closeMenu = useCallback(function closeThisMenu() {
    setMenuOpen(false);
    if (closeOpenMenu === closeThisMenu) closeOpenMenu = null;
  }, []);
  const openMenu = () => {
    if (!buildMenu().sections.length) return;
    if (closeOpenMenu && closeOpenMenu !== closeMenu) closeOpenMenu();
    closeOpenMenu = closeMenu;
    menuOpenedAtRef.current = performance.now();   // 0.7.5 U2
    setMenuOpen(true);
  };
  useEffect(() => () => { if (closeOpenMenu === closeMenu) closeOpenMenu = null; }, [closeMenu]);
  const menu = menuOpen && canInteract && showActionsMenu ? buildMenu() : null;
  const menuShown = !!menu && menu.sections.length > 0;

  const runItem = (item) => {
    const a = item.action;
    if (a.type !== 'flip') closeMenu();
    switch (a.type) {
      case 'cast': case 'play_land': case 'play_land_back': case 'attack': case 'block':
        onClick?.(card, a.type); break;
      // EDHREC cluster 129 — one face of a card with a face to choose.
      case 'cast_face': onClick?.(card, a.type, a); break;
      // EDHREC cluster 209 — morph, megamorph, disguise.
      case 'cast_face_down': onClick?.(card, a.type, a); break;
      case 'turn_face_up': onTurnFaceUp?.(card, a.kind); break;
      // EDHREC cluster 281 — a Room's locked door.
      case 'unlock_door': onUnlockDoor?.(card, a.door); break;
      case 'trigger_by_hand': onTriggerByHand?.(card, a.id); break;
      case 'hand_ability': onCycle?.(card, { index: a.index, id: a.id }); break;
      case 'suspend': onSuspend?.(card); break;
      case 'foretell': onForetell?.(card); break;
      case 'plot': onPlot?.(card); break;
      case 'flip': setFlipped(f => !f); break;
      case 'tap': onTapToggle?.(instanceId); break;
      case 'activate': onActivateAbility?.(card, { index: a.index, id: a.id }); break;
      case 'counter_add': onAddCounter?.(instanceId); break;
      case 'counter_remove': onRemoveCounter?.(instanceId); break;
      case 'move': onMoveToZone?.(instanceId, 'battlefield', a.to); break;
      case 'discard': onMoveToZone?.(instanceId, 'hand', 'graveyard'); break;
      default: break;
    }
  };

  // Determine what type of card it is to color-code fallback cards
  const getCardBg = () => {
    // EDHREC cluster 209 — a face-down object reads as a card back.
    if (card?.faceDown && card?.faceDownFront) return 'repeating-linear-gradient(45deg, #3b2616 0 8px, #2a1a0e 8px 16px)';
    const type = (typeLine || '').toLowerCase();
    if (type.includes('land')) return 'linear-gradient(135deg, #2e2824 0%, #171311 100%)';
    if (type.includes('creature')) return 'linear-gradient(135deg, #1e293b 0%, #0f172a 100%)';
    if (type.includes('instant') || type.includes('sorcery')) return 'linear-gradient(135deg, #311c1c 0%, #160a0a 100%)';
    return 'linear-gradient(135deg, #1e1b4b 0%, #0c0a1c 100%)';
  };

  return (
    <div 
      className="mtg-card-container" 
      // 0.51.0 — the hover source's tag (hoverGuard.js): the preview clears
      // itself once no tagged element for this card is under the pointer.
      {...(hover ? hoverSourceProps(card) : null)}
      // 0.7.6 V0 — nothing inside a card may start a NATIVE drag; the S8
      // pointer drag owns the gesture. draggable={false} on the art covers
      // the common case, this covers anything else the frame ever holds.
      onDragStart={(e) => e.preventDefault()}
      style={{ width: '130px', height: '182px', position: 'relative' }}
      onMouseEnter={() => hover && hover({ ...card, activeFaceFlipped: flipped })}
      onMouseLeave={() => hover && hover(null)}
      ref={containerRef}
      onClick={() => {
        if (!canInteract || !showActionsMenu) return;
        if (menuShown) closeMenu(); else openMenu();
      }}
      onDoubleClick={(e) => {
        e.stopPropagation();
        if (canInteract) {
          closeMenu();
          if (zone === 'hand') {
            if (onClick) onClick(card, landPlayOnly && backLand ? 'play_land_back' : (typeLine || '').toLowerCase().includes('land') ? 'play_land' : 'cast');
          } else if (zone === 'battlefield') {
            // 0.28.0 — the menu's own tap: a mana source's (or its untap,
            // taking back what it floated), anything in sandbox mode.
            // 0.51.0 — in your declaration or your blocks window, the
            // creature's Attack / Block instead (cardMenuModel's `primary`).
            const model = menuContext ? buildMenu() : null;
            const primary = model?.sections.flatMap(section => section.items).find(item => item.key === model.primary);
            if (primary) runItem(primary);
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
            /* EDHREC cluster 546 — a flipped flip card is turned upside down (CR 710.3). */
            style={{ width: '100%', height: '100%', objectFit: 'fill', ...(zone === 'battlefield' && card.flipped ? { transform: 'rotate(180deg)' } : {}) }}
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
            {/* 0.51.0 — the live P/T chip replaces the printed box on a battlefield creature. */}
            {power !== null && toughness !== null && !(zone === 'battlefield' && live?.pt) && (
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
        {/* EDHREC cluster 136 — a transformed permanent says so, and names its
            front. Middle right: the corners carry the tapped, combat, counter
            and loyalty badges, and a Saga back face always has a counter. */}
        {zone==='battlefield'&&card.transformFaceIndex===1&&(
          <div data-transformed="true" title={`Transformed — front: ${card.transformFront?.name || 'its front face'}`}
            style={{position:'absolute',right:4,top:'50%',transform:'translateY(-50%)',padding:'1px 5px',borderRadius:6,
              background:'rgba(15,40,70,.95)',border:'1px solid #7dd3fc',color:'#bae6fd',fontSize:9,fontWeight:800,zIndex:11}}>
            ⇄
          </div>
        )}
        {/* EDHREC cluster 546 — a flipped permanent says so, and names its
            unflipped half (CR 710.3). The transformed badge's place: a card is
            never both. */}
        {zone==='battlefield'&&card.flipped&&(
          <div data-flipped="true" title={`Flipped — it was ${String(card.flipFront?.name || 'its other half').split(' // ')[0]}. It never flips back.`}
            style={{position:'absolute',right:4,top:'50%',transform:'translateY(-50%)',padding:'1px 5px',borderRadius:6,
              background:'rgba(15,40,70,.95)',border:'1px solid #7dd3fc',color:'#bae6fd',fontSize:9,fontWeight:800,zIndex:11}}>
            ⇅
          </div>
        )}
        {/* EDHREC cluster 209 — a face-down permanent or spell. Its controller
            may look at it (CR 708.5); every other seat sees a nameless 2/2. */}
        {(zone==='battlefield'||zone==='stack')&&card.faceDown&&card.faceDownFront&&(
          <div data-face-down={seat==='player'?card.faceDownFront.name:'hidden'}
            title={seat==='player'?`Face down — it is "${card.faceDownFront.name}". Only you can see this.`:'Face down — a 2/2 creature with no name, text or mana cost.'}
            style={{position:'absolute',left:4,right:4,top:'38%',padding:'2px 5px',borderRadius:5,textAlign:'center',
              background:'rgba(24,14,6,.94)',border:'1px solid #d6a45a',color:'#fde7c2',fontSize:9,fontWeight:800,
              whiteSpace:'nowrap',overflow:'hidden',textOverflow:'ellipsis',pointerEvents:'none',zIndex:6}}>
            {seat==='player'?`Face down · ${card.faceDownFront.name}`:'Face down'}
          </div>
        )}
        {/* EDHREC cluster 215 — the monstrous designation. */}
        {zone==='battlefield'&&card.monstrous&&(
          <div data-monstrous="1" title="Monstrous: its monstrosity ability does nothing more."
            style={{position:'absolute',left:4,bottom:24,padding:'1px 5px',borderRadius:6,background:'rgba(60,20,10,.95)',
              border:'1px solid #f97316',color:'#fed7aa',fontSize:8,fontWeight:800,letterSpacing:'0.06em',pointerEvents:'none',zIndex:5}}>
            MONSTROUS
          </div>
        )}
        {/* EDHREC cluster 216 — an earthbent land: it returns tapped when it dies or is exiled. */}
        {/* EDHREC cluster 258 — or an awakened one, with no return (engine/awaken.js). */}
        {zone==='battlefield'&&card.earthbentOf&&(
          <div data-earthbent={card.earthbentOf.returns??1} title={(card.earthbentOf.returns??1)>0
            ? 'Earthbent: a 0/0 land creature with haste; when it dies or is exiled, it returns to the battlefield tapped.'
            : card.earthbentOf.animated ? 'Animated: an artifact creature for as long as it stays on the battlefield.'
            : 'Awakened: a 0/0 Elemental land creature with haste.'}
            style={{position:'absolute',left:4,bottom:card.monstrous?40:24,padding:'1px 5px',borderRadius:6,background:'rgba(30,24,8,.95)',
              border:'1px solid #a3a34a',color:'#ecfccb',fontSize:8,fontWeight:800,letterSpacing:'0.06em',pointerEvents:'none',zIndex:5}}>
            {/* EDHREC cluster 543 — or an artifact made a creature for good (Tezzeret's Robot). */}
            {(card.earthbentOf.returns??1)>0?'EARTHBENT':card.earthbentOf.animated?'ANIMATED':'AWAKENED'}
          </div>
        )}
        {/* EDHREC cluster 281 — a Room's locked doors (engine/rooms.js): their abilities do not exist until unlocked. */}
        {zone==='battlefield'&&lockedDoors(card).length>0&&(
          <div data-locked-doors={lockedDoors(card).length} title={`Locked: ${lockedDoors(card).map(d=>doorFace(card,d).name).join(' and ')}. Its controller may unlock a door as a sorcery by paying its mana cost.`}
            style={{position:'absolute',left:4,bottom:24,padding:'1px 5px',borderRadius:6,background:'rgba(24,16,40,.95)',
              border:'1px solid #a78bfa',color:'#ede9fe',fontSize:8,fontWeight:800,letterSpacing:'0.06em',pointerEvents:'none',zIndex:5}}>
            {lockedDoors(card).length>1?'DOORS LOCKED':'DOOR LOCKED'}
          </div>
        )}
        {/* EDHREC cluster 236 — a saddled Mount (cleared at cleanup, engine/temporary.js). */}
        {zone==='battlefield'&&card.saddledTurn!=null&&(
          <div data-saddled={(card.saddledBy||[]).length} title={`Saddled until end of turn${card.saddledBy?.length?` (by ${card.saddledBy.length} creature${card.saddledBy.length===1?'':'s'})`:''}.`}
            style={{position:'absolute',left:4,bottom:(card.monstrous?16:0)+(card.earthbentOf?16:0)+24,padding:'1px 5px',borderRadius:6,background:'rgba(40,24,8,.95)',
              border:'1px solid #d97706',color:'#fde68a',fontSize:8,fontWeight:800,letterSpacing:'0.06em',pointerEvents:'none',zIndex:5}}>
            SADDLED
          </div>
        )}
        {/* EDHREC cluster 380 — a prepared creature (engine/prepare.js): its spell's copy waits in its controller's exile. */}
        {zone==='battlefield'&&card.prepared&&(
          <div data-prepared="1" title={`Prepared: its controller may cast a copy of ${card.cardFaces?.[1]?.name||'its spell'}. Doing so unprepares it.`}
            style={{position:'absolute',left:4,bottom:(card.monstrous?16:0)+(card.earthbentOf?16:0)+(card.saddledTurn!=null?16:0)+24,padding:'1px 5px',borderRadius:6,background:'rgba(12,24,48,.95)',
              border:'1px solid #60a5fa',color:'#dbeafe',fontSize:8,fontWeight:800,letterSpacing:'0.06em',pointerEvents:'none',zIndex:5}}>
            PREPARED
          </div>
        )}
        {/* EDHREC cluster 551 — a merged permanent (engine/mutate.js): its top card,
            and how many cards are under it; hover for their names. */}
        {zone==='battlefield'&&cardsUnder(card).length>0&&(
          <div data-merged={cardsUnder(card).length+1} title={`Mutated${card.mutateCount?` ${card.mutateCount===1?'once':`${card.mutateCount} times`}`:''}: "${card.name}" on top of ${cardsUnder(card).map(c=>`"${c.name}"`).join(', ')}. It has every ability of all ${cardsUnder(card).length+1} cards.`}
            style={{position:'absolute',left:4,bottom:(card.monstrous?16:0)+(card.earthbentOf?16:0)+(card.saddledTurn!=null?16:0)+(card.prepared?16:0)+24,padding:'1px 5px',borderRadius:6,background:'rgba(20,32,12,.95)',
              border:'1px solid #84cc16',color:'#ecfccb',fontSize:8,fontWeight:800,letterSpacing:'0.06em',cursor:'help',zIndex:6}}>
            MUTATED +{cardsUnder(card).length}
          </div>
        )}
        {/* EDHREC cluster 237 — a suspected creature: menace, and it can't block.
            0.51.0 (fix pass) — on a tapped creature the live P/T chip stands up
            the right edge (KeywordBadges.jsx), so this label and PAIRED sit
            above it (`liftOverPt`). */}
        {zone==='battlefield'&&card.suspected&&(
          <div data-suspected="1" title="Suspected: it has menace and can't block."
            style={{position:'absolute',right:4,bottom:liftOverPt(card.pairedWith?40:24),padding:'1px 5px',borderRadius:6,background:'rgba(50,10,20,.95)',
              border:'1px solid #f43f5e',color:'#fecdd3',fontSize:8,fontWeight:800,letterSpacing:'0.06em',pointerEvents:'none',zIndex:5}}>
            SUSPECTED
          </div>
        )}
        {/* EDHREC cluster 223 — a soulbond pair. */}
        {zone==='battlefield'&&card.pairedWith&&(
          <div data-paired={card.pairedWith.id} title="Paired (soulbond): the pair's grants apply to both creatures while you control both."
            style={{position:'absolute',right:4,bottom:liftOverPt(24),padding:'1px 5px',borderRadius:6,background:'rgba(8,30,40,.95)',
              border:'1px solid #22d3ee',color:'#cffafe',fontSize:8,fontWeight:800,letterSpacing:'0.06em',pointerEvents:'none',zIndex:5}}>
            PAIRED
          </div>
        )}
        {/* EDHREC cluster 131 — the seat's Ring-bearer. */}
        {zone==='battlefield'&&isRingBearer(card,seat)&&(
          <div data-ring-bearer={card.ringBearer.controller} title="Ring-bearer: it carries the Ring's abilities for its controller."
            style={{position:'absolute',left:'50%',transform:'translateX(-50%)',top:4,padding:'1px 6px',borderRadius:8,
              background:'rgba(120,80,10,.95)',border:'1px solid #fcd34d',color:'#fde68a',fontSize:9,fontWeight:800,letterSpacing:'0.06em',pointerEvents:'none',zIndex:5}}>
            RING
          </div>
        )}
        {activeImage&&zone==='battlefield'&&card.permanentAddedTypes?.length>0&&(
          <div data-added-types={card.permanentAddedTypes.join(' ')} title={`Granted creature types: ${card.permanentAddedTypes.join(', ')}`}
            style={{position:'absolute',left:4,right:4,top:48,padding:'2px 5px',borderRadius:4,
              background:'rgba(30,16,48,.96)',color:'#e9d5ff',fontSize:9,pointerEvents:'none',zIndex:4}}>
            + {card.permanentAddedTypes.join(', ')}
          </div>
        )}

        {/* EDHREC cluster 544 — a battle names its protector (public
            information, CR 310.8): any other player may attack it, and its
            protector may block for it. Its defense is the counter chip. */}
        {zone === 'battlefield' && isBattle(card) && protectorOf(card) && (() => {
          const protector = menuContext?.()?.nameOf?.(card.protector) || labelFor(card.protector);
          return (
            <div data-battle-protector={card.protector} data-battle-defense={defenseOf(card)}
              title={`Battle — ${defenseOf(card)} defense. Protected by ${protector}: any other player may attack it, and ${protector} may block for it.`}
              style={{ position: 'absolute', left: '50%', transform: 'translateX(-50%)', top: 4, padding: '1px 6px', borderRadius: 8, whiteSpace: 'nowrap',
                background: 'rgba(12,45,72,.95)', border: '1px solid #7dd3fc', color: '#e0f2fe', fontSize: 9, fontWeight: 800, letterSpacing: '0.04em', pointerEvents: 'none', zIndex: 5 }}>
              Protector: {protector}
            </div>
          );
        })()}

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

        {/* 0.51.0 — a MARKED attacker reads at a glance: a dashed red ring
            round the whole card (inside the frame, under the badges), on top
            of the hollow badge below. A declared attacker keeps its solid
            frame and glow (the frame style above) and the filled badge. */}
        {card?.proposedAttack && !card?.attacking && (
          <div data-cm-marked-attack="1" aria-hidden="true" style={{
            position: 'absolute',
            inset: 0,
            borderRadius: '8px',
            border: '3px dashed rgba(248, 113, 113, 0.95)',
            boxShadow: 'inset 0 0 14px rgba(239, 68, 68, 0.55)',
            pointerEvents: 'none',
            zIndex: 9
          }} />
        )}

        {/* Attacking Swords Badge Overlay */}
        {(card?.attacking || card?.proposedAttack) && (
          <div style={{
            position: 'absolute',
            // 0.51.0 — below the name bar, at the art's top-left corner: at
            // top 4px the badge sat on the first letters of the card's name.
            top: '24px',
            left: '6px',
            // 0.7.20 ZC — a MARKED attacker (not yet declared) wears the badge
            // hollow: it has not tapped and nothing has triggered.
            backgroundColor: card?.attacking ? 'rgba(239, 68, 68, 0.95)' : 'rgba(127, 29, 29, 0.7)',
            border: card?.attacking ? '1.5px solid #ef4444' : '1.5px dashed #fca5a5',
            borderRadius: '50%',
            width: '20px',
            height: '20px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: 'white',
            boxShadow: card?.attacking ? '0 0 8px #ef4444' : '0 1px 3px rgba(0, 0, 0, 0.7)',
            zIndex: 10
          }} title={card?.attacking ? 'Attacking' : 'Marked to attack — it taps and attacks when you confirm the attack'}>
            <Swords size={11} />
          </div>
        )}

        {/* Blocking Shield Badge Overlay */}
        {card?.blocking && (
          <div style={{
            position: 'absolute',
            // 0.51.0 — clear of the name, like the attack badge.
            top: '24px',
            left: '6px',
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
                  {counterChipLabel(type, n)}
                  {type === '+1/+1' && sandbox && onAddCounter && (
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

        {/* 0.51.0 — the keyword/status strip and the live P/T chip (KeywordBadges.jsx). */}
        {zone === 'battlefield' && live && <KeywordBadges view={live} tapped={tapped} walker={isPlaneswalker(card)} />}
      </div>

      {/* 0.28.0 — the card menu: labelled, drawn full size beside the card,
          offering what this card can do here and now (CardActionMenu.jsx,
          cardMenuModel.js). */}
      {menuShown && (
        <CardActionMenu
          anchorRef={containerRef}
          model={menu}
          zone={zone}
          onRun={runItem}
          onClose={closeMenu}
          onPointerEnter={() => hover && hover(null)}
          openedAtRef={menuOpenedAtRef}
        />
      )}
    </div>
  );
}
