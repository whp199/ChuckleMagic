// What a computer seat's effect waits for, or lasts until, names a player: "your
// next turn", "that player's next end step". The second and third computer
// seats act on a table whose seat names are exchanged (mirror.js); the names
// they leave behind must come back with the rest of it.
import { describe, it, expect } from 'vitest';
import { table, card, walker, cast, activate, act, settle, until, attackWith, castable, names, onTable, size, idOf, SEATS } from './r3-seats.fixture';
import { computeStatics } from '../statics';
import { zoneKey, labelFor } from '../seats';

const LANDS = () => Array(12).fill('Forest');
const zonesOf = (zones) => Object.fromEntries(SEATS.map(seat => [seat, { lib: LANDS(), ...zones[seat] }]));
/** The main phase of `seat`, with a library for everyone. */
const turnOf = (seat, zones) => table(zonesOf(zones), { activePlayer: seat, priorityPlayer: seat });
/** Every other computer seat, for effects that must not care which one acts. */
const ACTORS = ['ai', 'ai2', 'ai3'];

describe('The Eternal Wanderer: the card comes back at its owner\'s next end step', () => {
  const blink = (seat, owner) => {
    const bear = card('Grizzly Bears', owner);
    const s = turnOf(seat, { [seat]: { bf: [walker('The Eternal Wanderer', seat, 5)] }, [owner]: { bf: [...(owner === seat ? [walker('The Eternal Wanderer', seat, 5)] : []), bear] } });
    return activate(s, 'The Eternal Wanderer', /Exile up to one/, { targets: [bear.instanceId], seat });
  };
  const back = (s, owner) => names(s, owner, 'Battlefield').includes('Grizzly Bears');
  for (const seat of ACTORS) for (const owner of ACTORS) {
    it(`${seat} exiles a creature of ${owner}`, () => {
      let s = blink(seat, owner);
      expect(back(s, owner)).toBe(false);
      // The end steps up to the owner's go by without it.
      const order = [...SEATS.slice(SEATS.indexOf(seat)), ...SEATS.slice(0, SEATS.indexOf(seat))];
      for (const other of order.slice(0, order.indexOf(owner))) {
        const after = order[(order.indexOf(other) + 1) % order.length];
        s = until(s, after);
        expect(back(s, owner), `after the turn of ${other}`).toBe(false);
      }
      s = until(s, order[(order.indexOf(owner) + 1) % order.length]);
      expect(back(s, owner)).toBe(true);
    });
  }
});

describe('Reflector Mage: the name is locked until its controller\'s next turn', () => {
  for (const seat of ACTORS) for (const owner of ACTORS.filter(x => x !== seat)) {
    it(`${seat} returns a creature of ${owner}`, () => {
      const s = cast(turnOf(seat, { [seat]: { hand: ['Reflector Mage'] }, [owner]: { bf: ['Grizzly Bears'] } }), 'Reflector Mage', { seat });
      expect(names(s, owner, 'Hand')).toEqual(['Grizzly Bears']);
      const theirs = until(s, owner);
      expect(castable(theirs, owner, 'Grizzly Bears')).toBe(false);
      // The turn of the one who cast it begins: the lock is over.
      const later = until(until(theirs, seat), owner);
      expect(castable(later, owner, 'Grizzly Bears')).toBe(true);
    });
  }
});

describe('a planeswalker\'s "until your next turn" of any computer seat', () => {
  /** `seat` uses the ability; then the creature of each other computer seat attacks in its own turn, and once more a round later. */
  const attackedBy = (seat, foe, name, loyalty, text, { aim = false, creature = 'Colossal Dreadmaw', at = {}, targets } = {}) => {
    const beast = card(creature, foe), pw = walker(name, seat, loyalty);
    let s = turnOf(seat, { [seat]: { bf: [pw] }, [foe]: { bf: [beast] } });
    s = activate(s, name, text, { seat, ...(aim ? { targets: [beast.instanceId] } : {}), ...targets });
    const during = until(s, foe), attack = x => attackWith(x, foe, beast.instanceId, { defender: seat, ...at(pw) });
    const after = until(until(during, seat), foe);
    return { beast, pw, during, hit: attack(during), later: after, hitLater: attack(after) };
  };
  for (const seat of ACTORS) for (const foe of ACTORS.filter(x => x !== seat)) {
    it(`Tamiyo, Field Researcher of ${seat}: a card for the combat damage of ${foe}'s creature`, () => {
      const { during, hit, later, hitLater } = attackedBy(seat, foe, 'Tamiyo, Field Researcher', 4, /two target creatures/, { aim: true, at: () => ({}) });
      const hand = x => x[zoneKey(seat, 'Hand')].length;
      expect(hand(hit) - hand(during)).toBe(1);
      expect(hand(hitLater) - hand(later)).toBe(0);
    });
    it(`Vraska the Unseen of ${seat}: what damages her is destroyed`, () => {
      const { beast, hit, hitLater } = attackedBy(seat, foe, 'Vraska the Unseen', 12, /deals combat damage to Vraska/, { creature: 'Grizzly Bears', at: pw => ({ walkerId: pw.instanceId }) });
      expect(onTable(hit, beast.instanceId)).toBeUndefined();
      expect(onTable(hitLater, beast.instanceId)).toBeTruthy();
    });
    it(`Jace, Reality Sculptor of ${seat}: an attacker gets -5/-0`, () => {
      const { during, hit, later, hitLater } = attackedBy(seat, foe, 'Jace, Reality Sculptor', 5, /gets -5\/-0/, { at: () => ({}) });
      const life = x => x[zoneKey(seat, 'Life')];
      expect(life(during) - life(hit)).toBe(1);
      expect(life(later) - life(hitLater)).toBe(6);
    });
    for (const [name, loyalty] of [['Kiora, the Crashing Wave', 2], ['Dovin, Hand of Control', 5]]) it(`${name} of ${seat}: the damage of ${foe}'s creature is prevented`, () => {
      const { during, hit, later, hitLater } = attackedBy(seat, foe, name, loyalty, /prevent all damage/, { aim: true, at: () => ({}) });
      const life = x => x[zoneKey(seat, 'Life')];
      expect(life(during) - life(hit)).toBe(0);
      expect(life(later) - life(hitLater)).toBe(6);
    });
  }
});

describe('Orzhov Advokist: who took the counters can\'t attack its controller', () => {
  for (const seat of ACTORS) {
    it(`of ${seat}`, () => {
      const others = ACTORS.filter(x => x !== seat);
      let s = turnOf(SEATS[SEATS.indexOf(seat) - 1], { [seat]: { bf: ['Orzhov Advokist'] }, ...Object.fromEntries(others.map(o => [o, { bf: ['Grizzly Bears'] }])) });
      s = until(s, seat);
      const locks = o => computeStatics(s).get(s[zoneKey(o, 'Battlefield')][0].instanceId)?.cantAttackSeats || [];
      for (const o of others) {
        expect(size(s, s[zoneKey(o, 'Battlefield')][0].instanceId), o).toBe('4/4');
        expect(locks(o), o).toEqual([seat]);
      }
    });
  }
});

describe('Tibalt\'s Trickery is put away as the spell of the one who cast it', () => {
  for (const seat of ACTORS) for (const victim of ACTORS.filter(x => x !== seat)) {
    const counter = (more = []) => {
      let s = turnOf(victim, { [victim]: { hand: ['Grizzly Bears'] }, [seat]: { hand: ["Tibalt's Trickery"], bf: more } });
      s[zoneKey(victim, 'Library')] = [...s[zoneKey(victim, 'Library')], card('Hill Giant', victim), card('Hill Giant', victim)];
      s = act(s, { type: 'CAST_SPELL', cardId: idOf(s, 'Grizzly Bears') }, victim);
      s = act({ ...s, priorityPlayer: seat }, { type: 'CAST_SPELL', cardId: idOf(s, "Tibalt's Trickery"), targetCardId: s.stack[0].instanceId }, seat);
      const said = s.logHistory.length;
      s = settle(s);
      // The victim casts the exiled card in the middle of it, on its own view of the table.
      expect(names(s, victim, 'Battlefield')).toEqual(['Hill Giant']);
      return { s, said };
    };
    it(`${seat} counters a spell of ${victim}`, () => {
      const { s, said } = counter();
      expect(names(s, seat, 'Graveyard')).toEqual(["Tibalt's Trickery"]);
      // The log names the seat that cast it, not the chair it sat in to do so.
      if (seat === 'ai') expect(s.logHistory.slice(said)).toContain(`${labelFor(victim)} casts "Hill Giant" onto the Stack.`);
    });
    // CR 702.88a: rebound is for the player who cast the spell, "your next upkeep".
    it(`${seat} counters a spell of ${victim}, which gained rebound`, () => {
      const { s } = counter(['Ojer Pakpatiq, Deepest Epoch']);
      expect(names(s, seat, 'Exile')).toEqual(["Tibalt's Trickery"]);
      expect(s.delayedRebound.map(r => r.controller)).toEqual([seat]);
    });
  }
});
