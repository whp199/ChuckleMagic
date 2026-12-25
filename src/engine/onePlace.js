// A card is one object: it is in one zone, once (CR 400.1, 400.7). A fault that
// files a card twice, or nowhere, shows here. Nothing in this file changes a
// match: the tests' tables fail on it, and a development build names the card
// in the console.
import { seatsOf, zoneKey } from './seats';

const ZONES = ['Library', 'Hand', 'Battlefield', 'Graveyard', 'Exile', 'PhasedOut'];
/** The cards an object is: none for a token or a copy, every card of a merged permanent (CR 725). */
const cardsOf = (object) => (object?.mergedCards?.length ? object.mergedCards : object ? [object] : [])
  .filter(card => !card.isToken && !card.isCopy);

/** Where every real card of the game is: its id to `{ name, owner, places }`. */
export const cardPlaces = (state) => {
  const found = new Map();
  if (!state) return found; // no match on the table yet
  const add = (object, place) => cardsOf(object).forEach(card => {
    const id = card.instanceId, entry = id && found.get(id);
    if (entry) entry.places.push(place);
    else if (id) found.set(id, { name: card.name, owner: card.owner || null, places: [place] });
  });
  for (const seat of seatsOf(state)) {
    for (const zone of ZONES) for (const card of state[zoneKey(seat, zone)] || []) add(card, `${seat} ${zone}`);
    const command = state[zoneKey(seat, 'CommandZone')];
    if (command?.inZone) add(command.commander, `${seat} CommandZone`);
    for (const more of command?.additional || []) if (more?.inZone) add(more.commander, `${seat} CommandZone`);
  }
  for (const item of state.stack || []) {
    const card = item?.card;
    if (card && !item.isCopy && !item.isTrigger && !item.isAbility && !card.isTrigger && !card.isAbility) add(card, 'the stack');
  }
  return found;
};

/** The cards in more than one place: `[{ id, name, places }]`, empty in a sound game. */
export const doubledCards = (state) => [...cardPlaces(state)].filter(([, at]) => at.places.length > 1)
  .map(([id, { name, places }]) => ({ id, name, places }));
