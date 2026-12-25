// EDHREC cluster 281 — Rooms (Duskmourn; CR 709.5): a split enchantment
// whose halves are doors. Casting a door is casting that half; the Room
// enters with that door unlocked, the other locked. A Room put onto the
// battlefield without being cast enters with both doors locked. A permanent
// Room has the characteristics of its unlocked doors only — a locked door's
// abilities do not exist, and with both locked it has no abilities at all.
// As a sorcery, its controller may pay a locked door's mana cost to unlock
// it (a special action); "When you unlock this door" triggers then, for that
// door only, and for the door it was cast by as the Room enters (CR 709.5h).
//
// The permanent keeps the whole card underneath (`splitPhysical`, as a cast
// half does) and `roomUnlocked`, the unlocked door indices; leaving the
// battlefield restores the card (castFaces.js restoreCastFace).
import { splitFacesOf, physicalOf, splitFaceCard } from './splitFaces';
import { spellManaValue } from './delayedMana';

/** Is this card (or permanent) a Room? */
export const isRoom = card => !!splitFacesOf(card) && /\bRoom\b/.test(String(physicalOf(card)?.typeLine || ''));

/** The unlocked door indices of a Room permanent. */
export const unlockedDoors = card => Array.isArray(card?.roomUnlocked) ? card.roomUnlocked : card?.castFace != null ? [card.castFace] : [];

/** The locked door indices of a Room permanent. */
export const lockedDoors = card => isRoom(card) ? [0, 1].filter(i => !unlockedDoors(card).includes(i)) : [];

/** A door's face (name, mana cost, text). */
export const doorFace = (card, index) => splitFacesOf(card)?.[index] || null;

const CHARACTERISTICS = ['name', 'typeLine', 'manaCost', 'cmc', 'rulesText', 'keywords', 'colors', 'color', 'castFace'];

/** The Room permanent `card` with exactly `doors` unlocked: its characteristics are theirs. */
export const roomWithDoors = (card, doors) => {
  const physical = physicalOf(card), faces = splitFacesOf(card);
  if (!faces) return card;
  const kept = { ...card };
  CHARACTERISTICS.forEach(k => { delete kept[k]; });
  const sorted = [...new Set(doors)].sort();
  if (sorted.length === 1) {
    const face = splitFaceCard(physical, sorted[0]);
    return { ...kept, ...Object.fromEntries(CHARACTERISTICS.map(k => [k, face[k]]).filter(([, v]) => v !== undefined)), splitPhysical: physical, roomUnlocked: sorted };
  }
  const unlocked = sorted.map(i => faces[i]);
  const colors = [...new Set(unlocked.flatMap(f => f.colors || []))];
  return { ...kept, name: sorted.length ? unlocked.map(f => f.name).join(' // ') : physical.name, typeLine: physical.typeLine,
    manaCost: unlocked.map(f => f.manaCost || '').join(' // '), cmc: unlocked.reduce((n, f) => n + spellManaValue({ manaCost: f.manaCost || '', xValue: 0 }), 0),
    rulesText: unlocked.map(f => f.rulesText || '').filter(Boolean).join('\n'), keywords: unlocked.flatMap(f => f.keywords || []),
    ...(colors.length ? { colors } : {}), splitPhysical: physical, roomUnlocked: sorted };
};

/** "Unlock costs you pay cost {N} less." (Inquisitive Glimmer; roomAction.js unlockCost). */
export const UNLOCK_DISCOUNT_LINE = /^unlock costs you pay cost \{(\d+)\} less\.?$/i;

/** "Return an enchantment card from your graveyard to your hand or unlock a locked door of a Room you control" (Ghostly Dancers; cardOrDoor.js). */
export const cardOrDoorAtom = text => {
  const m = /^return an? (artifact|creature|enchantment|land) card from your graveyard to your hand or unlock a locked door of a Room you control\.?$/i.exec(String(text || '').trim());
  return m && { kind: 'cardOrDoor', cardType: m[1].toLowerCase(), raw: text };
};
export const soleCardOrDoor = ability => ability?.kind === 'triggered' && ability.effects?.length === 1 && ability.effects[0].kind === 'cardOrDoor' ? ability.effects[0] : null;

/** A Room as it enters: the cast door unlocked, or both locked when it was not cast. */
export const roomOnEntry = card => {
  if (!isRoom(card) || Array.isArray(card?.roomUnlocked)) return card;
  return roomWithDoors(card, card.castFace != null ? [card.castFace] : []);
};
