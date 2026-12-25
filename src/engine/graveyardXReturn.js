// "{X}{X}{G}{G}, Discard this card: Return X target nonlegendary cards from
// your graveyard to your hand." (Shigeki, Jukai Visionary): X is announced
// first, then exactly X different cards are aimed at as the ability is
// activated (CR 601.2b, 601.2c, 602.2b) — so with fewer in the graveyard it
// can't be activated for that X. The table, the validator, the executor and
// the rung ask the one question here.
import { applyMutations } from './mutations';
import { matchesFilter } from './abilityCosts';
import { rankForAi } from './cardPick';
import { zoneKey, labelFor } from './seats';

export const graveyardXShape = ability => ability?.kind === 'activated' && ability.effects?.length === 1 && ability.effects[0].kind === 'returnXCards' ? ability.effects[0] : null;

/** Its targets, as many as X; any number until X is known. */
export const graveyardXSpec = (ability, source = null) => {
  const shape = graveyardXShape(ability);
  return shape && { zone: 'graveyard', ownSideOnly: true, min: 0, max: Number.MAX_SAFE_INTEGER, countX: true, sourceCard: source, hint: `${shape.filter ? `${shape.filter} ` : ''}cards in your graveyard`,
    legal: card => !shape.filter || matchesFilter(card, shape.filter, source) };
};
const pool = (state, ability, seat) => { const spec = graveyardXSpec(ability); return (state?.[zoneKey(seat, 'Graveyard')] || []).filter(c => spec.legal(c)); };

/** Why these are not X legal targets, or null when they are (or the ability is another). */
export const graveyardXProblem = (state, ability, seat, ids, x) => {
  if (!graveyardXShape(ability)) return null;
  const list = Array.isArray(ids) ? ids : [], cards = pool(state, ability, seat);
  return list.length === x && new Set(list).size === x && list.every(id => cards.some(c => c.instanceId === id)) ? null
    : `the ability needs ${x} target ${graveyardXSpec(ability).hint}, and there ${cards.length === 1 ? 'is' : 'are'} ${cards.length || 'none'}`;
};

/** An engine seat's aim: its best cards, as many as X. */
export const graveyardXPicks = (state, ability, seat, x) => rankForAi(pool(state, ability, seat)).slice(0, x).map(c => c.instanceId);
/** The cards an action names, or that seat's own aim where it names none. */
export const graveyardXAim = (state, ability, seat, action, x) => Array.isArray(action.targetCardIds) || !graveyardXShape(ability) ? action.targetCardIds : graveyardXPicks(state, ability, seat, x);

/** The cards still there go to their owner's hand; with none left the ability does nothing (CR 608.2b). */
export const resolveGraveyardX = (state, item, ctx) => {
  const source = item.card.originalCard?.name || item.card.name, ids = item.targetCardIds?.length ? item.targetCardIds : [item.targetCardId].filter(Boolean);
  const cards = pool(state, item.card.ability, item.controller).filter(c => ids.includes(c.instanceId));
  const line = cards.length ? `[Resolve] "${source}": ${labelFor(item.controller)} returns ${cards.map(c => `"${c.name}"`).join(', ')} to their hand.`
    : ids.length ? `[Fizzle] "${source}" no longer has a targeted card in the graveyard.` : `[Resolve] "${source}" has no target and returns nothing.`;
  const next = { ...state, stack: state.stack.filter(i => i.instanceId !== item.instanceId), logHistory: [...state.logHistory, line] };
  return { handled: true, state: applyMutations(next, cards.map(c => ({ type: 'MOVE_CARD', cardId: c.instanceId, to: 'hand', controller: item.controller })), item.controller,
    { ...ctx, resolvingCard: item.card, ...(ids.length && !cards.length ? { fizzled: true } : {}) }) };
};
