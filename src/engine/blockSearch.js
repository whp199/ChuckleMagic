// The search for the best set of blocks. No cards and no rules in here: only
// attackers and kinds of blocker as numbers, a table of who may block what,
// and two functions the caller supplies — what one fight comes to (a row of
// sums) and what a total is worth. blockPlanner.js builds the problem.
//
// Creatures that are alike in every way are one KIND with a count, so forty
// Saprolings are one line of the problem and not forty.
//
// Three passes, each from the best answer so far:
//   climb    take the changes that help most, one attacker or two at a time,
//            until none does. Quick, and enough for an ordinary board;
//   match    only when that leaves the seat dead: pair blockers with the
//            attackers that matter most, moving earlier blockers along to
//            make room (augmenting paths), which a single change cannot do;
//   branch   try everything, cutting off whatever cannot beat the best answer.
//            It is exact when it finishes. A small board always finishes; on
//            a big one it stops after a fixed number of tries and the best
//            answer so far stands.
// The limits count tries and never look at a clock, so the same board gives
// the same blocks on a fast machine and a slow one.

const EPS = 1e-9;
const CLIMB_STEPS = 60;
// Tries for the last pass: many when the seat would otherwise die, fewer to
// polish an answer that already holds, fewest where attackers times kinds of
// blocker is past WIDE and there is no hope of finishing.
const SURVIVE_TRIES = 60000;
const BEST_TRIES = 12000;
const WIDE_TRIES = 4000;
const WIDE = 40;
// Up to this many different line-ups against one attacker are all listed;
// past it only single blockers and the caller's suggested teams are.
const ALL_LINEUPS = 32;

const without = (members, kind) => { const out = [...members]; out.splice(out.indexOf(kind), 1); return out; };
const withKind = (members, kind) => [...members, kind].sort((a, b) => a - b);

/**
 * problem: {
 *   threats: [{ kind, min, max }]   // attackers alike in every way share a kind
 *   kinds: [{ count, shy }]         // shy: can't be the only blocker
 *   legal: [threat][kind] -> boolean
 *   outcome(threat, members) -> row // members: sorted kind numbers, [] unblocked
 *   joins(threat, members, kind)    // could one more blocker here be worth it?
 *   score(row) -> number, losing    // a score below `losing` loses the game
 *   base: row, room                 // sums already settled; most blockers allowed
 *   teams: [threat] -> [members]    // line-ups of two or more worth trying
 *   needed, pull: [threat][kind], must: [threat]   // blocking requirements
 *   seed: [threat] -> members       // a plan that meets the requirements
 * }
 * Returns { members: [threat] -> [kind…], score }.
 */
export const searchBlocks = (problem) => {
  const { threats, kinds, legal, outcome, joins, score, losing, base, room = Infinity, teams,
    needed = 0, pull = null, must = null, seed = null } = problem;
  const T = threats.length, K = kinds.length, W = base.length;
  const fits = (t, n) => n === 0 || (n >= threats[t].min && n <= threats[t].max);
  const pointsOf = (t, members) => members.length ? must[t] + members.reduce((n, k) => n + pull[t][k], 0) : 0;

  const planOf = (members) => {
    const row = Float64Array.from(base), free = kinds.map(k => k.count);
    let used = 0, points = 0;
    members.forEach((m, t) => {
      const fight = outcome(t, m);
      for (let c = 0; c < W; c++) row[c] += fight[c];
      m.forEach(k => { free[k] -= 1; });
      used += m.length;
      if (needed) points += pointsOf(t, m);
    });
    return { members, row, free, used, points, score: score(row) };
  };
  const lawful = (plan) => plan.used <= room && plan.points >= needed && plan.free.every(n => n >= 0) &&
    !(plan.used === 1 && plan.members.some(m => m.length && kinds[m[0]].shy));

  // ----- climb ------------------------------------------------------------
  const scratch = new Float64Array(W);
  // The score of `plan` with some attackers' blockers changed, or -Infinity
  // when that is no legal set of blocks. changes: [[threat, members], …].
  const scoreWith = (plan, changes) => {
    let used = plan.used, points = plan.points;
    scratch.set(plan.row);
    for (const [t, members] of changes) {
      if (!fits(t, members.length)) return -Infinity;
      const now = outcome(t, plan.members[t]), next = outcome(t, members);
      for (let c = 0; c < W; c++) scratch[c] += next[c] - now[c];
      used += members.length - plan.members[t].length;
      if (needed) points += pointsOf(t, members) - pointsOf(t, plan.members[t]);
    }
    if (used > room || points < needed) return -Infinity;
    if (used === 1) {
      const left = plan.members.map((m, t) => (changes.find(c => c[0] === t) || [t, m])[1]).find(m => m.length);
      if (kinds[left[0]].shy) return -Infinity;
    }
    return score(scratch);
  };
  const climb = (start) => {
    let plan = start;
    for (let step = 0; step < CLIMB_STEPS; step++) {
      const found = [];
      const consider = (changes) => {
        const s = scoreWith(plan, changes);
        if (s > plan.score + EPS) found.push({ changes, s });
      };
      // Taking a creature out of a block that needs it takes the block apart.
      const leave = (t, kind) => { const m = without(plan.members[t], kind); return fits(t, m.length) ? m : []; };
      const holders = kinds.map(() => []);
      plan.members.forEach((m, t) => m.forEach((k, i) => { if (m[i - 1] !== k) holders[k].push(t); }));
      // Attackers alike in every way and blocked alike are tried once.
      const seen = new Set(), twins = [];
      for (let t = 0; t < T; t++) {
        const key = `${threats[t].kind}|${plan.members[t]}`;
        twins.push(seen.has(key)); seen.add(key);
      }
      for (let k = 0; k < K; k++) {
        const sources = plan.free[k] > 0 ? [-1, ...holders[k]] : holders[k];
        for (const from of sources) {
          if (from >= 0 && twins[from]) continue;
          const out = from >= 0 ? [[from, leave(from, k)]] : [];
          if (from >= 0) consider(out);
          for (let t = 0; t < T; t++) {
            if (t === from || !legal[t][k] || (twins[t] && threats[t].kind !== threats[from]?.kind)) continue;
            const there = plan.members[t];
            if (!there.length || joins(t, there, k)) consider([...out, [t, withKind(there, k)]]);
            for (let i = 0; i < there.length; i++) {
              const other = there[i];
              if (other === k || other === there[i - 1]) continue;
              const rest = without(there, other);
              if (rest.length >= threats[t].min && !joins(t, rest, k)) continue;
              const swapped = withKind(rest, k);
              consider([...out, [t, swapped]]);
              if (from >= 0 && legal[from][other]) consider([[from, withKind(without(plan.members[from], k), other)], [t, swapped]]);
            }
          }
        }
      }
      for (let t = 0; t < T; t++) {
        if (plan.members[t].length || twins[t]) continue;
        for (const team of teams[t]) {
          // Free creatures first; then ones taken off other attackers.
          const free = [...plan.free], taken = new Map();
          let possible = true;
          for (const k of team) {
            if (free[k] > 0) { free[k] -= 1; continue; }
            const from = holders[k].find(h => (taken.get(h) || plan.members[h]).includes(k));
            if (from === undefined) { possible = false; break; }
            const rest = without(taken.get(from) || plan.members[from], k);
            taken.set(from, fits(from, rest.length) ? rest : []);
          }
          if (possible) consider([...taken, [t, team]]);
        }
      }
      if (!found.length) break;
      // The best change, and then every other that still helps after it: a
      // wide board has many that do not touch each other.
      found.sort((a, b) => b.s - a.s);
      const touched = new Set();
      for (const { changes } of found) {
        if (changes.some(([t]) => touched.has(t))) continue;
        const free = [...plan.free];
        for (const [t, m] of changes) { plan.members[t].forEach(k => { free[k] += 1; }); m.forEach(k => { free[k] -= 1; }); }
        if (free.some(n => n < 0) || scoreWith(plan, changes) <= plan.score + EPS) continue;
        const members = [...plan.members];
        for (const [t, m] of changes) { members[t] = m; touched.add(t); }
        plan = planOf(members);
      }
    }
    return plan;
  };

  // ----- match ------------------------------------------------------------
  const match = () => {
    const members = threats.map(() => []), empty = planOf(members), free = [...empty.free];
    // How much better the seat stands with this one attacker held off.
    const relief = (t, m) => {
      const now = outcome(t, []), next = outcome(t, m), row = Float64Array.from(empty.row);
      for (let c = 0; c < W; c++) row[c] += next[c] - now[c];
      return score(row);
    };
    const urgent = threats.map((threat, t) => {
      const lineups = threat.min > 1 ? teams[t] : kinds.flatMap((_, k) => legal[t][k] ? [[k]] : []);
      return { t, need: Math.max(1, threat.min), gain: Math.max(-Infinity, ...lineups.map(m => relief(t, m))) };
    }).sort((a, b) => b.gain - a.gain || a.t - b.t);
    const claim = (t, tried) => {
      for (let k = 0; k < K; k++) {
        if (!legal[t][k] || tried.has(k)) continue;
        tried.add(k);
        if (free[k] > 0) { free[k] -= 1; members[t] = withKind(members[t], k); return true; }
        for (let other = 0; other < T; other++) {
          if (other === t || !members[other].includes(k)) continue;
          const kept = members[other];
          members[other] = without(kept, k);
          if (claim(other, tried)) { members[t] = withKind(members[t], k); return true; }
          members[other] = kept;
        }
      }
      return false;
    };
    let used = 0;
    for (const { t, need } of urgent) {
      if (used + need > room) continue;
      const before = members.map(m => m), freeBefore = [...free];
      let got = 0;
      while (got < need && claim(t, new Set())) got += 1;
      if (got < need) { before.forEach((m, i) => { members[i] = m; }); freeBefore.forEach((n, i) => { free[i] = n; }); continue; }
      used += need;
      if (planOf(members).score >= losing) break;
    }
    return planOf(members);
  };

  // ----- branch -----------------------------------------------------------
  const lineupsOf = (t) => {
    const open = [];
    for (let k = 0; k < K; k++) if (legal[t][k]) open.push(k);
    const most = Math.min(threats[t].max, room);
    let count = 1;
    for (const k of open) count *= Math.min(kinds[k].count, most) + 1;
    let list = [[]];
    if (count <= ALL_LINEUPS) {
      for (const k of open) list = list.flatMap(m => Array.from({ length: Math.min(kinds[k].count, most - m.length) + 1 }, (_, n) => [...m, ...Array(n).fill(k)]));
    } else {
      list = [[], ...open.map(k => [k]), ...teams[t]];
    }
    return list.filter(m => fits(t, m.length)).map((members, rank) => {
      const need = [];
      for (const k of members) { const last = need[need.length - 1]; if (last?.[0] === k) last[1] += 1; else need.push([k, 1]); }
      return { members, need, rank, row: outcome(t, members), points: needed ? pointsOf(t, members) : 0 };
    });
  };
  const lineups = new Map();
  const branch = (start, surviving, limit) => {
    const empty = planOf(threats.map(() => []));
    const lone = (t, row) => { const now = outcome(t, []), sum = Float64Array.from(empty.row); for (let c = 0; c < W; c++) sum[c] += row[c] - now[c]; return score(sum); };
    for (let t = 0; t < T; t++) if (!lineups.has(threats[t].kind)) lineups.set(threats[t].kind,
      lineupsOf(t).map(l => ({ ...l, lone: lone(t, l.row) })).sort((a, b) => b.lone - a.lone || a.rank - b.rank).map((l, order) => ({ ...l, order })));
    const listOf = (t) => lineups.get(threats[t].kind);
    // The attackers whose block matters most first; twins side by side.
    const weight = threats.map((_, t) => listOf(t)[0].lone);
    const order = threats.map((_, t) => t).sort((a, b) => weight[b] - weight[a] || threats[a].kind - threats[b].kind || a - b);
    // hope[i][r]: the best each column could still do over attackers i… with r
    // creatures left to block with, every attacker taking its own best line-up.
    // Never more than there are: a thousand attackers against three creatures.
    const R = Math.min(T, room, kinds.reduce((n, k) => n + k.count, 0));
    const hope = Array.from({ length: T + 1 }, () => []);
    for (let i = 0; i <= T; i++) for (let r = 0; r <= R; r++) hope[i].push(new Float64Array(W));
    for (let c = 0; c < W; c++) {
      let open = 0; const savings = [];
      for (let i = T; i >= 0; i--) {
        if (i < T) {
          const t = order[i], now = outcome(t, [])[c];
          open += now;
          savings.push(now - Math.min(...listOf(t).map(l => l.row[c])));
          savings.sort((a, b) => b - a);
          if (savings.length > R) savings.length = R;
        }
        let sum = open;
        for (let r = 0; r <= R; r++) { hope[i][r][c] = sum; sum -= savings[r] || 0; }
      }
    }
    const pointsLeft = Array.from({ length: T + 1 }, () => 0);
    if (needed) for (let i = T - 1; i >= 0; i--) pointsLeft[i] = pointsLeft[i + 1] + Math.max(...listOf(order[i]).map(l => l.points));

    let best = start, tries = 0, done = false;
    const free = kinds.map(k => k.count), picked = Array(T).fill(null);
    const rows = Array.from({ length: T + 1 }, () => new Float64Array(W)), bound = new Float64Array(W);
    rows[0].set(base);
    const walk = (i, used, freeLeft, points) => {
      if (i === T) {
        const s = score(rows[T]);
        if (points < needed || s <= best.score + EPS) return;
        if (used === 1 && kinds[picked.find(l => l.members.length).members[0]].shy) return;
        const members = Array(T);
        order.forEach((t, at) => { members[t] = picked[at].members; });
        best = planOf(members);
        if (surviving && best.score >= losing) done = true;
        return;
      }
      if (points + pointsLeft[i] < needed) return;
      const left = Math.min(T, freeLeft, room - used), row = rows[i], next = rows[i + 1];
      for (let c = 0; c < W; c++) bound[c] = row[c] + hope[i][left][c];
      const reach = score(bound);
      if (surviving ? reach < losing : reach <= best.score + EPS) return;
      const twin = i > 0 && threats[order[i]].kind === threats[order[i - 1]].kind ? picked[i - 1].order : -1;
      for (const lineup of listOf(order[i])) {
        if (done || ++tries > limit) return;
        // Swapping the blocks of two twins changes nothing: keep one order.
        if (lineup.order < twin || lineup.members.length > room - used || lineup.need.some(([k, n]) => free[k] < n)) continue;
        for (let c = 0; c < W; c++) next[c] = row[c] + lineup.row[c];
        for (const [k, n] of lineup.need) free[k] -= n;
        picked[i] = lineup;
        walk(i + 1, used + lineup.members.length, freeLeft - lineup.members.length, points + lineup.points);
        for (const [k, n] of lineup.need) free[k] += n;
      }
    };
    walk(0, 0, free.reduce((a, b) => a + b, 0), 0);
    return best;
  };

  let plan = climb(planOf(seed || threats.map(() => [])));
  const better = (next) => { if (next && lawful(next) && next.score > plan.score + EPS) plan = next; };
  if (plan.score < losing && !needed) better(climb(match()));
  if (plan.score < losing) { const saved = branch(plan, true, SURVIVE_TRIES); if (saved !== plan) better(climb(saved)); }
  better(branch(plan, false, T * K > WIDE ? WIDE_TRIES : BEST_TRIES));
  return { members: plan.members, score: plan.score };
};
