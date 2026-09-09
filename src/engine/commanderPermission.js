// This is a deck-construction permission, not an ability that resolves.
export const printedCommanderPermission=(card,text=card?.rulesText)=>String(text||'').split('\n')
 .some(line=>line.trim().toLowerCase()===`${card?.name} can be your commander.`.toLowerCase());

export const chooseBackground = card => String(card?.rulesText || '').split('\n')
 .some(line => /^Choose a Background(?:\s*\([^]*\))?\s*$/i.test(line.trim()));

export const isBackground = card => /\blegendary\b/i.test(card?.typeLine || '')
 && /\benchantment\b/i.test(card?.typeLine || '') && /[—–-][^]*\bBackground\b/i.test(card?.typeLine || '');

export const canLeadDeck = card => !isBackground(card) && (printedCommanderPermission(card)
 || /\blegendary\b/i.test(card?.typeLine || '') && (/\bcreature\b/i.test(card.typeLine)
   || /\b(?:Vehicle|Spacecraft)\b/i.test(card.typeLine) && card.power != null && card.toughness != null));

export const backgroundPair = (commander, background) => canLeadDeck(commander)
 && chooseBackground(commander) && isBackground(background) && commander.name !== background.name;

export const backgroundChoices = (deck, commander) => [...new Map((deck || [])
 .filter(card => backgroundPair(commander, card)).map(card => [card.name, card])).values()];
