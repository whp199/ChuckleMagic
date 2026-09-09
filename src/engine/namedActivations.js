// A leaf shared by the statics scan, mana solver, and activation boundaries.
// A prohibition does not remove abilities or counter an ability already on
// the stack; it only stops announcing another activation of that source.
export const namedActivationProhibitionServed = sentence =>
  /^activated abilities of sources with the chosen name can['’]?t be activated\.?$/i.test(String(sentence || '').trim());

export const namedActivationLockError = (card, staticsMap) => {
  const lock = staticsMap?.get?.(card?.instanceId)?.namedActivationLockedBy?.[0];
  return lock ? `"${lock.name}" named "${lock.chosenCardName}"; activated abilities of "${card.name}" can't be activated.` : null;
};

export const activationRestrictionError = (card, staticsMap) => {
  if (card?.phasedOut) return 'A phased-out permanent cannot activate abilities.';
  if (card?.activationLocked) return `"${card.name}"'s activated abilities can't be activated this turn.`;
  return namedActivationLockError(card, staticsMap);
};
