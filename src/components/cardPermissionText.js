/** Display beside a card whose current casting permission was checked. */
export const permissionManaNote = permission => {
  // EDHREC cluster 212 — a foretold card is cast for its foretell cost.
  if (permission?.foretell) return `Foretold: you may cast it for its foretell cost ${permission.foretell}.`;
  if (permission?.plotted) return 'Plotted: you may cast it without paying its mana cost, as a sorcery.';
  // EDHREC cluster 216 — an airbended card is cast for {2}.
  if (permission?.airbend) return `Airbended: you may cast it for ${permission.altCost} rather than its mana cost.`;
  if(permission?.sharedSource)return 'You may play one land or cast one spell from this shared pool this turn. You may spend mana as though it were any color to cast that spell.';
  if (permission?.free) return 'You may cast this card without paying its mana cost.';
  if (permission?.anyType) return 'You may spend mana of any type to cast this card, including colorless requirements.';
  if (permission?.anyColor) return 'You may spend mana as though it were any color to cast this card.';
  return '';
};

export const permissionManaLabel = permission => permission?.foretell ? `Foretold ${permission.foretell}` : permission?.plotted ? 'Plotted · free' : permission?.airbend ? `Airbended ${permission.altCost}` : permission?.free ? 'Cast free'
  : permission?.anyType ? 'Any mana' : permission?.anyColor ? 'Any color' : '';
