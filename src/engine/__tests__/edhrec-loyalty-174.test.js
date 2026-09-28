// EDHREC cluster 174 — planeswalker abilities and turn shields: Tyvar's
// "Untap up to one target creature", Tezzeret, Cruel Captain's 0 ("… If it's
// an artifact creature, put a +1/+1 counter on it"), Jace, Wielder of
// Mysteries' −8 (the empty-library win checked after the draw), Domri's and
// Veil of Summer's "can't be countered this turn", and the loyalty searches
// (Liliana of the Dark Realms, Tezzeret) the search rung serves. Every oracle
// string is real Scryfall text (fixtures/edhrec-loyalty-174.json).
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-loyalty-174.json';
import { fourSeatState } from './deckd.fixture';
import { compileAbilities, toMutations, soleSearchSpec } from '../abilities';
import { applyMutations } from '../mutations';
import { spellCantBeCountered } from '../uncounterable';

let seq = 0;
const card = (name, side, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${side}_${name.replace(/\W+/g, '_')}_${++seq}`,
  owner: side, enteredAt: seq, counters: {}, tapped: false, summoningSickness: false, ...extra });
const ctx = { forceStackTriggers: true, tokensData: {} };
const loyalty = (c, re) => compileAbilities(c).find(a => a.kind === 'loyalty' && re.test(a.raw || ''));
const run = (s, a, c, extra = {}) => applyMutations(s, toMutations(a, { state: s, controller: c.owner, sourceCard: c, ...extra }), c.owner, ctx);
const live = (s, c) => s[`${c.owner}Battlefield`].find(x => x.instanceId === c.instanceId);

describe('loyalty abilities', () => {
  it('Tyvar untaps up to one target creature', () => {
    const tyvar = card('Tyvar, Jubilant Brawler', 'player'), bears = card('Grizzly Bears', 'player', { tapped: true });
    const plus = loyalty(tyvar, /^\+1/);
    expect(plus.effects[0]).toMatchObject({ kind: 'tapTarget', untap: true, targetMin: 0 });
    expect(live(run(fourSeatState({ playerBattlefield: [tyvar, bears] }), plus, tyvar, { targetId: bears.instanceId }), bears).tapped).toBe(false);
  });
  it('Tezzeret, Cruel Captain\'s 0: the counter only for an artifact creature', () => {
    const tez = card('Tezzeret, Cruel Captain', 'player'), thopter = card('Ornithopter', 'player', { tapped: true }), bears = card('Grizzly Bears', 'player', { tapped: true });
    const zero = loyalty(tez, /^0:/);
    const s = fourSeatState({ playerBattlefield: [tez, thopter, bears] });
    const a = run(s, zero, tez, { targetId: thopter.instanceId });
    expect(live(a, thopter)).toMatchObject({ tapped: false, counters: { '+1/+1': 1 } });
    const b = run(s, zero, tez, { targetId: bears.instanceId });
    expect(live(b, bears).tapped).toBe(false);
    expect(live(b, bears).counters['+1/+1'] ?? 0).toBe(0);
  });
  it('Jace, Wielder of Mysteries\' −8 wins only when the draw empties the library', () => {
    const jace = card('Jace, Wielder of Mysteries', 'player');
    const minus = loyalty(jace, /^−8/);
    const lib = n => Array.from({ length: n }, () => card('Island', 'player'));
    const won = run(fourSeatState({ playerBattlefield: [jace], playerLibrary: lib(5) }), minus, jace);
    expect(won.gameOver).toBeTruthy();
    expect(JSON.stringify(won.gameOver)).toMatch(/player/);
    const not = run(fourSeatState({ playerBattlefield: [jace], playerLibrary: lib(12) }), minus, jace);
    expect(not.gameOver ?? null).toBe(null);
  });
  it('Liliana of the Dark Realms\' +1 and Tezzeret\'s −3 are searches the search rung reads', () => {
    expect(soleSearchSpec([loyalty(card('Liliana of the Dark Realms', 'player'), /^\+1/)])).toMatchObject({ destination: 'hand' });
    expect(soleSearchSpec([loyalty(card('Tezzeret, Cruel Captain', 'player'), /^−3/)])).toMatchObject({ destination: 'hand', filter: expect.objectContaining({ mvMax: 1 }) });
  });
});

describe('can\'t be countered this turn', () => {
  it('Domri\'s +1 shields its controller\'s creature spells for the turn; Veil of Summer every spell', () => {
    const domri = card('Domri, Anarch of Bolas', 'player');
    const s = run(fourSeatState({ playerBattlefield: [domri] }), loyalty(domri, /^\+1/), domri);
    expect(spellCantBeCountered(s, { controller: 'player', card: card('Grizzly Bears', 'player') })).toMatchObject({ reason: 'turn' });
    expect(spellCantBeCountered(s, { controller: 'player', card: card('Counterspell', 'player') })).toBe(null);
    expect(spellCantBeCountered(s, { controller: 'ai', card: card('Grizzly Bears', 'ai') })).toBe(null);
    const veil = compileAbilities(card('Veil of Summer', 'player')).find(a => a.kind === 'spell');
    expect(veil.effects.map(e => e.kind)).toContain('uncounterableThisTurn');
  });
});
