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
//   1 Tasha, Unholy Archmage *CMDR*         <- the list names its own commander
//   1x Atraxa (2x2) 190 [Commander{top}]    <- ... or files it under that category
//
// 0.97.0 — A LIST MAY SAY WHO LEADS IT. Until now the commander was only ever
// guessed: the first card in the list that the rules let lead a deck. That
// guess is wrong for a Rule 0 deck — a commander the rules do not allow (a
// planeswalker with no commander line, say) is passed over for the first
// legend in the ninety-nine. So the three ways a list already says it are
// read (`declaredCommanders`): the `*CMDR*` tag, a bracketed category that
// is exactly "Commander", and the lines under a "Commander" header. Brew Night
// writes the tag on a commander the rules would not have picked, and the
// list then means the same thing wherever it is pasted.

const SECTION_HEADER = /^(deck|sideboard|commanders?|companion|maybeboard|lands?|creatures?|artifacts?|enchantments?|instants?|sorceries|planeswalkers?)\s*:?\s*$/i;

// "*CMDR*" at the end of a line: this card leads the deck.
const COMMANDER_TAG = /\s*\*CMDR\*\s*$/i;

// A bracketed category names the commander only when it IS the word — alone,
// or with the flags one deck tool hangs on it ("Commander{top}") — and never
// when it merely opens with it: "[Commander Staples]" is a pile of Sol Rings,
// and reading it as a crown seats an artifact where a legend should be. A
// bracket may hold several categories, comma-separated; any one will do.
const COMMANDER_CATEGORY = /^\s*commanders?\s*(?:\{[^}]*\}\s*)*$/i;
const namesCommander = (bracket) => String(bracket).split(',').some(category => COMMANDER_CATEGORY.test(category));

/** The tag a list carries on the card that leads it. */
export const COMMANDER_MARK = '*CMDR*';

/**
 * One decklist line -> { qty, name }, or null when the line carries no card
 * (blank, comment, or a section header).
 */
export const parseDecklistLine = (rawLine) => {
  let line = String(rawLine || '').trim();
  if (!line || line.startsWith('#') || line.startsWith('//')) return null;
  if (SECTION_HEADER.test(line)) return null;

  // Foil/etched markers, the commander tag and bracketed category tags come
  // LAST in an export, in whatever order the tool writes them, so they are
  // taken off the end until none is left — before the set code can anchor to $.
  let commander = false;
  for (;;) {
    const before = line;
    if (COMMANDER_TAG.test(line)) { commander = true; line = line.replace(COMMANDER_TAG, ''); }
    line = line.replace(/\s*\*[FE]\*\s*$/i, '');
    const category = line.match(/\s*\[([^\]]*)\]\s*$/);
    if (category) {
      if (namesCommander(category[1])) commander = true;
      line = line.slice(0, category.index);
    }
    line = line.trim();
    if (line === before) break;
  }
  // Then "(SET) <collector>" — the collector is not always numeric.
  line = line.replace(/\s*\([A-Za-z0-9]{2,6}\)(?:\s+\S+)?\s*$/, '').trim();

  const match = line.match(/^(\d+)\s*x?\s+(.+)$/i);
  const qty = match ? parseInt(match[1], 10) : 1;
  let name = (match ? match[2] : line).trim();
  if (!name) return null;

  // "Front / Back" or "Front // Back" -> the front face, which Scryfall resolves
  name = name.split(/\s+\/\/?\s+/)[0].trim();
  if (!name) return null;

  return commander ? { qty, name, commander: true } : { qty, name };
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

// A commander is one card, or two that share the command zone. A "Commander"
// header with more under it than that is not naming the commander: it is a
// list somebody headed with the format's name, and it says nothing.
const COMMAND_ZONE = 2;

/**
 * The cards a decklist itself says lead it, by name, tagged ones first: a
 * line tagged `*CMDR*`, a line filed under a bracketed "Commander" category,
 * and the one or two lines under a "Commander" header (up to the next header
 * or the blank line that ends the section). Empty for a list that does not
 * say — most do not, and the caller then works it out as it always has.
 */
export const declaredCommanders = (text) => {
  const { tagged, headed } = declarations(text);
  return [...new Set([...tagged, ...headed.map(one => one.name)])];
};

// Every declaration in a list: the names its own lines tag, and the lines a
// "Commander" header covers (with where each is, for `tagDeclared`).
const declarations = (text) => {
  const tagged = [];
  const headed = [];
  let section = null;
  const close = () => {
    if (section && section.length && section.length <= COMMAND_ZONE) headed.push(...section);
    section = null;
  };
  String(text || '').split(/\r?\n/).forEach((raw, at) => {
    const line = raw.trim();
    if (!line) {
      // A blank line closes the section once it has said something.
      if (section && section.length) close();
      return;
    }
    const header = line.match(SECTION_HEADER);
    if (header) {
      close();
      section = /^commander/i.test(header[1]) ? [] : null;
      return;
    }
    const parsed = parseDecklistLine(raw);
    if (!parsed) return;
    if (parsed.commander) tagged.push(parsed.name);
    if (section) section.push({ name: parsed.name, at, tagged: parsed.commander === true });
  });
  close();
  return { tagged, headed };
};

/**
 * The same list with every commander a HEADER declared tagged on its own
 * line as well. A header's word lasts only as long as the blank line under
 * it: a list tidied for keeping (blank lines out, as the Deck Box does) runs
 * the commander's line into the ninety-nine, and the header then heads a
 * hundred cards and names nobody. The tag is on the line and survives. A
 * list with nothing to tag comes back as the very same text.
 */
export const tagDeclared = (text) => {
  const source = String(text || '');
  const marks = declarations(source).headed.filter(one => !one.tagged);
  if (!marks.length) return source;
  const lines = source.split(/\r?\n/);
  for (const { at } of marks) lines[at] = `${lines[at].replace(/\s+$/, '')} ${COMMANDER_MARK}`;
  return lines.join('\n');
};
