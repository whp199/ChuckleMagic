// EDHREC cluster 274 — the spent-mana riders a cast picked up (the payment's
// `spentRiders`, engine/spentMana.js), narrowed to those this spell meets,
// stamped on the cast card as `castManaRiders`, and carried out as the spell
// goes on the stack (pushSpellToStack):
//   haste          the cast-haste stamp the creature's entry reads;
//   uncounterable  the stack item's can't-be-countered stamp;
//   copy           a copy trigger above the spell (the replicate shape);
//   scry, life, draw  a trigger above the spell that does so for its caster;
//   entryCounter   an extra +1/+1 counter as the creature enters (one for each
//                  time the commander has been cast, Opal Palace).
import { spentRiderApplies } from './spentMana';
import { cardColors } from './colors';
import { creatureTypeNames } from './creatureTypeEffects';
import { commanderEntries, commanderEntry } from './commandZone';
import { spellManaValue } from './delayedMana';
import { zoneKey, asSeat, labelFor } from './seats';
import { computeStatics } from './statics';
import { turnOrdinal } from './phases';
import { generateInstanceId } from '../services/gameEngine';

/** The riders of `payment` that `spell`, cast by `side`, meets. */
export const castRidersFor = (payment, spell, state, side) => {
  const riders = payment?.spentRiders || [];
  if (!riders.length || !spell) return [];
  const statics = state ? computeStatics(state) : null;
  const seat = asSeat(side, 'player');
  const commanderTypes = state ? commanderEntries(state[zoneKey(seat, 'CommandZone')]).flatMap(entry => creatureTypeNames(entry.commander, statics)) : [];
  const facts = { typeLine: spell.typeLine || '', colors: [...cardColors(spell)], creatureTypes: creatureTypeNames(spell, statics), commanderTypes,
    manaValue: spellManaValue(spell), isCommander: !!spell.isCommander };
  const seen = new Set();
  return riders.filter(r => spentRiderApplies(r, facts)).filter(r => {
    // EDHREC cluster 541 — a "mana produced by" record is its permanent's own.
    const key = `${r.kind}:${r.sourceId || r.source}`;
    if (seen.has(key)) return false;
    seen.add(key); return true;
  });
};

/** Carry out the riders stamped on a cast `stackItem` already on `state.stack`. */
export const applyCastRiders = (state, stackItem) => {
  const riders = stackItem?.card?.castManaRiders || [];
  if (!riders.length) return state;
  let next = state;
  const logs = [];
  const mapItem = fn => { next = { ...next, stack: next.stack.map(i => i.instanceId === stackItem.instanceId ? fn(i) : i) }; };
  const pushTrigger = (name, card) => {
    next = { ...next, stack: [...next.stack, { instanceId: generateInstanceId('trigger'), controller: stackItem.controller, isTrigger: true,
      // The cast that spent the mana, for the rungs that read a trigger's event.
      triggerContext: { eventType: 'cast', subjectName: stackItem.card.name, subjectController: stackItem.controller,
        payload: { stackInstanceId: stackItem.instanceId }, subject: stackItem.card },
      card: { instanceId: generateInstanceId('trigger_card'), name, typeLine: 'Triggered Ability', isTrigger: true, ...card } }] };
  };
  // Its casts from the command zone this game, this one among them.
  const commanderCasts = () => Number(commanderEntry(state[zoneKey(asSeat(stackItem.controller, 'player'), 'CommandZone')], stackItem.card)?.taxCount) || 0;
  for (const r of riders) {
    const source = r.source || 'Mana';
    // EDHREC cluster 541 — a "mana produced by" record does nothing here: the
    // permanent's own cast trigger reads it off the cast.
    if (r.kind === 'producedBy') continue;
    if (r.kind === 'haste') {
      mapItem(i => ({ ...i, card: { ...i.card, castManaHasteTurn: turnOrdinal(next) } }));
      logs.push(`"${source}": "${stackItem.card.name}" gains haste.`);
    } else if (r.kind === 'uncounterable') {
      mapItem(i => ({ ...i, cantBeCountered: true, cantBeCounteredBy: source }));
      logs.push(`"${source}": "${stackItem.card.name}" can't be countered.`);
    } else if (r.kind === 'entryCounter') {
      const more = r.amount === 'commanderCasts' ? commanderCasts() : 1;
      if (!more) continue;
      mapItem(i => ({ ...i, card: { ...i.card, nextCastCounters: { ...(i.card.nextCastCounters || {}), '+1/+1': (Number(i.card.nextCastCounters?.['+1/+1']) || 0) + more } } }));
      logs.push(`"${source}": "${stackItem.card.name}" will enter with ${more === 1 ? 'an additional +1/+1 counter' : `${more} additional +1/+1 counters`}.`);
    } else if (r.kind === 'copy') {
      pushTrigger(`${source} Copy`, { originalCard: stackItem.card, copyInstruction: { kind: 'nextCast', count: 1, original: stackItem },
        rulesText: 'Copy this spell. You may choose new targets for the copy.' });
      logs.push(`[Trigger] "${source}": ${labelFor(stackItem.controller)} copies "${stackItem.card.name}".`);
    } else if (r.kind === 'draw' || r.kind === 'life') {
      const text = r.kind === 'draw' ? 'Draw a card.' : `You gain ${r.amount} life.`;
      pushTrigger(`${source} Trigger`, { originalCard: { name: source, typeLine: 'Artifact', rulesText: '' },
        ability: { id: `${source}#spent${r.kind}`, kind: 'triggered', trigger: 'When you spend this mana to cast a spell', costs: [],
          effects: [{ kind: r.kind, amount: r.amount, who: 'you' }], raw: text, confidence: 'exact' }, rulesText: text });
      logs.push(`[Trigger] "${source}": ${labelFor(stackItem.controller)} will ${r.kind === 'draw' ? 'draw a card' : `gain ${r.amount} life`}.`);
    } else if (r.kind === 'scry') {
      const amount = r.amount === 'commanderCasts' ? commanderCasts() : Number(r.amount) || 1;
      if (!amount) continue;
      pushTrigger(`${source} Trigger`, { originalCard: { name: source, typeLine: 'Land', rulesText: '' },
        ability: { id: `${source}#spentScry`, kind: 'triggered', trigger: 'When that mana is spent to cast a creature spell', costs: [],
          effects: [{ kind: 'scry', amount }], raw: `Scry ${amount}.`, confidence: 'exact' },
        rulesText: `Scry ${amount}.` });
      logs.push(`[Trigger] "${source}": ${labelFor(stackItem.controller)} will scry ${amount}.`);
    }
  }
  return { ...next, logHistory: [...(next.logHistory || []), ...logs] };
};
