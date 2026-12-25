import {effectiveTypeLine} from '../engine/replacements';
import { useEffect, useRef, useState } from 'react';
import { normalizeCounters, getStats, grantedKeywordsNow } from '../services/rules';
import {activeAttackGrants, attackGrantAbility} from '../engine/grantedTriggers';
import { clearHoverIf, createHoverGuard, hoverMoved } from './hoverGuard';
import { nowCalled } from './hoverPreview';

/**
 * The hovered card, large, following the cursor. 0.4.4 A6.
 *
 * Reported live: "the hover over a card to examine might be better as a popup
 * near the cursor rather than locked to that spot. That way when viewing other
 * zones such as graveyard, or when tutoring, etc the user can still see the
 * larger card, which is more readable esp on hi res displays."
 *
 * That is the whole argument. Locked to a sidebar slot, the readable copy of a
 * card was unreachable exactly when it was most needed — browsing a graveyard,
 * picking from a tutor, reading a modal's options — because a full-screen
 * picker covers the sidebar. So this renders ABOVE those pickers (its layer
 * sits over every overlay a card can be hovered inside) and moves with the
 * pointer.
 *
 * Its own hooks live here rather than in Tabletop: a mousemove listener that
 * re-rendered the whole table on every pixel would be a real cost, and
 * architecture rule 3 keeps that component's hook list alone.
 *
 * 0.51.0 — the stuck preview. The hover is set on mouseenter and cleared on
 * mouseleave, and a card that unmounts under a still pointer (cast from hand,
 * a picker closing on its answer, a stack item resolving) never gets its
 * leave. So the preview checks for itself, through hoverGuard.js: on every
 * pointer move (is the pointer still inside a source tagged with this card's
 * key?), after every commit (is any source for it still mounted?), and when
 * the window loses focus or the pointer leaves it. Each check clears only if
 * the hover is still this card's, so it can never wipe a newer hover. DOM
 * ancestry only — no `elementFromPoint`, which can catch a hand card's lift
 * half-way and clear a card that is still under the pointer.
 */
const CARD_W = 300;   // a Scryfall "normal" is 488×680; this is a readable half
const CARD_H = 418;
const GAP = 18;
// The preview's layer: above every overlay a card can be hovered inside — the
// zone browser and the search modal (2000), the mulligan panel (4000) and the
// resolution portal (5000) — and below only the Judge modal (9999), which
// shows no cards. Bug report #1 on the tracker: at 3000 the preview rendered
// UNDER the mulligan panel, whose backdrop blur "frosted" the hovered card.
// The ordering is pinned by card-preview-layer-source.test.js.
const Z_INDEX = 6000;

export default function CardPreview({ card, statics, sourceKey = '', zone = null, setHovered = null }) {
  const [pos, setPos] = useState(null);

  // Tracked unconditionally rather than only while a card is hovered. Two
  // reasons: clearing the position inside the effect is a conditional setState
  // that cascades renders, and a stale position makes the preview flash at the
  // PREVIOUS cursor location for one frame when a new hover starts. This
  // component re-renders on move; the table does not.
  useEffect(() => {
    const onMove = (e) => setPos({ x: e.clientX, y: e.clientY });
    window.addEventListener('mousemove', onMove);
    return () => window.removeEventListener('mousemove', onMove);
  }, []);

  // 0.51.0 — the guard (see the header). Capture phase, so nothing can
  // stopPropagation a move away from it.
  useEffect(() => {
    if (!sourceKey || !setHovered) return undefined;
    const guard = createHoverGuard({ key: sourceKey, setHovered, doc: document });
    const onMove = (e) => guard.pointerAt(e.target);
    const onGone = () => guard.release();
    const root = document.documentElement;
    window.addEventListener('mousemove', onMove, true);
    window.addEventListener('blur', onGone);
    root.addEventListener('mouseleave', onGone);
    return () => {
      window.removeEventListener('mousemove', onMove, true);
      window.removeEventListener('blur', onGone);
      root.removeEventListener('mouseleave', onGone);
    };
  }, [sourceKey, setHovered]);
  // After EVERY render (no deps): this re-renders with every Tabletop render
  // and every pointer move, so it runs after any commit that could have taken
  // the hovered card's element away.
  useEffect(() => {
    if (sourceKey && setHovered) createHoverGuard({ key: sourceKey, setHovered, doc: document }).afterCommit();
  });

  // And when the card has left the zone it was hovered in: it died, say, and is
  // drawn on top of its graveyard now, far from the pointer.
  const beganRef = useRef(null);
  useEffect(() => {
    const { began, left } = hoverMoved(beganRef.current, sourceKey, zone);
    beganRef.current = began;
    if (left && sourceKey && setHovered) setHovered(clearHoverIf(sourceKey));
  }, [sourceKey, zone, setHovered]);

  if (!card || !pos) return null;

  const hasImage = !!card.imageUrl;
  const w = CARD_W;
  const h = hasImage ? CARD_H : 260;

  // Flip to whichever side of the cursor has room, and never run off the top
  // or bottom. Without this the preview is unreadable in exactly the corner of
  // the screen the hand strip lives in.
  const spaceRight = window.innerWidth - pos.x;
  const left = spaceRight > w + GAP * 2 ? pos.x + GAP : Math.max(GAP, pos.x - w - GAP);
  const top = Math.min(Math.max(GAP, pos.y - h / 2), Math.max(GAP, window.innerHeight - h - GAP));

  const counters = normalizeCounters(card);
  const stats = getStats(card, statics?.get?.(card.instanceId));
  const buffed = /\bcreature\b/i.test(effectiveTypeLine(card, statics)) &&
    (stats.power !== Number(card.power) || stats.toughness !== Number(card.toughness));

  return (
    <div
      aria-hidden="true"
      // 0.51.0 — handles for drivers and tests: what is shown, and the key
      // of the hover source it belongs to.
      data-cm-card-preview={card.name || ''}
      data-cm-preview-key={sourceKey}
      style={{
        position: 'fixed', left, top, width: w, zIndex: Z_INDEX,
        // Counters and notes under the picture make it taller than `h`: moved
        // up by what would run off the bottom, but never off the top.
        transform: `translateY(max(${GAP - top}px, min(0px, calc(${window.innerHeight - GAP - top}px - 100%))))`,
        pointerEvents: 'none',            // never eat a click meant for the board
        display: 'flex', flexDirection: 'column', gap: '6px'
      }}
    >
      {hasImage ? (
        <img
          src={card.activeFaceFlipped && card.backImageUrl ? card.backImageUrl : card.imageUrl}
          alt={card.name}
          style={{
            width: '100%', height: h, objectFit: 'contain', borderRadius: '14px',
            filter: 'drop-shadow(0 14px 34px rgba(0,0,0,0.85))'
          }}
        />
      ) : (
        <div style={{
          height: h, borderRadius: '14px', padding: '16px', overflow: 'hidden',
          background: 'radial-gradient(circle, #1a1526 0%, #110e16 100%)',
          border: '1px solid rgba(255,255,255,0.09)',
          boxShadow: '0 14px 34px rgba(0,0,0,0.85)',
          display: 'flex', flexDirection: 'column',
          fontFamily: 'Outfit, Inter, sans-serif'
        }}>
          <div style={{ fontSize: '1rem', fontWeight: 800, color: 'white', marginBottom: '6px' }}>
            {card.name} <span style={{ color: '#a78bfa', fontSize: '0.8rem' }}>{card.manaCost}</span>
          </div>
          <div style={{ fontSize: '0.72rem', color: 'var(--text-secondary)', fontStyle: 'italic', marginBottom: '10px' }}>
            {card.typeLine}
          </div>
          <p style={{ flex: 1, overflow: 'hidden', fontSize: '0.8rem', color: 'var(--text-soft)', lineHeight: 1.5, whiteSpace: 'pre-wrap', margin: 0 }}>
            {card.activeFaceFlipped && card.backRulesText ? card.backRulesText : card.rulesText}
          </p>
        </div>
      )}

      {/* EDHREC cluster 209 — the controller's look at a face-down permanent. */}
      {card.faceDownPeek && (
        <div data-face-down-peek="1" style={{ background: '#2a1a0e', border: '1px solid #d6a45a', borderRadius: 8, padding: '8px 12px',
          color: '#fde7c2', fontSize: '.85rem', lineHeight: 1.4 }}>
          Face down: a 2/2 creature with no abilities until it is turned face up. Only you can see this card.
        </div>
      )}
      {card.chosenCardName && (
        <div style={{ background: '#20102f', border: '1px solid #8c60ac', borderRadius: 8, padding: '8px 12px',
          color: '#e9d5ff', fontSize: '.85rem', lineHeight: 1.4 }}>
          Named: <strong>{card.chosenCardName}</strong>
        </div>
      )}

      {activeAttackGrants(card, statics).map((grant, index) => (
        <div key={index} style={{background:'#20102f',border:'1px solid #8c60ac',borderRadius:8,padding:'8px 12px',color:'#e9d5ff',fontSize:'.85rem',lineHeight:1.4}}>
          Until end of turn: {attackGrantAbility(grant, index).raw}
        </div>
      ))}

      {(card.sacrificeArchive||card.castPermission?.sharedSource)&&(
        <div style={{background:'#20102f',border:'1px solid #8c60ac',borderRadius:8,padding:'8px 12px',color:'#e9d5ff',fontSize:'.85rem'}}>
          Exiled with: {card.sacrificeArchive?.sourceName||card.castPermission.sourceName}
        </div>
      )}
      {card.permanentAddedTypes?.length>0&&(
        <div style={{background:'#20102f',border:'1px solid #8c60ac',borderRadius:8,padding:'8px 12px',color:'#e9d5ff',fontSize:'.85rem'}}>
          Granted creature types: {card.permanentAddedTypes.join(', ')}
        </div>
      )}
      {statics?.get?.(card.instanceId)?.ringBearerLevel>=1&&(
        <div data-ring-preview="1" style={{background:'#2a1d05',border:'1px solid #fcd34d',borderRadius:8,padding:'8px 12px',color:'#fde68a',fontSize:'.85rem'}}>
          Ring-bearer — it has the abilities of its controller's Ring (see the Ring on the scoreboard).
        </div>
      )}
      {/* EDHREC cluster 148 (review) — what a static gives it now: Serra
          Ascendant's flying at 30 life, Dragon's Rage Channeler's attack. */}
      {grantedKeywordsNow(card, statics).length>0&&(
        <div data-granted-keywords="1" style={{background:'#20102f',border:'1px solid #8c60ac',borderRadius:8,padding:'8px 12px',color:'#e9d5ff',fontSize:'.85rem'}}>
          Has now: {grantedKeywordsNow(card, statics).join(', ')}
        </div>
      )}
      {/* EDHREC cluster 348 — a permanent that has lost all its abilities
          (Turn to Frog, Sudden Spoiling, a transform Aura): the printed text
          above no longer applies, and its type may have changed. */}
      {statics?.get?.(card.instanceId)?.losesAbilities&&(
        <div data-abilities-lost="1" style={{background:'#2f1d10',border:'1px solid #ac8060',borderRadius:8,padding:'8px 12px',color:'#ffe3c5',fontSize:'.85rem'}}>
          Has lost all its abilities{(card.tempCharacteristics||[]).some(e=>e?.loseAbilities&&!Number.isFinite(e.expiresAtTurn)) ? ' until end of turn'
            : (card.tempCharacteristics||[]).some(e=>e?.loseAbilities) ? ' until a player’s next turn' : ''} — now {nowCalled(card, statics)}{effectiveTypeLine(card, statics)}.
        </div>
      )}
      {statics?.get?.(card.instanceId)?.mustAttack&&(
        <div data-must-attack="1" style={{background:'#2f1d10',border:'1px solid #ac8060',borderRadius:8,padding:'8px 12px',color:'#ffe3c5',fontSize:'.85rem'}}>
          Attacks each combat if able.
        </div>
      )}
      {card.mustBlockThisTurn>0&&(
        <div style={{background:'#2f1d10',border:'1px solid #ac8060',borderRadius:8,padding:'8px 12px',color:'#ffe3c5',fontSize:'.85rem'}}>
          Must block this turn if able.
        </div>
      )}
      {/* The facts the image cannot show: counters and the CURRENT stats, which
          are the whole reason to look twice at a creature mid-combat. */}
      {(buffed || (card.power !== null && card.power !== undefined)) && (
        <div style={{
          display: 'flex', gap: '6px', alignItems: 'center', justifyContent: 'center',
          fontFamily: 'Outfit, Inter, sans-serif'
        }}>
          {card.power !== null && card.power !== undefined && (
            <span style={{
              fontSize: '0.68rem', fontWeight: 800, color: '#06b6d4',
              backgroundColor: 'rgba(6, 182, 212, 0.14)', border: '1px solid rgba(6, 182, 212, 0.3)',
              padding: '2px 8px', borderRadius: '6px', backdropFilter: 'blur(4px)'
            }}>
              {card.power}/{card.toughness}
            </span>
          )}
          {buffed && (
            <span style={{
              fontSize: '0.68rem', fontWeight: 800, color: '#34d399',
              backgroundColor: 'rgba(52, 211, 153, 0.14)', border: '1px solid rgba(52, 211, 153, 0.3)',
              padding: '2px 8px', borderRadius: '6px', backdropFilter: 'blur(4px)'
            }}>
              now {stats.power}/{stats.toughness}
            </span>
          )}
          {Object.entries(counters).map(([type, n]) => (
            <span key={type} style={{
              fontSize: '0.62rem', fontWeight: 800, color: '#fbbf24',
              backgroundColor: 'rgba(251, 191, 36, 0.14)', border: '1px solid rgba(251, 191, 36, 0.3)',
              padding: '2px 7px', borderRadius: '6px', backdropFilter: 'blur(4px)'
            }}>
              {n} {type}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
