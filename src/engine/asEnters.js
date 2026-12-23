import {hasReadAhead,finalChapter} from './sagaShape';
import {commanderEntries} from './commandZone';
// "As ~ enters, choose …" — CR 614.12. 0.5.0 B2.
//
// This is a REPLACEMENT effect, not a triggered ability, and the distinction
// is the whole reason it lives here rather than on the trigger bus:
//
//   * a trigger uses the stack, can be responded to, and leaves a window in
//     which Cavern of Souls is on the battlefield with no chosen type;
//   * an as-enters choice is applied AS the permanent enters, so that window
//     does not exist.
//
// So it is stamped inside `stampEntering` (mutations.js), right beside
// `seedEnterCounters` — which is CR 614.1c and has been doing exactly this
// since 0.2.x.
//
// 0.9.2 — it used to say "inside `enterBattlefield`, the single
// battlefield-entry path", and that was only true of cards. `CREATE_TOKEN`
// appended straight to the battlefield array, so a token copy of Roaming
// Throne was never asked (reported from a real game). The chain is now one
// exported function both paths call; the sentence above is the reason it has
// to be one.
//
// ---------------------------------------------------------------------------
// How the player gets asked, given that enterBattlefield is synchronous
// ---------------------------------------------------------------------------
//
// It cannot await a prompt: it is a pure function called from a dozen sites.
// So the card is stamped with a deterministic default AND a
// `pendingAsEntersChoice` is left on state for the component layer to service
// — the same shape `pendingDiscardRequest` has used since 0.3.3 U2.
//
// That ordering matters: the permanent is NEVER on the battlefield without a
// chosen value, and the player changes it rather than supplying it from
// nothing. A default that can be corrected is a very different thing from the
// engine quietly deciding, which is what 0.4.3 existed to stop.
//
// Player and card-name choices cannot use that legacy default: their values
// set Sewer Nemesis's size or Phyrexian Revoker's prohibition. mutations.js
// defers their entry (including token and
// reanimation batches) and the remainder of the resolving effect until the
// human answers. No creature or entry observer sees a provisional choice.

import { zoneKey, asSeat, liveSeats } from './seats';
import creatureCatalog from './creatureTypes.json';
import { cardNameChoicesForCard, normalizeCardName } from './cardNames';
import { namedActivationProhibitionServed, namedActivationScopeOf } from './namedActivations';
import { isBattle, isSiege, protectorChoice } from './battles';

// Which of a seat's piles a "what does this deck have" scan reads. Any seat
// (four-seat series, step 1D); an unknown side reads the AI's, as before.
const zonesOf = (side, suffixes) => suffixes.map(z => zoneKey(asSeat(side, 'ai'), z));

// Architecture rule 12: match BOTH oracle templatings, forever — the offline
// fallback and old saves carry the pre-2024 "enters the battlefield" wording.
const CREATURE_TYPE = /\bas (?:this|[\w',\s]+?) enters(?: the battlefield)?, choose a creature type\b/i;
// "choose a color other than blue" (Thriving Isle, Sea Gate) leaves one out.
const COLOR = /\bas (?:this|[\w',\s]+?) enters(?: the battlefield)?, choose a color\b(?: other than (white|blue|black|red|green)\b)?/i;
// 0.6.5 K2 — a NAMED mode: "As this enchantment enters, choose Khans or
// Dragons." Unlike the two above, the options are printed on the card rather
// than drawn from a fixed list, and the answer gates which of the card's
// abilities exist at all (see `abilityIsLive`). Outpost Siege is the corpus
// card; the shape is the same one Sagas and Classes use one rung over.
const MODE = /\bas (?:this|[\w',\s]+?) enters(?: the battlefield)?, choose ([A-Za-z]+) or ([A-Za-z]+)\b/i;
// 0.8.4 S16 — a CARD type (Reflections of Littjara: "choose a card type",
// then "whenever you cast a spell of the chosen type"). Offered ONLY where the
// card also prints a reader this engine serves — the 0.7.9 X2 rule at the
// entry funnel: Serra's Emissary asks the same question and its payoff
// (protection from a card type) has no server, so a prompt there would buy a
// coverage point for a field nothing reads. The reader list is the cast
// trigger's wording; a second reader joins it in the commit that serves it.
const CARD_TYPE = /\bas (?:this|[\w',\s]+?) enters(?: the battlefield)?, choose a card type\b/i;
// EDHREC — the cost reducer statics.js reads "of the chosen type" from (Cloud
// Key: "Spells you cast of the chosen type cost {1} less to cast") is a
// second reader on the same terms.
// EDHREC cluster 271 — Serra's Emissary's "protection from the chosen card
// type" (statics.js and engine/playerProtection.js read it): a choice that
// PROTECTS, so a seat answering for itself names what its opponents show.
const CARD_TYPE_PROTECTION_READER = /\bprotection from the chosen card type\b/i;
const CARD_TYPE_READERS = [/\bwhenever you cast a spell of the chosen type\b/i, /\bspells you cast of the chosen type cost \{\d+\} (?:less|more) to cast\b/i, CARD_TYPE_PROTECTION_READER];
// EDHREC — Cloud Key: "As this artifact enters, choose artifact, creature,
// enchantment, instant, or sorcery." The same card-type choice printed as a
// LIST, so the options are the printed list rather than every card type,
// offered only where a reader this engine serves is printed beside it.
const CARD_TYPE_WORD = '(?:artifact|creature|enchantment|instant|sorcery|planeswalker|land)';
const CARD_TYPE_LIST = new RegExp(`\\bas (?:this|[\\w',\\s]+?) enters(?: the battlefield)?, choose (${CARD_TYPE_WORD}(?:, ${CARD_TYPE_WORD})+,? or ${CARD_TYPE_WORD})\\b`, 'i');
const PLAYER = /\bas (?:this|[\w',\s]+?) enters(?: the battlefield)?, choose a player\b/i;
// EDHREC cluster 141 — Stuffy Doll: "it deals that much damage to the chosen player".
const PLAYER_READERS = [/\bcards in the chosen player's graveyard\b/i,/\bwhenever the chosen player casts a spell\b/i,/\bdamage to the chosen player\b/i];
// EDHREC cluster 132 — Pithing Needle names any card ("choose a card name"),
// Sorcerous Spyglass too (its look at a hand is not served yet).
const CARD_NAME = /\bas (?:this|[\w',\s]+?) enters(?: the battlefield)?, (?:look at an opponent's hand, then )?choose (?:a|any) (nonland )?card name\b/i;

// EDHREC cluster 417 — Talion, the Kindly Lord: "As Talion enters, choose a
// number between 1 and 10", offered where a reader of "the chosen number" is
// printed (its cast trigger).
const NUMBER = /\bas (?:this|[\w',\s]+?) enters(?: the battlefield)?, choose a number between (\d+) and (\d+)\b/i;
const NUMBER_READERS = [/\bequal to the chosen number\b/i];

export const COLORS = ['White', 'Blue', 'Black', 'Red', 'Green'];
// CR 205.2a, castable types first: a copy trigger wants what the deck casts.
export const CARD_TYPES = ['Creature', 'Instant', 'Sorcery', 'Artifact', 'Enchantment', 'Planeswalker', 'Battle', 'Kindred', 'Land'];

/** What this card asks as it enters, or null. */
export const asEntersChoice = (card, fullCard = card) => {
  const text = String(card?.rulesText || '');
  // EDHREC cluster 544 — "As a Siege enters, choose an opponent to protect
  // it" (CR 310.11a): the player choice, among its controller's opponents.
  if (isSiege(card)) return { kind: 'player', protector: true, heading: 'choose an opponent to protect it' };
  if(hasReadAhead(card)&&finalChapter(fullCard)>0)return {kind:'chapter',options:Array.from({length:finalChapter(fullCard)},(_,i)=>String(i+1))};
  const named=CARD_NAME.exec(text),lines=String(fullCard?.rulesText||'').split(/[.\n]+/);
  if(named&&lines.some(namedActivationProhibitionServed))
    return {kind:'cardName',nonland:!!named[1],...(lines.some(l=>namedActivationScopeOf(l)==='nonmana')?{exceptMana:true}:{})};
  // EDHREC cluster 141 — a choice the card then HARMS (Stuffy Doll's damage)
  // says so, and a seat answering for itself names an opponent.
  if(PLAYER.test(text)&&PLAYER_READERS.some(re=>re.test(fullCard?.rulesText||'')))
    return {kind:'player',...(/\bdamage to the chosen player\b/i.test(fullCard?.rulesText||'')?{harms:true}:{})};
  { const n = NUMBER.exec(text);
    if (n && NUMBER_READERS.some(re => re.test(fullCard?.rulesText || ''))) {
      const lo = Number(n[1]), hi = Number(n[2]);
      if (hi >= lo && hi - lo <= 20) return { kind: 'number', options: Array.from({ length: hi - lo + 1 }, (_, i) => String(lo + i)) };
    } }
  if (CREATURE_TYPE.test(text)) return { kind: 'creatureType' };
  const color = COLOR.exec(text);
  if (color) return { kind: 'color', ...(color[1] ? { options: COLORS.filter(c => c.toLowerCase() !== color[1].toLowerCase()) } : {}) };
  // The reader may be printed on another line of the card (Serra's
  // Emissary's protection), so the whole card is read for it, as the printed
  // list below is.
  const full = String(fullCard?.rulesText || text);
  if (CARD_TYPE.test(text) && CARD_TYPE_READERS.some(re => re.test(full))) return { kind: 'cardType', ...(CARD_TYPE_PROTECTION_READER.test(full) ? { protects: true } : {}) };
  const list = CARD_TYPE_LIST.exec(text);
  if (list && CARD_TYPE_READERS.some(re => re.test(String(fullCard?.rulesText || text)))) return { kind: 'cardType',
    options: list[1].split(/,\s*(?:or\s+)?|\s+or\s+/).map(t => t.trim()).filter(Boolean).map(t => t[0].toUpperCase() + t.slice(1).toLowerCase()) };
  const mode = MODE.exec(text);
  // Checked LAST: "choose a color" would also satisfy a loose two-word read,
  // and the two above own their wordings.
  if (mode) return { kind: 'mode', options: [mode[1], mode[2]] };
  return null;
};

/**
 * Creature types worth offering, drawn from what that side actually has.
 *
 * Offering the whole 250-entry creature-type list would be unusable, and
 * offering a fixed handful would be wrong for most decks. What a player wants
 * to name is nearly always a type already in their deck.
 */
export const creatureTypeOptions = (state, side, { complete = false } = {}) => {
  const zones = zonesOf(side, ['Battlefield', 'Hand', 'Library', 'Graveyard']);

  const counts = new Map();
  zones.forEach(z => (state?.[z] || []).forEach(c => {
    const line = String(c?.typeLine || '');
    if (!/creature/i.test(line)) return;
    // "Legendary Creature — Elf Noble" → ["Elf", "Noble"]
    const dash = line.split(/[—-]/)[1];
    if (!dash) return;
    dash.trim().split(/\s+/).forEach(t => {
      const type = t.replace(/[^A-Za-z']/g, '');
      if (type.length > 1) counts.set(type, (counts.get(type) || 0) + 1);
    });
  }));

  const ranked = [...counts.entries()].sort((a, b) => b[1] - a[1]).map(([t]) => t);
  if (complete) return [...new Set([...ranked.filter(t => creatureCatalog.types.includes(t)), ...creatureCatalog.types])];
  // A deck with no creatures still has to be able to answer.
  return ranked.length > 0 ? ranked.slice(0, 8) : ['Human', 'Elf', 'Goblin', 'Zombie'];
};

// Enemy hands and libraries are deliberately absent. Naming a card is not a
// search/reveal effect, and the automatic policy must not inspect hidden cards.
export const cardNameOptions = (state, side, choice = {nonland:true}) => {
  const controller=asSeat(side,'ai'), scored=[];
  for(const seat of liveSeats(state)){
    const own=seat===controller;
    for(const zone of ['Battlefield','Graveyard','Exile',...(own?['Hand','Library']:[])]){
      for(const card of state?.[zoneKey(seat,zone)]||[]){
        if(card.faceDown||card.isFaceDown)continue;
        // EDHREC cluster 132 — a lock that spares mana abilities scores only the other activations.
        const activated=(choice.exceptMana?String(card.rulesText||'').split('\n').some(l=>/:/.test(l)&&!/:\s*add\b/i.test(l)):/(?:^|\n)[^\n]*:/.test(card.rulesText||''))||
          /\b(?:equip|cycling|crew)\b/i.test(card.rulesText||'');
        const score=(!own&&zone==='Battlefield'&&!card.phasedOut?100:!own?40:0)+(activated?20:0);
        for(const name of cardNameChoicesForCard(card,choice))scored.push({name,score});
      }
    }
    const command=state?.[zoneKey(seat,'CommandZone')];
    const cards=Array.isArray(command)?command:command?.commander?commanderEntries(command).map(e=>e.commander):[command].filter(Boolean);
    for(const card of cards)for(const name of cardNameChoicesForCard(card,choice))scored.push({name,score:seat===controller?0:30});
  }
  scored.push({name:choice.exceptMana?'Lightning Greaves':'Sol Ring',score:-1}); // A genuine nonland fallback, even on an empty board.
  return [...new Map(scored.sort((a,b)=>b.score-a.score).map(({name})=>[normalizeCardName(name),name])).values()];
};

/**
 * The default, and the AI's answer — the same function, deliberately.
 *
 * The most common creature type that side owns, or the colour it has most of.
 * Not clever, but reproducible, which is what a scripted game needs, and it is
 * the right answer far more often than not: you name the type your deck is
 * built around.
 */
export const defaultAsEntersAnswer = (state, side, kindOrChoice) => {
  // 0.6.5 K2 — accepts the whole choice now, because a named mode's options are
  // printed on the CARD and cannot be derived from the kind alone. A bare kind
  // string still works, so the older call sites are unchanged.
  const choice = typeof kindOrChoice === 'string' ? { kind: kindOrChoice } : (kindOrChoice || {});
  const kind = choice.kind;
  if(kind==='chapter')return choice.options?.[0]||'1';
  // EDHREC cluster 417 — the number the opponents' public cards show most as
  // a mana value, power or toughness (Talion's cast trigger), else the lowest.
  if(kind==='number'){
    const counts=new Map(),seen=v=>{const k=String(v);if((choice.options||[]).includes(k))counts.set(k,(counts.get(k)||0)+1);};
    liveSeats(state).filter(seat=>seat!==asSeat(side,'ai')).forEach(seat=>[...(state?.[zoneKey(seat,'Battlefield')]||[]),...(state?.[zoneKey(seat,'Graveyard')]||[])]
      .filter(c=>c&&!c.faceDown&&!/\bland\b/i.test(String(c.typeLine||''))).forEach(c=>{seen(Number(c.cmc)||0);if(c.power!=null)seen(Number(c.power));if(c.toughness!=null)seen(Number(c.toughness));}));
    const best=[...counts.entries()].sort((a,b)=>b[1]-a[1]||Number(a[0])-Number(b[0]))[0];
    return best?best[0]:(choice.options||['1'])[0];
  }
  if(kind==='cardName')return cardNameOptions(state,side,choice)[0];
  // EDHREC cluster 544 — a Siege's protector: the opponent least able to block.
  if(kind==='player'&&choice.protector)return protectorChoice(state,asSeat(side,'ai'));
  // A harmful choice (Stuffy Doll) names the live opponent with the least
  // life, never the chooser; any other names the largest graveyard.
  if(kind==='player'&&choice.harms)return liveSeats(state).filter(s=>s!==side)
    .sort((a,b)=>(Number(state[zoneKey(a,'Life')])||0)-(Number(state[zoneKey(b,'Life')])||0))[0]||null;
  if(kind==='player')return liveSeats(state).slice().sort((a,b)=>(state[zoneKey(b,'Graveyard')]||[]).length-(state[zoneKey(a,'Graveyard')]||[]).length)[0]||null;
  // A mode has no "most common" to reason from — the two options are equal
  // rules objects and the card gives no basis to prefer either. First printed
  // is the reproducible answer, and the player is prompted to change it.
  if (kind === 'mode') return (choice.options || [])[0] || null;
  if (kind === 'creatureType') return creatureTypeOptions(state, side)[0];
  // 0.8.4 S16 — the card type that side CASTS most. Lands are never cast, so
  // they are not counted; a deck that is all lands still answers.
  // EDHREC cluster 271 — a protective choice (Serra's Emissary) names the
  // card type the opponents show most: their permanents first, then the cards
  // in their graveyards — public zones only, so no hidden card is read.
  if (kind === 'cardType' && choice.protects) {
    const counts = new Map();
    const tally = (cards, weight) => (cards || []).forEach(c => {
      if (!c || c.faceDown) return;
      const line = String(c.typeLine || '').toLowerCase();
      CARD_TYPES.filter(t => t !== 'Kindred').forEach(t => {
        if (new RegExp(`\\b${t.toLowerCase()}\\b`).test(line)) counts.set(t, (counts.get(t) || 0) + weight);
      });
    });
    liveSeats(state).filter(seat => seat !== asSeat(side, 'ai')).forEach(seat => {
      tally((state?.[zoneKey(seat, 'Battlefield')] || []).filter(c => !/\bland\b/i.test(String(c.typeLine || ''))), 3);
      tally(state?.[zoneKey(seat, 'Graveyard')], 1);
    });
    const best = [...counts.entries()].sort((a, b) => b[1] - a[1] || CARD_TYPES.indexOf(a[0]) - CARD_TYPES.indexOf(b[0]))[0];
    return best ? best[0] : 'Creature';
  }
  if (kind === 'cardType') {
    const zones = zonesOf(side, ['Battlefield', 'Hand', 'Library', 'Graveyard']);
    const counts = new Map();
    // EDHREC — a printed list (Cloud Key) narrows the candidates to the list.
    const allowed = Array.isArray(choice.options) && choice.options.length ? choice.options : CARD_TYPES.filter(t => t !== 'Land');
    zones.forEach(z => (state?.[z] || []).forEach(c => {
      const line = String(c?.typeLine || '').toLowerCase();
      allowed.forEach(t => {
        if (new RegExp(`\\b${t.toLowerCase()}\\b`).test(line)) counts.set(t, (counts.get(t) || 0) + 1);
      });
    }));
    const best = [...counts.entries()].sort((a, b) => b[1] - a[1])[0];
    return best ? best[0] : (allowed.includes('Creature') ? 'Creature' : allowed[0]);
  }

  const zones = zonesOf(side, ['Battlefield', 'Hand', 'Library']);
  const pips = { W: 0, U: 0, B: 0, R: 0, G: 0 };
  zones.forEach(z => (state?.[z] || []).forEach(c => {
    String(c?.manaCost || '').replace(/\{([WUBRG])\}/g, (_, p) => { pips[p] += 1; return ''; });
  }));
  const NAMES = { W: 'White', U: 'Blue', B: 'Black', R: 'Red', G: 'Green' };
  // Only the colours the card lets it choose (Thriving Isle: not blue).
  const allowed = choice.options || COLORS;
  const best = Object.entries(pips).filter(([letter]) => allowed.includes(NAMES[letter])).sort((a, b) => b[1] - a[1])[0];
  return best && best[1] > 0 ? NAMES[best[0]] : (allowed.includes('Green') ? 'Green' : allowed[0]);
};

/** Stamp the chosen value onto the card. */
export const withAsEntersChoice = (card, kind, answer) => {
  if (!kind || !answer) return card;
  if (kind === 'chapter') return card; // The lore seed is set before counter replacements.
  // EDHREC cluster 544 — a battle's chosen player is its protector.
  if (kind === 'player' && isBattle(card)) return {...card,protector:answer};
  if (kind === 'player') return {...card,chosenPlayer:answer};
  if (kind === 'cardName') return {...card,chosenCardName:answer};
  if (kind === 'creatureType') return { ...card, chosenType: answer };
  // 0.8.4 S16 — the same field: "the chosen type" is one phrase on the card
  // whichever domain it was chosen from, and every reader lowercases it.
  if (kind === 'cardType') return { ...card, chosenType: answer };
  if (kind === 'mode') return { ...card, chosenMode: answer };
  // EDHREC cluster 417 — the number, read by "equal to the chosen number".
  if (kind === 'number') return { ...card, chosenNumber: Number(answer) };
  return { ...card, chosenColor: answer };
};

/** What a permanent chose as it entered, if anything. */
export const chosenValueOf = (card) =>
  card?.chosenType || card?.chosenColor || card?.chosenMode || card?.chosenPlayer || card?.chosenCardName ||
  (Number.isFinite(card?.chosenNumber) ? String(card.chosenNumber) : null);

// ---------------------------------------------------------------------------
// A BATCH of choices through ONE slot (0.9.2)
// ---------------------------------------------------------------------------
//
// "Create two tokens that are copies of Roaming Throne" is ONE mint and TWO
// CR 614.12 choices, and `pendingAsEntersChoice` is a single slot on state.
// The 0.6.0 E8c lesson is exactly this shape: two stacked questions in one
// slot silently overwrote each other and one was never asked. So the slot
// grows a queue — and grows it the way requests.js stamps a walk's
// continuation, only when there IS a remainder:
//
//   * one choice  → the request object this slot has always held, byte for
//     byte, with no `rest` field. Every pin, `pendingDecisionOf`,
//     `isSafeToSave`, `dropRequestsFor` and the modal read it unchanged.
//   * N choices   → the same head, plus `rest: [choice, …]` in the order they
//     entered. The component answers the head and puts `rest[0]` in its place
//     (`nextAsEntersChoice`), so the last one asked is the last one answered
//     and none is dropped.
//
// A choice arriving while one is already open JOINS the queue rather than
// replacing it — that is the overwrite this pair exists to make impossible.

const flatten = (request) => {
  if (!request || typeof request !== 'object') return [];
  const rest = Array.isArray(request.rest) ? request.rest : [];
  const head = { ...request };
  delete head.rest;
  return [head, ...rest.flatMap(r => flatten(r))];
};

const relink = (queue) => {
  if (queue.length === 0) return null;
  const [head, ...rest] = queue;
  return rest.length > 0 ? { ...head, rest } : head;
};

/**
 * Park `choices` in `pendingAsEntersChoice`, keeping whatever is already
 * open. Returns the same state reference when there is nothing to park.
 */
export const queueAsEntersChoices = (state, choices = []) => {
  const list = (Array.isArray(choices) ? choices : [choices]).filter(Boolean);
  if (list.length === 0) return state;
  const queued = [...flatten(state?.pendingAsEntersChoice), ...list.flatMap(c => flatten(c))];
  return { ...state, pendingAsEntersChoice: relink(queued) };
};

/** The slot once its head has been answered: `rest[0]` in its place, or null. */
export const nextAsEntersChoice = (request) =>
  relink(flatten(request).slice(1));
