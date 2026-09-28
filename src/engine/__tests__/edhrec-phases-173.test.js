// EDHREC cluster 173 — entry and step triggers: a damage target narrowed by
// its controller (Annie Joins Up, Skysovereign), noncreature cards returned
// from the graveyard (Titania's land, Forge Anew's Equipment, Starfield of
// Nyx's enchantment), two counter sweeps in one sentence (Brokers
// Ascendancy), "that player draws two additional cards" (Font of Mythos) and
// Sunspine Lynx's nonbasic-land damage. Every oracle string is real Scryfall
// text (fixtures/edhrec-phases-173.json).
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-phases-173.json';
import { fourSeatState } from './deckd.fixture';
import { compileAbilities, toMutations, triggerTargetSpec } from '../abilities';
import { applyMutations } from '../mutations';
import { computeStatics } from '../statics';

let seq = 0;
const card = (name, side, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${side}_${name.replace(/\W+/g, '_')}_${++seq}`,
  owner: side, enteredAt: seq, counters: {}, tapped: false, summoningSickness: false, ...extra });
const ctx = { forceStackTriggers: true, tokensData: {} };
const trig = (c, re = /./) => compileAbilities(c).find(a => a.kind === 'triggered' && re.test(a.trigger || ''));
const run = (s, c, re, extra = {}) => applyMutations(s, toMutations(trig(c, re), { state: s, controller: c.owner, sourceCard: c, ...extra }), c.owner, ctx);

describe('entry triggers', () => {
  it('Annie Joins Up aims only at an opponent\'s creature or planeswalker', () => {
    const annie = card('Annie Joins Up', 'player');
    const spec = triggerTargetSpec(trig(annie, /enters/), annie);
    expect(spec).toMatchObject({ opponentOnly: true });
    const statics = computeStatics(fourSeatState());
    expect(spec.legal(card('Grizzly Bears', 'ai'), statics)).toBe(true);
    expect(spec.legal(card('Jace Beleren', 'ai'), statics)).toBe(true);
    expect(spec.legal(card('Rhystic Study', 'ai'), statics)).toBe(false);
    const bears = card('Grizzly Bears', 'ai');
    const s = run(fourSeatState({ playerBattlefield: [annie], aiBattlefield: [bears] }), annie, /enters/, { targetId: bears.instanceId });
    expect(s.aiGraveyard.map(c => c.name)).toContain('Grizzly Bears');
  });
  it('Titania, Forge Anew and Starfield of Nyx aim at their card type in their controller\'s graveyard', () => {
    const statics = computeStatics(fourSeatState());
    const titania = trig(card('Titania, Protector of Argoth', 'player'), /enters/);
    expect(titania.effects).toEqual([expect.objectContaining({ kind: 'graveyardReturn', filter: 'land' })]);
    const spec = triggerTargetSpec(titania, card('Titania, Protector of Argoth', 'player'));
    expect(spec).toMatchObject({ zone: 'graveyard', ownSideOnly: true });
    expect(spec.legal(card('Forest', 'player'), statics)).toBe(true);
    expect(spec.legal(card('Grizzly Bears', 'player'), statics)).toBe(false);
    expect(trig(card('Forge Anew', 'player'), /enters/).effects[0]).toMatchObject({ kind: 'graveyardReturn', filter: 'equipment' });
    expect(trig(card('Starfield of Nyx', 'player'), /upkeep/).effects[0]).toMatchObject({ kind: 'graveyardReturn', filter: 'enchantment', optional: true });
  });
  it('Sunspine Lynx: one damage per nonbasic land each player controls', () => {
    const lynx = card('Sunspine Lynx', 'player');
    const s = fourSeatState({ playerBattlefield: [lynx, card('Command Tower', 'player'), card('Forest', 'player')], aiBattlefield: [card('Command Tower', 'ai'), card('Command Tower', 'ai')] });
    const done = run(s, lynx, /enters/);
    expect([done.playerLife, done.aiLife, done.ai2Life]).toEqual([s.playerLife - 1, s.aiLife - 2, s.ai2Life]);
  });
});

describe('step triggers', () => {
  it('Brokers Ascendancy: a +1/+1 counter on each creature and a loyalty counter on each planeswalker', () => {
    const asc = card('Brokers Ascendancy', 'player'), bears = card('Grizzly Bears', 'player'), jace = card('Jace Beleren', 'player', { counters: { loyalty: 3 } });
    const done = run(fourSeatState({ playerBattlefield: [asc, bears, jace] }), asc, /end step/);
    expect(done.playerBattlefield.find(c => c.instanceId === bears.instanceId).counters['+1/+1']).toBe(1);
    expect(done.playerBattlefield.find(c => c.instanceId === jace.instanceId).counters.loyalty).toBe(4);
  });
  it('Font of Mythos: the drawing player draws two more', () => {
    const font = card('Font of Mythos', 'player');
    const muts = toMutations(trig(font), { state: fourSeatState(), controller: 'player', sourceCard: font, subjectController: 'ai' });
    expect(muts).toEqual([expect.objectContaining({ type: 'DRAW_CARDS', controller: 'ai', amount: 2 })]);
  });
});
