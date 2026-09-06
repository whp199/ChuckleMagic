import { isEliminated, labelFor, seatsOf } from './seats';

// The printed mana value, including every X on the stack. Additional and
// alternative costs (commander tax, kicker, overload, discounts) do not count.
export const spellManaValue = (card) => {
  const printed = Number(card?.cmc ?? card?.manaValue ?? card?.convertedManaCost);
  const symbols = String(card?.manaCost || '').match(/\{([^}]+)\}/g) || [];
  const base = Number.isFinite(printed) ? printed : symbols.reduce((n, symbol) => {
    const pip = symbol.slice(1, -1).toUpperCase();
    if (pip === 'X') return n;
    if (/^\d+$/.test(pip)) return n + Number(pip);
    return n + (/^2\//.test(pip) ? 2 : 1);
  }, 0);
  const xs = symbols.filter(s => s.toUpperCase() === '{X}').length;
  return Math.max(0, base + xs * Math.max(0, Number(card?.xValue) || 0));
};

// Called only on ENTERING a main phase. Keeping a pending record rather than
// predicting a turn number handles main 2, extra turns, saves and seat views.
// This is a triggered ability on the stack, not a mana ability: players may
// respond before the mana is added. Records are consumed when they trigger.
export const triggerNextMainMana = (state, makeId) => {
  if (!['main1', 'main2'].includes(state.currentPhase) || !state.delayedMana?.length) return state;
  const live = state.delayedMana.filter(r => seatsOf(state).includes(r.controller) && !isEliminated(state, r.controller));
  const due = live.filter(r => r.controller === state.activePlayer);
  const pending = live.filter(r => r.controller !== state.activePlayer);
  const items = due.map(r => ({
    instanceId: makeId('stack'), controller: r.controller, countered: false, isTrigger: true,
    card: {
      instanceId: makeId('trigger'), owner: r.controller,
      name: `${r.sourceName} Delayed Mana Trigger`, typeLine: 'Triggered Ability',
      isTrigger: true, delayedMana: { C: r.amount },
      rulesText: `Add ${r.amount} colorless mana.`
    }
  }));
  return {
    ...state, delayedMana: pending, stack: [...(state.stack || []), ...items],
    logHistory: [...state.logHistory, ...due.map(r =>
      `[Delayed trigger] "${r.sourceName}": ${labelFor(r.controller)} will add ${r.amount}×{C} when this trigger resolves.`)]
  };
};
