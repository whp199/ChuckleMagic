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

const finite = v => (v === null || v === undefined || v === '' || !Number.isFinite(Number(v)) ? null : Number(v));

/** Does a damage trigger name the one it was dealt to? */
export const namesRecipient = (ability) =>
  /\bdeals? (?:combat |noncombat )?damage to\b/i.test(String(ability?.trigger || ''));

export const eventAmountOf = (eventType, payload = {}, ability = null) => {
  const p = payload || {};
  switch (eventType) {
    case 'lifeLost': return finite(p.lifeLost);
    case 'lifeGained': return finite(p.lifeGained);
    case 'damageReceived':
    case 'combatDamageToPlayer': return finite(p.damage);
    case 'damageDealt':
      return namesRecipient(ability) ? finite(p.damageToRecipient ?? p.damage) : finite(p.damageBySource ?? p.damage);
    case 'countersPlaced': return finite(p.amount);
    case 'playerAttack': return finite(p.attackerCount);
    default: return null;
  }
};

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
    damaged: p.damaged ?? p.affectedPlayer ?? null,
    defender: p.defender ?? null,
    ...(eventAmount !== null ? { eventAmount } : {})
  };
};

// The trigger wordings whose event carries a number: life lost or gained,
// damage dealt or received, counters put. Read off the text so the parser's
// leaf answers stay free of the trigger bus.
const AMOUNT_TRIGGER = /\bloses? life\b|\bgains? life\b|\bdeals? (?:\d+ or more )?(?:combat |noncombat )?damage\b|\bis dealt damage\b|\bcounters? (?:are|is) put on\b|\bput one or more [\w+/-]+ counters? on\b/i;
const flat = effects => (effects || []).flatMap(e => [e, ...(Array.isArray(e?.then) ? flat(e.then) : [])]);

/** Does the ability read its event's number ("that much", "that many")? */
export const readsEventAmount = ability => flat(ability?.effects).some(e =>
  e?.amount === 'thatMuch' || e?.amount === 'thatMany' || e?.xFrom?.kind === 'eventAmount');

/** A trigger reading its event's number, on an event that carries one. */
export const eventSized = ability => ability?.kind === 'triggered' && readsEventAmount(ability) && AMOUNT_TRIGGER.test(String(ability.trigger || ''));

/**
 * A trigger reading "that much" of an event that carries no number
 * (Ingenious Artillerist's artifacts entering): nothing can size it, so no
 * rung serves it — it stays the enactor's.
 */
export const eventSizedWithoutEvent = ability => ability?.kind === 'triggered' && readsEventAmount(ability) && !AMOUNT_TRIGGER.test(String(ability.trigger || ''));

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
