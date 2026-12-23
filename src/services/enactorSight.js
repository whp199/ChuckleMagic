// What the model that resolves an unread card may see, and what of its reply
// the table may read.
//
// The enactor plays the judge: it is handed one spell, ability or trigger and
// answers with mutations. It used to be handed every hand at the table and,
// for any text with the word "library" in it, the whole library in its real
// order — and whatever it then wrote went into the game log, which every other
// seat's prompt repeats. Three things close that:
//
//   · `settleTargetPlayer(state, item)` runs before the model is asked. "Target
//     opponent reveals their hand" is about one player, and with several at
//     the table nobody's hand can be shown until that player is chosen.
//   · `enactorSight(state, item)` reads the resolving text and answers which
//     hidden cards it really looks at: a searched library, the top N cards, a
//     hand that is revealed or chosen from. Nothing else is shown. A hidden
//     card the text moves without looking is named by its PLACE
//     ("aiLibrary#1", "aiHand#random"), which `resolveHiddenPlaces` turns into
//     the card once the reply is back, so the model never learns what it was.
//   · `readEnactorReply(state, item, response)` validates the reply and strips
//     it of what the table may not know: a move from one hidden zone to
//     another is stamped `unrevealed` (the applier logs "a card"), a line that
//     names a hidden card loses the name, and after a private look the
//     model's own prose is not published at all.
//
// Pure apart from the one random pick "at random" asks for.

import { liveSeats, opponentsOf, seatsOf, zoneKey, isSeatId, labelFor, seatIsAi } from '../engine/seats';
import { legalPlayerTargets } from '../engine/playerProtection';
import { settlePlayerTarget } from '../engine/resolution';
import { validateEnactorMutations } from './aiValidation';
import { handOpen, hiddenCardsIn, namesAny, secretNames, withoutNames } from './hiddenInfo';

const NUMBER_WORDS = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, twelve: 12, fifteen: 15, twenty: 20 };
const PERMANENT = /\b(?:artifact|battle|creature|enchantment|land|planeswalker)\b/i;

const zoneOf = (state, seat, suffix) => state?.[zoneKey(seat, suffix)] || [];
const isWrapper = (item) => !!(item?.isTrigger || item?.isAbility || item?.card?.isTrigger || item?.card?.isAbility);

// ─── The text that is resolving ─────────────────────────────────────────────

// Text that is not an instruction of this resolution: reminders, abilities a
// token or a creature is given in quotation marks, costs already paid, and
// statics that let a player look "any time".
const NOT_NOW = /^(?:as an additional cost\b|you may [^.]*\brather than pay\b)|\bany time\b|\bwould (?:search|draw|reveal|discard)\b/i;
const PLACEHOLDER = /^(?:enters the battlefield|landfall|chapter|draw trigger)\b[^.]*\bof\b[^.]*\.?$/i;

/**
 * The sentences of the resolving object that happen as it resolves. A modal
 * cast keeps its chosen modes; a trigger that carries the whole card keeps the
 * triggered lines; a permanent spell does nothing but enter.
 */
const printedText = (item) => {
  const card = item?.card || {}, text = String(card.rulesText || '');
  return isWrapper(item) && (!text.trim() || PLACEHOLDER.test(text.trim())) ? card.ability?.raw || card.originalCard?.rulesText || text : text;
};
export const resolvingLines = (item) => {
  const card = item?.card || {};
  let text = printedText(item);
  text = text.replace(/[\u2018\u2019]/g, "'").replace(/\([^)]*\)/g, ' ').replace(/[\u201C\u201D]/g, '"');
  // The ETB wrapper opens with the entering card's name in quotation marks.
  text = text.replace(/"[^"\n]*"/g, ' ').replace(/^[^\n]*?\bTriggered ability of [^:\n]*:\s*/i, '');
  let lines = text.split('\n').map(l => l.trim()).filter(Boolean);
  const bullets = lines.filter(l => l.startsWith('•'));
  if (bullets.length && Array.isArray(item.chosenModes) && item.chosenModes.length) {
    const chosen = new Set(item.chosenModes.map(i => bullets[i]));
    lines = lines.filter(l => !l.startsWith('•') || chosen.has(l));
  }
  if (isWrapper(item)) {
    if (lines.length > 1) {
      const triggered = lines.filter(l => /\b(?:when|whenever|at the beginning)\b/i.test(l) || l.startsWith('•'));
      if ((item.isTrigger || card.isTrigger) && triggered.length) lines = triggered;
    }
  } else if (PERMANENT.test(card.typeLine || '') && !/\b(?:instant|sorcery)\b/i.test(card.typeLine || '')) {
    lines = lines.filter(l => /^as\b[^.]*\benters\b/i.test(l));
  }
  return lines.map(l => l.replace(/^•\s*/, '')
    // An ability's cost is paid before it resolves.
    .replace(/^(?=[^.:]*(?:\{|^[+\u2212-]?\d|\b(?:sacrifice|discard|pay|tap|exile|reveal|return|remove)\b))[^.:]{0,160}:\s*/i, ''));
};

const sentencesOf = (item) => resolvingLines(item).flatMap(l => l.split(/(?<=[.;])\s+/)).filter(s => s && !NOT_NOW.test(s));

// ─── Whose zone ─────────────────────────────────────────────────────────────

// "That creature's controller", "target artifact or enchantment's owner": the
// player who has a card, which only the board can tell.
const HOLDER = "(?:that|the|this|target) [a-z]+(?: [a-z]+){0,3}'s (?:controller|owner)";
const SUBJECT = new RegExp(`\\b(?:(?:another )?target (?:player|opponent)|each (?:other )?(?:player|opponent)|(?:all|any number of target) players|your opponents|defending player|(?:that|the chosen|chosen|enchanted) (?:player|opponent)|(?:its|their) (?:controller|owner)|${HOLDER}|(?:controller|owner) of (?:that|the|this|target)|target [a-z]+(?: [a-z]+){0,3} an opponent controls|an opponent|a player|you)\\b`, 'gi');
const WHOSE = `(?:your|their|his or her|its (?:controller|owner)'s|${HOLDER}'s|(?:another )?target (?:player|opponent)'s|(?:that|the chosen|chosen|enchanted|defending) (?:player|opponent)'s|each (?:other )?(?:player|opponent)'s|all (?:players|opponents)'|(?:a|an) (?:player|opponent)'s|that)`;
// A phrase that names the holder of a card, and one that only points back at a player already named.
const HELD = /\b(?:controller|owner)\b|\bcontrols$/;
const POINTS_BACK = /^(?:that|their|his)\b/;

/** Every id the item is aimed at, the player chosen for it among them. */
const aimedIds = (item) => [...(item?.targetCardIds || []), item?.targetCardId, ...(item?.modeTargets || []).map(t => t?.targetId),
  ...(item?.targetGroups || []).map(g => g?.targetId), item?.chosenSeat].filter(Boolean);

/** The players the item is aimed at who are still in the game. */
export const targetPlayersOf = (state, item) => {
  const live = liveSeats(state);
  return [...new Set(aimedIds(item).filter(id => isSeatId(id) && live.includes(id)))];
};

/** Reads "their", "that player's" and "each opponent's" to seats. */
const seatReader = (state, item) => {
  const live = liveSeats(state);
  const controller = live.includes(item.controller) ? item.controller : live[0];
  const others = opponentsOf(state, controller);
  const targets = targetPlayersOf(state, item);
  const aimedCards = aimedIds(item).filter(id => !isSeatId(id));
  const event = item.triggerContext || {};
  const only = (seats) => seats.filter(s => isSeatId(s) && live.includes(s));
  const lone = others.length === 1 ? others : [];
  const first = (...lists) => lists.find(l => l.length) || [];
  const holdersOf = (cards, key) => {
    const found = [];
    for (const id of cards.filter(Boolean)) {
      for (const seat of seatsOf(state)) {
        for (const zone of ['Battlefield', 'Graveyard', 'Exile', 'Hand']) {
          const card = zoneOf(state, seat, zone).find(c => c.instanceId === id);
          if (card) found.push(key === 'owner' ? card.owner || seat : seat);
        }
      }
      (state.stack || []).forEach(s => { if (s.card?.instanceId === id || s.instanceId === id) found.push(key === 'owner' ? s.card?.owner || s.controller : s.controller); });
    }
    return only([...new Set(found)]);
  };
  const defending = only([event.payload?.defender, ...(event.payload?.defenders || []), item.card?.ability?.targetSeat]);
  const eventSeat = only([event.payload?.player, event.subjectController]);
  // The player who has the card a phrase is about: the one the item is aimed
  // at, else the event's own, else the card the text is printed on. A target
  // that cannot be found belongs to nobody this can name, and "the only
  // opponent" is no answer to that: it may have been the caster's own.
  const holders = (phrase) => {
    const key = /\bowner\b/.test(phrase) ? 'owner' : 'controller';
    const source = item.card?.originalCard;
    if (/^this\b/.test(phrase)) return first(holdersOf([source?.instanceId], key), only([source?.owner]), [controller]);
    if (aimedCards.length) return holdersOf(aimedCards, key);
    const own = !event.subject && source && !/\btarget\b/i.test(resolvingLines(item).join(' ')) ? holdersOf([source.instanceId], key) : [];
    return first(holdersOf([event.subject?.instanceId], key), eventSeat, own, lone);
  };
  const read = (phrase, last) => {
    const p = String(phrase || '').toLowerCase();
    if (/^(?:your|you)$/.test(p)) return [controller];
    if (/^your opponents|^each (?:other )?opponent|^each other player|^all opponents/.test(p)) return others;
    if (/^each player|^all players|^any number/.test(p)) return targets.length && /^any/.test(p) ? targets : live;
    if (/defending/.test(p)) return first(defending, targets, lone);
    if (HELD.test(p)) return holders(p);
    if (/target|chosen/.test(p)) return first(targets, lone);
    if (/^(?:an?) (?:player|opponent)/.test(p)) return first(targets, lone);
    // "their", "that player's": the player the sentence last spoke of.
    if (last && (HELD.test(last) || !POINTS_BACK.test(last))) return read(last, null);
    return first(targets, defending, eventSeat, lone);
  };
  return { controller, read };
};

// ─── The player it is aimed at ──────────────────────────────────────────────

const AIMED = /\btarget (player|opponent)\b([^.;]*)/i;
// Two players, or a target its controller may leave out: the model is told
// nobody was named, and one question cannot answer either.
const NOT_ONE = /\b(?:another|other|up to one|any number of) target (?:player|opponent)\b|\btarget (?:players|opponents)\b/i;
// What a player would rather have happen to themselves, read from the words after "target player".
const WELCOME = /^(?: may)? (?:draws?\b|gains? (?!control\b.*\byou control\b)|creates?\b|untaps?\b|adds?\b|scr(?:y|ies)\b|search(?:es)?\b|shuffles?\b|becomes the monarch\b|takes an extra\b|investigates?\b|gets an? |puts? \w+ \+|controls(?: each)? gets? \+|controls gains? (?:lifelink|flying|vigilance|trample|haste|hexproof|indestructible|first strike|double strike|deathtouch|menace|reach|protection)\b)/i;
// The same, from the words before it: "untap all creatures target player controls", "prevent the next 1 damage that would be dealt to target player".
const HELPED = /(?:\buntap (?:all|each) [a-z]+ |\bprevent [^.;]*\bdealt to )$/i;
// What an AI seat is after, for the engine's usual choice of an opponent (engine/threat.js).
const PURPOSES = [[/^(?: may)? gains? control\b/i, 'passControl'], [/\bhands?\b|\bdiscards?\b/i, 'handPeek'], [/\blibrar|\btop (?:\w+ )?cards?\b/i, 'librarySteal'], [/\bgraveyards?\b/i, 'exileGraveyard'], [/\bcontrols?\b|\bsacrifices?\b/i, 'steal']];

const COLOR_WORDS = { white: 'W', blue: 'U', black: 'B', red: 'R', green: 'G' };
/**
 * The item with only the lines its event sets off. A trigger the engine cannot
 * read carries its whole card, and what the card's other abilities aim at is
 * not being aimed at now. Null when none of its lines fired.
 */
const firedOnly = (item) => {
  const source = item.card?.originalCard, event = item.triggerContext;
  if (!item.isTrigger || !source?.rulesText || item.card.ability || !['etb', 'cast'].includes(event?.eventType)) return item;
  const text = printedText(item);
  const names = [source.name, String(source.name || '').split(/,| \/\/ /)[0]].filter(Boolean).map(n => n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  const ownEntry = new RegExp(`\\bwhen(?:ever)? (?:this [a-z]+|${names.join('|')})\\b[^,.]*\\benters\\b`, 'i');
  const own = event.subject?.instanceId === source.instanceId, colors = event.subject?.colors || [];
  const fires = (line) => {
    if (event.eventType === 'etb') return !own || ownEntry.test(line);
    const said = /\bwhenever you cast an? ((?:white|blue|black|red|green)(?:(?:,| or|, or) (?:white|blue|black|red|green))*) spell\b/i.exec(line);
    return !said || said[1].toLowerCase().split(/[^a-z]+/).some(w => colors.includes(COLOR_WORDS[w]));
  };
  let keep = true;
  const kept = text.replace(/\([^)]*\)/g, ' ').split('\n').filter(line => { if (!/^\s*•/.test(line)) keep = fires(line); return keep; });
  return kept.some(line => /\b(?:when|whenever|at the beginning)\b/i.test(line)) ? { ...item, card: { ...item.card, rulesText: kept.join('\n') } } : null;
};

/**
 * The player an unread text names as its target, chosen before the model is
 * asked. Null when there is nothing to choose: the text aims at no player, or
 * at more than one, or a target is on the item already. Otherwise what
 * `settlePlayerTarget` returns: the stamped item with its state, or only a
 * state when the human is being asked or nobody can be targeted.
 */
export const settleTargetPlayer = (state, item, ctx = {}) => {
  const fired = firedOnly(item);
  if (!fired) return null;
  const text = sentencesOf(fired).join(' ');
  const said = AIMED.exec(text);
  if (!said || NOT_ONE.test(text) || targetPlayersOf(state, item).length) return null;
  // A second player named for something else is a second choice, and one answer cannot be both.
  const next = AIMED.exec(text.slice(said.index + said[0].length));
  if (next && (next[1].toLowerCase() !== said[1].toLowerCase() || WELCOME.test(next[2]) !== WELCOME.test(said[2]))) return null;
  const aimed = aimedIds(item).length > 0;
  // "Target player or planeswalker", and it is aimed at the planeswalker.
  if (aimed && /^ or planeswalker\b/i.test(said[2])) return null;
  const { controller } = item, source = item.card?.originalCard || item.card;
  const anyPlayer = said[1].toLowerCase() === 'player', welcome = WELCOME.test(said[2]) || HELPED.test(text.slice(0, said.index));
  const legal = legalPlayerTargets(state, controller, source).filter(s => anyPlayer || s !== controller);
  // The rest of the text still happens when its other targets are there.
  if (!legal.length && aimed) return null;
  const hint = item.triggerContext?.payload?.entryTargetHint;
  const others = legal.filter(s => s !== controller);
  const among = legal.includes(hint) ? [hint] : !seatIsAi(state, controller) ? legal
    : welcome && legal.includes(controller) ? [controller] : others.length ? others : legal;
  return settlePlayerTarget(state, item, {
    among, purpose: welcome ? 'gift' : PURPOSES.find(([re]) => re.test(said[2]))?.[1] || (/\blook at $/i.test(text.slice(0, said.index)) ? 'handPeek' : 'damage'),
    prompt: `"${source?.name || item.card?.name}": choose ${anyPlayer ? 'a player' : 'an opponent'} to target`,
    // A target on the item already keeps its place: the player is recorded beside it.
    stamp: aimed || Array.isArray(item.chosenModes) ? 'chosenSeat' : 'targetCardId'
  }, ctx);
};

const countOf = (word, item, sentence) => {
  const w = String(word || 'one').toLowerCase();
  const sum = /^(twice )?(\S+?)( plus one)?$/.exec(w);
  if (sum?.[1] || sum?.[3]) {
    const count = countOf(sum[2], item, sentence);
    return count === null ? null : count * (sum[1] ? 2 : 1) + (sum[3] ? 1 : 0);
  }
  if (NUMBER_WORDS[w]) return NUMBER_WORDS[w];
  if (/^\d+$/.test(w)) return Math.min(100, Number(w));
  // "where X is …" is a count of its own; the X paid and the damage dealt are not it.
  const own = /\bwhere X is (?!(?:the )?(?:amount of )?(?:combat )?damage)/i.test(sentence);
  const x = own || /^a number/.test(w) ? null : [item.xValue, item.card?.xValue, item.triggerContext?.payload?.amount].map(Number).find(n => Number.isFinite(n) && n > 0);
  return x ? Math.min(100, x) : null;
};
// How many cards are shown when the game cannot read how many the card means
// ("the top X cards, where X is the number of attacking creatures", "until you
// reveal a card that shares a type with it"). The model is told, and works the
// number out from the board; none of these cards counts as revealed.
const UNSURE_SHOWN = 10;
const counted = (word, item, sentence) => {
  const count = countOf(word, item, sentence);
  return { count: count ?? UNSURE_SHOWN, sure: count !== null };
};

// "… until you reveal a nonland card": how many cards from the top that is.
const untilCount = (library, condition) => {
  const want = Number(NUMBER_WORDS[/\b(two|three|four|five)\b/i.exec(condition)?.[1]?.toLowerCase()]) || 1;
  const words = String(condition).toLowerCase().replace(/\b(?:an?|one|two|three|four|five|you|they|that player|reveals?|exiles?|cards?|with|the|chosen)\b/g, ' ').trim();
  const types = words.split(/[^a-z]+/).filter(Boolean);
  if (!types.length || types.some(t => !/^(?:non)?(?:artifact|battle|creature|enchantment|instant|land|planeswalker|sorcery|basic|legendary|permanent|or|and)$/.test(t))) return { count: UNSURE_SHOWN, sure: false };
  const either = types.includes('or');
  const has = (line, t) => {
    const no = t.startsWith('non'), kind = no ? t.slice(3) : t;
    return (kind === 'permanent' ? PERMANENT.test(line) : line.includes(kind)) !== no;
  };
  const kinds = types.filter(t => t !== 'or' && t !== 'and');
  let hits = 0;
  for (let i = 0; i < library.length; i++) {
    const line = String(library[i]?.typeLine || '').toLowerCase();
    if (kinds[either ? 'some' : 'every'](t => has(line, t)) && ++hits === want) return { count: i + 1, sure: true };
  }
  return { count: library.length, sure: true };
};

// ─── The access ─────────────────────────────────────────────────────────────

const AMOUNT = '(?:twice )?[a-z0-9]+(?: plus one)?';
const COUNT = `(?:up to )?(?:the top (${AMOUNT}) cards?|the top cards?|(a number of|that many|${AMOUNT}) cards? from the top)`;
const RE = {
  search: new RegExp(`\\bsearch(?:es|ing)?\\b[^.]*?\\b(${WHOSE})\\s+((?:(?:graveyard|hand|library|libraries|and\\/or|and|or|,)\\s*)+)`, 'gi'),
  // "… reveals their hand and the top card of their library" is one verb.
  top: new RegExp(`\\b(looks? at|reveals?|exiles?|puts?)\\s+(?:[^.;]{0,60}?(?:,|\\band|\\bor)\\s+)?${COUNT} of (${WHOSE}) librar(?:y|ies)`, 'gi'),
  whole: new RegExp(`\\b(looks? at|reveals?)\\s+(?:all )?(?:the )?(?:cards in )?(${WHOSE}) librar(?:y|ies)`, 'gi'),
  until: new RegExp(`\\b(?:reveals?|exiles?)\\s+cards from the top of (${WHOSE}) librar(?:y|ies),? until\\s+([^.;]+)`, 'gi'),
  milled: /\bmills?\s+([a-z0-9]+|that many) cards?/gi,
  scry: /\b(?:scry|scries|surveils?)\s+([a-z0-9]+)/gi,
  hand: new RegExp(`\\b(looks? at|reveals?)\\s+(${WHOSE}) hands?\\b`, 'gi'),
  fromHand: new RegExp(`\\b(?:reveals?|chooses?)\\b([^.;]*?)\\b(?:from|in)\\s+(${WHOSE}) hands?\\b`, 'gi'),
  handToLibrary: new RegExp(`\\bputs?\\b([^.;]*?)\\bfrom (${WHOSE}) hands?\\b[^.;]*\\blibrar`, 'gi'),
  // Scroll Rack: how many and which is one choice, and it needs the whole hand.
  anyFromHand: new RegExp(`\\bexiles?\\b([^.;]*?\\bany number of cards) from (${WHOSE}) hands?\\b`, 'gi'),
  // "discards a card" is a count, and its owner chooses; "discards a land
  // card" is a choice among cards that somebody has to look at.
  typedDiscard: /\bdiscards?\s+(?:up to )?(?:an?|one|two|three|x|\d+)\s+((?!cards?\b|additional\b|random\b|more\b)[a-z][a-z ,-]*?)\bcards?\b/gi
};
const matches = (re, s) => [...s.matchAll(new RegExp(re.source, re.flags))];

/**
 * Which hidden cards this resolution looks at:
 *   hands     — `[{ seat, open }]`: that seat's whole hand; `open` when the
 *               text reveals it to every player;
 *   libraries — `[{ seat, kind: 'search'|'top'|'until', count, sure, open,
 *               takenOpen }]`: the searched library, or its top `count`
 *               cards; `open` when all of them are revealed, `takenOpen` when
 *               the card that is taken is; not `sure` when the game could not
 *               read the number and shows the first ten;
 *   exilesFaceDown — what it exiles goes face down;
 *   secret, quiet  — see the end of the function.
 */
export const enactorSight = (state, item) => {
  const { controller, read } = seatReader(state, item);
  const hands = new Map(), libraries = [];
  const seeHand = (seats, open) => seats.forEach(s => hands.set(s, { seat: s, open: open || !!hands.get(s)?.open }));
  const seeLibrary = (seats, row) => seats.forEach(seat => {
    const same = libraries.find(l => l.seat === seat && l.kind === row.kind);
    if (!same) libraries.push({ seat, sure: true, open: false, takenOpen: false, ...row, count: Math.min(row.count, zoneOf(state, seat, 'Library').length) });
    else { same.count = Math.max(same.count, Math.min(row.count, zoneOf(state, seat, 'Library').length)); same.open = same.open && row.open; same.sure = same.sure && (row.sure ?? true); }
  });
  const sentences = sentencesOf(item);
  let last = null;
  sentences.forEach((full, i) => {
    // "Whenever an opponent searches their library, …" is the event, not the
    // effect. It still says who "that player" is.
    const s = full.replace(/^(?:when|whenever|at)\b[^,]*,\s*/i, '');
    const spokenOf = (at) => {
      const before = [...s.slice(0, at).matchAll(SUBJECT)].map(m => m[0]).filter(p => !/^you$/i.test(p));
      const said = before.length ? before[before.length - 1].toLowerCase() : last;
      // "That player may search their library": the holder of a card, named the sentence before.
      return last && HELD.test(last) && /^that (?:player|opponent)$/.test(said) ? last : said;
    };
    const who = (phrase, at) => read(phrase, spokenOf(at));
    const rest = sentences.slice(i).join(' ');
    const takenOpen = /\breveals?\s+(?:it|that|those|them|the|this|each|an?|up to|any)\b/i.test(rest);
    const goesOn = /\b(?:milled this way|from among|those cards|that card|the milled|revealed this way|exiled this way)\b/i.test(rest);

    matches(RE.search, s).forEach(m => {
      const seats = who(m[1], m.index);
      if (/librar/i.test(m[2])) seeLibrary(seats, { kind: 'search', count: Infinity, takenOpen });
      if (/\bhand\b/i.test(m[2])) seeHand(seats, false);
    });
    matches(RE.whole, s).forEach(m => {
      const open = /^reveal/i.test(m[1]);
      seeLibrary(who(m[2], m.index), { kind: 'search', count: Infinity, open, takenOpen: open });
    });
    matches(RE.until, s).forEach(m => who(m[1], m.index).forEach(seat => {
      const { count, sure } = untilCount(zoneOf(state, seat, 'Library'), m[2]);
      seeLibrary([seat], { kind: 'until', count, sure, open: true, takenOpen: true });
    }));
    matches(RE.top, s).forEach(m => {
      const verb = m[1].toLowerCase();
      const faceDown = /\bface down\b/i.test(s.slice(m.index));
      // A card put somewhere unseen is moved by its place in the library.
      if (/^put/.test(verb) || (/^exile/.test(verb) && faceDown)) return;
      seeLibrary(who(m[4], m.index), { kind: 'top', ...counted(m[2] || m[3], item, s), open: !/^look/.test(verb), takenOpen: !/^look/.test(verb) || takenOpen });
    });
    if (goesOn) matches(RE.milled, s).forEach(m => {
      const by = spokenOf(m.index);
      seeLibrary(/\bmills\b/i.test(m[0]) && by ? read(by, null) : [controller], { kind: 'top', ...counted(m[1], item, s), open: true, takenOpen: true });
    });
    matches(RE.scry, s).forEach(m => {
      const by = spokenOf(m.index);
      seeLibrary(/\b(?:scries|surveils)\b/i.test(m[0]) && by ? read(by, null) : [controller], { kind: 'top', ...counted(m[1], item, s) });
    });
    matches(RE.hand, s).forEach(m => seeHand(who(m[2], m.index), /^reveal/i.test(m[1])));
    [...matches(RE.fromHand, s), ...matches(RE.handToLibrary, s), ...matches(RE.anyFromHand, s)].forEach(m => {
      if (!/^[^.;,]*\bat random\b/i.test(s.slice(m.index)) && !/\blibrar/i.test(m[1])) seeHand(who(m[2], m.index), false);
    });
    matches(RE.typedDiscard, s).forEach(m => {
      const by = spokenOf(m.index);
      // "If you discard a creature card this way" asks about it afterwards.
      const asks = /\b(?:if|when|whenever)\s+(?:you|they|(?:a|that) player)\s+$/i.test(s.slice(0, m.index));
      if (!asks && !/\brandom\b/i.test(s)) seeHand(/\bdiscards\b/i.test(m[0]) && by ? read(by, null) : [controller], false);
    });
    const spoken = [...full.matchAll(SUBJECT)].map(m => m[0].toLowerCase()).filter(p => !/^(?:you|that player|that opponent)$/.test(p));
    if (spoken.length) last = spoken[spoken.length - 1];
  });
  const seen = { hands: [...hands.values()].map(h => ({ ...h, open: h.open || handOpen(state, h.seat) })), libraries: libraries.filter(l => l.count > 0) };
  // `secret`: the model is shown cards the rest of the table is not. `quiet`:
  // it looked at a hand or the top of a library for one player alone, and a
  // sentence can give such a look away without naming a card.
  const quiet = seen.hands.some(h => !h.open) || seen.libraries.some(l => !l.open && l.kind !== 'search');
  const exilesFaceDown = sentences.some(s => /\bexiles?\b[^.]*\bface down\b/i.test(s));
  return { ...seen, exilesFaceDown, quiet, secret: quiet || seen.libraries.some(l => !l.open || !l.sure) };
};

/** The cards a library row shows: alphabetical for a search, so the list says nothing about the order. */
export const shownLibrary = (state, row) => {
  const cards = zoneOf(state, row.seat, 'Library');
  if (row.kind !== 'search') return cards.slice(0, row.count);
  return [...cards].sort((a, b) => String(a.name).localeCompare(String(b.name), 'en') || String(a.instanceId).localeCompare(String(b.instanceId), 'en'));
};

// ─── A hidden card by its place ─────────────────────────────────────────────

const PLACE = /^([a-z]+\d*)(library|hand)#(\d+|random|all)$/i;

/**
 * Mutations with every place ("ai2Library#1", "aiHand#random", "aiHand#all")
 * turned into the card that is there. A card an earlier mutation already takes
 * is passed over, so "#1" twice is the top two cards. An unknown or empty
 * place stays as it was written and the validator refuses it.
 */
export const resolveHiddenPlaces = (state, mutations, random = Math.random) => {
  const list = Array.isArray(mutations) ? mutations : [];
  const taken = new Set(list.filter(m => m?.type === 'MOVE_CARD').map(m => m.cardId));
  return list.flatMap(mut => {
    const m = mut?.type === 'MOVE_CARD' && typeof mut.cardId === 'string' ? PLACE.exec(mut.cardId.trim()) : null;
    const seat = m && seatsOf(state).find(s => s === m[1].toLowerCase());
    if (!seat) return [mut];
    const hand = /^hand$/i.test(m[2]), pile = zoneOf(state, seat, hand ? 'Hand' : 'Library');
    const from = /^\d+$/.test(m[3]) ? pile.slice(Number(m[3]) - 1) : pile;
    const free = from.filter(c => !taken.has(c.instanceId));
    if (!free.length || (m[3].toLowerCase() === 'all' && !hand)) return [mut];
    const cards = m[3].toLowerCase() === 'all' ? free : [m[3].toLowerCase() === 'random' ? free[Math.floor(random() * free.length)] : free[0]];
    return cards.map(c => { taken.add(c.instanceId); return { ...mut, cardId: c.instanceId, byPlace: true }; });
  });
};

// ─── The reply ──────────────────────────────────────────────────────────────

const whereIs = (state, id) => {
  for (const seat of seatsOf(state)) {
    for (const zone of ['Hand', 'Library', 'Exile', 'Battlefield', 'Graveyard']) {
      const card = zoneOf(state, seat, zone).find(c => c.instanceId === id);
      if (card) return { card, seat, zone };
    }
  }
  return null;
};

const HIDDEN_REFUSAL = 'This effect does not look at that card, so it was not moved.';
const HAND_REFUSAL = 'This effect does not look at that hand, so nobody chooses from it.';

/**
 * The model's reply as the table may have it: `{ accepted, rejected,
 * dialogue }` — the validated mutations with their hidden moves stamped, the
 * refusals with public reasons, and the judge's line, '' when it may not be
 * shown.
 */
export const readEnactorReply = (state, item, response) => {
  const sight = enactorSight(state, item);
  const { accepted: valid, rejected: refused } = validateEnactorMutations(state, resolveHiddenPlaces(state, response?.mutations));
  const own = new Set([item.instanceId, item.card?.instanceId, item.card?.originalCard?.instanceId].filter(Boolean));
  const handRow = (seat) => sight.hands.find(h => h.seat === seat);
  const shownIn = (row, id) => shownLibrary(state, row).some(c => c.instanceId === id);
  const accepted = [], rejected = [...refused], nowPublic = [];
  let hiddenMove = false;

  for (const mut of valid) {
    if (mut.type === 'REQUEST_CHOICE' && /Hand$/.test(String(mut.zone))) {
      const seat = mut.zone.slice(0, -'Hand'.length), chooser = mut.controller || item.controller;
      if (!handRow(seat) && !handOpen(state, seat)) {
        if (seat !== chooser) { rejected.push({ mutation: mut, reason: HAND_REFUSAL }); continue; }
        // Its owner picks from the whole hand: the model named no card in it.
        accepted.push({ ...mut, candidateIds: null });
        continue;
      }
    }
    if (mut.type === 'EXILE_TOP' && sight.exilesFaceDown) { accepted.push({ ...mut, faceDown: true }); continue; }
    if (mut.type === 'MILL' || mut.type === 'EXILE_TOP') nowPublic.push(...zoneOf(state, mut.controller || mut.from, 'Library').slice(0, mut.amount || 1));
    if (mut.type !== 'MOVE_CARD') { accepted.push(mut); continue; }
    // `unrevealed` and `hiddenAway` are this file's words for the applier, never the model's.
    const { byPlace, ...move } = mut;
    delete move.unrevealed;
    delete move.hiddenAway;
    const from = own.has(move.cardId) ? null : whereIs(state, move.cardId);
    const to = String(move.to || '').toLowerCase();
    const faceDown = from?.zone === 'Exile' && !!from.card.faceDown;
    // Nothing hidden about it: it is in a public zone, or an earlier move showed it.
    if (!from || nowPublic.includes(from.card) || (from.zone !== 'Hand' && from.zone !== 'Library' && !faceDown)) { accepted.push(move); continue; }
    const rows = from.zone === 'Library' ? sight.libraries.filter(l => l.seat === from.seat && shownIn(l, move.cardId)) : [];
    const hand = from.zone === 'Hand' ? handRow(from.seat) : null;
    if (!byPlace && !faceDown && !rows.length && !hand && !(from.zone === 'Hand' && handOpen(state, from.seat))) { rejected.push({ mutation: move, reason: HIDDEN_REFUSAL }); continue; }
    if (to === 'exile' && sight.exilesFaceDown) {
      hiddenMove = true;
      accepted.push({ ...move, unrevealed: true, hiddenAway: { sourceId: item.card?.originalCard?.instanceId || item.card?.instanceId, by: byPlace ? null : item.controller } });
      continue;
    }
    if (to !== 'hand' && to !== 'library') { accepted.push(move); nowPublic.push(from.card); continue; }
    // From one hidden zone to another. The card is named only when the text
    // shows it to everyone: the card taken from a search that says "reveal
    // it", and every card of a hand or a pile that is revealed whole. What
    // goes back under the library after a private look never is.
    const open = !byPlace && (from.zone === 'Hand' ? !!hand?.open || handOpen(state, from.seat)
      : rows.some(l => (l.open && l.sure) || (l.takenOpen && (to === 'hand' || l.kind === 'search'))));
    if (open) { accepted.push(move); nowPublic.push(from.card); continue; }
    hiddenMove = true;
    accepted.push({ ...move, unrevealed: from.zone === 'Library' && !rows.some(l => l.kind === 'search') ? 'unsearched' : true });
  }

  sight.hands.filter(h => h.open).forEach(h => nowPublic.push(...zoneOf(state, h.seat, 'Hand')));
  sight.libraries.filter(l => l.open && l.sure).forEach(l => nowPublic.push(...shownLibrary(state, l)));
  const shown = [...sight.hands.flatMap(h => zoneOf(state, h.seat, 'Hand')), ...sight.libraries.flatMap(l => shownLibrary(state, l))];
  const known = secretNames(state, shown, nowPublic);
  const secret = secretNames(state, hiddenCardsIn(state).map(h => h.card), nowPublic);
  const ids = new Set(hiddenCardsIn(state).map(h => h.card.instanceId));
  const clean = (text) => withoutNames(withoutNames(String(text ?? ''), known, { strict: true }), secret)
    .replace(/[\w-]{4,}/g, word => (ids.has(word) ? 'a hidden card' : word));

  // After a private look, or with a hidden card on the move, the model knows
  // something the table does not, and a sentence can give it away without a
  // name ("your black enchantment arrives"). The engine's own lines say what
  // happened; the model's prose is left out.
  const quiet = hiddenMove || sight.quiet;
  const lines = accepted.flatMap(mut => {
    if (mut.type === 'REQUEST_CHOICE') return [{ ...mut, ...(mut.prompt ? { prompt: clean(mut.prompt) } : {}), ...(mut.sourceName ? { sourceName: clean(mut.sourceName) } : {}) }];
    if (mut.type !== 'LOG_MESSAGE') return [mut];
    return quiet || namesAny(mut.message, known) ? [] : [{ ...mut, message: clean(mut.message) }];
  });
  const dialogue = String(response?.dialogue || '').trim();
  return {
    accepted: lines,
    rejected: rejected.map(r => ({ ...r, reason: clean(r.reason) })),
    dialogue: !dialogue || quiet || namesAny(dialogue, known) ? '' : clean(dialogue)
  };
};

/**
 * Why a resolution fell back, for the public log. A parse error quotes the
 * reply it could not read, and the quote may stop halfway through a card's
 * name, so such an error is described and never repeated.
 */
export const publicFailure = (state, error) => {
  const message = String(error?.message || error || 'unknown error');
  if (/\bJSON\b|unexpected (?:token|end)|unterminated|at position \d/i.test(message)) return "the model's reply could not be read";
  const names = secretNames(state, hiddenCardsIn(state).map(h => h.card));
  return withoutNames(message, names, { strict: true });
};

// ─── What the prompt prints ─────────────────────────────────────────────────

/** Has everyone at the table seen this trigger's subject? A drawn or foretold card has only been seen by its owner. */
export const publicSubject = (state, item) => {
  const event = item?.triggerContext;
  if (!event) return null;
  const subject = event.subject, name = event.subjectName;
  const at = subject?.instanceId ? whereIs(state, subject.instanceId) : null;
  const hidden = at && hiddenCardsIn(state).some(h => h.card.instanceId === subject.instanceId);
  if (!hidden) return name;
  if (at.zone === 'Battlefield') return at.card.name;
  if (at.zone === 'Exile') return 'a face-down card';
  // A permanent that has just been returned to a hand was seen by everyone.
  const seen = !/^(?:draw|foretell|look)/i.test(event.eventType || '') &&
    ((subject.enteredAt ?? null) !== null || /^(?:cast|cycle|discard|cardsDiscarded|dies|leaves|spellCountered|graveyard)/.test(event.eventType || ''));
  return seen ? name : `a card in ${labelFor(at.seat)}'s ${at.zone.toLowerCase()}`;
};

/** An event's payload as JSON, with whole cards cut to their public facts. */
export const publicDetails = (state, payload) => {
  const hidden = new Set(hiddenCardsIn(state).map(h => h.card.instanceId));
  return JSON.stringify(payload, (_key, value) => {
    if (!value || typeof value !== 'object' || Array.isArray(value) || !value.instanceId || !('name' in value)) return value;
    if (value.faceDown || hidden.has(value.instanceId)) return { instanceId: value.instanceId, name: value.faceDownFront ? value.name : 'a hidden card' };
    const { instanceId, name, typeLine, power, toughness, combatPower, combatDamage, owner } = value;
    return { instanceId, name, typeLine, power, toughness, combatPower, combatDamage, owner };
  });
};
