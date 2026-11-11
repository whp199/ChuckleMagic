// A face-down card in exile has no public characteristics. Keep its opaque
// object id for selection; private state retains the card for a later return.
// EDHREC cluster 212 — a foretold card's owner may look at it (`viewer`).
// EDHREC cluster 239 — and a hidden-away card's hider (engine/hideaway.js).
// EDHREC cluster 532 — and a card exiled face down for one player to play
// (Gonti, Night Minister; Thief of Sanity): the player its permission names
// may look at it for as long as it remains exiled (CR 406.3).
import { seesHiddenCard } from './hideaway';

/** May this seat look at this face-down stolen card? Only the one permitted to play it. */
export const seesStolenCard = (card, viewer) => !!card?.faceDown && !!viewer && !!card.castPermission?.faceDown && card.castPermission.by === viewer;

export const publicExileCard = (card, viewer = null) => card?.faceDown && viewer && card.castPermission?.foretell && card.castPermission.by === viewer
  ? { ...card, foretoldPeek: true } : seesHiddenCard(card, viewer) ? { ...card, hideawayPeek: true } : seesStolenCard(card, viewer) ? { ...card, stolenPeek: true } : card?.faceDown ? {
  instanceId: card.instanceId, owner: card.owner, faceDown: true,
  name: 'Face-down card', typeLine: '', rulesText: '', manaCost: '', keywords: []
} : card;
