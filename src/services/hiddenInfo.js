// Who may know which card, by name.
//
// Every AI seat reads the same game log, and a model that resolves a card for
// the table is shown cards the other seats may not see. Two rules follow, and
// this file is where both are answered:
//
//   · what is PUBLIC right now — the battlefield, the graveyards, face-up
//     exile, the stack, the command zones, a hand or a library's top card that
//     an effect keeps revealed;
//   · whether a line of text NAMES a card that is not — a sentence a model
//     wrote, a refusal that quotes it, a seat's own remark.
//
// Names are matched the way people write them. "Sol Ring" and "a Sol Ring's"
// are the card; "shock ripples through the crowd" is not Shock, and "a forest
// of tokens" is not Forest. A sentence turned into nonsense is its own defect,
// so a name that is an everyday word counts only where it is written as a
// name.
//
// Pure: reads a state, returns text and sets.

import { seatsOf, zoneKey, seatPersonaId } from '../engine/seats';
import { commanderEntries } from '../engine/commandZone';
import { isHandRevealed } from '../engine/visibility';
import { isDrawRevealed } from '../engine/drawReveals';
import { getOpponent } from './opponents';

// "Play with the top card of your library revealed" (Courser of Kruphix) and
// "Players play with the top card of their libraries revealed". A permanent
// that only lets its controller LOOK at the card does not make it public.
const TOP_REVEALED = /\bplays? with the top cards? of (?:your|their) librar(?:y|ies) revealed\b/i;
const EVERY_TOP_REVEALED = /\bplayers play with the top cards? of their libraries revealed\b/i;

// Words the game's own sentences are made of that are also card names (Exile,
// Sacrifice, Life // Death). Outside quotation marks they are the word.
const GAME_WORDS = new Set(('ability,ai,ancestor,artifact,attack,balance,battlefield,black,block,blue,card,cards,cast,chooses,colorless,combat,command,commander,control,controller,copy,counter,' +
  'creature,damage,dead,death,destroy,discard,draw,enchantment,exile,flash,flying,game,graveyard,green,hand,haste,instant,judge,land,library,life,loyalty,mana,menace,mill,owner,permanent,' +
  'planeswalker,player,power,protection,red,regenerate,resolve,return,reveal,sacrifice,search,shuffle,sorcery,spell,stack,step,tap,target,token,toughness,trample,trigger,turn,untap,upkeep,vigilance,white')
  .split(','));

// Card names that open an ordinary sentence just as easily ("Terror grips the
// table"). First in a sentence they are read as the word; anywhere else a
// capital letter makes them the card.
const COMMON_WORDS = new Set(('abandon,accelerate,aggravate,agony,ambush,annihilate,arrest,ashes,away,banish,befuddle,blaze,boil,boom,bust,catastrophe,chaos,char,clear,clone,commit,confiscate,confound,congregate,' +
  'consume,corrupt,crash,crush,cultivate,curiosity,damnation,dark,darkness,decimate,decree,defeat,deliver,desert,despair,despise,devastate,devastation,disappear,disorder,disperse,distress,divination,dominate,doom,' +
  'down,dread,dream,duress,echoes,electrify,end,enrage,entangle,envelop,eureka,evacuation,fade,far,fear,feast,fight,fire,flare,flesh,flight,flicker,fling,flood,flourish,fog,forest,forget,fork,freeze,gamble,glory,' +
  'grief,harvest,hatred,heal,heat,hope,humble,hunted,ice,impulse,infest,inspiration,intuition,island,justice,languish,lightning,listen,lost,lull,massacre,memory,mercy,mind,mirror,mountain,mulch,murder,never,' +
  'night,oath,oblivion,one,opt,opportunity,order,overcome,overrun,overwhelm,panic,peace,persecute,perish,petrify,plague,plains,plunder,ponder,predict,preordain,pride,pulse,purify,pursuit,pyroclasm,rage,rally,rampage,' +
  'ransack,ready,rebuild,reclaim,recoil,recover,redirect,regrowth,remand,repel,rest,revenge,revive,ricochet,rise,ruin,run,scattered,scour,shatter,shock,silence,skullduggery,slaughter,slay,smash,smite,smother,snap,sorrow,' +
  'stand,start,stifle,storm,strength,struggle,submerge,suffocate,sunder,supply,swamp,sway,swords,telling,temper,terminate,terror,think,threaten,thunder,time,torment,trickery,triumph,tranquility,twitch,unmake,unravel,' +
  'unsummon,unwind,upheaval,vandalize,vengeance,victory,vindicate,void,war,ward,warp,wear,wish,wither,wrath,yield').split(','));

const plain = (text) => String(text ?? '').replace(/[\u2018\u2019\u02BC]/g, "'").replace(/[\u201C\u201D]/g, '"').replace(/[\u2010-\u2012]/g, '-');
const lower = (text) => plain(text).toLowerCase();
const isLetter = (ch) => !!ch && /[\p{L}\p{N}]/u.test(ch);

/**
 * Every way a card is called in a sentence: its name, each half of a
 * two-part name, and the short form people use for a legend ("Atraxa" for
 * "Atraxa, Praetors' Voice").
 */
export const namesOfCard = (card) => {
  if (!card) return [];
  const full = [card.name, ...(card.cardFaces || []).map(f => f?.name)].map(n => plain(n).trim()).filter(Boolean);
  const names = new Set();
  for (const name of full) {
    names.add(name);
    name.split(' // ').forEach(half => names.add(half.trim()));
  }
  if (/\blegendary\b/i.test(card.typeLine || '')) {
    for (const name of [...names]) {
      const short = /^(.{4,}?)(?:,| the )/.exec(name)?.[1]?.trim();
      if (short && !COMMON_WORDS.has(short.toLowerCase()) && !GAME_WORDS.has(short.toLowerCase())) names.add(short);
    }
  }
  return [...names].filter(n => n.length > 1);
};

const zoneOf = (state, seat, suffix) => state?.[zoneKey(seat, suffix)] || [];

/** Is this seat's whole hand face up to the table (Telepathy, "plays with their hand revealed")? */
export const handOpen = (state, seat) => isHandRevealed({ ...state, [zoneKey(seat, 'Hand')]: [] }, null, seat);

const topOpen = (state, seat) => {
  const text = (c) => (c?.phasedOut ? '' : String(c?.rulesText || ''));
  return zoneOf(state, seat, 'Battlefield').some(c => TOP_REVEALED.test(text(c)) && !EVERY_TOP_REVEALED.test(text(c))) ||
    seatsOf(state).some(s => zoneOf(state, s, 'Battlefield').some(c => EVERY_TOP_REVEALED.test(text(c))));
};

/**
 * Every card some seat at the table may not see: `[{ card, seat, zone }]`,
 * `zone` one of Hand, Library, Battlefield, Exile (face down) or stack.
 */
export const hiddenCardsIn = (state) => {
  const out = [];
  for (const seat of seatsOf(state)) {
    const open = handOpen(state, seat);
    zoneOf(state, seat, 'Hand').forEach(card => {
      if (!open && !card?.revealed && !isDrawRevealed(state, card)) out.push({ card, seat, zone: 'Hand' });
    });
    const top = topOpen(state, seat);
    zoneOf(state, seat, 'Library').forEach((card, i) => { if (i > 0 || !top) out.push({ card, seat, zone: 'Library' }); });
    zoneOf(state, seat, 'Battlefield').forEach(c => { if (c?.faceDown && c.faceDownFront) out.push({ card: { ...c.faceDownFront, instanceId: c.instanceId }, seat, zone: 'Battlefield' }); });
    zoneOf(state, seat, 'Exile').forEach(c => { if (c?.faceDown) out.push({ card: c, seat, zone: 'Exile' }); });
  }
  (state?.stack || []).forEach(item => {
    const c = item?.card;
    if (c?.faceDown) out.push({ card: c.faceDownFront || c, seat: item.controller, zone: 'stack' });
  });
  return out;
};

/** Every card name the whole table can read right now, lowercased. */
export const publicNamesIn = (state) => {
  const names = new Set();
  const add = (card) => namesOfCard(card).forEach(n => names.add(n.toLowerCase()));
  const shown = (card) => { if (card) add(card.faceDown ? (card.faceDownFront ? { name: card.name } : { name: 'Face-down card' }) : card); };
  for (const seat of seatsOf(state)) {
    ['Battlefield', 'Graveyard', 'Exile'].forEach(zone => zoneOf(state, seat, zone).forEach(shown));
    commanderEntries(state?.[zoneKey(seat, 'CommandZone')]).forEach(entry => add(entry.commander));
    add(state?.[zoneKey(seat, 'CommanderCard')]);
    const open = handOpen(state, seat);
    zoneOf(state, seat, 'Hand').forEach(card => { if (open || card?.revealed || isDrawRevealed(state, card)) add(card); });
    if (topOpen(state, seat)) add(zoneOf(state, seat, 'Library')[0]);
  }
  (state?.stack || []).forEach(item => { shown(item?.card); shown(item?.card?.originalCard); });
  return names;
};

// "Jace draws a card" is the seat, not a Jace planeswalker in somebody's library.
/** The names people at the table answer to, in lower case. */
export const tableNames = (state) => {
  const names = new Set();
  for (const seat of seatsOf(state)) {
    const persona = seatPersonaId(state, seat), known = persona ? getOpponent(persona) : null;
    [seat, state?.seats?.[seat]?.profile?.name, known?.short, known?.name].forEach(n => { if (n) names.add(lower(n)); });
  }
  return names;
};

/** The names of these cards that nobody can read off the table: `cards` minus what is public, minus `also`. */
export const secretNames = (state, cards, also = []) => {
  const known = publicNamesIn(state);
  (also || []).forEach(card => namesOfCard(card).forEach(n => known.add(n.toLowerCase())));
  const people = tableNames(state);
  return [...new Set((cards || []).flatMap(namesOfCard))].filter(n => !known.has(n.toLowerCase()) && !people.has(n.toLowerCase()));
};

// One pass over a text for one name. `strict` is for a card the writer was
// actually shown: then "sol ring" in lower case is the card too.
const mentionsOf = (text, low, name, strict) => {
  const needle = name.toLowerCase(), found = [];
  const oneWord = !/[\s-]/.test(name);
  for (let at = low.indexOf(needle); at !== -1; at = low.indexOf(needle, at + 1)) {
    let end = at + needle.length;
    if (isLetter(low[at - 1])) continue;
    const plural = low[end] === 's' && !isLetter(low[end + 1]) && !needle.endsWith('s');
    if (plural) end += 1;
    if (isLetter(low[end])) continue;
    const quoted = /["'*]/.test(low[at - 1] || '') && /["'*]/.test(low[end] || '');
    if (!quoted) {
      const words = text.slice(at, end).split(/[\s-]+/);
      const written = words.every(w => w.replace(/[^\p{L}]/gu, '').length < 4 || /^\P{L}*\p{Lu}/u.test(w)) && /\p{Lu}/u.test(text.slice(at, end));
      if (oneWord) {
        if (!written || GAME_WORDS.has(needle)) continue;
        const before = text.slice(0, at).trimEnd();
        if (!strict && COMMON_WORDS.has(needle) && (before === '' || /[.!?:;"\n—–-]$/.test(before))) continue;
      } else if (!written && !strict) continue;
    }
    found.push({ at, end, quoted, plural });
  }
  return found;
};

/** Does this text name one of these cards? `strict` also reads it in lower case. */
export const namesAny = (text, names, { strict = true } = {}) => {
  const whole = plain(text), low = whole.toLowerCase();
  return (names || []).some(name => mentionsOf(whole, low, plain(name), strict).length > 0);
};

const DETERMINER = /(?:^|[^\p{L}])(an?|the|your|his|her|their|its|my|our|this|that|another|one|any|each|every|no)\s+$/iu;
const COUNT = /(?:^|[^\p{L}\p{N}])(two|three|four|five|six|seven|both|these|those|some|all|several|\d+)\s+$/iu;

/**
 * The text with every one of these names written as "a card". The rest of the
 * sentence is left as it was, and its grammar holds: "your Sol Ring" reads
 * "your card", "two Forests" reads "two cards".
 */
export const withoutNames = (text, names, { strict = false } = {}) => {
  let out = plain(text);
  for (const name of [...(names || [])].map(plain).sort((a, b) => b.length - a.length)) {
    const hits = mentionsOf(out, out.toLowerCase(), name, strict);
    for (const hit of hits.reverse()) {
      const from = hit.quoted ? hit.at - 1 : hit.at, to = hit.quoted ? hit.end + 1 : hit.end;
      // "card Sol Ring is not …" already says what it is: one "card" is enough.
      let head = out.slice(0, from).replace(/(^|[^\p{L}])card\s+$/iu, '$1');
      const noun = hit.plural || COUNT.test(head) ? 'cards' : 'card';
      let word = noun === 'cards' || DETERMINER.test(head) ? noun : 'a card';
      head = head.replace(/((?:^|[^\p{L}])a)n(\s+)$/iu, '$1$2');
      if (/(?:^|[.!?]["')]?\s+)$/.test(head)) word = word[0].toUpperCase() + word.slice(1);
      out = head + word + out.slice(to);
    }
  }
  return out;
};

/** The public text of a line anyone at the table may read: no hidden card is named in it. */
export const publicText = (state, text) => withoutNames(text, secretNames(state, hiddenCardsIn(state).map(h => h.card)));
