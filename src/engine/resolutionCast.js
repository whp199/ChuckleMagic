import { seatsOf, zoneKey, labelFor, apnapOrder, findPermanent, opponentsOf, seatIsHuman } from './seats';
import { parkRippleBottomOrder } from './ripple';
import { generateInstanceId, shuffle } from '../services/gameEngine';
import { spellManaValue } from './delayedMana';
import { reboundsOnResolution } from './rebound';
import { applyMutations } from './mutations';
import { toMutations, parseEffectAtoms } from './abilities';
import { ownerOf } from './ownership';
import { cardColors } from './colors';
import { madnessUncast } from './madness';
import { computeStatics, hasLostAllAbilities } from './statics';

// EDHREC cluster 145 — "Spells you cast with mana value 6 or greater have
// cascade." (Imoti) and "Colorless spells you cast from your hand with mana
// value 7 or greater have "Cascade, cascade."" (Zhulodok): the grant, and how
// many cascades it gives a spell cast (cascadeGrantsFor).
export const cascadeGrantOf = (line) => {
  const text = String(line || '').replace(/\([^)]*\)/g, '').trim().replace(/[“”]/g, '"');
  const plain = text.match(/^spells you cast with mana value (\d+) or greater have cascade\.?$/i);
  if (plain) return { minManaValue: Number(plain[1]), count: 1 };
  // "Commander spells you cast have cascade." (Flamekin Herald): the spell is a commander, not of a type.
  if (/^commander spells you cast have cascade\.?$/i.test(text)) return { minManaValue: 0, commander: true, count: 1 };
  // EDHREC cluster 335 — "Sliver spells you cast have cascade." (The First Sliver).
  const typed = text.match(/^([A-Z][a-z]+) spells you cast have cascade\.?$/);
  if (typed) return { minManaValue: 0, subtype: typed[1].toLowerCase(), count: 1 };
  const colorless = text.match(/^colorless spells you cast from your hand with mana value (\d+) or greater have "cascade, cascade\.?"\.?$/i);
  if (colorless) return { minManaValue: Number(colorless[1]), colorless: true, fromHand: true, count: 2 };
  // EDHREC cluster 392 — "The first spell you cast each turn has cascade."
  // (Maelstrom Nexus); "… that mana from a Treasure was spent to cast …"
  // (Rain of Riches); "Enchantment spells you cast from your hand have
  // cascade." (Wildsear, Scouring Maw).
  if (/^the first spell you cast each turn has cascade\.?$/i.test(text)) return { minManaValue: 0, first: true, count: 1 };
  if (/^the first spell you cast each turn that mana from a treasure was spent to cast has cascade\.?$/i.test(text)) return { minManaValue: 0, firstTreasure: true, count: 1 };
  const cardType = text.match(/^(artifact|creature|enchantment|instant|sorcery|planeswalker) spells you cast from your hand have cascade\.?$/i);
  if (cardType) return { minManaValue: 0, cardType: cardType[1].toLowerCase(), fromHand: true, count: 1 };
  return null;
};

/** The cascades a spell cast gets from its controller's permanents (the
 * statics are computed only when one of them prints a grant). */
export const cascadeGrantsFor = (state, item) => {
  if (item.card?.isAbility || item.card?.isTrigger || (item.card?.isCopy && !item.castFrom)) return 0;
  const grantors = (state[zoneKey(item.controller, 'Battlefield')] || []).filter(c => !c.phasedOut)
    .map(c => [c, String(c.rulesText || '').split('\n').map(cascadeGrantOf).filter(Boolean)]).filter(([, grants]) => grants.length);
  if (!grantors.length) return 0;
  const statics = computeStatics(state);
  const mv = spellManaValue(item.card), colorless = cardColors(item.card, statics).size === 0;
  // The counts before this cast is counted (emitCast counts it after).
  const cast = state.spellsCastThisTurn?.[item.controller] || {};
  return grantors.filter(([c]) => !hasLostAllAbilities(statics, c)).reduce((n, [, grants]) => n + grants.reduce((m, g) =>
    m + (mv >= g.minManaValue && (!g.colorless || colorless) && (!g.commander || !!item.card?.isCommander) && (!g.fromHand || item.castFrom === 'hand') &&
      (!g.subtype || new RegExp(`\\b${g.subtype}\\b`, 'i').test(item.card?.typeLine || '')) &&
      (!g.cardType || new RegExp(`\\b${g.cardType}\\b`, 'i').test(item.card?.typeLine || '')) &&
      (!g.first || !(Number(cast.all) > 0)) &&
      (!g.firstTreasure || (!!item.card?.castTreasureMana && !(Number(cast.treasure) > 0))) ? g.count : 0), 0), 0);
};

// EDHREC cluster 392 — "Instant and sorcery spells you cast have storm."
// (Prismari, the Inspiration): one storm per permanent printing it.
export const STORM_GRANT_RE = /^instant and sorcery spells you cast have storm\.?$/i;
export const stormGrantsFor = (state, item) => {
  if (item.card?.isAbility || item.card?.isTrigger || (item.card?.isCopy && !item.castFrom)) return 0;
  if (!/\b(?:instant|sorcery)\b/i.test(item.card?.typeLine || '')) return 0;
  const grantors = (state[zoneKey(item.controller, 'Battlefield')] || []).filter(c => !c.phasedOut &&
    String(c.rulesText || '').replace(/\([^)]*\)/g, '').split('\n').some(line => STORM_GRANT_RE.test(line.trim())));
  if (!grantors.length) return 0;
  const statics = computeStatics(state);
  return grantors.filter(c => !hasLostAllAbilities(statics, c)).length;
};

export const cascadeTriggersFor = (item, granted = 0) => {
  if (item.card?.isAbility || item.card?.isTrigger || (item.card?.isCopy && !item.castFrom)) return [];
  const lines = String(item.card?.rulesText || '').replace(/\([^)]*\)/g, '').split('\n');
  const count = granted + lines.filter(line => /^\s*cascade(?:\s*,\s*cascade)*\s*\.?$/i.test(line))
    .reduce((n, line) => n + (line.match(/cascade/gi) || []).length, 0);
  return Array.from({ length: count }, () => ({
    instanceId: generateInstanceId('cascade'), controller: item.controller, isTrigger: true,
    card: { instanceId: generateInstanceId('trigger'), name: `${item.card.name} Cascade`,
      typeLine: 'Triggered Ability', manaCost: '', isTrigger: true,
      cascade: { manaValue: spellManaValue(item.card), sourceName: item.card.name },
      rulesText: 'Exile cards until you exile a nonland card with lesser mana value. You may cast it without paying its mana cost. Put the uncast cards on the bottom in a random order.' }
  }));
};

export const finishResolutionCast = (state, castCardId = null, ctx = {}) => {
  const request = state.pendingResolutionCast;
  if (!request) return state;
  if (castCardId && request.multiple) {
    const cardIds = request.cardIds.filter(id => id !== castCardId);
    // EDHREC cluster 529 — "up to X … spells" (Wand of Wonder's `castsLeft`):
    // the window closes with the last one it allows.
    const left = Number.isFinite(request.castsLeft) ? request.castsLeft - 1 : null;
    if (cardIds.length && left !== 0) return { ...state, pendingResolutionCast: { ...request, cardIds, ...(left !== null ? { castsLeft: left } : {}) } };
  }
  const remaining = new Set(request.exiledIds.filter(id => id !== castCardId));
  // EDHREC cluster 211 — madness: a card not cast goes to its owner's graveyard.
  if (request.cleanup === 'madness') {
    const filed = madnessUncast({ ...state, pendingResolutionCast: null,
      stack: (state.stack || []).filter(i => i.instanceId !== request.sourceItemId) }, remaining, request.controller);
    const name = request.sourceCardName;
    return { ...filed.state, logHistory: [...(filed.state.logHistory || []), castCardId
      ? `[Madness] ${labelFor(request.controller)} casts "${name}" for its madness cost.`
      : `[Madness] ${labelFor(request.controller)} does not cast "${name}"; it goes to the graveyard.`] };
  }
  const bottom = [];
  // EDHREC cluster 145 — discover: the card not cast goes to its owner's hand.
  // EDHREC cluster 265 — and Beseech the Mirror's face-down card (`handIfUncast`).
  const discover = request.discover || null;
  const handId = discover?.candidateId || request.handIfUncast || null;
  const toHand = handId && handId !== castCardId ? handId : null;
  const handed = [];
  const back = [];
  const sourceIndex = (state.stack || []).findIndex(i => i.instanceId === request.sourceItemId);
  const waiting = sourceIndex < 0 ? [] : state.stack.slice(sourceIndex + 1).filter(i => i.isTrigger || i.card?.isTrigger);
  const waitingIds = new Set(waiting.map(i => i.instanceId));
  const turnOrder = apnapOrder(state);
  waiting.sort((a, b) => turnOrder.indexOf(a.controller) - turnOrder.indexOf(b.controller));
  let next = { ...state, pendingResolutionCast: null,
    // Triggers that arose during this resolution wait above every spell cast
    // by it, even when the controller chose another spell after they arose.
    stack: [...(state.stack || []).filter(i => i.instanceId !== request.sourceItemId && !waitingIds.has(i.instanceId)), ...waiting] };
  const rippleExileCount = request.ripple
    ? seatsOf(state).reduce((n, seat) => n + (state[zoneKey(seat, 'Exile')] || []).filter(c => remaining.has(c.instanceId)).length, 0)
    : 0;
  const deferRippleOrder = !!request.ripple && seatIsHuman(next, request.controller) && rippleExileCount >= 2;
  for (const seat of seatsOf(state)) {
    const key = zoneKey(seat, 'Exile');
    next[key] = (state[key] || []).map(c => {
      if (!remaining.has(c.instanceId)) return c;
      const clean = { ...c }; delete clean.castPermission;
      if (deferRippleOrder) clean.rippleOrderOf = request.sourceItemId;
      else delete clean.rippleOrderOf;
      return clean;
    }).filter(c => {
      if (toHand && c.instanceId === toHand) { const clean = { ...c }; delete clean.castPermission; delete clean.hideawayOf; delete clean.faceDown; delete clean.hiddenBy; handed.push(clean); return false; }
      if (request.cleanup==='removeCopies'&&remaining.has(c.instanceId))return false;
      // EDHREC cluster 531 — a card only shown goes back where it was: the
      // top of its library (Powerbalance), its holder's hand (Silent-Blade Oni).
      if (request.backTo && remaining.has(c.instanceId)) { const clean = { ...c }; delete clean.castPermission; delete clean.faceDown; delete clean.hideawayOf; delete clean.hiddenBy; back.push(clean); return false; }
      if (deferRippleOrder && remaining.has(c.instanceId)) return true;
      if (request.cleanup && request.cleanup !== 'bottom') return true;
      if (!remaining.has(c.instanceId)) return true;
      const clean = { ...c }; delete clean.castPermission; delete clean.rippleOrderOf;
      // EDHREC cluster 310 — a card only looked at goes back as it was.
      if (request.lookCast) { delete clean.faceDown; delete clean.hideawayOf; delete clean.hiddenBy; }
      bottom.push(clean); return false;
    });
  }
  if (!deferRippleOrder && (!request.cleanup || request.cleanup === 'bottom')) {
    const library = zoneKey(request.libraryOwner, 'Library');
    next[library] = [...(next[library] || []), ...(request.ripple ? bottom : shuffle(bottom))];
  }
  for (const card of handed) {
    const hand = zoneKey(ownerOf(card, request.controller), 'Hand');
    next[hand] = [...(next[hand] || []), card];
  }
  if (back.length) {
    const key = zoneKey(request.backTo.seat, request.backTo.zone === 'hand' ? 'Hand' : 'Library');
    const order = request.backTo.order || [], at = c => { const i = order.indexOf(c.instanceId); return i < 0 ? order.length : i; };
    next[key] = request.backTo.zone === 'hand' ? [...(next[key] || []), ...back].sort((a, b) => at(a) - at(b)) : [...back, ...(next[key] || [])];
  }
  // EDHREC cluster 540 — "Then shuffle" (Sunforger's search), once the cards
  // not cast are back in the library they were found in (`backTo.seat`).
  if (request.shuffleBack && request.backTo?.zone === 'top') { const key = zoneKey(request.backTo.seat, 'Library'); next[key] = shuffle(next[key] || []); }
  next.logHistory = [...next.logHistory,
    // EDHREC cluster 531 — a free cast off a search says what was found (engine/freeCastResolution.js).
    request.findCast ? (castCardId ? request.findCast.cast : request.findCast.pass)
    : discover ? `[Discover] ${!discover.candidateId ? `"${request.sourceCardName}" found no nonland card with mana value ${discover.amount} or less`
      : castCardId ? `${labelFor(request.controller)} casts "${discover.candidateName}"` : `${labelFor(request.controller)} puts "${discover.candidateName}" into their hand`}; ${bottom.length} other card(s) go to the bottom in a random order.`
    : request.handIfUncast ? `"${request.sourceCardName}": ${labelFor(request.controller)} ${castCardId ? 'casts the exiled card' : 'puts the exiled card into their hand'}.`
    // EDHREC cluster 310 — the cards looked at stay unnamed.
    : request.lookCast ? `[Look] "${request.sourceCardName}": ${labelFor(request.controller)} ${castCardId ? 'casts one of them' : 'casts none of them'}; ${bottom.length} card(s) go to the bottom in a random order.`
    : request.ripple ? `[Ripple] "${request.sourceCardName}": ${deferRippleOrder ? `${labelFor(request.controller)} chooses the bottom order for ${rippleExileCount} uncast card(s).` : `${bottom.length} uncast card(s) go on the bottom of ${labelFor(request.controller)}'s library.`}`
    : request.cleanup && request.cleanup !== 'bottom'
      ? `[Cast choice] ${labelFor(request.controller)} finishes casting for "${request.sourceCardName}".`
      : `[${request.trickery ? 'Trickery' : 'Cascade'}] ${castCardId ? `${labelFor(request.controller)} casts the exiled card` : `${labelFor(request.controller)} declines to cast`}; ${bottom.length} uncast card(s) go to the bottom in a random order.`];
  // Hit the Mother Lode: "If the discovered card's mana value is less than
  // 10, create a number of tapped Treasure tokens equal to the difference."
  if (discover?.rider?.kind === 'treasureDifference' && Number.isFinite(discover.candidateManaValue) && discover.candidateManaValue < discover.amount) {
    const n = discover.amount - discover.candidateManaValue;
    next = applyMutations(next, toMutations({ effects: parseEffectAtoms(`Create ${n} tapped Treasure tokens`) }, { controller: request.controller, state: next }),
      request.controller, ctx);
  }
  // EDHREC cluster 323 — Chandra, Torch of Defiance: not cast, so its source
  // deals the damage to each opponent.
  if (request.uncastBurn && !castCardId) {
    const live = findPermanent(next, request.uncastBurn.sourceId)?.card || null;
    next = { ...next, logHistory: [...next.logHistory, `"${request.sourceCardName}": the card was not cast — ${request.uncastBurn.amount} damage to each opponent.`] };
    next = applyMutations(next, opponentsOf(next, request.controller).map(seat => ({ type: 'CHANGE_LIFE', target: seat, amount: -request.uncastBurn.amount,
      isDamage: true, sourceCard: live, sourceSide: request.controller })), request.controller, ctx);
  }
  // EDHREC cluster 239 — "If you do, return this Vehicle to its owner's hand"
  // (Smuggler's Buggy): only when the hidden card was cast, and only from the battlefield.
  if (castCardId && request.ifCastReturn && findPermanent(next, request.ifCastReturn))
    next = applyMutations(next, [{ type: 'MOVE_CARD', cardId: request.ifCastReturn, to: 'hand' }], request.controller, ctx);
  // EDHREC cluster 265 — Tibalt's Trickery's window is its victim's; the
  // Trickery itself is filed as its caster's spell.
  if (request.finishCard) {
    next = applyMutations(next, [], request.finishController || request.controller, { resolvingCard: request.finishCard,
      exileOnResolve: request.finishZone === 'Exile', rebound: request.finishRebound });
  }
  // EDHREC cluster 541 — the rest of the resolving ability (The Great
  // Synthesis: "Exile this Saga, then return it to the battlefield.").
  if (request.after?.length) next = applyMutations(next, request.after, request.controller, { ...ctx, forceStackTriggers: true });
  if (deferRippleOrder) next = parkRippleBottomOrder(next, request.controller, request.sourceItemId, request.sourceCardName);
  return next;
};

/** The cards have already been exiled by the resolving effect. This window
 * suspends that resolution until its controller finishes choosing spells. */
export const beginExiledResolutionCast = (state, item, cards, { multiple = false, maxManaValueExclusive, cleanup = 'remainExiled', castsLeft } = {}) => {
  // Of several, only those the limit lets cast at all are offered.
  const inReach = c => !multiple || !Number.isFinite(maxManaValueExclusive) || spellManaValue({ ...c, xValue: 0 }) < maxManaValueExclusive;
  const cardIds = cards.filter(c => !/\bland\b/i.test(c.typeLine || '') && inReach(c)).map(c => c.instanceId);
  const request = { controller: item.controller, sourceItemId: item.instanceId,
    sourceCardName: item.card.originalCard?.name || item.card.name, cardIds,
    exiledIds: cards.map(c => c.instanceId), cleanup, multiple,
    ...(Number.isFinite(maxManaValueExclusive) ? { maxManaValueExclusive } : {}),
    ...(Number.isFinite(castsLeft) ? { castsLeft } : {}),
    ...(!item.card.isAbility && !item.card.isTrigger && !item.card.isCopy ? {
      finishCard: item.card, finishZone: item.exileOnResolve ? 'Exile' : 'Graveyard',
      finishRebound: reboundsOnResolution(item)
    } : {}) };
  const next = { ...state, pendingResolutionCast: request };
  for (const side of seatsOf(state)) {
    const key = zoneKey(side, 'Exile');
    next[key] = (state[key] || []).map(c => cardIds.includes(c.instanceId)
      ? { ...c, castPermission: { by: item.controller, free: true, resolutionOnly: item.instanceId, sourceName: request.sourceCardName } } : c);
  }
  return cardIds.length ? next : finishResolutionCast(next);
};

// EDHREC cluster 555 — "Draw three cards and reveal them. You may cast one of
// them without paying its mana cost." (Dungeon of the Mad Mage's Mad Wizard's
// Lair): the window over the nonland cards just drawn, still in hand.
export const beginDrawnResolutionCast = (state, item, drawnIds) => {
  const cardIds = (state[zoneKey(item.controller, 'Hand')] || []).filter(c => drawnIds.includes(c.instanceId) && !/\bland\b/i.test(c.typeLine || '')).map(c => c.instanceId);
  const source = item.card;
  const next = { ...state, pendingResolutionCast: { controller: item.controller, sourceItemId: item.instanceId,
    sourceCardName: source.originalCard?.name || source.name, sourceZone: 'Hand', cardIds, exiledIds: [], cleanup: 'stay' } };
  return cardIds.length ? next : finishResolutionCast(next);
};

// EDHREC cluster 257 — an uncapped cast (`maxManaValue` null) of the named
// types only (Oracle of Bones: "an instant or sorcery spell").
// EDHREC cluster 541 — `multiple` keeps the window open after each cast (The
// Great Synthesis's "any number of spells"), and `after` is what the
// resolving ability still does once the window closes (finishResolutionCast).
export const beginHandResolutionCast = (state, item, maxManaValue, types = null, { multiple = false, after = [] } = {}) => {
  const capped = Number.isFinite(maxManaValue);
  const cardIds = (state[zoneKey(item.controller, 'Hand')] || []).filter(c =>
    !/\bland\b/i.test(c.typeLine || '') && (!capped || spellManaValue({ ...c, xValue: 0 }) <= maxManaValue) &&
    (!types || types.some(type => new RegExp(`\\b${type}\\b`, 'i').test(c.typeLine || '')))).map(c => c.instanceId);
  const source = item.card;
  const realSpell = !source.isAbility && !source.isTrigger && !source.isCopy;
  const request = { controller: item.controller, sourceItemId: item.instanceId,
    sourceCardName: source.originalCard?.name || source.name, sourceZone: 'Hand', cardIds,
    exiledIds: [], cleanup: 'stay', ...(capped ? { maxManaValueExclusive: maxManaValue + 1 } : {}),
    ...(multiple ? { multiple: true } : {}), ...(after.length ? { after } : {}),
    ...(realSpell ? { finishCard: source, finishZone: item.exileOnResolve ? 'Exile' : 'Graveyard', finishRebound: reboundsOnResolution(item) } : {}) };
  const next = { ...state, pendingResolutionCast: request };
  return cardIds.length ? next : finishResolutionCast(next);
};

export const beginGraveyardResolutionCast = (state,item,cards,{exileCast=false,ownCost=false,anyType=false,lockAfter=null}={}) => ({...state,pendingResolutionCast:{
  controller:item.controller,sourceItemId:item.instanceId,sourceCardName:item.card.name,
  sourceZone:'Graveyard',cardIds:cards.map(c=>c.instanceId),exiledIds:[],cleanup:'stay',
  // EDHREC cluster 133 — Torrential Gearhulk: the spell cast is exiled in place of the graveyard.
  ...(exileCast?{exileCast:true}:{}),
  // EDHREC cluster 532 — Tinybones, the Pickpocket: the card's own cost,
  // payable with mana of any type (castCostUnderPermission reads the window).
  ...(ownCost?{ownCost:true}:{}),...(anyType?{anyType:true}:{}),
  // Conduit of Worlds: who cast it casts no more this turn, by the name it is said under.
  ...(lockAfter?{lockAfter}:{}),
  ...(!item.card.isCopy?{finishCard:item.card,finishZone:item.exileOnResolve?'Exile':'Graveyard'}:{})
}});

// EDHREC cluster 310 — "Look at the top six cards of your library. You may
// cast a spell from among them without paying its mana cost. Put the rest on
// the bottom of your library in a random order." (Aetherworks Marvel): the
// cascade window over the cards looked at. They wait in exile face down,
// seen by their looker only (the hideaway marks), every nonland one
// castable for free, the biggest offered first; the rest go to the bottom.
export const beginLookCastResolution = (state, item, amount) => {
  if (state.pendingResolutionCast?.sourceItemId === item.instanceId) return state;
  const side = item.controller, key = zoneKey(side, 'Library'), library = state[key] || [];
  const taken = library.slice(0, Math.max(0, Math.floor(Number(amount) || 0)));
  const mv = c => spellManaValue({ ...c, xValue: 0 });
  const candidates = taken.filter(c => !/\bland\b/i.test(c.typeLine || '')).sort((a, b) => mv(b) - mv(a));
  const ids = new Set(candidates.map(c => c.instanceId)), exile = zoneKey(side, 'Exile');
  const source = item.card.originalCard || item.card, sourceCardName = source.name;
  const request = { controller: side, libraryOwner: side, sourceItemId: item.instanceId, sourceCardName, lookCast: true,
    cardIds: candidates.map(c => c.instanceId), exiledIds: taken.map(c => c.instanceId) };
  const next = { ...state, [key]: library.slice(taken.length), pendingResolutionCast: request,
    [exile]: [...(state[exile] || []), ...taken.map(c => ({ ...c, faceDown: true, hideawayOf: source.instanceId, hiddenBy: side,
      ...(ids.has(c.instanceId) ? { castPermission: { by: side, free: true, resolutionOnly: item.instanceId, sourceName: sourceCardName } } : {}) }))],
    logHistory: [...state.logHistory, `[Look] "${sourceCardName}": ${labelFor(side)} looks at the top ${taken.length} card(s) of their library.`] };
  return candidates.length ? next : finishResolutionCast(next);
};

export const beginCascadeResolution = (state, item) => {
  if (state.pendingResolutionCast?.sourceItemId === item.instanceId) return state;
  const side = item.controller; const key = zoneKey(side, 'Library');
  const library = state[key] || []; const limit = item.card.cascade.manaValue;
  const index = library.findIndex(c => !/\bland\b/i.test(c.typeLine || '') && spellManaValue({ ...c, xValue: 0 }) < limit);
  const taken = library.slice(0, index < 0 ? library.length : index + 1);
  const candidate = index >= 0 ? taken.at(-1) : null;
  const exile = zoneKey(side, 'Exile');
  const request = { controller: side, libraryOwner: side, sourceItemId: item.instanceId,
    maxManaValueExclusive: limit,
    sourceCardName: item.card.cascade.sourceName, cardIds: candidate ? [candidate.instanceId] : [],
    exiledIds: taken.map(c => c.instanceId) };
  const next = { ...state, [key]: library.slice(taken.length), pendingResolutionCast: request,
    [exile]: [...(state[exile] || []), ...taken.map(c => c === candidate
      ? { ...c, castPermission: { by: side, free: true, resolutionOnly: item.instanceId, sourceName: request.sourceCardName } } : c)],
    logHistory: [...state.logHistory, `[Cascade] "${request.sourceCardName}" exiles ${taken.length ? taken.map(c => `"${c.name}"`).join(', ') : 'no cards'}.`] };
  return candidate ? next : finishResolutionCast(next);
};

// EDHREC cluster 323 — "Exile the top card of your library. You may cast that
// card. If you don't, Chandra deals 2 damage to each opponent." (Chandra,
// Torch of Defiance): the window at the card's own cost (madness's paid
// window); a card not cast — a land never is — stays exiled, and the source
// deals the damage as the window closes.
export const beginCastTopOrBurn = (state, item, atom) => {
  if (state.pendingResolutionCast?.sourceItemId === item.instanceId) return state;
  const side = item.controller, libKey = zoneKey(side, 'Library'), exKey = zoneKey(side, 'Exile');
  const library = state[libKey] || [], top = library[0] || null;
  const source = item.card.originalCard || item.card;
  const castable = !!top && !/\bland\b/i.test(top.typeLine || '');
  const request = { controller: side, sourceItemId: item.instanceId, sourceCardName: source.name, cardIds: castable ? [top.instanceId] : [],
    exiledIds: top ? [top.instanceId] : [], cleanup: 'remainExiled', ownCost: true, uncastBurn: { amount: atom.amount, sourceId: source.instanceId } };
  const next = { ...state, [libKey]: library.slice(top ? 1 : 0), pendingResolutionCast: request,
    [exKey]: [...(state[exKey] || []), ...(top ? [castable ? { ...top, castPermission: { by: side, free: false, resolutionOnly: item.instanceId, sourceName: source.name } } : top] : [])],
    logHistory: [...state.logHistory, `"${source.name}": ${labelFor(side)} exiles ${top ? `"${top.name}"` : 'nothing — the library is empty'} from the top of their library.`] };
  return castable ? next : finishResolutionCast(next);
};
