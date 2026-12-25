// Brew Night (0.96.0) — what a card tile says about its card.
//
// The room shows hundreds of cards an evening and says the same few things
// about each: how rare this printing is, what it costs, how widely it is
// played, whether the rules engine runs it. Those answers are worked out
// here, as plain values, so the tile (CardFace.jsx) only draws and a node
// test can pin every label without a browser.
//
// Nothing here is said by colour alone. Rarity is a letter, price is a
// number, popularity is a word — the tones are an accent on top, because High
// Contrast removes glows and a colour-blind player never had them.
//
// Plain .js: helpers cannot be exported from a .jsx beside a component.

const RARITIES = {
  common: { key: 'common', letter: 'C', word: 'Common' },
  uncommon: { key: 'uncommon', letter: 'U', word: 'Uncommon' },
  rare: { key: 'rare', letter: 'R', word: 'Rare' },
  mythic: { key: 'mythic', letter: 'M', word: 'Mythic rare' },
  special: { key: 'special', letter: 'S', word: 'Special' },
  bonus: { key: 'special', letter: 'S', word: 'Bonus' }
};

/** The printing's rarity as a key for the mat, a letter for the chip and a word for a reader. */
export const rarityOf = (card) => RARITIES[card?.rarity] || { key: 'none', letter: '·', word: 'No rarity' };

/**
 * The picture to draw at a size ('thumb' | 'grid' | 'display'), front or back.
 * '' when the card has none — the tile then draws the card as text, which is
 * a first-class path: an offline pool and every test fixture have no art.
 */
export const faceImage = (card, size = 'grid', face = 'front') => {
  if (!card) return '';
  if (face === 'back') return card.backImages?.[size] || card.backImageUrl || '';
  return card.images?.[size] || card.imageUrl || '';
};

/** Does the card have a second face with a picture of its own? */
export const hasTwoFaces = (card) => !!(card?.backImages?.grid || card?.backImageUrl);

/** Dollars as the room writes them: cents under ten dollars, whole dollars from a hundred. */
export const formatUsd = (amount) => {
  if (amount === null || amount === undefined || !Number.isFinite(Number(amount))) return '$?';
  const n = Number(amount);
  if (n >= 100) return `$${Math.round(n).toLocaleString('en-US')}`;
  return `$${n.toFixed(2)}`;
};

/** The card's price label; `$?` when Scryfall has no price for this printing. */
export const priceLabel = (card) => formatUsd(card?.usd ?? card?.usdFoil ?? card?.usdEtched ?? null);

// The same three lines the deck's Fresh figure is drawn from (deckRules.js).
const STAPLE_RANK = 300;
const FRESH_RANK = 1000;
const DEEP_CUT_RANK = 5000;

/**
 * How widely the card is played, from Scryfall's copy of its EDHREC rank:
 * a staple (top 300), played, fresh (past 1,000), a deep cut (past 5,000), or
 * unranked. `text` is the rank itself; `word` is what a reader is told.
 */
export const rankLabel = (card) => {
  const rank = card?.edhrecRank;
  if (rank === null || rank === undefined || !Number.isFinite(rank)) {
    return card?.known?.rank === false
      ? { tone: 'quiet', text: '#?', word: 'Rank not known' }
      : { tone: 'fresh', text: 'unranked', word: 'Unranked — almost nobody plays it' };
  }
  const text = `#${rank.toLocaleString('en-US')}`;
  if (rank <= STAPLE_RANK) return { tone: 'quiet', text, word: 'A staple' };
  if (rank <= FRESH_RANK) return { tone: 'quiet', text, word: 'Widely played' };
  if (rank <= DEEP_CUT_RANK) return { tone: 'fresh', text, word: 'Off the beaten path' };
  return { tone: 'fresh', text, word: 'A deep cut' };
};

const SUPPORT = {
  full: { tone: 'good', letter: '✓', word: 'Engine-run', detail: 'The rules engine plays this card itself.' },
  partial: { tone: 'warn', letter: '½', word: 'Partly engine-run', detail: 'The engine plays part of this card; the AI judge resolves the rest.' },
  none: { tone: 'bad', letter: '!', word: 'Needs the AI judge', detail: 'The engine does not play this card itself. It does nothing in Practice Mode.' },
  unknown: { tone: 'quiet', letter: '?', word: 'Not measured', detail: 'Newer than the engine’s last measurement.' }
};

/** An engine-support level as a tone, a mark, a word and a sentence: its own where the card is known to play wrongly. */
export const supportMark = (level, fault = '') => {
  const mark = SUPPORT[level] || SUPPORT.unknown;
  return fault ? { ...mark, detail: `Known fault: ${fault}` } : mark;
};

/** Which frame tint a card drawn as text takes: its colour, 'multi', 'land' or 'none'. */
export const frameTint = (card) => {
  if (/\bLand\b/.test(card?.typeLine || '')) return 'land';
  const colors = card?.colorIdentity?.length ? card.colorIdentity : (card?.colors || []);
  if (colors.length === 0) return 'none';
  if (colors.length > 1) return 'multi';
  return colors[0];
};

/** Power and toughness as the corner box prints them, or the loyalty, or ''. */
export const cornerStat = (card) => {
  if (card?.power !== null && card?.power !== undefined && card?.toughness !== null && card?.toughness !== undefined) return `${card.power}/${card.toughness}`;
  if (card?.loyalty !== null && card?.loyalty !== undefined && card?.loyalty !== '') return String(card.loyalty);
  return '';
};
