import { useEffect, useState } from 'react';
import { Swords, Shield } from 'lucide-react';

// 0.51.0 — the combat bar: one 40px row between the lanes in every combat
// step, drawn from combatBarModel.js. Whose attack it is, one line about what
// is happening, the few controls that do something legal right now, and the
// step's primary action last (Space presses it — TableHotkeys.jsx owns the
// keyboard for the whole table, so there is no key listener here).
//
// It replaces the two-column combat dashboard ("Active Combat Arena" /
// "Combat Operations"), which was about 120px tall: the lanes jumped every
// time combat began and ended, and the block and attack arrows, which
// re-measure only on pair changes, scroll and resize, were left pointing at
// where the cards used to be. The bar keeps ONE height in every step and
// tone; `slim` only changes its colours.
//
// The escape hatch for a stalled automatic AI declaration ("AI Declare
// Blockers", a `stallOnly` action) appears only once the same wait has gone
// on for `stallMs`: the timer is keyed on the step and the seat, so a new
// step or the next seat in APNAP order starts it again.
//
// The buttons take no focus from a mouse click (mousedown is prevented), so
// Space after a click still means "the primary", never "press the button I
// clicked last". Keyboard focus (Tab) works as usual. The <kbd> hint sits
// OUTSIDE the primary button: the drivers compare its innerText exactly
// ('Confirm Blocks', 'Pass to Damage').
export default function CombatBar({ model, onAction, stallMs = 3000 }) {
  const [stalledFor, setStalledFor] = useState(null);
  const waitKey = model?.waitSeat ? `${model.stepKey}:${model.waitSeat}` : null;
  useEffect(() => {
    if (!waitKey) return undefined;
    const timer = setTimeout(() => setStalledFor(waitKey), stallMs);
    return () => clearTimeout(timer);
  }, [waitKey, stallMs]);
  if (!model) return null;
  const stalled = !!waitKey && stalledFor === waitKey;

  const primary = model.actions.find(a => a.key === model.primaryKey) || null;
  const others = model.actions.filter(a => a !== primary && (!a.stallOnly || stalled));
  const button = (a) => (
    <button
      key={a.key}
      type="button"
      id={a.id}
      className={`combat-bar__btn combat-bar__btn--${a === primary ? 'primary' : a.kind}`}
      title={a === primary ? `${a.title || a.label} (Space)` : a.title}
      aria-keyshortcuts={a === primary ? 'Space' : undefined}
      onMouseDown={(e) => e.preventDefault()}
      onClick={() => onAction?.(a)}
    >
      {a.label}
    </button>
  );
  const Icon = model.tone === 'defend' ? Shield : Swords;

  return (
    <div
      data-cm-combat-bar={model.tone}
      data-cm-combat-step={model.step}
      data-cm-combat-primary={model.primaryKey || ''}
      className={`combat-bar combat-bar--${model.tone}${model.slim ? ' combat-bar--slim' : ''}`}
    >
      <Icon size={15} className="combat-bar__icon" aria-hidden="true" />
      <span className="combat-bar__title" title={model.title}>{model.title}</span>
      <span className="combat-bar__hint" aria-live="polite" title={model.hint}>{model.hint}</span>
      {(others.length > 0 || primary) && (
        <div className="combat-bar__actions">
          {others.map(button)}
          {primary && button(primary)}
          {primary && <kbd className="combat-bar__kbd" aria-hidden="true">Space</kbd>}
        </div>
      )}
    </div>
  );
}
