// EDHREC cluster 270 — "When you next cast an instant or sorcery spell this
// turn, copy that spell" (Sword of Wealth and Power), Thunderclap Drake's
// "copy it for each time you've cast your commander from the command zone
// this game", and Summon: Fenrir's "When you next cast a creature spell this
// turn, that creature enters with an additional +1/+1 counter on it".
// EDHREC cluster 273 — Summon: G.F. Cerberus's "copy it twice", and Summon:
// Brynhildr's "it gains haste until end of turn".
//
// The ability writes a one-shot record (NEXT_CAST_DELAYED, `nextCastDelayed`)
// for its controller and this turn; the next matching spell that seat casts
// consumes it as it is put on the stack (pushSpellToStack). A copy record
// puts a copy trigger above the spell — the replicate shape (`copyInstruction`
// kind 'nextCast', each copy's targets asked, copyTriggerResolution.js); a
// counter record stamps the spell's card (`nextCastCounters`), read as it
// enters. A record from an earlier turn is dropped unused.
import { zoneKey, labelFor } from './seats';
import { turnOrdinal } from './phases';
import { commanderEntries } from './commandZone';
import { generateInstanceId } from '../services/gameEngine';

/** How many times `seat` has cast a commander from the command zone this game. */
export const commanderCastCount = (state, seat) =>
  commanderEntries(state?.[zoneKey(seat, 'CommandZone')]).reduce((n, entry) => n + (Number(entry.taxCount) || 0), 0);

const fits = (record, card) => record.filter === 'creature'
  ? /\bcreature\b/i.test(String(card?.typeLine || ''))
  : /\b(?:instant|sorcery)\b/i.test(String(card?.typeLine || ''));

/** The cast `stackItem` (already on `state.stack`) consumes its controller's records. */
export const consumeNextCast = (state, stackItem) => {
  const records = state.nextCastDelayed || [];
  if (!records.length) return state;
  const turn = turnOrdinal(state);
  const live = records.filter(r => r.turn === turn);
  const due = live.filter(r => r.controller === stackItem.controller && fits(r, stackItem.card));
  let next = { ...state, nextCastDelayed: live.filter(r => !due.includes(r)) };
  if (!due.length) return next;
  const logs = [];
  for (const r of due) {
    // EDHREC cluster 273 — Summon: Brynhildr: "it gains haste until end of
    // turn" — the cast-haste stamp the creature's entry reads.
    if (r.effect === 'haste') {
      next = { ...next, stack: next.stack.map(i => i.instanceId === stackItem.instanceId
        ? { ...i, card: { ...i.card, castManaHasteTurn: turn } } : i) };
      logs.push(`"${r.sourceName}": "${stackItem.card.name}" gains haste until end of turn.`);
      continue;
    }
    if (r.effect === 'entryCounter') {
      next = { ...next, stack: next.stack.map(i => i.instanceId === stackItem.instanceId
        ? { ...i, card: { ...i.card, nextCastCounters: { ...(i.card.nextCastCounters || {}), '+1/+1': (Number(i.card.nextCastCounters?.['+1/+1']) || 0) + 1 } } } : i) };
      logs.push(`"${r.sourceName}": "${stackItem.card.name}" will enter with an additional +1/+1 counter.`);
      continue;
    }
    const count = r.times === 'commanderCasts' ? commanderCastCount(state, r.controller) : Math.max(1, Number(r.times) || 1);
    if (count <= 0) { logs.push(`"${r.sourceName}": ${labelFor(r.controller)} has not cast a commander from the command zone — no copy.`); continue; }
    next = { ...next, stack: [...next.stack, { instanceId: generateInstanceId('trigger'), controller: r.controller, isTrigger: true,
      card: { instanceId: generateInstanceId('trigger_card'), name: `${r.sourceName} Copy`, typeLine: 'Triggered Ability', isTrigger: true,
        originalCard: stackItem.card, copyInstruction: { kind: 'nextCast', count, original: stackItem },
        rulesText: `Copy this spell ${count} time(s). You may choose new targets for ${count === 1 ? 'the copy' : 'the copies'}.` } }] };
    logs.push(`[Trigger] "${r.sourceName}": ${labelFor(r.controller)} copies "${stackItem.card.name}"${count > 1 ? ` ${count} times` : ''}.`);
  }
  return { ...next, logHistory: [...(next.logHistory || []), ...logs] };
};
