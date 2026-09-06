// This is a deck-construction permission, not an ability that resolves.
export const printedCommanderPermission=(card,text=card?.rulesText)=>String(text||'').split('\n')
 .some(line=>line.trim().toLowerCase()===`${card?.name} can be your commander.`.toLowerCase());
