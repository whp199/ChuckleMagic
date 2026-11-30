// EDHREC cluster 555 — the initiative (CR 725), a designation one player has
// (`state.initiative`, a seat), modelled on the monarch (engine/monarch.js).
// Its three inherent triggered abilities have no source and are controlled
// by the player who had the initiative when they triggered (CR 725.2):
//   "Whenever a player takes the initiative, that player ventures into
//    Undercity." — on the stack whenever a player takes it, even a player
//    who already has it;
//   "At the beginning of the upkeep of the player who has the initiative,
//    that player ventures into Undercity.";
//   "Whenever one or more creatures a player controls deal combat damage to
//    the player who has the initiative, that player takes the initiative."
//    — once for each player in each combat damage step.
// Only one player has it; taking it takes it from the holder (CR 725.3). A
// holder who leaves the game hands it to the active player, or the next
// player in turn order (CR 725.4, elimination.js), who takes it.

import { generateInstanceId } from '../services/gameEngine';
import { liveSeats, labelFor } from './seats';

const inherentItem = (controller, name, rulesText, initiativeAction) => {
  const id = generateInstanceId('initiative');
  return { instanceId: id, controller, isTrigger: true, targetCardId: null, countered: false, card: {
    instanceId: `${id}_ability`, name, typeLine: 'Triggered Ability', isTrigger: true, manaCost: '', cmc: 0, rulesText, initiativeAction } };
};

/** The venture a seat's taking or upkeep triggers. */
export const initiativeVentureItem = (seat, upkeep = false) => inherentItem(seat,
  upkeep ? 'The Initiative — upkeep' : 'The Initiative — taken', `${labelFor(seat)} ventures into Undercity.`, { kind: 'venture', targetSeat: seat });

/** CR 725.3 — `seat` takes the initiative, and its venture goes on the stack (CR 725.2). */
export const takeInitiative = (state, seat, because = null) => {
  if (!liveSeats(state).includes(seat)) return state;
  const item = initiativeVentureItem(seat);
  return { ...state, initiative: seat, stack: [...(state.stack || []), item],
    logHistory: [...(state.logHistory || []), `[Initiative] ${labelFor(seat)} takes the initiative${because ? ` as ${because}` : ''}.`, `[Trigger] ${item.card.rulesText}`] };
};

/** The upkeep venture and the combat-damage steal, for one event (events.js). */
export const initiativeTriggerFor = (state, event) => {
  const holder = state.initiative;
  if (!holder || !liveSeats(state).includes(holder)) return null;
  if (event.type === 'upkeep' && event.controller === holder) return initiativeVentureItem(holder, true);
  const dealer = event.controller;
  if (event.type !== 'combatDamageToPlayer' || event.payload?.defender !== holder || !(event.payload?.damage > 0) ||
      !/\bcreature\b/i.test(event.subject?.typeLine || '') || !dealer || dealer === holder || !liveSeats(state).includes(dealer)) return null;
  // One or more creatures: one trigger for each player in each damage step —
  // the step's first hit stacks it, and the stack empties before the next step.
  if ((state.stack || []).some(i => i.card?.initiativeAction?.kind === 'take' && i.card.initiativeAction.targetSeat === dealer)) return null;
  return inherentItem(holder, 'The Initiative — combat damage', `${labelFor(dealer)} takes the initiative.`, { kind: 'take', targetSeat: dealer });
};
