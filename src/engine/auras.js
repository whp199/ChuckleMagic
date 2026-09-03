// Aura attachment MVP (0.2.1 P4). No layers, no totem armor, no reattachment
// effects — just: pick a host at cast time, attach on resolution, follow the
// host to the graveyard when it leaves.
//
// Data model on the aura card:
//   attachedTo:        instanceId of the host permanent
//   attachedToName:    host display name (render badge)
//   attachedToPlayer:  a seat id — Curses ("Enchant player") attach to a
//                      player instead; the aura still sits on its caster's
//                      battlefield, per the real rule.
//
// Four-seat series, step 1D: every battlefield and graveyard is reached
// through the seat vocabulary (`seatsOf`, `zoneKey`, `allOf`, `findPermanent`),
// so an Aura on a third seat's field orphans into that seat's graveyard.

import { ownerOf } from './ownership';
import { isPlayerProtected } from './playerProtection';
import { seatsOf, zoneKey, allOf, findPermanent, opponentsOf, labelFor } from './seats';
import { opponentOf } from './priorityCore';

const text = (card) => (card?.rulesText || '').toLowerCase();
const type = (card) => (card?.typeLine || '').toLowerCase();

export const isAura = (card) => type(card).includes('aura');

/** What the aura enchants: 'player' | 'creature' | 'permanent' | 'land' |
 *  'artifact' | 'enchantment' | null (unknown aura — default creature). */
export const enchantScope = (card) => {
  if (!isAura(card)) return null;
  const m = text(card).match(/enchant\s+(player|opponent|creature|permanent|land|artifact|enchantment)/);
  if (!m) return 'creature';
  return m[1] === 'opponent' ? 'player' : m[1];
};

/** Legality of a host permanent for this aura's scope. */
export const canEnchant = (aura, host) => {
  const scope = enchantScope(aura);
  if (!scope || scope === 'player') return false;
  if (scope === 'permanent') return true;
  return type(host).includes(scope);
};

/**
 * Stamp attachment data onto an aura card as its stack item resolves.
 * For "Enchant player" auras with no explicit choice, attach to the opponent
 * of the caster (the only sensible 1v1 default).
 */
export const attachAuraOnResolve = (card, item, state) => {
  if (!isAura(card)) return card;
  const scope = enchantScope(card);
  if (scope === 'player') {
    // 3E: the rung stamps attachedToPlayer (a choosePlayer for the human,
    // chooseOpponent for an AI seat). Until then the sole opponent — the
    // two-seat expression, stated through the vocabulary.
    const enchanted = item.attachedToPlayer ||
      opponentsOf(state, item.controller)[0] || opponentOf(item.controller);
    // 0.8.4 S18 — a player with protection from everything can't be
    // enchanted (CR 702.16h): the Curse enters attached to nothing, and the
    // CR 704.5m sweep bins it — the same end an Aura whose target vanished
    // meets, which is what the rules say happens to a spell whose only
    // target became illegal.
    if (isPlayerProtected(state, enchanted)) return { ...card, attachRefused: 'protection' };
    // The badge names the seat by its log token (`PLAYER`, `AI`, `AI2`) — the
    // same token every log line uses, so the transposition can relabel it.
    return { ...card, attachedToPlayer: enchanted, attachedToName: labelFor(enchanted) };
  }
  if (item.targetCardId) {
    const host = findPermanent(state, item.targetCardId)?.card;
    if (host) {
      return { ...card, attachedTo: host.instanceId, attachedToName: host.name };
    }
  }
  return card; // no/vanished target: enters unattached (enactor or judge cleans up)
};

/**
 * State-based cleanup (CR 704.5m): an aura attached to nothing, or to something
 * that is gone, goes to its OWNER's graveyard. Player-attached auras never
 * orphan this way. Returns the same state object when nothing changed.
 *
 * 0.7.0 P3 — "attached to nothing" is new here, and the omission was load-
 * bearing in the wrong direction. The filter required `c.attachedTo` to be SET,
 * so an aura that was never attached AT ALL was not orphaned by this test and
 * was never swept. `attachAuraOnResolve` produces exactly that card when its
 * stack item carries no target (`return card; // no/vanished target: enters
 * unattached`), which until P3 was every aura the practice AI cast — and each
 * one sat on the battlefield for the rest of the game, enchanting nothing,
 * granting nothing, and impossible to remove.
 *
 * It also catches an aura that reaches the battlefield by a route with no
 * attachment step at all: reanimation, a scenario load, an enactor mutation.
 */
export const sweepOrphanedAuras = (state) => {
  const hostIds = new Set(allOf(state, 'Battlefield').map(c => c.instanceId));
  let changed = false;
  const updated = { ...state };

  seatsOf(state).forEach(side => {
    const fKey = zoneKey(side, 'Battlefield');
    const orphans = (updated[fKey] || []).filter(c => {
      if (!isAura(c)) return false;
      // 0.8.4 S18 — a Curse whose player had protection from everything
      // when it resolved never attached (attachAuraOnResolve says so on the
      // card): it is attached to nothing, and goes.
      if (c.attachRefused) return true;
      // An "Enchant player" aura is attached to a player and never orphans.
      if (c.attachedToPlayer) return false;
      if (enchantScope(c) === 'player') return false;
      if (!c.attachedTo) return true;          // attached to nothing (CR 704.5m)
      return !hostIds.has(c.attachedTo);       // host has left
    });
    if (orphans.length > 0) {
      changed = true;
      updated[fKey] = updated[fKey].filter(c => !orphans.includes(c));
      // 0.3.2 T2 / CR 400.3: an orphaned aura goes to ITS OWNER's graveyard.
      // 0.8.4 S16 (verifier) — unless it is a TOKEN: a token in any zone but
      // the battlefield ceases to exist (CR 704.5d), so it reaches no pile.
      // A copied Aura spell resolves as a token attached to its host, and
      // the host leaving is the normal end of every Aura — this sweep was
      // pushing a phantom token card into the graveyard, countable,
      // previewable and reanimatable. Same rule the SBA death sweep and the
      // vanishing sweep apply to their tokens.
      orphans.forEach(o => {
        if (o.isToken) return;
        const clean = { ...o };
        delete clean.attachedTo;
        delete clean.attachedToName;
        delete clean.attachRefused;
        const gKey = zoneKey(ownerOf(o, side), 'Graveyard');
        updated[gKey] = [...(updated[gKey] || []), clean];
      });
      updated.logHistory = [
        ...updated.logHistory,
        ...orphans.map(o => {
          const why = o.attachRefused === 'protection'
            ? 'the player it would enchant has protection from everything'
            : o.attachedTo ? 'the permanent it enchanted left the battlefield' : 'it is not attached to anything';
          return o.isToken
            ? `[Aura] Token "${o.name}" ceases to exist — ${why}.`
            : `[Aura] "${o.name}" is put into the graveyard — ${why}.`;
        })
      ];
    }
  });

  return changed ? updated : state;
};
