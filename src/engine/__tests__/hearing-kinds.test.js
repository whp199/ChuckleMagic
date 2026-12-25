// "Whenever a nontoken creature you control …", "a noncreature or Dragon
// spell", "one or more Ninja or Rogue creatures": the kind of object an event
// has to be about, however its words are joined (CR 603.2).
import { describe, it, expect } from 'vitest';
import { card, table, move, cast, stacked, settle, connect, declare } from './hearing-cards';

const token = (name, seat = 'ai') => card(name, seat, { isToken: true });
const enters = (listener, c) => stacked(move(table({ aiBattlefield: [listener], aiHand: [c] }), c.instanceId, 'battlefield'));

describe('one kind or another', () => {
  it('Prosperous Thief: a Ninja or a Rogue that connects, once for them all, and nothing else', () => {
    const thief = card('Prosperous Thief'), rogue = card('Triton Shorethief'), bear = card('Grizzly Bears');
    const s = table({ aiBattlefield: [thief, rogue, bear] });
    expect([stacked(connect(s, [thief, rogue, bear])), stacked(connect(s, [rogue])), stacked(connect(s, [bear]))]).toEqual([['Prosperous Thief'], ['Prosperous Thief'], []]);
    expect(settle(connect(s, [rogue])).aiBattlefield.at(-1).typeLine).toMatch(/Treasure/);
  });
  it('Firespitter Whelp: a noncreature spell or a Dragon', () => {
    const s = table({ aiBattlefield: [card('Firespitter Whelp')] });
    expect(['Divination', 'Grizzly Bears'].map(n => stacked(cast(s, card(n))))).toEqual([['Firespitter Whelp'], []]);
    expect(stacked(cast(s, card('Grizzly Bears', 'ai', { typeLine: 'Creature — Dragon' })))).toEqual(['Firespitter Whelp']);
  });
  it('Canoptek Spyder and Era of Innovation: the types as they are joined', () => {
    const kind = (typeLine, over = {}) => card('Grizzly Bears', 'ai', { typeLine, ...over });
    const spyder = c => enters(card('Canoptek Spyder'), c).length, era = c => enters(card('Era of Innovation'), c).length;
    expect([spyder(kind('Artifact — Vehicle')), spyder(kind('Artifact Creature — Golem')), spyder(kind('Artifact')), spyder(kind('Creature — Bear')), spyder(kind('Artifact — Vehicle', { isToken: true }))]).toEqual([1, 1, 0, 0, 0]);
    expect([era(kind('Artifact')), era(kind('Creature — Human Artificer')), era(kind('Creature — Bear'))]).toEqual([1, 1, 0]);
  });
  it('Lucky Clover copies an Adventure, instant or sorcery, and no other spell', () => {
    const s = table({ aiBattlefield: [card('Lucky Clover')] }), as = typeLine => card('Divination', 'ai', { typeLine });
    expect([as('Sorcery — Adventure'), as('Instant — Adventure'), as('Sorcery')].map(c => stacked(cast(s, c)).length)).toEqual([1, 1, 0]);
  });
});

describe('nontoken, and a kind that attacks', () => {
  it('Impostor Syndrome copies a nontoken creature that connects', () => {
    const real = card('Grizzly Bears'), made = token('Grizzly Bears'), s = table({ aiBattlefield: [card('Impostor Syndrome'), real, made] });
    expect([stacked(connect(s, [real])), stacked(connect(s, [made]))]).toEqual([['Impostor Syndrome'], []]);
    expect(settle(connect(s, [real])).aiBattlefield.filter(c => c.isToken && c.name === 'Grizzly Bears')).toHaveLength(2);
  });
  it('Mavren Fein: one token however many nontoken Vampires attack, none for other creatures', () => {
    const mavren = card('Mavren Fein, Dusk Apostle'), artist = card('Blood Artist'), bear = card('Grizzly Bears'), made = token('Blood Artist'), s = table({ aiBattlefield: [mavren, artist, bear, made] });
    expect([[mavren, artist, bear], [artist], [bear], [made]].map(who => settle(declare(s, who)).aiBattlefield.length - s.aiBattlefield.length)).toEqual([1, 1, 0, 0]);
  });
});

describe('two abilities of one card on one event', () => {
  it('Rafiq of the Many: exalted and double strike, only for a lone attacker (CR 702.83a)', () => {
    const rafiq = card('Rafiq of the Many'), bear = card('Grizzly Bears'), s = table({ aiBattlefield: [rafiq, bear] });
    expect(stacked(declare(s, [bear]))).toEqual(['Rafiq of the Many', 'Rafiq of the Many']);
    const hit = settle(declare(s, [bear])).aiBattlefield.find(c => c.instanceId === bear.instanceId);
    expect([hit.tempPower ?? hit.powerMod ?? null, JSON.stringify(hit)]).toEqual([expect.anything(), expect.stringMatching(/double strike/i)]);
    expect(stacked(declare(s, [bear, rafiq]))).toEqual([]);
  });
});

describe('a trigger printed inside another ability is not the card\'s own', () => {
  it('Frodo, Sauron\'s Bane connects as a Citizen and nothing triggers', () => {
    const frodo = card("Frodo, Sauron's Bane");
    expect(stacked(connect(table({ aiBattlefield: [frodo] }), [frodo]))).toEqual([]);
  });
  it('Torens trains only beside a creature of greater power (CR 702.149a)', () => {
    const torens = card('Torens, Fist of the Angels'), giant = card('Hill Giant'), s = table({ aiBattlefield: [torens, giant] });
    const grown = who => settle(declare(s, who)).aiBattlefield[0].counters['+1/+1'] || 0;
    expect([grown([torens]), grown([torens, giant])]).toEqual([0, 1]);
  });
  it('The Unbeatable Squirrel Girl: her ability word is a question', () => {
    const girl = card('The Unbeatable Squirrel Girl');
    const done = settle(move(table({ aiHand: [girl] }), girl.instanceId, 'battlefield'));
    expect(done.aiBattlefield.filter(c => c.isToken).map(c => c.typeLine)).toEqual([expect.stringMatching(/Squirrel/)]);
  });
});
