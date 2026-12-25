// CR 704.3: everything with lethal damage is destroyed at the same time, once the spell or ability has done all it
// does. CR 603.10a: a permanent leaving with others sees them leave, so it triggers for each of them.
import { describe, it, expect } from 'vitest';
import { activate, cast, names, resolveSpell, settle, table } from './r5-deaths-table.fixture';

const lives = s => ['ai', 'ai2', 'ai3', 'player'].map(seat => s[`${seat}Life`]);
const start = table();
const [L] = lives(start);
/** Life totals after `mine` deaths of `ai`'s creatures beside its Zulaport Cutthroat, and `own` damage to every player. */
const drained = (mine, own = 0) => [L + mine - own, L - mine - own, L - mine - own, L - mine - own];
// The watcher stands first: it is dealt the damage before the others.
const swept = (spell, more = {}) => cast(table({ ai: { bf: ['Zulaport Cutthroat', 'Grizzly Bears', 'Savannah Lions'], hand: [spell] },
  ai2: { bf: ['Llanowar Elves'] } }), spell, more);

describe('damage to each creature', () => {
  it.each([['Blasphemous Act', {}, 0], ['Pyroclasm', {}, 0], ['Chain Reaction', {}, 0], ['Earthquake', { xValue: 2 }, 2], ["Storm's Wrath", {}, 0],
    ['Wrath of God', {}, 0]])('%s: the Zulaport Cutthroat it kills sees all three of its side die', (spell, more, own) => {
    const s = swept(spell, more);
    expect([lives(s), names(s, 'ai', 'Battlefield'), names(s, 'ai2', 'Battlefield')]).toEqual([drained(3, own), [], []]);
  });
  it('Anger of the Gods exiles them instead: nobody dies', () => {
    const s = swept('Anger of the Gods');
    expect([lives(s), names(s, 'ai', 'Exile').sort(), names(s, 'ai2', 'Exile')]).toEqual([drained(0), ['Grizzly Bears', 'Savannah Lions', 'Zulaport Cutthroat'], ['Llanowar Elves']]);
  });
  it('an activated ability does the same (Pestilence)', () => {
    const s = activate(table({ ai: { bf: ['Zulaport Cutthroat', 'Llanowar Elves', 'Savannah Lions', 'Pestilence'] } }), 'Pestilence', /1 damage to each creature/);
    expect([lives(s), names(s, 'ai', 'Battlefield')]).toEqual([drained(3, 1), ['Pestilence']]);
  });
  it('and a triggered one (Goblin Chainwhirler)', () => {
    const s = cast(table({ ai: { hand: ['Goblin Chainwhirler'] }, ai2: { bf: ['Zulaport Cutthroat', 'Llanowar Elves', 'Hill Giant'] } }), 'Goblin Chainwhirler');
    expect([names(s, 'ai2', 'Battlefield'), lives(s)]).toEqual([['Hill Giant'], [L - 2, L - 1 + 2, L - 3, L - 3]]);
  });
  it('what survives keeps its damage and sees nobody else', () => {
    const s = cast(table({ ai: { bf: ['Zulaport Cutthroat', 'Hill Giant', 'Darksteel Myr'], hand: ['Pyroclasm'] } }), 'Pyroclasm');
    expect([lives(s), s.aiBattlefield.map(c => [c.name, c.damageMarked])]).toEqual([drained(1), [['Hill Giant', 2], ['Darksteel Myr', 2]]]);
  });
  it('one creature dealing it to every other (Chandra\'s Ignition)', () => {
    const s = cast(table({ ai: { bf: ['Zulaport Cutthroat', 'Savannah Lions', 'Hill Giant'], hand: ["Chandra's Ignition"] } }), "Chandra's Ignition", { targets: ['Hill Giant'] });
    expect([lives(s), names(s, 'ai', 'Battlefield')]).toEqual([[L + 2, L - 5, L - 5, L - 5], ['Hill Giant']]);
  });
  it('and two damages of one spell (Arc Trail)', () => {
    const s = cast(table({ ai: { bf: ['Zulaport Cutthroat', 'Llanowar Elves'], hand: ['Arc Trail'] } }), 'Arc Trail', { targets: ['Zulaport Cutthroat', 'Llanowar Elves'] });
    expect([lives(s), names(s, 'ai', 'Battlefield')]).toEqual([drained(2), []]);
  });
});

describe('watchers that die with what they watch', () => {
  it.each(['Blasphemous Act', 'Wrath of God'])('%s: Midnight Reaper draws for itself and for the other creature', spell => {
    const s = cast(table({ ai: { bf: ['Midnight Reaper', 'Hill Giant'], hand: [spell], lib: ['Forest', 'Forest', 'Forest'] } }), spell);
    expect([s.aiLife, names(s, 'ai', 'Hand')]).toEqual([L - 2, ['Forest', 'Forest']]);
  });
  it('Luminous Broodmoth returns the creature that died with it', () => {
    const s = cast(table({ ai: { bf: ['Luminous Broodmoth', 'Hill Giant'], hand: ['Blasphemous Act'] } }), 'Blasphemous Act');
    expect(s.aiBattlefield.map(c => [c.name, c.counters.flying])).toEqual([['Hill Giant', 1]]);
  });
  // "This ability triggers only once each turn."
  it.each(['Blasphemous Act', 'Wrath of God'])('%s: Morbid Opportunist draws once for all of them, though it died too', spell => {
    const s = cast(table({ ai: { bf: ['Morbid Opportunist', 'Hill Giant', 'Grizzly Bears'], hand: [spell], lib: ['Forest', 'Forest', 'Forest'] }, ai2: { bf: ['Hill Giant'] } }), spell);
    expect(names(s, 'ai', 'Hand')).toEqual(['Forest']);
  });
  it.each(['Pyroclasm', 'Wrath of God'])('%s: once for all of them too when the card stays, and again the turn after', spell => {
    const bears = { bf: ['Grizzly Bears', 'Grizzly Bears'] };
    const s = cast(table({ ai: { bf: ['Ghoulish Procession'], hand: [spell, spell] }, ai2: bears, ai3: bears }), spell);
    expect(names(s, 'ai', 'Battlefield')).toEqual(['Ghoulish Procession', 'Zombie Token']);
    const later = cast({ ...s, turnNumber: s.turnNumber + 1, aiManaPool: start.aiManaPool, ai2Battlefield: table({ ai2: { bf: ['Savannah Lions', 'Savannah Lions'] } }).ai2Battlefield, aiBattlefield: s.aiBattlefield.slice(0, 1) }, spell);
    expect(names(later, 'ai', 'Battlefield')).toEqual(['Ghoulish Procession', 'Zombie Token']);
  });
  it('Spiteful Banditry makes one Treasure for what its own damage kills, not one for each creature', () => {
    const s = cast(table({ ai: { hand: ['Spiteful Banditry'] }, ai2: { bf: ['Grizzly Bears', 'Grizzly Bears'] }, ai3: { bf: ['Hill Giant'] } }), 'Spiteful Banditry', { xValue: 3 });
    expect(names(s, 'ai', 'Battlefield')).toEqual(['Spiteful Banditry', 'Treasure Token']);
    expect([names(s, 'ai2', 'Battlefield'), names(s, 'ai3', 'Battlefield')]).toEqual([[], []]);
  });
  it('and again in a later sweep of the turn as another object', () => {
    const one = cast(table({ ai: { bf: ['Morbid Opportunist', 'Hill Giant'], hand: ['Wrath of God', 'Pyroclasm'], lib: ['Forest', 'Forest', 'Forest'] } }), 'Wrath of God');
    const back = { ...one, aiBattlefield: [{ ...one.aiGraveyard.find(c => c.name === 'Morbid Opportunist'), enteredAt: 6000 }, ...table({ ai: { bf: ['Grizzly Bears'] } }).aiBattlefield] };
    const two = cast({ ...back, aiGraveyard: back.aiGraveyard.filter(c => c.name !== 'Morbid Opportunist'), aiManaPool: start.aiManaPool }, 'Pyroclasm');
    expect(names(two, 'ai', 'Hand')).toEqual(['Forest', 'Forest']);
  });
});

// CR 610.3a: the second half of "until this creature leaves the battlefield" happens right after it left, whatever took it.
describe('what Banisher Priest holds comes back at once', () => {
  const held = () => cast(table({ ai: { hand: ['Banisher Priest'] }, ai2: { bf: ['Serra Angel'], hand: ['Lightning Bolt', 'Disfigure', 'Pyroclasm'] } }), 'Banisher Priest');
  it.each(['Lightning Bolt', 'Disfigure', 'Pyroclasm'])('%s', spell => {
    const s = held();
    expect(names(s, 'ai2', 'Exile')).toEqual(['Serra Angel']);
    const after = resolveSpell(s, spell, spell === 'Pyroclasm' ? {} : { targetCardId: s.aiBattlefield[0].instanceId }, 'ai2');
    expect([names(after, 'ai', 'Battlefield'), names(after, 'ai2', 'Exile'), names(after, 'ai2', 'Battlefield')]).toEqual([[], [], ['Serra Angel']]);
  });
  it('and not while it lives', () => {
    const s = held();
    expect(names(settle({ ...s, aiBattlefield: s.aiBattlefield.map(c => ({ ...c, damageMarked: 1 })) }), 'ai2', 'Exile')).toEqual(['Serra Angel']);
  });
});
