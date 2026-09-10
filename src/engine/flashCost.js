// An additional casting cost that grants timing permission (Rout's cycle).
// Keep the reader independent of the compiler and continuous-effect layer.
export const FLASH_COST_LINE=/^you may cast this spell as though it had flash if you pay ((?:\{[^}]+\})+) more to cast it\.?$/i;
export const printedFlashCost=card=>String(card?.rulesText||'').replace(/\([^)]*\)/g,'').split('\n')
 .map(line=>line.trim().match(FLASH_COST_LINE)?.[1]).find(Boolean)||null;
