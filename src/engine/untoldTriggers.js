// A trigger that waits for something no part of the engine reports (words
// nobody reads, about an event nobody knows) never reaches the stack, so
// nothing would ever say that it does not work. Its controller is told once,
// as the permanent comes under their control: the state-based actions ask, so
// a flip, a theft and a copy are arrivals like any other. That goes for a table
// with an AI at it too, which is never asked about such a trigger.
import { compileAbilities } from './abilities';
import { triggerEventsOf } from './abilityTriggers';
import { hasLostAllAbilities, computeStatics } from './statics';
import { seatsOf, zoneKey, isEliminated } from './seats';
import { happensOnce, addNotice, isTold, noticeKey, untoldTriggerText } from './quietTriggers';
import { rememberText } from './rememberedReads';
import { saying } from './fieldTexts';

// A tap is only ever put on the stack for a trigger that is read (tappedTriggers.js).
const TRIGGER_WORD = /\b(?:when(?:ever)?|at the beginning)\b/i;
const known = new Map();
/** The triggers of a card that nothing will ever put on the stack. */
const saysTrigger = rememberText(text => TRIGGER_WORD.test(text));
export const untoldTriggers = card => {
  if (!card || card.faceDown || !saysTrigger(card.rulesText || '')) return [];
  const key = `${card.name}|${card.typeLine}|${card.rulesText}`;
  let found = known.get(key);
  if (!found) {
    found = compileAbilities(card).filter(a => a.unreadTrigger && triggerEventsOf(a.trigger).every(event => event === 'becameTapped')).map(a => a.raw);
    if (known.size > 5000) known.clear();
    known.set(key, found);
  }
  return found;
};

/** The table with every such trigger told to the player who has just got it. */
export const tellUntoldTriggers = state => {
  let next = state, statics = null;
  for (const seat of seatsOf(state)) {
    if (isEliminated(state, seat)) continue;
    for (const card of saying(state[zoneKey(seat, 'Battlefield')], saysTrigger)) {
      for (const raw of card.phasedOut ? [] : untoldTriggers(card)) {
        const name = String(card.name || '').split(' // ')[0], key = noticeKey(card.name || '', raw);
        if (isTold(next, seat, key) || hasLostAllAbilities(statics ||= computeStatics(state), card)) continue;
        const text = untoldTriggerText(name, seat === 'player');
        const ability = compileAbilities(card).find(a => a.unreadTrigger && a.raw === raw);
        next = addNotice({ ...next, logHistory: [...(next.logHistory || []), text] }, seat, key, text,
          seat === 'player' && ability ? { id: `${card.instanceId}|${ability.id}`, name, text: raw } : null);
      }
    }
  }
  return next;
};

/**
 * The unread triggers a card can still have from a pile: what happened as it
 * died, was cast or was discarded, and what works from there (CR 113.6).
 */
export const triggersByHandFrom = (card, zone) => (!card || card.faceDown || !TRIGGER_WORD.test(card.rulesText || '') ? []
  : compileAbilities(card).filter(a => a.unreadTrigger && (happensOnce(card, a) || new RegExp(`\\b(?:this card|this creature|it)\\b[^.]*\\b(?:from|in) (?:your|a) ${zone}\\b|\\bif this \\w+ is in your ${zone}\\b`, 'i').test(a.raw || ''))));
