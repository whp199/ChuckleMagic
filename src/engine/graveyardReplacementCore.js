// EDHREC cluster 127 — instead of the graveyard: the replacement a card meets
// (graveyardReplacement.js has the account). The leaf half, read by
// deathDestination.js: it imports nothing deathDestination did not already
// import, so the death sites' module graph is what it was.

import { liveSeats, zoneKey, opponentsOf } from './seats';
import { computeStatics, hasLostAllAbilities } from './statics';
import { effectiveTypeLine } from './replacements';
import { ownerOf } from './ownership';
import { exileInsteadLine, diesExileLine, selfExileLine, exiledPlayLine } from './graveyardReplacementShape';
import { diesIntoExile } from './dieExile';
import { permissionTurn } from './graveyardPermissions';

export const linesOf = card => String(card?.rulesText || '').split('\n').map(line => line.trim()).filter(Boolean);

// The replacement lines of the permanents on `state`'s battlefields that are
// live: a live seat's, phased in, not stripped of its abilities.
export const sourcesIn = (state) => {
  if (!state) return [];
  const statics = computeStatics(state);
  const out = [];
  for (const seat of liveSeats(state)) {
    for (const source of state[zoneKey(seat, 'Battlefield')] || []) {
      if (source.phasedOut || hasLostAllAbilities(statics, source)) continue;
      for (const line of linesOf(source)) {
        const exile = exileInsteadLine(line);
        if (exile) out.push({ seat, source, kind: 'exile', ...exile });
        const dies = diesExileLine(line);
        if (dies) out.push({ seat, source, kind: 'dies', ...dies });
        // EDHREC cluster 222 — a permanent's exile of itself (a disturb back face).
        if (selfExileLine(line, source)) out.push({ seat, source, kind: 'selfExile' });
      }
    }
  }
  // EDHREC cluster 263 — Yawgmoth's Will's turn replacement: the seat's own
  // graveyard, this turn only (mutations.js TURN_GRAVEYARD_EXILE).
  for (const entry of state.turnGraveyardExiles || []) {
    if (entry.turn === permissionTurn(state) && liveSeats(state).includes(entry.seat))
      out.push({ seat: entry.seat, source: { instanceId: entry.id, name: entry.sourceName }, kind: 'exile', scope: 'own', tokens: false, notControlled: false, counter: null });
  }
  return out;
};

// The sources on either side of an event, once each: a Rest in Peace
// destroyed alongside the cards it exiles still applies, and one that
// entered earlier in the same batch does too.
export const sourcesAround = (before, after) => {
  const seen = new Set();
  return [...sourcesIn(before), ...sourcesIn(after)].filter(s => {
    const key = `${s.source.instanceId}|${s.kind}|${s.scope || ''}|${s.counter || ''}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
};

export const exileSourceFor = (sources, state, card, owner, controlledBy) => sources.find(s => s.kind === 'exile' &&
  (s.tokens || !card.isToken) &&
  (s.scope === 'any' || (s.scope === 'own' ? owner === s.seat : opponentsOf(state, s.seat).includes(owner))) &&
  (!s.notControlled || controlledBy !== s.seat)) || null;

export const exileReplacement = (s, extra = {}) => ({ zone: 'Exile', source: s.source, seat: s.seat, gain: 0, counter: s.counter || null, link: !!s.notControlled, ...extra });

/**
 * The replacement a dying permanent meets, read on the state before the
 * death, or null. `controller` is the seat it dies under.
 */
export const deathReplacementOf = (state, card, controller, sources = sourcesIn(state)) => {
  // EDHREC cluster 228 — "…would die this turn, exile it instead" (engine/dieExile.js).
  if (card && !card.phasedOut && diesIntoExile(state, card, controller, /\bcreature\b/i.test(effectiveTypeLine(card, computeStatics(state)))))
    return { zone: 'Exile', source: card, seat: controller, gain: 0, counter: null, link: false };
  if (!card || card.phasedOut || !sources.length) return null;
  const self = sources.find(s => s.kind === 'selfExile' && s.source.instanceId === card.instanceId);
  if (self) return { zone: 'Exile', source: card, seat: controller, gain: 0, counter: null, link: false };
  const creature = /\bcreature\b/i.test(effectiveTypeLine(card, computeStatics(state)));
  const dies = creature && sources.find(s => s.kind === 'dies' && opponentsOf(state, s.seat).includes(controller) && !(s.nontoken && card.isToken));
  if (dies) return { zone: 'Exile', source: dies.source, seat: dies.seat, gain: dies.gain || 0, counter: null, link: true, ...(dies.token ? { token: dies.token } : {}) };
  const exile = exileSourceFor(sources, state, card, ownerOf(card, controller), controller);
  return exile ? exileReplacement(exile) : null;
};

/**
 * The card as a replacement puts it into exile: only the counter it names
 * (Dauthi Voidwalker's void counter), the link to the source that exiled it
 * (read back as "exiled with ~"), and the life the replacement gives, which
 * applyGraveyardReplacements collects as the card arrives.
 */
export const replacementStamp = (card, r) => {
  if (!r || r.zone !== 'Exile') return card;
  const out = { ...card };
  // The departure cleanup strips a new object's counters (CR 400.7,
  // events.js emitPermanentLeft) and puts `replacementCounters` back; a card
  // that never left the battlefield keeps both.
  if (r.counter) { out.counters = { [r.counter]: 1 }; out.replacementCounters = { [r.counter]: 1 }; }
  if (r.link) { out.exiledWith = r.source.instanceId; out.exiledWithName = r.source.name; }
  // … which its controller may play on their turns, a spell for life, while
  // that same permanent stays (CR 607.2a; abilities.js castableFromExile).
  if (r.link && linesOf(r.source).some(line => exiledPlayLine(line, r.source))) out.castPermission = { by: r.seat, free: true, lifeForMana: true, includeLands: true,
    duringTurnOf: r.seat, whileSourcePresent: r.source.instanceId, sourceEnteredAt: r.source.enteredAt ?? null, sourceName: r.source.name };
  if (r.gain > 0) out.replacementGain = { seat: r.seat, amount: r.gain, sourceName: r.source.name };
  // EDHREC cluster 472 — the token the replacement's controller creates (Kalitas, Nemata).
  if (r.token) out.replacementToken = { seat: r.seat, token: r.token, sourceName: r.source.name };
  return out;
};

/** A death site's exiled card: stamped when a replacement sent it there. */
export const deathExileCard = (state, card, controller) => replacementStamp(card, deathReplacementOf(state, card, controller));

