// What a card prints is read once and given again to every later copy of it,
// until something the reader looked at is different. A long turn on a big board
// used to read the same texts thousands of times.
import { describe, it, expect } from 'vitest';
import { rememberReads, rememberText, rememberRules } from '../rememberedReads';
import { preconCard as card, podState } from './precon-helpers';
import { compileAbilities } from '../abilities';
import { computeStatics, staticClauses, staticsFor } from '../statics';

const counted = (remember, read) => { const seen = { times: 0 }; seen.ask = remember(it => { seen.times++; return read(it); }); return seen; };

describe('a reader of one card', () => {
  it('reads a copy only when a field it looked at is different', () => {
    const names = counted(rememberReads, c => ({ text: c.name + (c.counters?.charge || 0) }));
    const c = { instanceId: 'a', name: 'Everflowing Chalice', counters: { charge: 1 } };
    const first = names.ask(c);
    expect(names.ask({ ...c, tapped: true, counters: { charge: 1 } })).toBe(first);
    expect(names.times).toBe(1);
    expect(names.ask({ ...c, counters: { charge: 2 } }).text).toBe('Everflowing Chalice2');
    expect(names.times).toBe(2);
    expect(names.ask({ ...c, tapped: false })).toBe(first);
    expect(names.times).toBe(2);
  });

  it('follows a card written on in place, and a field that comes or goes', () => {
    const all = counted(rememberReads, c => Object.keys(c).join());
    const c = { instanceId: 'b', name: 'Forest' };
    expect(all.ask(c)).toBe('instanceId,name');
    c.tapped = true;
    expect(all.ask(c)).toBe('instanceId,name,tapped');
    delete c.name;
    expect(all.ask(c)).toBe('instanceId,tapped');
    const charge = counted(rememberReads, d => d.counters.charge), stone = { instanceId: 'd', counters: { charge: 1 } };
    expect(charge.ask(stone)).toBe(1);
    stone.counters.charge = 2;
    expect(charge.ask({ ...stone })).toBe(2);
    const asks = counted(rememberReads, d => 'phasedOut' in d);
    expect(asks.ask({ instanceId: 'c' })).toBe(false);
    expect(asks.ask({ instanceId: 'c', phasedOut: true })).toBe(true);
  });

  it('depends on what a reader inside it looks at, and on nothing else', () => {
    const inner = counted(rememberReads, c => c.name.length + (c.counters?.charge || 0)), outer = counted(rememberReads, c => inner.ask(c) + 1);
    const c = { instanceId: 'a', name: 'Forest', tapped: false };
    expect([outer.ask(c), outer.ask({ ...c, tapped: true }), outer.times, inner.times]).toEqual([7, 7, 1, 1]);
    expect([outer.ask({ ...c, counters: { charge: 2 } }), outer.times, inner.times]).toEqual([9, 2, 2]);
    const whole = counted(rememberReads, card => Object.keys({ ...card }).length + ('tapped' in card ? 1 : 0));
    expect([whole.ask(Object.freeze({ ...c })), whole.ask({ ...c }), whole.ask({ ...c, power: '1' }), whole.times]).toEqual([4, 4, 5, 2]);
  });

  it('sees what was written on a card in place, also on the same card', () => {
    const words = counted(rememberReads, c => c.keywords.join() + (c.counters.flying || 0)), c = { instanceId: 'a', keywords: ['Haste'], counters: {} };
    expect([words.ask(c), words.ask({ ...c }), words.times]).toEqual(['Haste0', 'Haste0', 1]);
    c.keywords.push('Reach');
    expect([words.ask(c), words.ask({ ...c })]).toEqual(['Haste,Reach0', 'Haste,Reach0']);
    c.counters.flying = 1;
    expect([words.ask({ ...c }), words.ask(c)]).toEqual(['Haste,Reach1', 'Haste,Reach1']);
  });

  it('keeps a bounded number of cards and of readings of one card', () => {
    const names = counted(rememberReads, c => c.name + c.power);
    for (let i = 0; i < 1300; i++) names.ask({ instanceId: `t${i}`, name: 'Saproling', power: '1' });
    names.ask({ instanceId: 't1299', name: 'Saproling', power: '1' });
    expect(names.times).toBe(1300);
    names.ask({ instanceId: 't0', name: 'Saproling', power: '1' });
    expect(names.times).toBe(1301);
    for (let i = 0; i < 7; i++) names.ask({ instanceId: 'x', name: 'Saproling', power: String(i) });
    names.ask({ instanceId: 'x', name: 'Saproling', power: '6' });
    expect(names.times).toBe(1308);
    names.ask({ instanceId: 'x', name: 'Saproling', power: '0' });
    expect(names.times).toBe(1309);
  });

  it('answers for no card at all as the reader does', () => {
    expect(rememberReads(c => c ? 1 : 0)(null)).toBe(0);
    expect(rememberRules(text => text.length)(undefined)).toBe(0);
    const empty = counted(rememberText, () => undefined);
    empty.ask('a'); empty.ask('a');
    expect(empty.times).toBe(1);
  });
});

describe('the engine reads a card once', () => {
  it('gives a tapped, damaged or moved copy the abilities already read', () => {
    for (const name of ['Sol Ring', 'Spellskite']) {
      const c = card(name, 'ai'), first = compileAbilities(c);
      const later = compileAbilities({ ...c, tapped: true, damageMarked: 1 });
      expect(later).toEqual(first);
      expect(later[0]).toBe(first[0]);
      expect(compileAbilities({ ...c, rulesText: '' })).toEqual([]);
    }
  });

  it('gives the static clauses again, and a list of its own to the scan that adds to them', () => {
    const s = podState(), jor = card('Jor Kadeen, the Prevailer', 'ai'), rings = [1, 2, 3].map(n => card('Sol Ring', 'ai', { instanceId: `ring${n}` }));
    const power = (field) => staticsFor(computeStatics({ ...s, aiBattlefield: field }), jor).powerDelta;
    const clauses = [...staticClauses(jor)];
    expect(power([jor, ...rings])).toBe(3);
    expect(power([jor, ...rings, card('Forest', 'ai')])).toBe(3);
    expect(power([jor, rings[0]])).toBe(0);
    expect(staticClauses(jor)).toEqual(clauses);
    expect(staticClauses({ ...jor, tapped: true })).toBe(staticClauses(jor));
  });
});
