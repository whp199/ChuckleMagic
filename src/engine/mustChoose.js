// What a player may not leave out. A window that offers "none" beside its
// cards has to know when the rules allow that answer: a search for a card of
// no stated quality finds one (CR 701.23d), and an instruction without "may"
// is followed as far as it can be (CR 609.3).

// "a card" is found; "a creature card", "a card not named …" and "up to
// three cards" may come up short (CR 701.23b).
export const searchMustFind = (spec) => !!spec?.filter?.any && Number(spec.amount ?? 1) === 1 &&
  Object.entries(spec.filter).every(([key, value]) => key === 'any' || !value);

/** The words that leave a choice, and a text cut where its sentences end. */
export const OPTIONAL = /\b(?:may|up to|any number of)\b/i;
export const sentencesOf = (text) => String(text || '').replace(/\([^)]*\)/g, ' ').split(/(?<=[.;])\s+|\n+/);

/** Whether a text's own words for taking a card out of a graveyard leave no choice about it. */
export const returnIsMandatory = (text) => {
  const said = sentencesOf(text).filter(s => /\b(?:return|put)\b.*\bgraveyards?\b/i.test(s));
  return said.length > 0 && !said.some(s => OPTIONAL.test(s));
};
