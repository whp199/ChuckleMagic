// 0.7.21 ZL — two mana seams the play-rate corpus was blocked on.
//
// Everflowing Chalice's "{T}: Add {C} for each charge counter on this
// artifact" fell into the permanent-counting for-each branch, which counted
// permanents whose name contains "charge" — zero, in silence. Chromatic
// Lantern (rank 80) prints "Lands you control have '{T}: Add one mana of any
// color.'", a board-wide grant the statics layer now stamps on each land and
// getManaProduction reads off the solver context every payment already
// carries.

import { describe, it, expect } from 'vitest';
import { getManaProduction, solveManaPayment, parseManaCost } from '../../services/rules';
import { computeStatics, ownsStaticGrant, landsManaGrantServed } from '../statics';

const CHALICE = (charge) => ({ instanceId: 'p_chalice', owner: 'player', name: 'Everflowing Chalice', typeLine: 'Artifact', tapped: false,
  rulesText: 'Multikicker {2} (You may pay an additional {2} any number of times as you cast this spell.)\nThis artifact enters with a charge counter on it for each time it was kicked.\n{T}: Add {C} for each charge counter on this artifact.',
  counters: charge ? { charge } : 0 });
const LANTERN = { instanceId: 'p_lantern', owner: 'player', name: 'Chromatic Lantern', typeLine: 'Artifact', tapped: false, counters: 0,
  rulesText: 'Lands you control have "{T}: Add one mana of any color."\n{T}: Add one mana of any color.' };
const land = (id, side, name, sub) => ({ instanceId: `${side}_${id}`, owner: side, name, typeLine: `Basic Land — ${sub}`, rulesText: '', counters: 0, tapped: false });

describe('ZL — Everflowing Chalice', () => {
  it('taps for {C} per charge counter, and for nothing with none', () => {
    expect(getManaProduction(CHALICE(2), {}).options[0].bundle.C).toBe(2);
    expect(getManaProduction(CHALICE(0), {})).toBeNull();
  });
});

describe('ZL — Chromatic Lantern', () => {
  const s = { playerBattlefield: [LANTERN, land('sw', 'player', 'Swamp', 'Swamp')], aiBattlefield: [land('is', 'ai', 'Island', 'Island')],
    playerManaPool: {}, aiManaPool: {} };
  it('reads the sentence and owns it', () => {
    expect(landsManaGrantServed('Lands you control have "{T}: Add one mana of any color."')).toBe(true);
    expect(ownsStaticGrant(LANTERN)).toBe(true);
  });
  it('my Swamp taps for any colour with the map; the opponent\'s Island does not', () => {
    const map = computeStatics(s);
    const swamp = getManaProduction(s.playerBattlefield[1], { staticsMap: map });
    const colours = swamp.options.map(o => Object.entries(o.bundle).find(([, n]) => n > 0)[0]).sort();
    expect(colours).toEqual(['B', 'G', 'R', 'U', 'W']);
    const island = getManaProduction(s.aiBattlefield[0], { staticsMap: map });
    expect(island.options).toHaveLength(1);
    expect(getManaProduction(s.playerBattlefield[1], {}).options).toHaveLength(1);
  });
  it('the solver pays {G} off a Swamp under the Lantern', () => {
    const map = computeStatics(s);
    const pay = solveManaPayment(parseManaCost('{G}'), {}, [s.playerBattlefield[1]], 0, { battlefield: s.playerBattlefield, staticsMap: map });
    expect(pay.ok).toBe(true);
  });
});
