// Bestow changes the spell's types without changing its copiable values.
// Its effect ends on an illegal target, detachment, or a zone change.
export const bestowCard = card => {
  if (card?.bestowed) return card;
  const superTypes = String(card.typeLine || '').split(/\s+|—/)
    .filter(word => /^(legendary|snow|basic|world|ongoing)$/i.test(word));
  return { ...card, bestowed: true,
    bestowOriginal: { typeLine: card.typeLine, rulesText: card.rulesText },
    typeLine: [...superTypes, 'Enchantment', '—', 'Aura'].join(' '),
    rulesText: `Enchant creature\n${card.rulesText || ''}` };
};

export const endBestow = card => {
  if (!card?.bestowOriginal) return card;
  const next = { ...card, ...card.bestowOriginal };
  delete next.bestowed; delete next.bestowOriginal;
  delete next.attachedTo; delete next.attachedToName; delete next.attachRefused;
  return next;
};
