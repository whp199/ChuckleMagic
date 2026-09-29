// The Beamtown Bullies — "Target opponent whose turn it is puts target
// nonlegendary creature card from your graveyard onto the battlefield under
// their control. It gains haste. Goad it. At the beginning of the next end
// step, exile it."
//
// One atom for the whole sentence group, because each rider names the card
// the first sentence moved ("it"), and the generic reanimation entry that used
// to claim the text returned the card to its OWNER's battlefield with every
// rider dropped (the over-claim direction: the card looked like it worked).
//
// Two targets. The graveyard card is chosen when the ability is activated
// (the graveyard spec below, with the object identity a graveyard target
// keeps); the player is the opponent whose turn it is, which is at most ONE
// seat, so it is never asked: the ability is activatable only while that seat
// is a live opponent the activator may target (`activeOpponentTargetOf`, read
// by the activation condition on every surface), and the resolution re-reads
// it. A stack item cannot outlive the turn it was activated in, so the active
// player at resolution is the player targeted at activation.
import { isEliminated, opponentsOf } from './seats';
import { legalPlayerTargets } from './playerProtection';

const OPPONENT_REANIMATE_RE = /^target opponent whose turn it is puts target (nonlegendary )?creature card from your graveyard onto the battlefield under their control\. It gains haste\. Goad it\. At the beginning of the next end step, exile it\.?$/i;

/** The atom for the whole effect text (reminder text already stripped), or null. */
export const opponentReanimateAtomOf = (wholeText) => {
  const m = String(wholeText || '').trim().match(OPPONENT_REANIMATE_RE);
  return m ? { kind: 'opponentReanimate', nonlegendary: !!m[1], haste: true, goad: true, departure: 'exile', raw: m[0] } : null;
};

export const soleOpponentReanimate = (ability) =>
  ability?.effects?.length === 1 && ability.effects[0].kind === 'opponentReanimate' ? ability.effects[0] : null;

/** May this card be the reanimated creature? A creature card, nonlegendary when printed so. */
export const opponentReanimateLegal = (shape, card) => /\bcreature\b/i.test(card?.typeLine || '') &&
  !(shape?.nonlegendary && /\blegendary\b/i.test(card?.typeLine || ''));

/** The graveyard half of the targets: a card in the activator's own graveyard, followed as that object. */
export const opponentReanimateTargetSpec = (ability) => {
  const shape = soleOpponentReanimate(ability);
  if (!shape) return null;
  return { zone: 'graveyard', ownSideOnly: true, graveyardIdentity: true,
    hint: `${shape.nonlegendary ? 'nonlegendary ' : ''}creature card in your graveyard`,
    legal: card => opponentReanimateLegal(shape, card) };
};

/** The opponent whose turn it is, when `controller` may target them; otherwise null. */
export const activeOpponentTargetOf = (state, controller, source = null) => {
  const seat = state?.activePlayer;
  if (!seat || isEliminated(state, seat)) return null;
  if (!opponentsOf(state, controller).includes(seat)) return null;
  return legalPlayerTargets(state, controller, source).includes(seat) ? seat : null;
};
