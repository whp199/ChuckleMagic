// EDHREC cluster 211 — madness (CR 702.35): "If you discard this card,
// discard it into exile. When you do, cast it for its madness cost or put it
// into your graveyard." Every discard path files the card in its owner's
// graveyard and then announces the discard; the announcement moves a madness
// card on to exile (stamped `madnessId`) and puts its madness trigger on the
// stack. The trigger opens the cast-during-resolution window at the madness
// cost (engine/resolutionCast.js); a card not cast goes to the graveyard.
import {zoneKey,labelFor} from './seats';
import {ownerOf} from './ownership';

// "Madness {1}{R}". A non-mana madness cost ("Madness—Pay six {C}") is not read.
// EDHREC cluster 481 — and a madness cost with life in it ("Madness—{2}{B},
// Pay 8 life.", Shadowgrange Archfiend) or mana in words ("Madness—Pay six
// {C}.", Emrakul, the World Anew).
const MADNESS_LINE = /^madness\s*(?:[—–-]\s*)?(?:((?:\{(?:\d+|[WUBRGC]|[WUBRG]\/[WUBRGP]|2\/[WUBRG])\}\s*)+)(?:,\s*pay (\d+) life)?|pay (one|two|three|four|five|six|seven|eight) \{([WUBRGC])\})\.?$/i;
const WORD = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8 };
const stripReminder = line => String(line || '').replace(/\s*\([^)]*\)/g, '').trim();

export const madnessLine = line => MADNESS_LINE.test(stripReminder(line));

const madnessMatch = card => {
  if (!card || card.isToken) return null;
  for (const line of String(card.rulesText || '').split('\n')) {
    const m = MADNESS_LINE.exec(stripReminder(line));
    if (m) return m;
  }
  return null;
};

/** The printed madness cost (a cost string), or null. */
export const madnessCostOf = card => {
  const m = madnessMatch(card);
  if (!m) return null;
  return m[1] ? m[1].replace(/\s+/g, '') : `{${m[4].toUpperCase()}}`.repeat(WORD[m[3].toLowerCase()]);
};

/** EDHREC cluster 481 — the life the madness cost adds, or 0. */
export const madnessLifeOf = card => Number(madnessMatch(card)?.[2]) || 0;

export const madnessTriggersFor = (state, event, makeId) => {
  if (event.type !== 'discard' || !event.subject) return { state, items: [] };
  const cost = madnessCostOf(event.subject);
  if (!cost) return { state, items: [] };
  const owner = ownerOf(event.subject, event.controller);
  const graveKey = zoneKey(owner, 'Graveyard'), exileKey = zoneKey(owner, 'Exile');
  const card = (state[graveKey] || []).find(c => c.instanceId === event.subject.instanceId);
  if (!card) return { state, items: [] };
  const madnessId = makeId('madness');
  const next = { ...state,
    [graveKey]: (state[graveKey] || []).filter(c => c.instanceId !== card.instanceId),
    [exileKey]: [...(state[exileKey] || []), { ...card, madnessId }],
    logHistory: [...(state.logHistory || []), `[Madness] "${card.name}" is discarded into exile — ${labelFor(event.controller)} may cast it for ${cost}${madnessLifeOf(card) ? ` and ${madnessLifeOf(card)} life` : ''}.`] };
  const item = { instanceId: makeId('stack'), controller: event.controller, isTrigger: true,
    card: { instanceId: makeId('trigger'), name: `${card.name} Madness`, typeLine: 'Triggered Ability', manaCost: '', isTrigger: true,
      originalCard: card, madness: { cardId: card.instanceId, madnessId, cost, owner },
      rulesText: `You may cast ${card.name} by paying its madness cost ${cost}. If you don't, put it into your graveyard.` } };
  return { state: next, items: [item] };
};

/** The madness card the trigger names, still in exile as the same object. */
export const madnessCard = (state, record) =>
  (state[zoneKey(record.owner, 'Exile')] || []).find(c => c.instanceId === record.cardId && c.madnessId === record.madnessId) || null;

/** Open the resolution cast window at the madness cost (or finish when the card is gone). */
export const beginMadnessCast = (state, item) => {
  const record = item.card.madness;
  const card = madnessCard(state, record);
  const request = { controller: item.controller, sourceItemId: item.instanceId, sourceCardName: record ? item.card.originalCard?.name : item.card.name,
    cardIds: card ? [card.instanceId] : [], exiledIds: card ? [card.instanceId] : [], cleanup: 'madness', alternativeCost: record.cost };
  const exileKey = zoneKey(record.owner, 'Exile');
  return { ...state, pendingResolutionCast: request,
    [exileKey]: (state[exileKey] || []).map(c => card && c.instanceId === card.instanceId
      ? { ...c, castPermission: { by: item.controller, free: false, resolutionOnly: item.instanceId, sourceName: request.sourceCardName, madness: true } } : c) };
};

/** A madness card that was not cast: to its owner's graveyard (the trigger's "If you don't"). */
export const madnessUncast = (state, ids, controller) => {
  let next = state;
  const moved = [];
  for (const key of Object.keys(state).filter(k => /^(player|ai\d*)Exile$/.test(k))) {
    const keep = [];
    for (const c of state[key] || []) {
      if (!ids.has(c.instanceId)) { keep.push(c); continue; }
      const clean = { ...c }; delete clean.castPermission; delete clean.madnessId;
      moved.push(clean);
    }
    if (keep.length !== (state[key] || []).length) next = { ...next, [key]: keep };
  }
  for (const c of moved) {
    const grave = zoneKey(ownerOf(c, controller), 'Graveyard');
    next = { ...next, [grave]: [...(next[grave] || []), c] };
  }
  return { state: next, moved };
};
