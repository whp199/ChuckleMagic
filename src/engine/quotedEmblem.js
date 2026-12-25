// EDHREC cluster 143 — an emblem with a quoted ability: "You get an emblem
// with "Whenever you cast a spell, this emblem deals 5 damage to any
// target."" (Chandra, Torch of Defiance), "…"Lands you control have
// indestructible."" (Nissa, Who Shakes the World), "…"Swamps you control have
// '{T}: Add {B}{B}{B}{B}.'"" (Liliana of the Dark Realms), "…"Instant and
// sorcery spells you cast have storm."" (Ral, Crackling Wit).
//
// The emblem is `{ id, controller, kind: 'quoted', name, text, enteredAt }` in
// `state.emblems`, so saving, seat views, the scoreboard and elimination carry
// it as they carry every other emblem. Its text is read as a VIRTUAL SOURCE: a
// card in no zone, controlled by the emblem's controller, whose rules text is
// the quote. The statics layer reads its keyword and mana grants
// (statics.js), the event bus stacks its trigger (events.js), and a cast
// counts its storm (events.js). An emblem is not a permanent: nothing
// destroys, copies or doubles it.
import { liveEmblems } from './artifactEmblem';
import { matchTriggeredAbilities } from './abilityTriggers';
import { opponentsOf, findPermanent } from './seats';

const clean = s => String(s || '').replace(/[“”]/g, '"').replace(/[‘’]/g, "'").trim();

/** The quote of "You get an emblem with "…"", its nested quotes made double. */
export const quotedEmblemText = (sentence) => {
  const grant = quotedEmblemGrant(sentence);
  return grant?.who === 'you' ? grant.text : null;
};
// EDHREC cluster 336 — and the emblem an ability gives an opponent: "Target
// opponent gets an emblem with "…"" (Ob Nixilis Reignited), "Each opponent
// gets an emblem with "…"" (Chandra, Awakened Inferno). `who` names the
// emblem's controller: 'you', 'targetOpponent' or 'eachOpponent'.
export const quotedEmblemGrant = (sentence) => {
  const m = clean(sentence).match(/^(you get|target opponent gets|each opponent gets) an emblem with "(.+)"\.?$/i);
  if (!m) return null;
  const text = m[2].replace(/'(\{[^']+)'/g, '"$1"').trim();
  return { who: /^you/i.test(m[1]) ? 'you' : /^target/i.test(m[1]) ? 'targetOpponent' : 'eachOpponent', text: /\."?$/.test(text) ? text : `${text}.` };
};

export const EMBLEM_STORM_RE = /^instant and sorcery spells you cast have storm\.$/i;

/**
 * A card's text without the quotes of the emblems it makes: "You get an
 * emblem with "Whenever you cast a spell, …"" is the emblem's trigger, never
 * the planeswalker's own (the bus's text gates read this).
 */
// EDHREC cluster 549 — and of the delayed triggers it creates: "Until your
// next turn, whenever a creature attacks you or Tasha, Unholy Archmage, …" is
// the +1's effect (engine/nextTurnTrigger.js), never Tasha's own trigger.
// So are "Whenever you cast a spell this turn, …" and "until end of turn,
// whenever another creature dies, …" (CR 603.7), and all that a chapter of a
// Saga says (CR 714.2b): the permanent itself hears none of it (Showdown of the
// Skalds, Electric Seaweed). "A creature that has been dealt damage this turn,"
// is a condition (Giant Shark).
const ownTriggerTexts = new Map();
export const withoutEmblemQuotes = text => {
  const key = String(text || '');
  let own = ownTriggerTexts.get(key);
  if (own === undefined) {
    own = key.replace(/(\bemblem with )["“][^"”]*["”]/gi, '$1""')
      .replace(/(\b(?:until your next turn|until end of turn), )whenever\b[^.\n]*/gi, '$1')
      // What a chapter or an activated ability makes is read to the end of its line.
      .replace(/((?:^|\n)(?:[IVX]+(?:, [IVX]+)* — |[^\n".]*: )(?:[^\n]*\. )?)whenever [^.,\n]*\bthis turn,[^\n]*/gi, '$1')
      .replace(/^[IVX]+(?:, [IVX]+)* — .*$/gm, '')
      .replace(/(\. )whenever that creature\b[^.,\n]*\bthis (?:turn|combat),[^\n]*/gi, '$1')
      .replace(/\bwhen(?:ever)?\b[^.,"\n]{0,90}(?<!\bdealt damage) this turn,[^.\n]*/gi, '')
      // "Draw a card at the beginning of the next turn's upkeep" (Mishra's Bauble): that upkeep alone, once the ability has made it.
      .replace(/\bat the beginning of (?:the|your) next\b[^.,\n]*/gi, '');
    if (ownTriggerTexts.size > 5000) ownTriggerTexts.clear();
    ownTriggerTexts.set(key, own);
  }
  return own;
};

/** The live quoted emblems a seat controls. */
export const quotedEmblemsOf = (state, seat) =>
  liveEmblems(state || {}).filter(e => e.kind === 'quoted' && e.controller === seat && e.text);

/** The emblem as a card for the readers: in no zone, its text the quote. */
export const quotedEmblemCard = (emblem) => ({
  instanceId: emblem.id, name: emblem.name, typeLine: 'Emblem', rulesText: emblem.text, keywords: [],
  owner: emblem.controller, controller: emblem.controller, enteredAt: emblem.enteredAt ?? 0, isEmblem: true
});

/** "Instant and sorcery spells you cast have storm": one storm per emblem. */
export const emblemStormCount = (state, seat, card) =>
  /\b(?:instant|sorcery)\b/i.test(card?.typeLine || '') ? quotedEmblemsOf(state, seat).filter(e => EMBLEM_STORM_RE.test(e.text)).length : 0;

const attackDefender = event => event.defender ?? event.payload?.defender ?? null;
const sameObject = (card, guard) => !!card && card.instanceId === guard.cardId && (card.enteredAt ?? null) === (guard.enteredAt ?? null);
// EDHREC cluster 549 — the planeswalker an "until your next turn" trigger
// names: an attack on another planeswalker of its controller's is not one on
// it (the declaration names the walker attacked), nor damage to another.
// The name is that object's whoever controls it (CR 201.5): looked for on
// every battlefield, not only its controller's.
const attackedWalkerId = event => event.walkerId ?? event.subject?.attackingWalkerId ?? null;
const guardedWalkerAttacked = (state, emblem, event) => event.type === 'attack' && !!attackedWalkerId(event) &&
  sameObject(findPermanent(state, attackedWalkerId(event))?.card, emblem.guard);
const guardAdmits = (state, emblem, event) => {
  if (event.type === 'attack') return !attackedWalkerId(event) || guardedWalkerAttacked(state, emblem, event);
  if (event.type === 'damageDealt')
    return event.payload?.targetKind !== 'player' && event.payload?.damagedId === emblem.guard.cardId && (event.payload?.damagedEnteredAt ?? null) === (emblem.guard.enteredAt ?? null);
  return true;
};
// "… deals combat damage to a planeswalker you control": a planeswalker of
// the emblem controller's was hit, by combat damage.
export const EMBLEM_WALKER_DAMAGE_RE = /^whenever a creature deals combat damage to a planeswalker you control\b/i;
const walkerHit = (emblem, event) => event.type === 'damageDealt' && !!event.payload?.isCombat && event.payload.damage > 0 &&
  event.payload.targetKind !== 'player' && /\bplaneswalker\b/i.test(event.payload.targetTypeLine || '') && event.payload.defender === emblem.controller;

/**
 * The quoted emblems' triggers for one event. `build(entry, card, seat, event,
 * ability)` is the bus's own stack-item builder; the item re-derives its
 * ability from the emblem card at resolution, as every trigger does.
 */
export const quotedEmblemTriggersFor = (state, event, build, catalogEntry) => {
  if (!state?.emblems?.length || !event || !catalogEntry) return [];
  const items = [];
  for (const emblem of liveEmblems(state).filter(e => e.kind === 'quoted' && e.text)) {
    const card = quotedEmblemCard(emblem);
    // EDHREC cluster 530 — a trigger bound to one player (Great Train Heist's
    // "to that player"): only combat damage dealt to that seat — the event's
    // defender, or the dealer's one opponent where an older event names none.
    if (emblem.targetSeat) {
      const others = event.payload?.defender ? [] : opponentsOf(state, event.controller);
      const damaged = event.payload?.defender ?? (others.length === 1 ? others[0] : null);
      if (event.type !== 'combatDamageToPlayer' || damaged !== emblem.targetSeat) continue;
    }
    // EDHREC cluster 543 — a trigger bound to chosen creatures (Tamiyo, Field
    // Researcher's "whenever either of those creatures deals combat damage"):
    // only combat damage one of them deals, as the object it was chosen as,
    // and once for each time it deals it (CR 510.2: one event, however many
    // it is dealt to).
    if (emblem.watch) {
      const dealer = event.subject;
      if (event.type !== 'damageDealt' || !event.payload?.isCombat || !(event.payload.damage > 0) || !event.payload.firstForSource ||
          !emblem.watch.some(w => w.cardId === dealer?.instanceId && (w.enteredAt ?? null) === (dealer.enteredAt ?? null))) continue;
    }
    // EDHREC cluster 549 — a trigger naming its source planeswalker ("attacks
    // you or Tasha, Unholy Archmage", "deals combat damage to Vraska"): an
    // attack on another planeswalker, or damage to one, is not that object's.
    if (emblem.guard && !guardAdmits(state, emblem, event)) continue;
    // … and an attack on that planeswalker, or damage to it, under another
    // player is one on it all the same: read as one on "a planeswalker you
    // control" by the observer and the matcher, which key on the defender.
    const named = emblem.guard && (guardedWalkerAttacked(state, emblem, event) || event.type === 'damageDealt');
    const seen = named && attackDefender(event) !== emblem.controller
      ? { ...event, ...(event.type === 'attack' ? { defender: emblem.controller } : {}), payload: { ...(event.payload || {}), defender: emblem.controller } } : event;
    const walkerDamage = EMBLEM_WALKER_DAMAGE_RE.test(emblem.text);
    if (walkerDamage && !walkerHit(emblem, seen)) continue;
    // The catalog's own observer first, as for a permanent: it reads the
    // qualifiers the matcher does not ("an instant or sorcery spell").
    if (typeof catalogEntry.observes === 'function' && !catalogEntry.observes(card, emblem.controller, seen, state)) continue;
    const matched = matchTriggeredAbilities(card, event.type, { controller: emblem.controller, subjectController: seen.controller,
      subject: seen.subject, state, ...(seen.payload || {}),
      // Once per creature for each planeswalker it hits (a trampler's blocker is not the hit).
      ...(walkerDamage ? { firstForSource: seen.payload?.firstForRecipient !== false } : {}) });
    // Always stacked, like the Ring's, so the compiled rung resolves them.
    for (const ability of matched) {
      const item = build({ ...catalogEntry, stackName: () => emblem.name }, card, emblem.controller, seen, ability);
      items.push({ ...item, card: { ...item.card, deferredByResolution: true } });
    }
  }
  return items;
};
