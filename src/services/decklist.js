// Decklist text parsing (0.3.1 S2).
//
// Extracted from DeckImporter so it can be tested directly: since Moxfield put
// its public API behind Cloudflare bot protection, pasting text is the PRIMARY
// import route, not a fallback. It has to handle whatever real exports look
// like.
//
// Formats seen in the wild:
//   1 Sol Ring
//   1x Sol Ring
//   Sol Ring
//   1 Felidar Guardian (PLST) AER-19        <- collector number with letters
//   1 Oltec Matterweaver (PW24) 12 *F*      <- foil marker AFTER the collector
//   1 Shadowy Backstreet (PMKM) 268s        <- collector number with a suffix
//   1 Blightstep Pathway / Searstep Pathway <- double-faced; Scryfall wants the front
//   Deck / Sideboard / Commander            <- section headers to skip

const SECTION_HEADER = /^(deck|sideboard|commander|companion|maybeboard|lands?|creatures?|artifacts?|enchantments?|instants?|sorceries|planeswalkers?)\s*:?\s*$/i;

/**
 * One decklist line -> { qty, name }, or null when the line carries no card
 * (blank, comment, or a section header).
 */
export const parseDecklistLine = (rawLine) => {
  let line = String(rawLine || '').trim();
  if (!line || line.startsWith('#') || line.startsWith('//')) return null;
  if (SECTION_HEADER.test(line)) return null;

  // Foil/etched markers and bracketed category tags come LAST in Moxfield's
  // export, so they must be stripped before the set code can anchor to $.
  line = line.replace(/\s*\*[FE]\*\s*$/i, '').replace(/\s*\[[^\]]*\]\s*$/, '').trim();
  // Then "(SET) <collector>" — the collector is not always numeric.
  line = line.replace(/\s*\([A-Za-z0-9]{2,6}\)(?:\s+\S+)?\s*$/, '').trim();

  const match = line.match(/^(\d+)\s*x?\s+(.+)$/i);
  const qty = match ? parseInt(match[1], 10) : 1;
  let name = (match ? match[2] : line).trim();
  if (!name) return null;

  // "Front / Back" or "Front // Back" -> the front face, which Scryfall resolves
  name = name.split(/\s+\/\/?\s+/)[0].trim();
  if (!name) return null;

  return { qty, name };
};

/** Decklist text -> flat array of card names, repeated by quantity. */
export const parseDecklist = (text) => {
  const cards = [];
  String(text || '').split(/\r?\n/).forEach(line => {
    const parsed = parseDecklistLine(line);
    if (!parsed) return;
    for (let i = 0; i < parsed.qty; i++) cards.push(parsed.name);
  });
  return cards;
};
