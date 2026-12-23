// The built-in block choice every AI seat uses: from the cards on the table to
// the numbers blockSearch.js works on, and back to who blocks whom.
//
// It has no rules of its own. Who may block whom is `blockPairError`, how many
// it takes is `minBlockersFor` / `maxBlockersFor`, and what a fight comes to is
// `resolveCombatSide` — the function that deals the real damage a moment
// later — run on that one attacker and its blockers. services/combat.js passes
// them in (it owns them, and calling back into it would be an import cycle).
// So first strike, trample, deathtouch, infect, doubled or prevented damage
// and whatever keyword the damage step learns next are right here without a
// second copy to keep in step.
//
// One fight never changes another, so each is worked out once, and creatures
// alike in every way share the answer. That is what keeps twenty attackers
// against twenty blockers well under 50 milliseconds.
//
// Deterministic, and blind to hidden cards: the same table gives the same
// blocks whatever the seat is holding (services/combat.js says why).
import { getStats, hasKeywordWithStatics, normalizeCounters, toNumber } from '../services/rules';
import { assignedCombatDamage } from './toughnessDamage';
import { commanderCardOf } from './mutate';
import { searchBlocks } from './blockSearch';
import { SUM, LOSING, GANG_RISK, TIGHT_KILL, creatureWorth, planScore } from './blockValue';

// Teams are tried from this many of the creatures best suited to the fight.
const TEAM_POOL = 5;

/** Every way to pick `n` of `items`, in order; items may repeat, answers do not. */
const picks = (items, n) => {
  const out = new Map();
  const walk = (from, chosen) => {
    if (chosen.length === n) { const team = [...chosen].sort((a, b) => a - b); out.set(team.join(), team); return; }
    for (let i = from; i < items.length; i++) walk(i + 1, [...chosen, items[i]]);
  };
  walk(0, []);
  return [...out.values()];
};

const pumped = (card, pump) => !pump || !(pump.power || pump.toughness || pump.keywords?.length) ? card : {
  ...card, pumped: true, tempPower: toNumber(card.tempPower) + (pump.power || 0), tempToughness: toNumber(card.tempToughness) + (pump.toughness || 0),
  ...(pump.keywords?.length ? { permanentKeywords: [...(card.permanentKeywords || []), ...pump.keywords] } : {})
};

/**
 * args: what `assignAiBlocks` takes — the attackers aimed at the seat, the
 * creatures it could block with, the statics map, its whole battlefield, its
 * life, `maxBlockers`, and what `blockStakesFor` read from the state (all of
 * it optional: without it the seat has no poison, no commander damage and no
 * blocking requirements).
 * rules: { blockPairError, minBlockersFor, maxBlockersFor, resolveCombatSide }.
 *
 * Returns `{ [attackerId]: [blockerId, …] }`.
 */
export const planBlocks = (args, rules) => {
  const { staticsMap = null, life = 40, maxBlockers = Infinity, poison = 0, commanderDamage = {}, cannotLose = false,
    settleLife = (total, damage, gain) => total - damage + gain, damageReplacements = null, attackerSide = null, defenderSide = null,
    attackedPermanent = null, requirements = null, blockPumps = null, shyBlocker = () => false } = args;
  const attackers = (args.attackers || []).filter(c => c && !c.phasedOut);
  const blockers = (args.blockers || []).filter(c => c && !c.phasedOut);
  const defendingField = args.defendingField || blockers;
  if (!attackers.length || !blockers.length || !(maxBlockers > 0)) return {};
  const recOf = (card) => staticsMap?.get?.(card.instanceId);

  // ----- who is alike -----------------------------------------------------
  // The whole card and everything the statics give it, its identity aside. A
  // creature something else names by id (barred from one attacker, bound to
  // block one, shielded on its own) is alike only to itself.
  const cited = JSON.stringify([damageReplacements, blockers.map(b => [b.cantBlockIdsThisTurn, b.mustBlockIdsThisTurn, b.mustBlockCombatBindings])]);
  const likenesses = new Map([...attackers, ...blockers].map(card => [card, JSON.stringify([{ ...card, instanceId: 0, enteredAt: 0 }, recOf(card),
    card.isCommander || cited.includes(`"${card.instanceId}"`) ? card.instanceId : 0, requirements?.keyOf(card.instanceId)])]));
  const likeness = (card) => likenesses.get(card);
  const grouped = (items, keyOf) => {
    const groups = new Map();
    items.forEach(item => { const key = keyOf(item); if (groups.has(key)) groups.get(key).push(item); else groups.set(key, [item]); });
    return [...groups.values()];
  };
  const breeds = grouped(blockers, likeness);

  // A band is blocked as a group (CR 702.22g): one threat, declared against
  // the member the most creatures can block.
  const bands = grouped(attackers, c => c.bandId ? `band ${c.bandId}` : c.instanceId);
  const rows = new Map();
  const legalRow = (attacker) => {
    const key = likeness(attacker);
    if (!rows.has(key)) rows.set(key, breeds.map(([b]) => !rules.blockPairError(attacker, b, staticsMap, { defendingField })));
    return rows.get(key);
  };
  const open = bands.map(cards => {
    const doors = cards.map(card => ({ card, legal: legalRow(card), min: Math.max(1, rules.minBlockersFor(card, staticsMap)), max: rules.maxBlockersFor(card, staticsMap) }));
    const reach = d => breeds.reduce((n, breed, k) => n + (d.legal[k] ? breed.length : 0), 0);
    const door = doors.sort((a, b) => a.min - b.min || reach(b) - reach(a))[0];
    return { ...door, cards, like: cards.map(likeness).join('&'), blockable: door.min <= Math.min(door.max, reach(door), maxBlockers) };
  });

  // ----- what one fight comes to --------------------------------------------
  const commanders = [...new Set(attackers.filter(c => c.isCommander).map(c => commanderCardOf(c).instanceId))];
  const targets = [...new Set(attackers.map(c => c.attackingWalkerId).filter(Boolean))];
  const width = SUM.FIXED + commanders.length + targets.length;
  const worthOf = new Map([...attackers, ...blockers].map(c => [c.instanceId, creatureWorth(c, staticsMap)]));
  const has = (card, keyword) => hasKeywordWithStatics(card, keyword, staticsMap);
  const hitOf = (card) => Math.max(0, assignedCombatDamage(card, getStats(card, recOf(card)), recOf(card)));
  // Asked of every point of damage in every fight, so remembered by creature.
  const traits = new Map([...attackers, ...blockers].map(c => [c.instanceId,
    { infect: has(c, 'infect'), lifelink: has(c, 'lifelink'), deathtouch: has(c, 'deathtouch'), trample: has(c, 'trample'), hit: hitOf(c), toughness: getStats(c, recOf(c)).toughness }]));
  const trait = (card) => traits.get(card.instanceId);
  // The damage step's two reads, remembered the same way. A creature changed
  // by its block (`pumped`) is a different one while that lasts: read afresh.
  const words = new Map(), sizes = new Map();
  const keywordOf = (card, keyword) => {
    if (card.pumped) return has(card, keyword);
    if (!words.has(keyword)) words.set(keyword, new Map());
    const known = words.get(keyword);
    if (!known.has(card.instanceId)) known.set(card.instanceId, has(card, keyword));
    return known.get(card.instanceId);
  };
  const baseStatsOf = (card, rec) => {
    if (card.pumped) return getStats(card, rec);
    if (!sizes.has(card.instanceId)) sizes.set(card.instanceId, getStats(card, rec));
    return sizes.get(card.instanceId);
  };

  const rowOf = (threat, team, order) => {
    const size = team.length;
    const fighting = threat.cards.map(card => {
      const pump = size && blockPumps?.(card);
      const extra = pump ? pump.perExtraBlocker * (size - 1) : 0;
      return { ...(pump ? pumped(card, { ...pump.blocked, power: pump.blocked.power + extra, toughness: pump.blocked.toughness + extra }) : card),
        attacking: true, blockedBy: team.map(b => b.instanceId) };
    });
    // Flanking and the blocker's own pump (bushido) are in before damage. A
    // blocker they kill has left combat, and its attacker stays blocked.
    const flanked = size ? threat.cards.reduce((n, card) => n + (blockPumps?.(card)?.flanking || 0), 0) : 0;
    const standing = team.map(b => {
      const pump = blockPumps?.(b);
      const weaker = flanked && !has(b, 'flanking') ? flanked : 0;
      return pumped(b, pump || weaker ? { ...pump?.blocks, power: (pump?.blocks.power || 0) - weaker, toughness: (pump?.blocks.toughness || 0) - weaker } : null);
    });
    const alive = standing.filter(b => baseStatsOf(b, recOf(b)).toughness > 0);
    const marks = [...fighting, ...alive].filter(c => c.damageMarked > 0 || c.damageDeathtouch)
      .map(c => ({ instanceId: c.instanceId, total: c.damageMarked || 0, deathtouch: !!c.damageDeathtouch }));
    const fight = rules.resolveCombatSide({
      attackers: fighting, defenders: alive, statics: staticsMap, attackerSide, defenderSide, damageReplacements, attackedPermanent, keywordOf, baseStatsOf,
      priorMarked: marks.length ? marks : null,
      // Thorn Elemental's kind: count on being hit as though unblocked.
      assignAsUnblocked: fighting.filter(c => recOf(c)?.assignAsUnblocked).map(c => c.instanceId),
      damageOrder: order ? Object.fromEntries(fighting.map(c => [c.instanceId, order])) : null
    });

    const row = new Float64Array(width), ours = new Set(team.map(b => b.instanceId));
    for (const hit of fight.damageHits) {
      const first = hit.step === 'first';
      if (hit.targetKind === 'player' && !trait(hit.source).infect) row[first ? SUM.FIRST : SUM.REGULAR] += hit.amount;
      if (hit.targetKind === 'player') row[SUM.POISON] += blockPumps?.(hit.source)?.poisonous || 0;
      if (ours.has(hit.source.instanceId) && trait(hit.source).lifelink) row[first ? SUM.FIRST_GAIN : SUM.REGULAR_GAIN] -= hit.amount;
    }
    row[SUM.POISON] += (fight.poisonToDefender || 0) + (fight.toxicToDefender || 0);
    const lost = [...fight.deadDefenders, ...standing.filter(b => !alive.includes(b)).map(b => b.instanceId)];
    row[SUM.LOST] = lost.reduce((n, id) => n + worthOf.get(id), 0);
    row[SUM.BODIES_LOST] = lost.length;
    for (const card of fighting) {
      if (fight.deadAttackers.includes(card.instanceId)) {
        const taken = fight.damageHits.filter(h => h.target?.instanceId === card.instanceId);
        const spare = taken.reduce((n, h) => n + h.amount, 0) - trait(card).toughness;
        const tight = size > threat.min && spare < 2 && !taken.some(h => trait(h.source).deathtouch);
        row[SUM.KILLED] -= worthOf.get(card.instanceId) * (tight ? TIGHT_KILL : 1);
      } else {
        row[SUM.HOSTILE_COUNT] += 1;
        row[SUM.HOSTILE_POWER] += trait(card).hit;
      }
    }
    row[SUM.RISK] = GANG_RISK * Math.max(0, size - threat.min);
    for (const { instanceId, amount } of fight.commanderDamage) row[SUM.FIXED + commanders.indexOf(instanceId)] += amount;
    for (const { instanceId, amount } of fight.walkerDamage) row[SUM.FIXED + commanders.length + targets.indexOf(instanceId)] += amount;
    return row;
  };
  const outcome = (threat, members) => {
    const { known } = threat, key = members.length === 0 ? -1 : members.length === 1 ? members[0] : members.join();
    let row = known.get(key);
    if (row) return row;
    const taken = new Map();
    const team = members.map(k => { const n = taken.get(k) || 0; taken.set(k, n + 1); return breeds[k][n]; });
    row = rowOf(threat, team, null);
    // Whoever attacks divides the damage, so a gang block is judged by the
    // division that costs it the most: its best creature first.
    // Only a hit that kills some of the team and not all of it leaves a choice.
    if (team.length > 1 && row[SUM.BODIES_LOST] > 0 && row[SUM.BODIES_LOST] < team.length) {
      const dear = rowOf(threat, team, [...team].sort((a, b) => worthOf.get(b.instanceId) - worthOf.get(a.instanceId)).map(b => b.instanceId));
      if (dear[SUM.LOST] + dear[SUM.KILLED] > row[SUM.LOST] + row[SUM.KILLED]) row = dear;
    }
    known.set(key, row);
    return row;
  };

  // ----- the problem --------------------------------------------------------
  const alike = new Map();
  open.forEach(t => {
    if (!alike.has(t.like)) alike.set(t.like, { kind: alike.size, known: new Map() });
    Object.assign(t, alike.get(t.like));
  });
  const base = new Float64Array(width);
  for (const t of open) if (!t.blockable) outcome(t, []).forEach((n, c) => { base[c] += n; });
  const threats = open.filter(t => t.blockable);
  if (!threats.length) return {};

  const deadly = breeds.map(([b]) => trait(b).deathtouch && trait(b).hit > 0), strength = breeds.map(([b]) => trait(b).hit);
  // Is one more creature on this attacker worth working out? When it could
  // finish the attacker off, soak up trample, or gain life. Anything else only
  // adds a creature to lose. (A small board tries every line-up regardless.)
  const joins = (t, members, k) => t.cards.some(c => trait(c).trample) || trait(breeds[k][0]).lifelink ||
    (outcome(t, members)[SUM.KILLED] === 0 && (deadly[k] || members.reduce((n, m) => n + strength[m], strength[k]) >= trait(t.cards[0]).toughness));
  const teamsOf = (t) => {
    const { cards: [card], min, legal } = t, pool = [], most = Math.min(t.max, maxBlockers), { toughness } = trait(card);
    breeds.forEach((breed, k) => { if (legal[k]) for (let n = 0; n < Math.min(breed.length, Math.max(3, min)); n++) pool.push(k); });
    // Half the pool the hardest hitters, half the ones missed least.
    const strong = [...pool].sort((a, b) => deadly[b] - deadly[a] || strength[b] - strength[a] || a - b).slice(0, Math.max(TEAM_POOL, min));
    const cheap = [...pool].sort((a, b) => worthOf.get(breeds[a][0].instanceId) - worthOf.get(breeds[b][0].instanceId) || a - b).slice(0, Math.max(3, min));
    const forced = min > 1 && min <= most ? [...picks(strong, min), ...picks(cheap, min), ...pool.length <= 12 && min === 2 ? picks(pool, 2) : []] : [];
    // A gang is for an attacker none of them kills alone, and no bigger than
    // it takes to do that with a little to spare.
    const together = team => team.reduce((n, k) => n + strength[k], 0);
    const gang = [Math.max(min + 1, 2), Math.max(min + 2, 3)].filter(n => n <= most).flatMap(n => picks(strong, n))
      .filter(team => !team.some(k => deadly[k]) && together(team) >= toughness && together(team) - Math.min(...team.map(k => strength[k])) < toughness + 2);
    return [...new Map([...forced, ...gang].map(team => [team.join(), team])).values()];
  };
  const teams = new Map();
  for (const t of threats) if (!teams.has(t.kind)) teams.set(t.kind, teamsOf(t));

  const attacked = targets.map(id => {
    const card = attackedPermanent?.(id)?.card || defendingField.find(c => c.instanceId === id);
    const counters = normalizeCounters(card), left = counters.loyalty || counters.defense || 0;
    // A planeswalker is ours to lose. A battle we protect belongs to someone
    // else, and what it costs us is what its owner gets for defeating it.
    return { left, worth: 2 + 0.35 * (Number(card?.cmc) || 0) + (counters.loyalty ? 0.5 * left : 0), perPoint: counters.loyalty ? 0.35 : 0.2 };
  });
  const stakes = { life, poison, cannotLose, attacked, settle: settleLife, bodies: blockers.length,
    commanders: commanders.map(id => toNumber(commanderDamage[id])) };

  // Requirements (CR 509.1c): a set of blocks must obey as many as can be
  // obeyed, and the set the engine found that does is where the search starts.
  // Should that set not be a legal block itself, they are left to the caller.
  const breedOf = new Map(breeds.flatMap((breed, k) => breed.map(b => [b.instanceId, k])));
  const seed = requirements ? threats.map(t => requirements.assignments.filter(p => t.cards.some(c => c.instanceId === p.attackerId) && breedOf.has(p.blockerId))
    .map(p => breedOf.get(p.blockerId)).sort((a, b) => a - b)) : null;
  const needed = seed?.every((team, t) => !team.length || (team.length >= threats[t].min && team.length <= threats[t].max)) ? requirements.needed : 0;

  const { members } = searchBlocks({
    threats: threats.map(({ kind, min, max }) => ({ kind, min, max })),
    kinds: breeds.map(([b, ...rest]) => ({ count: rest.length + 1, shy: shyBlocker(b) })),
    legal: threats.map(t => t.legal), teams: threats.map(t => teams.get(t.kind)),
    outcome: (t, team) => outcome(threats[t], team), joins: (t, team, k) => joins(threats[t], team, k), score: row => planScore(row, stakes), losing: LOSING,
    base, room: maxBlockers, needed, seed: needed ? seed : null,
    pull: needed ? threats.map(t => breeds.map(([b]) => requirements.pairPoints(b.instanceId, t.card.instanceId))) : null,
    must: needed ? threats.map(t => requirements.mustPoints(t.card.instanceId)) : null
  });

  const next = breeds.map(() => 0), out = {};
  members.forEach((team, t) => {
    if (team.length) out[threats[t].card.instanceId] = team.map(k => breeds[k][next[k]++].instanceId);
  });
  return out;
};
