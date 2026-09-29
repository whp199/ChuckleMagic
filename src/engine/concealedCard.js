// A face-down card in exile has no public characteristics. Keep its opaque
// object id for selection; private state retains the card for a later return.
export const publicExileCard = card => card?.faceDown ? {
  instanceId: card.instanceId, owner: card.owner, faceDown: true,
  name: 'Face-down card', typeLine: '', rulesText: '', manaCost: '', keywords: []
} : card;
