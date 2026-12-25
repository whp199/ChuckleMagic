import { useEffect, useRef, useState } from 'react';
import { X, Check } from 'lucide-react';
import CardHover from './CardHover';
import DialogCard from './DialogCard';
import ChoiceOverlay from './ChoiceOverlay';
import { craftMaterialsPay } from '../engine/craft';

const VERB = {
  mode: 'Choose mode',
  target: 'Choose target',
  sacrifice: 'Sacrifice',
  discard: 'Discard',
  exile: 'Exile from graveyard',
  tapOther: 'Tap',
  returnToHand: 'Return to hand',
  crew: 'Tap to crew',
  collectEvidence: 'Exile to collect evidence',
  craft: 'Exile to craft'
};

// Pick the cards that pay a cost atom (0.3.0 R2) — "Sacrifice a creature",
// "Discard three cards", "Tap ten untapped Elves you control". One modal per
// atom that needs a choice; Tabletop walks the list in order.
export default function CostChoiceModal({ need, candidates = [], sourceName, onConfirm, onCancel, powerOf: powerOfProp = null, showAbilityText = false, selectableIds = null }) {
  const [picked, setPicked] = useState([]);
  const dialog = useRef(null);
  useEffect(() => {
    const previous = document.activeElement;
    (dialog.current?.querySelector('[role="button"]') || dialog.current?.querySelector('button:not(:disabled)'))?.focus();
    return () => { if (previous?.isConnected) previous.focus(); };
  }, []);
  if (!need) return null;

  // 0.7.0 P7 — THRESHOLD mode. Crew is the first cost whose requirement is
  // "any number of creatures with total power N or greater" rather than a
  // count, and this modal is the wiring, not the polish: without it the
  // coverage report moves and the game does not, which is the 0.5.1 lesson-2
  // failure exactly. `need.metric` is absent on every other cost, so every
  // other cost behaves as it always has.
  // EDHREC cluster 238 — and collect evidence's, by mana value.
  const threshold = need.metric === 'power' || need.metric === 'manaValue' ? need.threshold : null;
  const metricLabel = need.metric === 'manaValue' ? 'mana value' : 'power';
  // 0.7.19 — a VARIABLE need ("Sacrifice X Treasures", "Tap X untapped
  // creatures") has no printed count: the controller sizes X, so the ceiling
  // is everything legal and the floor is need.min. The old `count` for these
  // was the string 'X', whose `picked.length === 'X'` ready check could never
  // be true — a modal with no legal Confirm (the 0.7.4-review warning).
  const required = need.variable || need.count === 'hand' ? candidates.length : need.count;
  // EDHREC cluster 236 — saddle pays with crew's threshold tap.
  const verb = need.atom.saddle ? 'Tap to saddle'
    : need.atom.kind === 'removeCounterFrom' ? `Remove a ${need.atom.counterType ? `${need.atom.counterType} ` : ''}counter: choose`
    : need.atom.kind === 'exile' && need.atom.zone === 'battlefield' ? 'Exile' : VERB[need.atom.kind] || 'Choose';

  // 0.7.20 — the caller supplies the power a creature crews FOR, read through
  // the statics layer (`crewPowerOf`): counters, anthems and Equipment count,
  // exactly as `validateCosts` counts them. The printed field is only the
  // fallback for callers that pass nothing, and none of those are thresholds.
  // Reported live: Scrapyard Recombiner (a printed 0/0 carrying two +1/+1
  // counters) read as 0 here and could never reach Crew 2.
  const powerOf = (c) => {
    const n = Number(need.metric === 'manaValue' ? c?.cmc : powerOfProp ? powerOfProp(c) : c?.power);
    return Number.isFinite(n) ? n : 0;
  };
  const total = candidates
    .filter(c => picked.includes(c.instanceId))
    .reduce((n, c) => n + powerOf(c), 0);
  // EDHREC cluster 529 — a CAP on the picks' total mana value ("any number of
  // target creature cards with total mana value 9 or less", Ancient Brass
  // Dragon): any number may be picked while the total fits, and a click that
  // would pass the cap is refused, as one past a count is.
  // Slaughter the Strong caps the total power instead; the engine sends the
  // power each creature counts for, in the order of the candidates.
  const byPower = Number.isFinite(need.totalPowerMax);
  const cap = byPower ? need.totalPowerMax : Number.isFinite(need.totalManaValueMax) ? need.totalManaValueMax : null;
  const capLabel = byPower ? 'power' : 'mana value';
  const capTotal = (ids) => candidates.reduce((n, c, i) => (ids.includes(c.instanceId) ? n + (Number(byPower ? need.powers?.[i] : c?.cmc) || 0) : n), 0);

  const toggle = (instanceId) => {
    if(selectableIds&&!selectableIds.includes(instanceId))return;
    // EDHREC cluster 276 — one pick per group (a per-opponent target, one per
    // seat): a second pick from a group takes the first one's place.
    const groupOf = id => need.groupBy ? candidates.find(c => c.instanceId === id)?.[need.groupBy] : undefined;
    const group = groupOf(instanceId);
    setPicked(prev => prev.includes(instanceId)
      ? prev.filter(id => id !== instanceId)
      : cap !== null ? (capTotal([...prev, instanceId]) > cap ? prev : [...prev, instanceId])
      : group !== undefined ? [...prev.filter(id => groupOf(id) !== group), instanceId]
      // A threshold has no upper bound — over-crewing is legal, and refusing
      // the click would be a rule this modal invented.
      : (threshold === null && prev.length >= required) ? prev : [...prev, instanceId]);
  };

  // 0.7.19 review — an "up to N" pick (need.min present and below count)
  // accepts any subset from min to N; every exact-count caller sends no min
  // and keeps the strict equality. Without this, Myr Battlesphere's "tap up
  // to 4" offered only 0-or-4 — the intermediate X the rules give the
  // controller was unreachable.
  // EDHREC cluster 545 — craft's materials pay as a whole: each listed
  // material a different object, or two that share a card type (engine/craft.js).
  const craftOk = need.atom.kind !== 'craft' || craftMaterialsPay(need.atom, candidates.filter(c => picked.includes(c.instanceId)));
  const ready = craftOk && (cap !== null ? capTotal(picked) <= cap
    : threshold !== null ? total >= threshold
    : need.exactOrNone ? picked.length === 0 || picked.length === required
    : need.variable
      ? picked.length >= (need.min ?? 1)
      : need.min != null && need.min < required
        ? picked.length >= need.min && picked.length <= required
        : picked.length === required);

  return (
    <ChoiceOverlay ref={dialog} label={need.prompt || `${sourceName} — ${verb}`}
      marks={{ candidates: candidates.filter(c => !c.isPlayerTarget).map(c => c.instanceId), picked }}
      role="dialog" aria-modal="true" aria-label={`${sourceName} — ${verb}`} onKeyDown={event => {
      event.stopPropagation();
      if (event.key === 'Escape' && onCancel) { event.preventDefault(); onCancel(); }
      if (event.key !== 'Tab') return;
      const controls = [...dialog.current.querySelectorAll('[role="button"],button:not(:disabled)')];
      const first = controls[0], last = controls.at(-1);
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
    }} style={{
      position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
      backgroundColor: 'rgba(7, 5, 12, 0.94)', backdropFilter: 'blur(14px)',
      display: 'flex', flexDirection: 'column', zIndex: 2400,
      padding: '24px 32px', color: 'var(--text-heading)', fontFamily: 'Outfit, Inter, sans-serif'
    }}>
      <div style={{
        display: 'flex', justifyContent: 'space-between', alignItems: 'center',
        paddingBottom: '14px', borderBottom: '1px solid rgba(244, 63, 94, 0.25)',
        marginBottom: '16px', flexShrink: 0
      }}>
        <div style={{ display: 'flex', alignItems: 'baseline', gap: '12px' }}>
          <span style={{
            fontSize: '1.05rem', fontWeight: 800, letterSpacing: '0.06em',
            textTransform: 'uppercase', color: '#fb7185'
          }}>
            {need.prompt || (cap !== null
              ? `Choose any number of targets — total mana value ${cap} or less`
              : threshold !== null
              ? `${verb} — total ${metricLabel} ${threshold}`
              : need.variable
                ? `${verb} any number (X)`
                : need.atom.kind === 'target' && need.min != null && need.min < required
                  ? `Choose ${need.min}–${required} targets`
                : `${verb} ${required === candidates.length && need.count === 'hand' ? 'your hand' : required}`)}
          </span>
          <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', fontWeight: 600 }}>
            {['target','mode','choice','cardPick'].includes(need.atom.kind) ? `for ${sourceName}` : `to pay ${sourceName}'s cost`} · {cap !== null
              ? `${capTotal(picked)}/${cap} ${capLabel} chosen`
              : threshold !== null
              ? `${total}/${threshold} ${metricLabel} chosen`
              : `${picked.length}/${required} chosen`}
          </span>
        </div>
        <div style={{ display: 'flex', gap: '8px' }}>
          <button
            onClick={() => onConfirm(picked)}
            disabled={!ready}
            id="btn-cost-confirm"
            className="btn-premium"
            style={{
              display: 'flex', alignItems: 'center', gap: '6px', padding: '6px 16px',
              fontSize: '0.72rem', opacity: ready ? 1 : 0.4, cursor: ready ? 'pointer' : 'not-allowed'
            }}
          >
            <Check size={13} /> Confirm
          </button>
          {onCancel && <button
            onClick={onCancel}
            className="btn-secondary"
            style={{ display: 'flex', alignItems: 'center', gap: '6px', padding: '6px 14px', fontSize: '0.72rem' }}
          >
            <X size={13} /> {need.cancelLabel || 'Cancel'}
          </button>}
        </div>
      </div>

      {need.description && <p style={{ color: 'var(--text-soft)', lineHeight: 1.5, margin: '0 0 16px' }}>{need.description}</p>}

      {/* 0.51.0 — 8px of padding, so the scroll box no longer clips the
          focused tile's ring (3px out, 3px offset) or a picked tile's lift
          along its top and left edges: the first tile's ring showed on two
          sides only. */}
      <div style={{
        flex: 1, overflowY: 'auto', display: 'flex', flexWrap: 'wrap', gap: '16px',
        alignContent: 'flex-start', padding: '8px'
      }}>
        {candidates.length === 0 ? (
          <div style={{ color: 'var(--text-subtle)', fontSize: '0.85rem', fontStyle: 'italic' }}>
            {need.emptyText || (need.atom.kind==='target'?'No legal targets remain.':'Nothing available to pay this cost.')}
          </div>
        ) : candidates.map(card => {
          const isPicked = picked.includes(card.instanceId),disabled=!!selectableIds&&!selectableIds.includes(card.instanceId);
          return (
            <div
              key={card.instanceId}
              role="button" tabIndex={0} aria-pressed={isPicked} aria-disabled={disabled} aria-label={card.name}
              onClick={() => toggle(card.instanceId)}
              onKeyDown={event => {
                if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); toggle(card.instanceId); }
              }}
              id={`cost-pick-${card.instanceId}`}
              style={{
                width: showAbilityText ? '320px' : '150px', maxWidth: '100%', borderRadius: '8px', overflow: 'hidden', cursor: disabled?'default':'pointer',
                ...(showAbilityText ? {padding:'18px',backgroundColor:'#171321',boxSizing:'border-box'} : {}),
                border: isPicked ? '2px solid #fb7185' : '1px solid rgba(255,255,255,0.08)',
                boxShadow: isPicked ? '0 0 18px rgba(251,113,133,0.45)' : '0 4px 14px rgba(0,0,0,0.5)',
                transform: isPicked ? 'translateY(-4px)' : 'none',
                transition: 'transform 0.15s ease, box-shadow 0.15s ease'
              }}
            >
              {/* 0.51.0 — hover zoom on every tile: a trigger shows its
                  source card (the wrapper's originalCard); a card tile's
                  CardWidget takes the table's hover from context. A mode is
                  words, not a card, so it opts out. 0.51.0 — the card is
                  drawn upright and centred, a tapped one with a TAPPED chip
                  (DialogCard.jsx). */}
              {showAbilityText ? <CardHover as="div" card={card.originalCard || card}>
                <div style={{fontSize:'1rem',fontWeight:700,lineHeight:1.4,marginBottom:12}}>{card.name}</div>
                <div style={{fontSize:'0.9rem',lineHeight:1.6,color:'var(--text-primary)',whiteSpace:'pre-line'}}>{card.rulesText}</div>
              </CardHover> : card.isPlayerTarget ? <div style={{padding:'24px 8px',textAlign:'center',fontWeight:700}}>{card.name}</div> : <DialogCard card={card} onHover={need.atom.kind === 'mode' ? null : undefined} canInteract={false} showActionsMenu={false} />}
              {disabled&&<div style={{padding:6,fontSize:12,textAlign:'center',color:'var(--text-secondary)'}}>Cannot choose this card</div>}
              {card.targetZoneLabel && <div style={{padding:'6px',fontSize:'0.75rem',textAlign:'center'}}>{card.targetZoneLabel}</div>}
            </div>
          );
        })}
      </div>
    </ChoiceOverlay>
  );
}
