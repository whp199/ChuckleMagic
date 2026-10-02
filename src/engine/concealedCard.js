// A face-down card in exile has no public characteristics. Keep its opaque
// object id for selection; private state retains the card for a later return.
// EDHREC cluster 212 — a foretold card's owner may look at it (`viewer`).
// EDHREC cluster 239 — and a hidden-away card's hider (engine/hideaway.js).
import { seesHiddenCard } from './hideaway';

export const publicExileCard = (card, viewer = null) => card?.faceDown && viewer && card.castPermission?.foretell && card.castPermission.by === viewer
  ? { ...card, foretoldPeek: true } : seesHiddenCard(card, viewer) ? { ...card, hideawayPeek: true } : card?.faceDown ? {
  instanceId: card.instanceId, owner: card.owner, faceDown: true,
  name: 'Face-down card', typeLine: '', rulesText: '', manaCost: '', keywords: []
} : card;
