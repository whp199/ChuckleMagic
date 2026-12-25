// Matches saved by 0.101.0. What AI2 and AI3 had made to wait for a turn was
// left under the name of the first computer seat; where the record itself still
// says whose it is, a loaded match waits for the right seat again.
import { describe, it, expect } from 'vitest';
import { matchReadAgain } from '../savedAbilities';
import { table, card, walker, activate, cast, until, names, onTable, life, attackWith, SEATS } from './r3-seats.fixture';

const saved = state => JSON.parse(JSON.stringify(state));
const named = (state, list, field, seat) => ({ ...state, [list]: state[list].map(it => ({ ...it, [field]: seat })) });
const turnOf = (seat, zones) => table(Object.fromEntries(SEATS.map(one => [one, { lib: Array(12).fill('Forest'), ...zones[one] }])), { activePlayer: seat, priorityPlayer: seat });
const bears = seat => card('Grizzly Bears', seat);

describe.each(['ai2', 'ai3'])('a match saved by 0.101.0 with an effect of %s in it', seat => {
  const foe = seat === 'ai2' ? 'ai3' : 'ai2', afterFoe = foe === 'ai3' ? SEATS[0] : 'ai3';

  it('The Eternal Wanderer: the card comes back at its owner\'s end step', () => {
    const s = activate(turnOf(seat, { [seat]: { bf: [walker('The Eternal Wanderer', seat, 5)] }, [foe]: { bf: [bears(foe)] } }), 'The Eternal Wanderer', /Exile up to one/, { targets: ['Grizzly Bears'], seat });
    const old = named(saved(s), 'delayedDepartures', 'endOf', 'ai');
    // Is it back as its owner's turn begins, and once that turn is over?
    const back = match => { const theirs = until(match, foe); return [theirs, until(theirs, afterFoe)].map(t => names(t, foe, 'Battlefield').includes('Grizzly Bears')); };
    expect(matchReadAgain(old).delayedDepartures).toEqual(s.delayedDepartures);
    expect([back(old), back(matchReadAgain(old))]).toEqual([seat === 'ai2' ? [false, false] : [true, true], [false, true]]);
  });

  it('Kiora, the Crashing Wave: the shield lasts until her controller\'s next turn', () => {
    const s = activate(turnOf(seat, { [seat]: { bf: [walker('Kiora, the Crashing Wave', seat, 2)] }, [foe]: { bf: [bears(foe)] } }), 'Kiora, the Crashing Wave', /prevent all damage/, { targets: ['Grizzly Bears'], seat });
    const old = named(saved(s), 'combatPreventionEffects', 'until', 'ai');
    expect(matchReadAgain(old).combatPreventionEffects).toEqual(s.combatPreventionEffects);
    const attacked = until(matchReadAgain(old), foe), bear = attacked[`${foe}Battlefield`][0];
    expect(life(attackWith(attacked, foe, bear.instanceId, { defender: seat }), seat)).toBe(life(attacked, seat));
  });

  it('Vraska the Unseen: the emblem lasts until her controller\'s next turn', () => {
    const s = activate(turnOf(seat, { [seat]: { bf: [walker('Vraska the Unseen', seat, 12)] }, [foe]: { bf: [bears(foe)] } }), 'Vraska the Unseen', /deals combat damage to Vraska/, { seat });
    const old = named(saved(s), 'emblems', 'until', 'ai');
    expect(matchReadAgain(old).emblems).toEqual(s.emblems);
    const attacked = until(matchReadAgain(old), foe), bear = attacked[`${foe}Battlefield`][0], vraska = attacked[`${seat}Battlefield`][0];
    expect(onTable(attackWith(attacked, foe, bear.instanceId, { defender: seat, walkerId: vraska.instanceId }), bear.instanceId)).toBe(undefined);
  });

  // The seat locked and the source are all it says: whose "next turn" was meant is not to be found out.
  it('Reflector Mage: the lock stays as it was saved', () => {
    const s = cast(turnOf(seat, { [seat]: { hand: ['Reflector Mage'] }, [foe]: { bf: [bears(foe)] } }), 'Reflector Mage', { seat, targets: ['Grizzly Bears'] });
    expect(s.nameCastLocks).toHaveLength(1);
    const old = named(saved(s), 'nameCastLocks', 'until', 'ai');
    expect(matchReadAgain(old)).toBe(old);
  });
});

describe('a match saved by this version', () => {
  it('is not touched', () => {
    const s = activate(turnOf('ai2', { ai2: { bf: [walker('The Eternal Wanderer', 'ai2', 5)] }, ai3: { bf: [bears('ai3')] } }), 'The Eternal Wanderer', /Exile up to one/, { targets: ['Grizzly Bears'], seat: 'ai2' });
    const now = saved(s);
    expect(matchReadAgain(now)).toBe(now);
  });
});
