import { useState } from 'react';
import { PackageOpen, Search } from 'lucide-react';
import { POOL_FILTERS, POOL_SORTS, ROLE_CHIPS, TYPE_CHIPS, inRuns, poolCards } from './cardActions';
import CardFace from './CardFace.jsx';
import { turnedCards } from './packRevealModel';
import './Stage.css';

// Brew Night (0.96.0) — "Opened": everything the night's packs have turned up.
//
// The pool is a pile of ideas, not the deck's limit — the deck is built from
// any card — so it is drawn as exactly what it is: the same tiles with the
// same buttons as everywhere else, and a few quick ways to find the ramp, the
// creatures, or the cards the brief would actually let in. The filters live
// here; what they mean is `poolCards` (cardActions.js), so a test can ask the
// same question without a screen.

const anyOn = (filters) => filters.fits || filters.loose || filters.role || filters.type;

export default function PoolView({ brew, active, tile, onGo }) {
  const [filters, setFilters] = useState(POOL_FILTERS);
  if (!active) return null;
  const { room, supportOf } = brew;
  // What has been turned over — a card still face down in a pack is not "opened" yet.
  const { cards, total } = poolCards(room, turnedCards(room), filters, { supportOf });
  const flip = (key) => setFilters(now => ({ ...now, [key]: !now[key] }));
  const choose = (key, value) => setFilters(now => ({ ...now, [key]: now[key] === value ? '' : value }));

  if (!total) {
    return (
      <div className="cm-brew-view" data-cm-brew-view-of="pool">
        <div className="cm-brew-view__scroll cm-brew-scroll">
          <div className="cm-brew-empty">
            <p className="cm-brew-title">Nothing opened yet.</p>
            <p className="cm-brew-quiet">Packs are for the fun of the pull — whatever they turn up collects here. The deck itself can be any card in the game.</p>
            <div className="cm-brew-empty__acts">
              <button type="button" className="cm-brew-btn cm-brew-btn--primary" onClick={() => onGo('packs')}><PackageOpen size={14} aria-hidden="true" />Open a pack</button>
              <button type="button" className="cm-brew-btn" onClick={() => onGo('search')}><Search size={14} aria-hidden="true" />Search any card</button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="cm-brew-view" data-cm-brew-view-of="pool">
      <header className="cm-brew-view__head">
        <div className="cm-brew-view__titles">
          <p className="cm-brew-eyebrow">Opened tonight</p>
          <h3 className="cm-brew-title">{cards.length === total ? `${total} ${total === 1 ? 'card' : 'cards'}` : `${cards.length} of ${total} cards`}</h3>
        </div>
        <label className="cm-brew-view__sort">
          <span className="cm-brew-quiet">Sort</span>
          <select className="cm-brew-select" value={filters.sort} onChange={event => setFilters(now => ({ ...now, sort: event.target.value }))} data-cm-brew-pool-sort>
            {POOL_SORTS.map(sort => <option key={sort.key} value={sort.key}>{sort.label}</option>)}
          </select>
        </label>
      </header>
      <div className="cm-brew-view__filters" role="group" aria-label="Filter what was opened">
        <button type="button" className="cm-brew-chip" aria-pressed={filters.fits} data-cm-brew-pool-filter="fits" onClick={() => flip('fits')}>Fits the brief</button>
        <button type="button" className="cm-brew-chip" aria-pressed={filters.loose} data-cm-brew-pool-filter="loose" onClick={() => flip('loose')}>Not in the deck</button>
        <span className="cm-brew-view__rule" aria-hidden="true" />
        {ROLE_CHIPS.map(role => (
          <button key={role.key} type="button" className="cm-brew-chip" aria-pressed={filters.role === role.key} data-cm-brew-pool-filter={`role:${role.key}`} onClick={() => choose('role', role.key)}>{role.label}</button>
        ))}
        <span className="cm-brew-view__rule" aria-hidden="true" />
        {TYPE_CHIPS.map(type => (
          <button key={type} type="button" className="cm-brew-chip" aria-pressed={filters.type === type} data-cm-brew-pool-filter={`type:${type.toLowerCase()}`} onClick={() => choose('type', type)}>{type}</button>
        ))}
      </div>
      <div className="cm-brew-view__scroll cm-brew-scroll">
        {cards.length ? inRuns(cards).map((run, n) => (
          <ul key={run[0].id} className={`cm-brew-grid${n ? ' cm-brew-grid--later' : ''}`} role="list">
            {run.map((card) => {
              const dressed = tile(card);
              return (
                <li key={card.id} className="cm-brew-grid__cell" style={dressed.accent ? { '--pw-accent': dressed.accent } : undefined}>
                  <CardFace {...dressed.face} />
                </li>
              );
            })}
          </ul>
        )) : (
          <div className="cm-brew-empty">
            <p className="cm-brew-title">Nothing you have opened matches that.</p>
            <p className="cm-brew-quiet">The pool is only what the packs turned up. Any card in the game is one tab away.</p>
            <div className="cm-brew-empty__acts">
              {anyOn(filters) ? <button type="button" className="cm-brew-btn cm-brew-btn--primary" onClick={() => setFilters(now => ({ ...POOL_FILTERS, sort: now.sort }))}>Clear the filters</button> : null}
              <button type="button" className="cm-brew-btn" onClick={() => onGo('search')}><Search size={14} aria-hidden="true" />Search any card</button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
