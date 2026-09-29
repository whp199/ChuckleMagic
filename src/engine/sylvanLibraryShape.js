// Draws, then chooses cards actually drawn this turn that are still in hand.
export const sylvanLibraryText = text => /^you may draw two additional cards\. if you do, choose two cards in your hand drawn this turn\. for each of those cards, pay 4 life or put the card on top of your library\.?$/i.test(String(text || '').trim());
export const sylvanLibraryShape = ability => ability?.effects?.length === 1 && ability.effects[0].kind === 'drawAndReturn' &&
  ability.effects[0].draw === 2 && ability.effects[0].choose === 2 && ability.effects[0].life === 4 ? ability.effects[0] : null;
