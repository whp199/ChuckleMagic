import {hasDelve,delveCandidates} from '../engine/delve';
import {hasConvoke,convokeCandidates,convokeColors} from '../engine/convoke';
import {hasImprovise,improviseCandidates} from '../engine/improvise';
import { useEffect, useRef, useState } from 'react';
import { X, Check, Zap } from 'lucide-react';
import { formatManaCost, solveManaPayment, getManaProduction, isUsableManaSource, MANA_COLORS } from '../services/rules';
import CardHover from './CardHover';
import ChoiceOverlay from './ChoiceOverlay';

const COLOR_STYLES = {
  W: { bg: '#f8f6d8', fg: '#111' },
  U: { bg: '#3b82f6', fg: '#fff' },
  B: { bg: '#3f3f46', fg: '#fff' },
  R: { bg: '#ef4444', fg: '#fff' },
  G: { bg: '#22c55e', fg: '#0b2e13' },
  C: { bg: '#94a3b8', fg: '#111' }
};

function ManaPip({ symbol }) {
  const style = COLOR_STYLES[symbol] || { bg: '#cbd5e1', fg: '#111' };
  return (
    <span style={{
      display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
      width: '22px', height: '22px', borderRadius: '50%',
      backgroundColor: style.bg, color: style.fg,
      fontSize: '0.72rem', fontWeight: 800, marginRight: '3px',
      border: '1px solid rgba(0,0,0,0.35)'
    }}>
      {symbol}
    </span>
  );
}

/**
 * Manual mana payment: the player picks which untapped sources to tap.
 * The solver validates that the chosen sources (plus floating mana) cover the
 * cost and works out color assignments, so the player can't misPay.
 */
export default function ManaPaymentModal({
  card,
  baseCost,           // parsed cost (kicker already added by caller)
  pool,               // floating mana pool
  sources,            // all battlefield cards (incl. pre-floated tapped ones)
  solveCtx = {},      // { battlefield, opponentBattlefield, commanderIdentity }
  reasonHint,         // why auto-tap failed, if it did
  actionLabel = 'Cast',
  onConfirm,          // (paymentSolution, xValue) => void
  onCancel
}) {
  const convoking=actionLabel==='Cast'&&hasConvoke(card,{...solveCtx,battlefield:sources}),delving=actionLabel==='Cast'&&hasDelve(card);
  // EDHREC cluster 217 — a waterbend cost is improvise over artifacts and
  // creatures, on an activation too.
  const waterbending=!!baseCost.waterbend;
  const improvising=(actionLabel==='Cast'||waterbending)&&hasImprovise(card,{...solveCtx,battlefield:sources,improviseGranted:baseCost.improvise});
  const helperCandidates=improvising?improviseCandidates(sources,{...solveCtx,waterbend:waterbending}).filter(c=>!(waterbending&&solveCtx.abilityTapsSource&&c.instanceId===solveCtx.abilitySource?.instanceId)):[];
  const [improviseIds,setImproviseIds]=useState([]);
  const [delveIds,setDelveIds]=useState([]);
  const [convokeIds,setConvokeIds]=useState([]);
  const [selectedIds, setSelectedIds] = useState(() => (baseCost.phyrexian?.length||convoking||delving||improvising)
    ? (sources || []).filter(s => isUsableManaSource(s, { ...solveCtx, allowTapped: true })).map(s => s.instanceId) : []);
  const [xValue, setXValue] = useState(1);
  const [phyrexianChoices, setPhyrexianChoices] = useState(() => (baseCost.phyrexian || []).map(() => 'auto'));
  const dialogRef = useRef(null);
  useEffect(() => {
    const previous = document.activeElement;
    const dialog = dialogRef.current;
    (dialog?.querySelector('select, input') || dialog?.querySelector('button'))?.focus();
    return () => previous?.isConnected && previous.focus();
  }, []);

  const manaSources = (sources || []).filter(s => isUsableManaSource(s, { ...solveCtx, allowTapped: true }));
  const creatures=convoking?convokeCandidates(sources,solveCtx):[];
  const selectedSources = manaSources.filter(s => selectedIds.includes(s.instanceId));
  // 0.5.1 review — every PRE-FLOATED source rides along whether selected or
  // not: the solver reserves a floated source's mana out of the anonymous
  // pool only if it can see the source, so leaving one out let restricted
  // floated mana (Cavern of Souls) pay for anything through the raw pool.
  // An unselected unrestricted float still spends exactly as before — the
  // solver re-assigns it through the source's own options.
  const floatedUnselected = (sources || []).filter(s =>
    !selectedIds.includes(s.instanceId) &&
    Object.values(s.floatingFrom || {}).some(v => v > 0));
  const attempt = solveManaPayment(baseCost, pool,
    [...selectedSources, ...floatedUnselected], baseCost.x > 0 ? xValue : 0, { ...solveCtx, phyrexianChoices,...(convoking?{convokeIds}:{}),...(delving?{delveIds}:{}),...(improvising?{improviseIds}:{}) });

  // EDHREC cluster 557 — a spell's waterbend part is named apart from the rest of its cost.
  const bentPart = waterbending && Number.isFinite(baseCost.waterbendCap) ? Math.min(baseCost.waterbendCap, baseCost.generic || 0) : null;
  const costText = bentPart !== null && formatManaCost({ ...baseCost, generic: (baseCost.generic || 0) - bentPart }) !== '{0}'
    ? `${formatManaCost({ ...baseCost, generic: (baseCost.generic || 0) - bentPart })} + Waterbend {${bentPart}}`
    : `${waterbending ? 'Waterbend ' : ''}${baseCost.x > 0
    ? `${formatManaCost(baseCost)} (X = ${xValue})`
    : formatManaCost(baseCost)}`;

  const toggleSource = (id) => {
    setImproviseIds(old=>old.filter(c=>c!==id));
    setConvokeIds(old=>old.filter(c=>c!==id));
    setSelectedIds(prev => prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]);
  };
  const suggestPayment=()=>{
    const suggestion=solveManaPayment(baseCost,pool,sources,baseCost.x>0?xValue:0,{...solveCtx,phyrexianChoices});
    if(!suggestion.ok)return;
    setDelveIds((suggestion.delve||[]).map(c=>c.instanceId));
    setConvokeIds((suggestion.convoke||[]).map(c=>c.instanceId));
    setImproviseIds((suggestion.improvise||[]).map(c=>c.instanceId));
    setSelectedIds(suggestion.tapPlan.filter(c=>!c.convoke&&!c.improvise&&!c.harmonize).map(c=>c.instanceId));
  };

  const poolTotal = MANA_COLORS.reduce((n, c) => n + (pool?.[c] || 0), 0);
  const dragonMana=(pool?.lots||[]).filter(lot=>lot.restriction?.dragonSpellsOrAbilities)
    .reduce((n,lot)=>n+MANA_COLORS.reduce((sum,c)=>sum+(lot.mana[c]||0),0),0);

  return (
    <ChoiceOverlay label={card?.name} style={{
      position: 'fixed', inset: 0, zIndex: 300,
      backgroundColor: 'rgba(7, 5, 12, 0.9)', backdropFilter: 'blur(10px)',
      display: 'flex', alignItems: 'center', justifyContent: 'center'
    }}>
      <div ref={dialogRef} role="dialog" aria-modal="true" aria-label={`Pay for ${card?.name}`} className="glass-panel"
        onKeyDown={event => {
          if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); onCancel(); }
          if (event.key !== 'Tab') return;
          const items = [...event.currentTarget.querySelectorAll('button:not(:disabled), input:not(:disabled), select:not(:disabled)')];
          const first = items[0], last = items.at(-1);
          if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
          else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
        }} style={{
        width: 'min(640px, 92vw)', maxHeight: '84vh', overflowY: 'auto',
        padding: '26px', borderRadius: '14px',
        border: '1px solid rgba(139, 92, 246, 0.35)'
      }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
          <h2 style={{ margin: 0, fontSize: '1.15rem', fontWeight: 800, color: 'white', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Zap size={18} style={{ color: '#c084fc' }} />
            <span>Pay for <CardHover card={card} className="cm-hover-name" /></span>
          </h2>
          <button onClick={onCancel} aria-label="Cancel payment" style={{ background: 'none', border: 'none', color: 'var(--text-secondary)', cursor: 'pointer' }}>
            <X size={18} />
          </button>
        </div>

        <div style={{ color: 'var(--text-soft)', fontSize: '0.85rem', marginBottom: '14px', display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
          Cost: <strong>{costText}</strong>
          {poolTotal > 0 && <span style={{ color: 'var(--text-muted)' }}>(mana payments use floating mana first)</span>}
        </div>
        {/* EDHREC cluster 242 — the creature a harmonize payment taps. */}
        {attempt.ok && attempt.harmonize && (
          <div data-harmonize-tap={attempt.harmonize.name} style={{ color: '#86efac', fontSize: '0.8rem', marginBottom: '12px' }}>
            Harmonize taps {attempt.harmonize.name} to pay {attempt.harmonize.power} generic mana.
          </div>
        )}

        {solveCtx.blueAsAnyColor && <p style={{color:'#7dd3fc',fontSize:'0.85rem'}}>You may spend blue mana as any color for this borrowed ability. It cannot pay a colorless symbol.</p>}

        {dragonMana>0&&<p style={{color:'#c4b5fd',fontSize:'0.85rem'}}>{dragonMana} floating mana can pay only for Dragon spells or activated abilities of Dragons on the battlefield.</p>}

        {reasonHint && (
          <div style={{
            backgroundColor: 'rgba(244, 63, 94, 0.08)', border: '1px solid rgba(244, 63, 94, 0.25)',
            color: '#fda4af', fontSize: '0.78rem', padding: '8px 12px', borderRadius: '8px', marginBottom: '14px'
          }}>
            {reasonHint}
          </div>
        )}

        {baseCost.x > 0 && (
          <div style={{ marginBottom: '14px', display: 'flex', alignItems: 'center', gap: '10px', color: 'var(--text-soft)', fontSize: '0.85rem' }}>
            Choose X:
            <input
              type="number" min={0} max={99} value={xValue}
              onChange={e => setXValue(Math.max(0, parseInt(e.target.value, 10) || 0))}
              style={{
                width: '64px', padding: '6px 8px', borderRadius: '8px',
                border: '1px solid rgba(139, 92, 246, 0.4)', backgroundColor: 'rgba(0,0,0,0.4)',
                color: 'white', fontWeight: 700
              }}
            />
          </div>
        )}

        {!!baseCost.phyrexian?.length && (
          <fieldset style={{ border: '1px solid #64748b', borderRadius: '8px', margin: '0 0 16px', padding: '12px', color: 'var(--text-primary)' }}>
            <legend style={{ padding: '0 6px', fontSize: '0.85rem' }}>Phyrexian mana</legend>
            {baseCost.phyrexian.map((pip, index) => {
              const color = typeof pip === 'string' ? pip : pip.color;
              return <label key={index} style={{ display: 'flex', gap: '12px', justifyContent: 'space-between', alignItems: 'center', margin: '6px 0', fontSize: '0.85rem' }}>
                {`Symbol ${index + 1}: {${color}/P}`}
                <select aria-label={`Phyrexian symbol ${index + 1}`} data-phyrexian-choice={index}
                  value={phyrexianChoices[index]} onChange={event => setPhyrexianChoices(old => old.map((choice, i) => i === index ? event.target.value : choice))}
                  style={{ padding: '7px', borderRadius: '6px', border: '1px solid #64748b', color: 'var(--text-heading)', background: 'var(--bg-card)' }}>
                  <option value="auto">Automatic (prefer mana)</option>
                  <option value="mana">{pip.anyMana ? 'Pay 1 mana of any type' : `Pay {${color}}`}</option>
                  <option value="life">Pay 2 life</option>
                </select>
              </label>;
            })}
            <p role="status" style={{ margin: '10px 0 0', color: attempt.ok ? 'var(--text-primary)' : '#fda4af', fontSize: '0.82rem' }}>
              {attempt.ok ? `This payment uses ${attempt.lifePaid || 0} life.` : attempt.reason}
            </p>
          </fieldset>
        )}

        <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', marginBottom: '8px', textTransform: 'uppercase', letterSpacing: '0.05em', fontWeight: 700 }}>
          Tap mana sources ({selectedSources.length} selected)
        </div>

        {manaSources.length === 0 ? (
          <div style={{ color: 'var(--text-muted)', fontSize: '0.85rem', padding: '12px 0' }}>
            No untapped mana sources on your battlefield.
          </div>
        ) : (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', marginBottom: '18px' }}>
            {manaSources.map(source => {
              const production = getManaProduction(source, solveCtx);
              const selected = selectedIds.includes(source.instanceId);
              // Render each alternative bundle as its pips; alternatives are
              // separated by "/" ("{B}{G}" = both; "{B} / {G}" = a choice)
              const shownOptions = production.options.slice(0, 5);
              // 0.51.0 — each source button is a hover source: which Forest,
              // which Treasure, read before tapping it.
              return (
                <CardHover
                  as="button"
                  card={source}
                  key={source.instanceId}
                  aria-pressed={selected}
                  onClick={() => toggleSource(source.instanceId)}
                  style={{
                    display: 'flex', alignItems: 'center', gap: '6px',
                    padding: '7px 12px', borderRadius: '10px', cursor: 'pointer',
                    border: selected ? '1.5px solid #a78bfa' : '1px solid rgba(255,255,255,0.12)',
                    backgroundColor: selected ? 'rgba(139, 92, 246, 0.25)' : 'rgba(255,255,255,0.03)',
                    color: 'white', fontSize: '0.8rem', fontWeight: 600
                  }}
                >
                  {source.name}
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '3px' }}>
                    {shownOptions.map((option, optionIndex) => (
                      <span key={optionIndex} style={{ display: 'inline-flex', alignItems: 'center' }}>
                        {optionIndex > 0 && <span style={{ color: 'var(--text-muted)', margin: '0 2px' }}>/</span>}
                        {option.cost > 0 && (
                          <span title={`Costs {${option.cost}} to activate`} style={{ color: 'var(--text-secondary)', fontSize: '0.68rem', marginRight: '2px' }}>
                            {`{${option.cost}}→`}
                          </span>
                        )}
                        {MANA_COLORS.flatMap(color =>
                          Array.from({ length: option.bundle[color] || 0 }, (_, i) =>
                            <ManaPip key={`${color}${i}`} symbol={color} />)
                        )}
                      </span>
                    ))}
                    {production.options.length > 5 && <span style={{ color: 'var(--text-muted)', fontSize: '0.7rem' }}>…</span>}
                  </span>
                </CardHover>
              );
            })}
          </div>
        )}

        {improvising&&<fieldset style={{border:'1px solid var(--ui-border-strong)',borderRadius:8,padding:12,margin:'0 0 18px',color:'var(--text-primary)'}}>
          <legend>{waterbending?'Waterbend':'Improvise'}</legend>
          <p>{waterbending?'Tap an artifact or creature to pay one generic mana of the waterbend cost. Creatures can help the turn they enter.'
            :'Tap an artifact to pay one generic mana. Colored and colorless mana symbols still require mana. Artifact creatures can improvise the turn they enter.'}</p>
          <button type="button" className="btn-secondary" onClick={suggestPayment}>Suggest payment</button>
          <div style={{display:'flex',flexWrap:'wrap',gap:8,marginTop:12}}>{helperCandidates.map(c=>
            <CardHover as="button" card={c} key={c.instanceId} type="button" className="btn-secondary" data-improvise-card={c.instanceId} aria-pressed={improviseIds.includes(c.instanceId)}
              onClick={()=>{setSelectedIds(old=>old.filter(id=>id!==c.instanceId));setConvokeIds(old=>old.filter(id=>id!==c.instanceId));setImproviseIds(old=>old.includes(c.instanceId)?old.filter(id=>id!==c.instanceId):[...old,c.instanceId]);}}
              style={{padding:'8px 12px',border:improviseIds.includes(c.instanceId)?'2px solid var(--focus-ring)':'1px solid var(--ui-border-strong)'}}>{improviseIds.includes(c.instanceId)?'✓ ':''}{c.name}</CardHover>)}</div>
          <p aria-live="polite">{improviseIds.length} {waterbending?'permanent':'artifact'}{improviseIds.length===1?'':'s'} selected.</p>
          {!attempt.ok&&<p role="status" style={{color:'var(--status-danger)'}}>{attempt.reason}</p>}
        </fieldset>}

        {delving&&<fieldset style={{border:'1px solid var(--ui-border-strong)',borderRadius:8,padding:12,margin:'0 0 18px',color:'var(--text-primary)'}}>
          <legend>Delve</legend>
          <p style={{fontSize:'.85rem'}}>Exile a card from your graveyard for each generic mana you want to pay. Colored mana still needs a mana source.</p>
          <button type="button" className="btn-secondary" onClick={suggestPayment}>Suggest payment</button>
          <div style={{display:'flex',flexWrap:'wrap',gap:8,marginTop:12}}>{delveCandidates({...solveCtx,spell:card}).map(c=>
            <CardHover as="button" card={c} key={c.instanceId} type="button" className="btn-secondary" data-delve-card={c.instanceId} aria-pressed={delveIds.includes(c.instanceId)}
              onClick={()=>setDelveIds(old=>old.includes(c.instanceId)?old.filter(id=>id!==c.instanceId):[...old,c.instanceId])}
              style={{padding:'8px 12px',border:delveIds.includes(c.instanceId)?'2px solid var(--focus-ring)':'1px solid var(--ui-border-strong)',background:'var(--input-bg)'}}>{delveIds.includes(c.instanceId)?'✓ ':''}{c.name}</CardHover>)}</div>
          <p aria-live="polite">{delveIds.length} card{delveIds.length===1?'':'s'} selected for exile.</p>
          {!attempt.ok&&<p role="status" style={{color:'var(--status-danger)'}}>{attempt.reason}</p>}
        </fieldset>}

        {convoking&&<fieldset style={{border:'1px solid #64748b',borderRadius:'8px',padding:'12px',margin:'0 0 18px',color:'var(--text-primary)'}}>
          <legend>Convoke</legend>
          <p style={{fontSize:'.8rem',margin:'0 0 10px'}}>Tap creatures to pay one mana of their color or one generic mana each. Creatures that entered this turn can convoke.</p>
          <button type="button" onClick={suggestPayment} style={{padding:'6px 10px',marginBottom:'10px',borderRadius:'6px',border:'1px solid #a78bfa',background:'#312e81',color:'white',cursor:'pointer'}}>Suggest payment</button>
          <div style={{display:'flex',flexWrap:'wrap',gap:'8px'}}>{creatures.map(c=>{
            const selected=convokeIds.includes(c.instanceId);
            return <CardHover as="button" card={c} key={c.instanceId} type="button" data-convoke-card={c.instanceId} aria-pressed={selected}
              onClick={()=>{setImproviseIds(old=>old.filter(id=>id!==c.instanceId));setSelectedIds(old=>old.filter(id=>id!==c.instanceId));setConvokeIds(old=>old.includes(c.instanceId)?old.filter(id=>id!==c.instanceId):[...old,c.instanceId]);}}
              style={{padding:'8px 12px',borderRadius:'8px',border:selected?'2px solid #a78bfa':'1px solid #64748b',background:selected?'#312e81':'var(--bg-card)',color:'white',cursor:'pointer'}}>{c.name}{' '}<span aria-label={convokeColors(c).join(' ')||'colorless'}>{convokeColors(c).map(color=><ManaPip key={color} symbol={color}/>)}{!convokeColors(c).length&&<small>colorless</small>}</span></CardHover>;
          })}</div>
          {!creatures.length&&<p style={{fontSize:'.8rem'}}>No untapped creatures are available.</p>}
          {attempt.ok&&attempt.convoke?.length>0&&<p style={{fontSize:'.8rem',marginBottom:0}}>{attempt.convoke.map(c=>`${c.name}: ${c.color==='generic'?'1 generic':`{${c.color}}`}`).join(' · ')}</p>}
          {!attempt.ok&&<p role="status" style={{fontSize:'.8rem',color:'#fda4af'}}>{attempt.reason}</p>}
        </fieldset>}

        <div style={{ display: 'flex', gap: '10px', justifyContent: 'flex-end', alignItems: 'center' }}>
          {!attempt.ok && !baseCost.phyrexian?.length && selectedSources.length > 0 && (
            <span style={{ color: '#fda4af', fontSize: '0.75rem', marginRight: 'auto' }}>{attempt.reason}</span>
          )}
          <button onClick={onCancel} className="btn-secondary" style={{ padding: '9px 16px', fontSize: '0.8rem' }}>
            Cancel
          </button>
          <button
            onClick={() => attempt.ok && onConfirm(attempt, baseCost.x > 0 ? xValue : 0)}
            className="btn-premium"
            disabled={!attempt.ok}
            style={{
              padding: '9px 18px', fontSize: '0.8rem', display: 'flex', alignItems: 'center', gap: '6px',
              opacity: attempt.ok ? 1 : 0.4, cursor: attempt.ok ? 'pointer' : 'not-allowed'
            }}
          >
            <Check size={14} />
            {attempt.lifePaid ? `Pay ${attempt.lifePaid} life & ${actionLabel}` : `Pay & ${actionLabel}`}
          </button>
        </div>
      </div>
    </ChoiceOverlay>
  );
}
