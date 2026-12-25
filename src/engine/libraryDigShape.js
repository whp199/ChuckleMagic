// EDHREC cluster 134 — the library dig, folded at parse time from its printed
// sentences into ONE `libraryDig` atom:
//
//   head   "Look at the top N cards of your library" / "Reveal the top N cards
//          of your library" / "reveal that many cards from the top of your
//          library" / "Reveal cards from the top of your library until you
//          reveal a land card"
//   picks  "You may put a land card from among them into your hand", "Put one
//          of them into your hand", "Put all land cards revealed this way into
//          your hand", "Put any number of Dinosaur creature cards from among
//          them onto the battlefield", "If you don't, put a card from among
//          them into your hand", …
//   rest   "Put the rest on the bottom of your library in a random order" /
//          "… in any order" / "the rest into your graveyard" / "the other on
//          the bottom of your library"
//
// One atom so the dig composes with the sentences around it — Professor
// Onyx's life loss, Experimental Augury's proliferate, Malevolent Rumble's
// Spawn — which the whole-text librarySelection shape cannot. The fold
// DECLINES (returns the sentences untouched) on any sentence inside the dig it
// does not know, on a filter the tutor vocabulary cannot read, and on a dig of
// more than one card with no rest clause: a half-read dig must stay unparsed.
//
// A leaf: the filter and X parsers are handed in, so this file imports nothing
// from the compiler.

const WORDS = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 };
const countOf = word => {
  const w = String(word || '').toLowerCase();
  if (w === 'x') return 'X';
  if (/^\d+$/.test(w)) return Number(w);
  return WORDS[w] ?? null;
};
const FILTER = "((?:[\\w'-]+[,\\s]+){0,6}?[\\w'-]+)";
// EDHREC cluster 349 — the keywords a dig's rider may grant until end of turn.
const GRANT_WORDS = '(?:indestructible|haste|hexproof|trample|flying|vigilance|lifelink|deathtouch|menace|first strike|double strike)';

// The head: how many cards, and whether they are revealed to the table.
const readHead = (sentence, parseX) => {
  // EDHREC cluster 349 — a gate's payoff: "If you do, look at the top two
  // cards of your library. …" (Trail of Crumbs) folds into the gate's then.
  const gated = sentence.match(/^if you do, (look at the top .+)$/i);
  if (gated) { const head = readHead(gated[1], parseX); return head ? { ...head, gated: true } : null; }
  let m = sentence.match(/^look at the top (?:(\w+) cards?|card) of your library(?:, where X is (.+))?$/i);
  if (m) {
    const amount = m[1] === undefined ? 1 : countOf(m[1]);
    if (amount === null || amount === 0) return null;
    return withX({ amount, reveal: 'none' }, m[2], parseX);
  }
  m = sentence.match(/^reveal the top (\w+) cards of your library(?:, where X is (.+))?$/i);
  if (m) {
    const amount = countOf(m[1]);
    // "Reveal the top card" stays the reveal-and-route template (Coiling Oracle).
    if (amount === null || (amount !== 'X' && amount < 2)) return null;
    return withX({ amount, reveal: 'all' }, m[2], parseX);
  }
  // EDHREC cluster 543 — "Exile the top ten cards of your library" (Tezzeret,
  // Master of the Bridge's −8): a dig whose cards are exiled, read only with
  // the one pick that follows it there (foldOne).
  m = sentence.match(/^exile the top (\w+) cards of your library$/i);
  if (m) {
    const amount = countOf(m[1]);
    return Number.isInteger(amount) && amount >= 2 ? { amount, reveal: 'all', exiled: true } : null;
  }
  if (/^reveal that many cards from the top of your library$/i.test(sentence)) return { amount: 'thatMuch', reveal: 'all' };
  m = sentence.match(/^reveal cards from the top of your library until you reveal an? (.+?) card$/i);
  if (m) return { until: m[1], reveal: 'all' };
  // EDHREC cluster 549 — a counted reveal: "until you reveal two land cards"
  // (Skyserpent Seeker), "X land cards, where X is …" (The Ring Goes South),
  // X itself (Open the Way); and an opponent's library: "Target opponent
  // reveals cards from the top of their library until they reveal three
  // creature cards" (Tasha, Unholy Archmage's −6) or "… a creature card"
  // (Telemin Performance).
  m = sentence.match(/^(?:then )?reveal cards from the top of your library until you reveal (\w+) (.+?) cards(?:, where X is (.+))?$/i);
  if (m) return countedHead(m[1], m[2], m[3], parseX, {});
  m = sentence.match(/^target opponent reveals cards from the top of their library until they reveal (?:an? (.+?) card|(\w+) (.+?) cards)$/i);
  if (m) return m[1] ? { until: m[1], reveal: 'all', from: 'targetOpponent' } : countedHead(m[2], m[3], undefined, parseX, { from: 'targetOpponent' });
  // … and the player a trigger names: "that player reveals cards … until they
  // reveal a creature card" (Curse of Unbinding: the enchanted player whose upkeep it is).
  m = sentence.match(/^that player reveals cards from the top of their library until they reveal an? (.+?) card$/i);
  if (m) return { until: m[1], reveal: 'all', from: 'thatPlayer' };
  return null;
};
const countedHead = (word, phrase, definition, parseX, extra) => {
  const count = countOf(word);
  if (count === null || (count !== 'X' && count < 2)) return null;
  const head = { until: phrase, count, reveal: 'all', ...extra };
  if (count !== 'X') return definition ? null : head;
  const xFrom = definition ? parseX(definition) : { kind: 'costX' };
  return xFrom ? { ...head, xFrom } : null;
};
const withX = (head, definition, parseX) => {
  if (head.amount !== 'X') return definition ? null : head;
  if (!definition) return { ...head, xFrom: { kind: 'costX' } };
  const xFrom = parseX(definition);
  return xFrom ? { ...head, xFrom } : null;
};

// The count at the head of a pick's filter phrase: "a"/"an" (one card),
// "up to N", "N", or "any number of". Null when the phrase and the noun's
// number disagree, or a plural names no count.
const pickCount = (phrase, noun, may) => {
  const plural = /s$/i.test(noun);
  let m = phrase.match(/^an? (.+)$/i);
  if (m) return plural ? null : { phrase: m[1], min: may ? 0 : 1, max: 1 };
  m = phrase.match(/^up to (\w+) (.+)$/i);
  if (m) { const n = countOf(m[1]); return Number.isInteger(n) && n > 0 ? { phrase: m[2], min: 0, max: n } : null; }
  m = phrase.match(/^any number of (.+)$/i);
  if (m) return plural ? { phrase: m[1], min: 0, max: 'any' } : null;
  m = phrase.match(/^(\w+) (.+)$/i);
  const n = m && countOf(m[1]);
  if (Number.isInteger(n) && n > 1) return plural ? { phrase: m[2], min: may ? 0 : n, max: n } : null;
  // No count word: the singular "put an Elf card" is always printed with its
  // article, so a bare phrase is not a pick this reads.
  return null;
};

// A pick sentence: a slot, a rider on the slot before it, or null.
const readPick = (sentence, { parseFilter, single, until }) => {
  const filter = phrase => parseFilter(phrase);
  let m;
  if (until) {
    // EDHREC cluster 549 — the counted reveal's cards ("put those land cards
    // onto the battlefield tapped", "put the nonland cards revealed this way
    // into your hand"), and an opponent's revealed card "under your control".
    m = sentence.match(/^put that card (onto the battlefield( tapped)?( under your control)?|into your hand)$/i) ||
      (until === 'counted' && (sentence.match(/^put (?:those|all|the) (?:[\w'-]+ )*?cards(?: revealed this way)? (onto the battlefield( tapped)?( under your control)?|into your hand)$/i)));
    return m ? { slot: { filter: null, min: 1, max: 'all', to: /battlefield/i.test(m[1]) ? 'battlefield' : 'hand', tapped: Boolean(m[2]), ...(m[3] ? { underYourControl: true } : {}) } } : null;
  }
  m = sentence.match(/^(you may )?reveal an? creature card of the chosen type from among them and put it into your hand$/i);
  if (m) return { slot: { filter: { types: ['creature'] }, chosenType: true, min: m[1] ? 0 : 1, max: 1, to: 'hand' }, revealsPick: true };
  m = sentence.match(/^put (\w+) of (?:them|those cards) into your hand$/i);
  if (m) {
    const n = countOf(m[1]);
    return Number.isInteger(n) && n > 0 ? { slot: { filter: { any: true }, min: n, max: n, to: 'hand' } } : null;
  }
  // EDHREC cluster 286 — and capped by mana value ("Put all Goblin creature
  // cards with mana value 5 or less from among them onto the battlefield",
  // Muxus, Goblin Grandee).
  m = sentence.match(new RegExp(`^put all ${FILTER} cards( with mana value (\\d+) or less)? (?:revealed this way|from among them) (into your hand|onto the battlefield( tapped)?)$`, 'i'));
  if (m) {
    const f = filter(m[1]);
    const cap = m[3] === undefined ? {} : { mvMax: Number(m[3]) };
    return f ? { slot: { filter: f, ...cap, min: 0, max: 'all', to: /hand/i.test(m[4]) ? 'hand' : 'battlefield', tapped: Boolean(m[5]) }, revealsPick: true } : { fail: true };
  }
  m = sentence.match(new RegExp(`^(you may )?put any number of ${FILTER} cards( with mana value (X|\\d+) or less)? from among them onto the battlefield( tapped)?$`, 'i'));
  if (m) {
    const f = filter(m[2]);
    if (!f) return { fail: true };
    const cap = m[4] === undefined ? {} : { mvMax: /x/i.test(m[4]) ? 'X' : Number(m[4]) };
    return { slot: { filter: f, ...cap, min: 0, max: 'any', to: 'battlefield', tapped: Boolean(m[5]) }, revealsPick: true };
  }
  m = sentence.match(new RegExp(`^(you may )?put an? ${FILTER} card and/or an? ${FILTER} card from among them (onto the battlefield|into your hand)( tapped)?$`, 'i'));
  if (m) {
    const a = filter(m[2]), b = filter(m[3]);
    if (!a || !b) return { fail: true };
    const to = /hand/i.test(m[4]) ? 'hand' : 'battlefield', tapped = Boolean(m[5]), min = m[1] ? 0 : 1;
    return { slots: [{ filter: a, min, max: 1, to, tapped }, { filter: b, min, max: 1, to, tapped }], revealsPick: true };
  }
  // Last: its filter phrase would swallow "any number of …" and "all …". The
  // count leads the phrase ("a land card", "up to two land cards", "two
  // creature cards", "any number of Elf cards") and is read off before the
  // filter; a plural with no count is refused rather than read as one card.
  // EDHREC cluster 349 — "… and put the revealed cards into your hand"
  // (Karumonix), and "onto the battlefield tapped and attacking" (Winota).
  // EDHREC cluster 555 — and "onto the battlefield with three +1/+1 counters
  // on it" (Undercity's Throne of the Dead Three): one card, its counters.
  m = sentence.match(new RegExp(`^(you may )?(reveal|put) ${FILTER} (cards?) from among them(?: and put (?:it|that card|them|those cards|the revealed cards))? (into your hand|onto the battlefield)( tapped and attacking| tapped)?(?: with (\\w+) \\+1/\\+1 counters? on it)?$`, 'i'));
  if (m) {
    const counted = pickCount(m[3], m[4], !!m[1]);
    const f = counted && filter(counted.phrase);
    const counters = m[7] === undefined ? null : countOf(m[7]);
    if (m[7] !== undefined && (!/battlefield/i.test(m[5]) || !Number.isInteger(counters) || counters < 1 || counted?.max !== 1)) return { fail: true };
    return f ? { slot: { filter: f, min: counted.min, max: counted.max, to: /hand/i.test(m[5]) ? 'hand' : 'battlefield', tapped: Boolean(m[6]),
      ...(/attacking/i.test(m[6] || '') ? { attacking: true } : {}), ...(counters ? { entryCounters: { type: '+1/+1', amount: counters } } : {}) },
      revealsPick: /reveal/i.test(m[2]) } : { fail: true };
  }
  if (/^if you don't, put a card from among them into your hand$/i.test(sentence))
    return { slot: { filter: { any: true }, min: 1, max: 1, to: 'hand', ifPreviousNone: true } };
  // EDHREC cluster 349 — "It gains indestructible until end of turn" (Winota): the card the slot put onto the battlefield.
  // EDHREC cluster 555 — or "until your next turn" (Throne of the Dead Three's hexproof).
  m = sentence.match(new RegExp(`^(?:it|that creature) gains (${GRANT_WORDS}(?:(?:, | and |, and )${GRANT_WORDS})*) until (end of turn|your next turn)$`, 'i'));
  if (m) return { rider: { grant: m[1].toLowerCase().split(/, and |, | and /), ...(/next/i.test(m[2]) ? { grantUntilNextTurn: true } : {}) } };
  m = sentence.match(/^if that card has mana value (\d+) or less, it enters with (\w+) additional \+1\/\+1 counters? on it$/i);
  if (m) {
    const n = countOf(m[2]);
    return Number.isInteger(n) && n > 0 ? { rider: { entryCounters: { type: '+1/+1', amount: n, mvMax: Number(m[1]) } } } : null;
  }
  // EDHREC cluster 540 — "If an Equipment is put onto the battlefield this
  // way, you may attach it to a creature you control" (Armored Skyhunter):
  // asked once the card has entered (engine/attachMoves.js).
  if (/^if an equipment is put onto the battlefield this way, you may attach it to a creature you control$/i.test(sentence))
    return { attach: { host: 'creature', optional: true } };
  if (single) {
    m = sentence.match(new RegExp(`^if it's an? ${FILTER} card, you may put it onto the battlefield( tapped)?$`, 'i'));
    if (m) {
      const f = filter(m[1]);
      return f ? { slot: { filter: f, min: 0, max: 1, to: 'battlefield', tapped: Boolean(m[2]) } } : { fail: true };
    }
  }
  return null;
};

// A rest sentence: where the cards not picked go.
const readRest = (sentence, { single }) => {
  const s = sentence.replace(/^then /i, '');
  if (/^(?:put )?the rest(?: of (?:those|the|the revealed) cards)? on the bottom(?: of your library)? in a random order$/i.test(s)) return { to: 'bottom', order: 'random' };
  if (/^(?:put )?the rest(?: of (?:those|the|the revealed) cards)? on the bottom(?: of your library)? in any order$/i.test(s)) return { to: 'bottom', order: 'chosen' };
  // EDHREC cluster 549 — the revealing opponent's own graveyard (Tasha, Unholy Archmage's −6).
  if (/^that player puts the rest(?: of the revealed cards)? into their graveyard$/i.test(s)) return { to: 'graveyard', order: 'random', theirs: true };
  if (/^(?:put )?the rest into your graveyard$/i.test(s)) return { to: 'graveyard', order: 'random' };
  // EDHREC cluster 349 — "… and the rest into your hand" (Genesis Ultimatum),
  // and ", then shuffle" (Famished Worldsire: the rest stay, shuffled).
  if (/^(?:put )?the rest into your hand$/i.test(s)) return { to: 'hand', order: 'random' };
  if (/^shuffle(?: your library)?$/i.test(s)) return { to: 'shuffle', order: 'random' };
  if (/^(?:put )?the other on the bottom of your library$/i.test(s)) return { to: 'bottom', order: 'chosen' };
  if (/^put all cards revealed this way that weren't put onto the battlefield into your graveyard$/i.test(s)) return { to: 'graveyard', order: 'random' };
  if (/^(?:put )?all other cards revealed this way into your graveyard$/i.test(s)) return { to: 'graveyard', order: 'random' };
  // "You may put it onto the battlefield tapped. Otherwise, put it into your
  // hand" (Fecund Greenshell): whatever does not enter, a land left out too.
  if (single && /^(?:if you don't put the card onto the battlefield|otherwise), put it into your hand$/i.test(s)) return { to: 'hand', order: 'random' };
  return null;
};

// "Put one of them into your hand and the rest into your graveyard." — the
// pick and the rest printed as one sentence.
const splitRest = sentence => {
  const shuffled = sentence.match(/^(.+?),? then shuffle(?: your library)?$/i);
  if (shuffled) return [shuffled[1], 'then shuffle'];
  // EDHREC cluster 549 — "…, then put the rest of the revealed cards on the bottom …" (Fathom Trawl).
  const thenRest = sentence.match(/^(.+?), then (put the rest\b.*)$/i);
  if (thenRest) return [thenRest[1], thenRest[2]];
  const m = sentence.match(/^(.+?) and ((?:the (?:rest|other)|all other cards revealed this way)\b.*)$/i);
  return m ? [m[1], m[2]] : [sentence];
};

const foldOne = (sentences, start, helpers) => {
  const head = readHead(sentences[start], helpers.parseX);
  if (!head) return null;
  let untilFilter = null;
  if (head.until) {
    untilFilter = helpers.parseFilter(head.until);
    if (!untilFilter) return null;
  }
  const single = head.amount === 1;
  const slots = [];
  let rest = null, revealsPick = false, end = start + 1, attach = null;
  walk: for (let i = start + 1; i < sentences.length; i += 1) {
    for (const part of splitRest(sentences[i])) {
      const r = slots.length ? readRest(part, { single }) : null;
      if (r) { rest = r; end = i + 1; break walk; }
      const p = readPick(part, { parseFilter: helpers.parseFilter, single, until: untilFilter ? (head.count ? 'counted' : 'one') : false });
      // A pick shape whose filter cannot be read refuses the dig whole; an
      // unknown sentence ends it (and a dig of more than one card that ends
      // with no rest clause is declined below).
      if (p?.fail) return null;
      if (!p) break walk;
      if (p.attach) {
        const last = slots[slots.length - 1];
        if (!last || last.to !== 'battlefield' || last.max !== 1 || attach) return null;
        attach = p.attach;
      } else if (p.rider) {
        const last = slots[slots.length - 1];
        // EDHREC cluster 555 — a grant may follow a slot that put the card
        // with its counters (Throne of the Dead Three); one rider of each.
        if (!last || last.to !== 'battlefield' || last.max !== 1 || last.grant || (p.rider.entryCounters && last.entryCounters)) return null;
        slots[slots.length - 1] = { ...last, ...p.rider };
      } else {
        for (const slot of p.slots || [p.slot]) slots.push({ ...slot, text: part });
      }
      if (p.revealsPick) revealsPick = true;
      end = i + 1;
    }
  }
  if (!slots.length) return null;
  // EDHREC cluster 543 — an exiling dig is "put all … cards from among them
  // onto the battlefield" and nothing else: the cards not put stay exiled.
  if (head.exiled) {
    if (rest || slots.length !== 1 || slots[0].max !== 'all' || slots[0].to !== 'battlefield' || slots[0].mvMax !== undefined) return null;
    rest = { to: 'exile', order: 'random' };
  }
  // EDHREC cluster 543 — "Create a Treasure token for each card put into your
  // graveyard this way." (Dihada, Binder of Wills' −3): a rider of the rest
  // that went there, counted as the dig finishes.
  if (rest?.to === 'graveyard' && /^create a treasure token for each card put into your graveyard this way$/i.test(sentences[end] || '')) {
    rest = { ...rest, perGraveyardToken: 'Treasure' };
    end += 1;
  }
  if (slots.some(s => s.ifPreviousNone) && slots.findIndex(s => s.ifPreviousNone) !== slots.length - 1) return null;
  if (untilFilter) {
    if (!rest || slots.length !== 1) return null;
    slots[0] = { ...slots[0], filter: untilFilter };
    // EDHREC cluster 549 — an opponent's revealed cards enter under your
    // control (and only there: a hand would be the owner's); "under your
    // control" or "that player puts the rest" is only said of their library.
    const theirs = !!head.from;
    if (theirs ? slots[0].to !== 'battlefield' || (rest.to !== 'graveyard' && rest.to !== 'bottom') || (rest.to === 'bottom' && rest.order !== 'random')
      : slots[0].underYourControl || rest.theirs) return null;
    if (rest.to === 'graveyard' && theirs !== !!rest.theirs) return null;
    slots[0] = Object.fromEntries(Object.entries(slots[0]).filter(([k]) => k !== 'underYourControl'));
    if (rest.theirs) rest = Object.fromEntries(Object.entries(rest).filter(([k]) => k !== 'theirs'));
  }
  if (!rest) {
    // A one-card look with no rest clause leaves the card on top (Explorer's
    // Scope); anything larger must say where the rest go.
    if (!single) return null;
    rest = { to: 'top', order: 'random' };
  }
  // EDHREC cluster 540 — "When you put one or more Equipment onto the
  // battlefield this way, you may attach one of them to a Samurai you
  // control" (Gilgamesh, Master-at-Arms): the reflexive ability printed after
  // the rest clause belongs to the dig that put them there.
  const reflexive = !attach && slots.length === 1 && slots[0].to === 'battlefield' && typeof sentences[end] === 'string'
    ? sentences[end].match(/^when you put one or more equipment onto the battlefield this way, you may attach one of them to an? ([A-Z][a-z]+) you control$/i) : null;
  if (reflexive) { attach = { host: reflexive[1], optional: true, reflexive: true }; end += 1; }
  const raw = sentences.slice(start, end).join('. ');
  const atom = {
    kind: 'libraryDig',
    ...(head.until ? { until: true, ...(head.count ? { count: head.count } : {}), ...(head.from ? { from: head.from, ...(head.from === 'targetOpponent' ? { target: 'target opponent' } : {}) } : {}) } : { amount: head.amount }),
    ...(head.xFrom ? { xFrom: head.xFrom } : {}),
    reveal: head.reveal === 'all' ? 'all' : revealsPick ? 'picked' : 'none',
    slots,
    rest,
    ...(attach ? { attach } : {}),
    raw
  };
  // EDHREC cluster 349 — the gate's payoff, as the gate's "if you do" reads it.
  return { atom: head.gated ? { kind: 'ifYouDo', then: [atom], raw } : atom, end };
};

export const foldLibraryDigs = (sentences, helpers) => {
  if (!sentences.some(s => /\b(?:look at|reveals?|exile)\b.*\btop\b/i.test(s))) return sentences;
  const out = [];
  for (let i = 0; i < sentences.length; i += 1) {
    const folded = foldOne(sentences, i, helpers);
    if (!folded) { out.push(sentences[i]); continue; }
    out.push(folded.atom);
    i = folded.end - 1;
  }
  return out;
};
