// EDHREC cluster 141 — the amount a trigger's EVENT carried, for "that much"
// and "that many": the life lost or gained, the damage dealt or received, the
// counters put. It is read off the event's payload, which the stack item keeps
// (`triggerContext.payload`), so a saved, captured or mirrored trigger still
// knows its number — nothing new is stamped.
//
// A damage-dealt trigger that names who was hit ("deals combat damage to an
// opponent") reads what that one source dealt to that one recipient; one that
// names nobody ("deals combat damage during your turn") reads everything the
// source dealt in the step.

import { entryBatchShapeOf, leaveBatchShapeOf, qualifyingBatch } from './battlefieldBatch';

const finite = v => (v === null || v === undefined || v === '' || !Number.isFinite(Number(v)) ? null : Number(v));

/** Does a damage trigger name the one it was dealt to? */
export const namesRecipient = (ability) =>
  /\bdeals? (?:combat |noncombat )?damage to\b/i.test(String(ability?.trigger || ''));

// EDHREC cluster 166 — the attack DECLARATIONS a trigger qualifies, read off
// its text (a leaf: the matcher and the amount reader both ask it):
//   "Whenever you attack with two or more creatures"      (Firemane Commando)
//   "Whenever you attack with one or more non-Gnome creatures" (Anim Pakal)
//   "Whenever one or more Dragons you control attack"      (The Ur-Dragon)
//   "Whenever one or more creatures you control with power 4 or greater
//    attack"                                               (The Earth King)
//   "Whenever an opponent attacks with creatures"          (Mangara)
//   "Whenever you attack with this creature and/or your commander" (Ainok)
// `counts`: the event's "that many" is the number of qualifying attackers.
// EDHREC cluster 484 — up to ten (Champions from Beyond's Full Party: eight).
const COUNT_WORDS = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 };
const countOf = w => COUNT_WORDS[String(w).toLowerCase()] ?? Number(w);
// "Dragons" → dragon, "Elves" → elf, "Foxes" → fox.
const singular = w => String(w).toLowerCase().replace(/ves$/, 'f').replace(/(ch|sh|x|ss|o)es$/, '$1').replace(/s$/, '');
export const attackDeclarationOf = (trigger) => {
  const t = String(trigger || '').trim().replace(/\.$/, '');
  let m;
  // EDHREC cluster 239 — "create that many" (Rabble Rousing): every creature declared.
  // EDHREC cluster 444 — "When …" too (Legion's Landing).
  if ((m = t.match(/^when(?:ever)? you attack with (one|two|three|four|five|six|seven|eight|nine|ten|\d+) or more creatures$/i))) return { who: 'you', min: countOf(m[1]), counts: true };
  // EDHREC cluster 548 — "When you attack with exactly two creatures" (Alluring Suitor): that many declared, no more.
  if ((m = t.match(/^when(?:ever)? you attack with exactly (one|two|three|four|five|six|seven|eight|nine|ten|\d+) creatures?$/i))) return { who: 'you', min: countOf(m[1]), max: countOf(m[1]) };
  // EDHREC cluster 333 — battalion: "Whenever this creature and at least two
  // other creatures attack" (Legion Loyalist): it among the declared, and N more.
  if ((m = t.match(/^whenever this creature and at least (one|two|three|four|five|six|seven|eight|nine|ten|\d+) other creatures? attack$/i))) return { who: 'you', min: countOf(m[1]) + 1, withSelf: true };
  if ((m = t.match(/^whenever another player attacks with (one|two|three|four|five|six|seven|eight|nine|ten|\d+) or more creatures$/i))) return { who: 'other', min: countOf(m[1]) };
  if ((m = t.match(/^[Ww]henever you attack with one or more non-([A-Z][a-z]+) creatures$/))) return { who: 'you', min: 1, notSubtype: m[1].toLowerCase() };
  if ((m = t.match(/^[Ww]henever one or more ([A-Z][a-z]+) you control attack$/))) return { who: 'you', min: 1, subtype: singular(m[1]), counts: true };
  if ((m = t.match(/^whenever one or more creatures you control with power (\d+) or greater attack$/i))) return { who: 'you', min: 1, minPower: Number(m[1]), counts: true };
  // EDHREC cluster 301 — Akki Battle Squad: "one or more modified creatures you control".
  if (/^whenever one or more modified creatures you control attack$/i.test(t)) return { who: 'you', min: 1, modified: true, counts: true };
  if (/^whenever an opponent attacks with creatures$/i.test(t)) return { who: 'opponent', min: 1 };
  if (/^whenever you attack with this creature and\/or your commander$/i.test(t)) return { who: 'you', min: 1, selfOrCommander: true };
  // EDHREC cluster 362 — "Whenever you attack with one or more Birds" (Hermes,
  // Overseer of Elpis), and "with Merry and another legendary creature" (Merry,
  // Esquire of Rohan): it among the declared, and another legendary attacker.
  if ((m = t.match(/^[Ww]henever you attack with one or more ([A-Z][a-z]+s)$/))) return { who: 'you', min: 1, subtype: singular(m[1]), counts: true };
  if (/^[Ww]henever you attack with [A-Z][^,]*? and another legendary creature$/.test(t)) return { who: 'you', min: 1, withSelf: true, otherLegendary: true };
  return null;
};
/** The declared attacks that satisfy a declaration's qualifier (`self` is the listener). */
export const qualifyingAttacks = (shape, payload, self = null) => (payload?.attacks || []).filter(a =>
  (!shape.withSelf || (payload.attacks || []).some(x => x.cardId === self?.instanceId)) &&
  (!shape.notSubtype || !(a.subtypes || []).includes(shape.notSubtype)) &&
  (!shape.subtype || (a.subtypes || []).includes(shape.subtype)) &&
  (!shape.minPower || Number(a.power) >= shape.minPower) &&
  (!shape.modified || !!a.modified) &&
  (!shape.selfOrCommander || a.cardId === self?.instanceId || a.isCommander) &&
  (!shape.otherLegendary || (a.legendary && a.cardId !== self?.instanceId)));

// EDHREC cluster 399 — does a combat batch's attacker answer its trigger's
// "one or more <creatures> you control [with <keyword>]"? (A leaf copy of
// abilityTriggers.js combatBatchQualifierHolds' reading, per attacker.)
const batchAttackerNamed = (trigger, a) => {
  const t = String(trigger || '');
  const keyword = t.match(/^whenever one or more creatures you control with ([a-z ]+?) deal combat damage/i);
  if (keyword) return (a.combatKeywords || []).includes(keyword[1].toLowerCase());
  const m = t.match(/^whenever one or more (.+?) you control deal combat damage/i);
  if (!m) return true;
  const words = m[1].toLowerCase().split(/\s+/).filter(w => !/^(?:creatures?|other)$/.test(w));
  const typeWord = w => [w, w.replace(/s$/, ''), w.replace(/ves$/, 'f')].some(x => new RegExp(`\\b${x}\\b`, 'i').test(a.combatTypeLine || a.typeLine || '')) ||
    (a.combatKeywords || []).includes('changeling') && !/^(?:artifact|enchantment|land|legendary|snow)s?$/.test(w);
  return words.every(w => w === 'face-down' ? !!(a.faceDown && a.faceDownFront) : /^tokens?$/.test(w) ? !!a.isToken : /^nontoken$/.test(w) ? !a.isToken : typeWord(w));
};

export const eventAmountOf = (eventType, payload = {}, ability = null) => {
  const p = payload || {};
  switch (eventType) {
    case 'attackDeclared': {
      const shape = attackDeclarationOf(ability?.trigger);
      return shape?.counts ? qualifyingAttacks(shape, p).length : null;
    }
    case 'lifeLost': return finite(p.lifeLost);
    // EDHREC cluster 409 — the permanents an entry batch's trigger names
    // (Ingenious Artillerist's artifacts), never the listener for "other".
    case 'enteredBatch': {
      const shape = entryBatchShapeOf(ability?.trigger);
      return shape && Array.isArray(p.entered) ? qualifyingBatch(shape, p.entered, { instanceId: ability?.source ?? null }).length : null;
    }
    // EDHREC cluster 422 — a departure batch: "the total power of those
    // creatures" (The Skullspore Nexus), each at its last-known power.
    case 'leftBatch': {
      const shape = leaveBatchShapeOf(ability?.trigger);
      if (!shape || !Array.isArray(p.left)) return null;
      const items = qualifyingBatch(shape, p.left, { instanceId: ability?.source ?? null });
      return (ability?.effects || []).some(e => e.xFrom?.metric === 'power') ? items.reduce((n, item) => n + Math.max(0, Number(item.power) || 0), 0) : items.length;
    }
    // EDHREC cluster 399 — the damage a combat batch dealt that player, by
    // "those creatures": the attackers the trigger names (Quartzwood
    // Crasher's tramplers, Broodcaller Scourge's Dragons).
    case 'combatDamageBatch': {
      const named = Array.isArray(p.attackers) ? p.attackers.filter(a => batchAttackerNamed(ability?.trigger, a)) : null;
      return named && named.every(a => Number.isFinite(a.combatDamage)) ? named.reduce((n, a) => n + a.combatDamage, 0) : finite(p.amount);
    }
    // The tokens that entered together, those the trigger names (Woodland Champion).
    case 'tokenEnters': {
      const words = /^whenever one or more ((?:[\w-]+ )*)tokens\b/i.exec(ability?.trigger || '')?.[1].trim().split(/\s+/).filter(Boolean);
      return words && Array.isArray(p.tokens) ? p.tokens.filter(c => words.every(w => new RegExp(`\\b${w}\\b`, 'i').test(c?.typeLine || ''))).length : null;
    }
    // EDHREC cluster 215 — the X of the monstrosity that made it monstrous.
    case 'becameMonstrous': return finite(p.amount);
    case 'lifeGained': return finite(p.lifeGained);
    // EDHREC cluster 542 — the permanents an untap step untapped (The Millennium Calendar).
    case 'untapStepUntaps': return finite(p.count);
    case 'damageReceived':
    case 'combatDamageToPlayer': return finite(p.damage);
    case 'damageDealt':
      return namesRecipient(ability) ? finite(p.damageToRecipient ?? p.damage) : finite(p.damageBySource ?? p.damage);
    case 'countersPlaced': return finite(p.amount);
    // EDHREC cluster 429 — and on a player (All Will Be One).
    case 'playerCountersPlaced': return finite(p.amount);
    // EDHREC cluster 279 — the damage a prevention stopped (Selfless Squire).
    case 'damagePrevented': return finite(p.amount);
    case 'playerAttack': return finite(p.attackerCount);
    // EDHREC cluster 295 — the cards one discard discarded (Magmakin Artillerist).
    case 'cardsDiscarded': return finite(p.count);
    // EDHREC cluster 297 — the cards one mill put into graveyards ("that many":
    // the nonland ones when the trigger counts those, Screeching Scorchbeast).
    case 'milled': {
      const cards = Array.isArray(p.milledCards) ? p.milledCards : null;
      return cards ? (/\bnonland\b/i.test(ability?.trigger || '') ? cards.filter(c => !/\bland\b/i.test(c?.typeLine || '')).length : cards.length) : null;
    }
    // EDHREC cluster 296 — what a reflexive ability's gate paid (Electro's {X}).
    case 'reflexive': return finite(p.paid);
    default: return null;
  }
};

/**
 * "That player" of a step or of something a player did ("At the beginning of
 * each player's upkeep, that player discards a card", "Whenever a player casts
 * a spell, that player …") is the player whose step it is or who did it. An
 * attack is left out: there the attacked player may be meant.
 */
const ACTING_PLAYER = /^(?:at the beginning of (?:each|an) (?:other )?(?:player|opponent)['’]s\b|when(?:ever)? (?:a|an|another) (?:player|opponent) (?!(?:attacks|is|becomes)\b))/i;
export const actingSeatOf = (ability, subjectController) =>
  (subjectController && ACTING_PLAYER.test(ability?.trigger || '') ? subjectController : null);

/**
 * The firing event's facts every rung hands `toMutations`: the amount, the
 * seats the event named ("that player", "defending player"), and the raw
 * numbers the older readers still take.
 */
export const eventFactsOf = (triggerContext, ability = null) => {
  const p = triggerContext?.payload || {};
  const eventAmount = eventAmountOf(triggerContext?.eventType, p, ability);
  return {
    damage: p.damage, lifeLost: p.lifeLost, lifeGained: p.lifeGained, affectedPlayer: p.affectedPlayer,
    ...(Number.isFinite(p.amount) ? { amount: p.amount } : {}),
    damaged: p.damaged ?? p.affectedPlayer ?? actingSeatOf(ability, triggerContext?.subjectController),
    defender: p.defender ?? null,
    ...(eventAmount !== null ? { eventAmount } : {}),
    // EDHREC cluster 422 — a token batch's tokens, for "for each of them" (Kambal).
    ...(Array.isArray(p.tokens) ? { eventTokens: p.tokens } : {})
  };
};

// The trigger wordings whose event carries a number: life lost or gained,
// damage dealt or received, counters put. Read off the text so the parser's
// leaf answers stay free of the trigger bus.
// EDHREC cluster 295 — and a discard of one or more cards (how many it discarded).
// EDHREC cluster 556 — and the energy its controller got (Aether Revolt).
const AMOUNT_TRIGGER = /\bis prevented\b|\bget one or more \{E\}|\bdiscards? one or more cards\b|\bcards are milled\b|\bloses? life\b|\bgains? life\b|\bdeals? (?:\d+ or more )?(?:combat |noncombat )?damage\b|\bis dealt damage\b|\bcounters? (?:are|is) put on\b|\bput one or more (?:[\w+/-]+ )?counters? on\b|^whenever one or more [^,]+ you control(?: with power \d+ or greater)? attack$|^whenever one or more [^,]+ you control enter$/i;
// EDHREC cluster 296 — a reflexive payoff's "that much" is its own (what its
// gate paid), not the outer trigger's event's.
const flat = effects => (effects || []).flatMap(e => [e, ...(Array.isArray(e?.then) && e.kind !== 'whenYouDo' ? flat(e.then) : [])]);

/** Does the ability read its event's number ("that much", "that many")? */
export const readsEventAmount = ability => flat(ability?.effects).some(e =>
  e?.amount === 'thatMuch' || e?.amount === 'thatMany' || e?.xFrom?.kind === 'eventAmount');

/** A trigger reading its event's number, on an event that carries one. */
// EDHREC cluster 296 — a reflexive ability's number is what its gate paid (Leyline Tyrant).
export const eventSized = ability => ability?.kind === 'triggered' && readsEventAmount(ability) && (!!ability.reflexive || AMOUNT_TRIGGER.test(String(ability.trigger || '')));

/**
 * A trigger reading "that much" of an event that carries no number: nothing
 * can size it, so no rung serves it — it stays the enactor's. (Ingenious
 * Artillerist's artifacts entering carry theirs since EDHREC cluster 409.)
 */
export const eventSizedWithoutEvent = ability => ability?.kind === 'triggered' && readsEventAmount(ability) && !ability.reflexive && !AMOUNT_TRIGGER.test(String(ability.trigger || ''));

/**
 * What a stack view shows for a trigger sized by its event — the number it
 * will read — or '' (the model's stack line; a seat deciding a response
 * should not have to reconstruct it from the log).
 */
export const eventAmountNote = (item) => {
  const ability = item?.card?.ability;
  if (!item?.triggerContext || !readsEventAmount(ability)) return '';
  const n = eventAmountOf(item.triggerContext.eventType, item.triggerContext.payload, ability);
  return Number.isFinite(n) ? `"That much" / "that many" here is ${n}.` : '';
};
