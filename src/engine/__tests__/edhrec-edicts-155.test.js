// EDHREC cluster 155 — edicts and survivor wipes: "Target player sacrifices a
// creature" (Liliana of the Veil's −2, Diabolic Edict); the edict of the
// greatest (Soul Shatter, Flare of Malice, Crackling Doom after its damage,
// Professor Onyx's −3); and the survivor wipes of engine/survivorWipe.js
// (Cataclysm, Cataclysmic Gearhulk, Liliana, Dreadhorde General's −9, Single
// Combat and its cast lock, Divine Reckoning, Slaughter the Strong, Tragic
// Arrogance, The Eternal Wanderer's −4, Duneblast, Mount Doom). Every oracle
// string is real Scryfall text (fixtures/edhrec-edicts-155.json).
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-edicts-155.json';
import { fourSeatState, human } from './deckd.fixture';
import { compileAbilities, compiledSpellEffects, compiledSpellTargetSpec, triggerTargetSpec, sacrificePool, survivorWipeShape, parseCostAtoms } from '../abilities';
import { resolveScriptedItem, completeTwoSeatKeepSacrifice } from '../resolution';
import { resumeRequest } from '../requests';
import { castForbiddenBySource, expireCastLocks } from '../statics';

const ctx = { forceStackTriggers: true, tokensData: [] };
let seq = 0;
const card = (name, side, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${side}_${name.replace(/\W+/g, '_')}_${++seq}`,
  owner: side, enteredAt: seq, counters: {}, tapped: false, summoningSickness: false, ...extra });
const names = cards => (cards || []).map(c => c.name).sort();
const spellItem = (spell, side, extra = {}) => ({ instanceId: `stack_${spell.instanceId}`, card: spell, controller: side, ...extra });
const abilityItem = (source, ability, side, extra = {}) => ({ instanceId: `stack_${++seq}`, controller: side, isAbility: true,
  card: { name: `${source.name} Ability`, isAbility: true, originalCard: source, ability, instanceId: `${source.instanceId}_ab` }, ...extra });
// A walk of one human audience hands back the two-seat request, which the
// table parks as it pops the stack.
const resolve = (state, item) => {
  const r = resolveScriptedItem({ ...state, stack: [item] }, item, ctx);
  expect(r.handled).toBe(true);
  return r.requests ? { ...state, stack: [], pendingKeepSacrifice: r.requests[0] } : r.state;
};
const loyalty = (source, re) => compileAbilities(source).find(a => a.kind === 'loyalty' && re.test(a.raw || a.effectText || ''));
const answer = (s, ids) => {
  const req = s.pendingResolutionChoice || s.pendingKeepSacrifice;
  return req.resumeKey ? resumeRequest(s, req, ids, ctx).state : completeTwoSeatKeepSacrifice(s, req, ids, ctx);
};

describe('the targeted edict', () => {
  it('Liliana of the Veil\'s −2 aims at a player, who sacrifices a creature', () => {
    const lili = card('Liliana of the Veil', 'ai2');
    const minus = loyalty(lili, /^−2/);
    expect(triggerTargetSpec(minus, lili)).toMatchObject({ zone: 'players', edict: true });
    const s = fourSeatState({ ai2Battlefield: [lili], ai3Battlefield: [card('Grizzly Bears', 'ai3'), card('Colossal Dreadmaw', 'ai3')] });
    const done = resolve(s, abilityItem(lili, minus, 'ai2', { targetCardId: 'ai3' }));
    expect(names(done.ai3Battlefield)).toEqual(['Colossal Dreadmaw']);
    expect(names(done.ai3Graveyard)).toEqual(['Grizzly Bears']);
  });
  it('a human target chooses; Diabolic Edict aims the same way', () => {
    const edict = card('Diabolic Edict', 'ai2');
    expect(compiledSpellTargetSpec(edict)).toMatchObject({ zone: 'players' });
    const bears = card('Grizzly Bears', 'player'), maw = card('Colossal Dreadmaw', 'player');
    const s = human(fourSeatState({ playerBattlefield: [bears, maw] }), 'player');
    const asked = resolve(s, spellItem(edict, 'ai2', { targetCardId: 'player' }));
    expect(asked.pendingKeepSacrifice).toMatchObject({ type: 'keepSacrifice', sacrifice: 1 });
    const done = answer(asked, [maw.instanceId]);
    expect(names(done.playerBattlefield)).toEqual(['Grizzly Bears']);
    expect(names(done.ai2Graveyard)).toEqual(['Diabolic Edict']);
  });
});

describe('the edict of the greatest', () => {
  it('Soul Shatter: each opponent\'s creature or planeswalker with the greatest mana value', () => {
    const s = fourSeatState({ aiBattlefield: [card('Grizzly Bears', 'ai'), card('Colossal Dreadmaw', 'ai')],
      ai3Battlefield: [card('Jace Beleren', 'ai3'), card('Grizzly Bears', 'ai3')] });
    const done = resolve(s, spellItem(card('Soul Shatter', 'ai2'), 'ai2'));
    expect(names(done.aiBattlefield)).toEqual(['Grizzly Bears']);
    expect(names(done.ai3Battlefield)).toEqual(['Grizzly Bears']);
    expect(names(done.ai3Graveyard)).toEqual(['Jace Beleren']);
  });
  it('the pool is the tie for greatest: a human chooses between two, never the smaller', () => {
    const a = card('Shivan Dragon', 'player'), b = card('Serra Angel', 'player'), small = card('Llanowar Elves', 'player');
    const s = human(fourSeatState({ playerBattlefield: [a, b, small] }), 'player');
    // Shivan Dragon and Serra Angel: both mana value 6 and 5 — the greatest alone is offered.
    expect(sacrificePool(s.playerBattlefield, 'creature', { greatest: 'manaValue', state: s }).map(c => c.name)).toEqual(['Shivan Dragon']);
    const tied = human(fourSeatState({ playerBattlefield: [card('Colossal Dreadmaw', 'player'), a, small] }), 'player');
    expect(names(sacrificePool(tied.playerBattlefield, 'creature', { greatest: 'manaValue', state: tied }))).toEqual(['Colossal Dreadmaw', 'Shivan Dragon']);
    const asked = resolve(tied, spellItem(card('Flare of Malice', 'ai2'), 'ai2'));
    expect(asked.pendingKeepSacrifice).toMatchObject({ greatest: 'manaValue' });
    const shivan = tied.playerBattlefield.find(c => c.name === 'Shivan Dragon');
    const done = answer(asked, [shivan.instanceId]);
    expect(names(done.playerBattlefield)).toEqual(['Colossal Dreadmaw', 'Llanowar Elves']);
  });
  it('Crackling Doom: 2 damage to each opponent, then the greatest power', () => {
    const s = fourSeatState({ aiBattlefield: [card('Grizzly Bears', 'ai'), card('Serra Angel', 'ai')], ai3Battlefield: [card('Llanowar Elves', 'ai3')] });
    const done = resolve(s, spellItem(card('Crackling Doom', 'ai2'), 'ai2'));
    expect([done.playerLife, done.aiLife, done.ai2Life, done.ai3Life]).toEqual([38, 38, 40, 38]);
    expect(names(done.aiBattlefield)).toEqual(['Grizzly Bears']);
    expect(done.ai3Battlefield).toEqual([]);
    expect(names(done.ai2Graveyard)).toEqual(['Crackling Doom']);
  });
  it('Professor Onyx\'s −3 sacrifices the greatest power', () => {
    const onyx = card('Professor Onyx', 'ai2');
    const s = fourSeatState({ ai2Battlefield: [onyx], aiBattlefield: [card('Grizzly Bears', 'ai'), card('Colossal Dreadmaw', 'ai')] });
    const done = resolve(s, abilityItem(onyx, loyalty(onyx, /^−3/), 'ai2'));
    expect(names(done.aiBattlefield)).toEqual(['Grizzly Bears']);
  });
});

describe('the survivor wipes', () => {
  const board = () => fourSeatState({
    aiBattlefield: [card('Sol Ring', 'ai'), card('Mox Amber', 'ai'), card('Grizzly Bears', 'ai'), card('Colossal Dreadmaw', 'ai'), card('Rhystic Study', 'ai'), card('Forest', 'ai'), card('Forest', 'ai')],
    ai3Battlefield: [card('Llanowar Elves', 'ai3'), card('Jace Beleren', 'ai3'), card('Forest', 'ai3')] });
  it('Cataclysm: each player keeps one artifact, creature, enchantment and land', () => {
    const done = resolve(board(), spellItem(card('Cataclysm', 'ai2'), 'ai2'));
    expect(names(done.aiBattlefield)).toEqual(['Colossal Dreadmaw', 'Forest', 'Rhystic Study', 'Sol Ring'].sort());
    expect(names(done.ai3Battlefield)).toEqual(['Forest', 'Llanowar Elves']);
    expect(names(done.ai2Graveyard)).toEqual(['Cataclysm']);
  });
  it('Cataclysmic Gearhulk: lands are not touched', () => {
    const gearhulk = card('Cataclysmic Gearhulk', 'ai2');
    const trig = compileAbilities(gearhulk).find(a => a.kind === 'triggered');
    expect(survivorWipeShape(trig)).toBeTruthy();
    const item = { instanceId: 'st_g', controller: 'ai2', isTrigger: true, card: { name: 'Cataclysmic Gearhulk', isTrigger: true, ability: trig, originalCard: gearhulk } };
    const done = resolve({ ...board(), ai2Battlefield: [gearhulk] }, item);
    expect(names(done.aiBattlefield)).toEqual(['Colossal Dreadmaw', 'Forest', 'Forest', 'Rhystic Study', 'Sol Ring'].sort());
    expect(names(done.ai3Battlefield)).toEqual(['Forest', 'Jace Beleren', 'Llanowar Elves']);
    // Its controller keeps the Gearhulk (its creature).
    expect(names(done.ai2Battlefield)).toEqual(['Cataclysmic Gearhulk']);
  });
  it('Liliana, Dreadhorde General\'s −9: each opponent keeps one of each permanent type; her controller keeps everything', () => {
    const lili = card('Liliana, Dreadhorde General', 'ai2');
    const s = { ...board(), ai2Battlefield: [lili, card('Grizzly Bears', 'ai2'), card('Serra Angel', 'ai2')] };
    const done = resolve(s, abilityItem(lili, loyalty(lili, /^−9/), 'ai2'));
    expect(names(done.ai2Battlefield)).toEqual(['Grizzly Bears', 'Liliana, Dreadhorde General', 'Serra Angel']);
    expect(names(done.aiBattlefield)).toEqual(['Colossal Dreadmaw', 'Forest', 'Rhystic Study', 'Sol Ring'].sort());
    expect(names(done.ai3Battlefield)).toEqual(['Forest', 'Jace Beleren', 'Llanowar Elves']);
  });
  it('Single Combat: one creature or planeswalker each, and no creature or planeswalker spells until the end of the caster\'s next turn', () => {
    const done = resolve(board(), spellItem(card('Single Combat', 'ai2'), 'ai2'));
    expect(names(done.aiBattlefield)).toEqual(['Colossal Dreadmaw', 'Forest', 'Forest', 'Mox Amber', 'Rhystic Study', 'Sol Ring'].sort());
    expect(names(done.ai3Battlefield)).toEqual(['Forest', 'Jace Beleren']);
    expect(done.castLocksUntil).toEqual([{ seat: 'ai2', types: ['creature', 'planeswalker'], since: expect.any(Number), source: 'Single Combat' }]);
    expect(castForbiddenBySource(done, 'player', card('Grizzly Bears', 'player'))).toMatchObject({ why: 'lock' });
    expect(castForbiddenBySource(done, 'ai2', card('Jace Beleren', 'ai2'))).toMatchObject({ why: 'lock' });
    expect(castForbiddenBySource(done, 'player', card('Diabolic Edict', 'player'))).toBeNull();
    const since = done.castLocksUntil[0].since;
    expect(expireCastLocks(done.castLocksUntil, 'ai2', since)).toHaveLength(1);
    expect(expireCastLocks(done.castLocksUntil, 'player', since + 1)).toHaveLength(1);
    expect(expireCastLocks(done.castLocksUntil, 'ai2', since + 4)).toHaveLength(0);
  });
  it('Divine Reckoning destroys the rest — indestructible survives', () => {
    const bears = card('Grizzly Bears', 'player');
    const s = human(fourSeatState({ playerBattlefield: [bears, card('Darksteel Colossus', 'player'), card('Colossal Dreadmaw', 'player')] }), 'player');
    const asked = resolve(s, spellItem(card('Divine Reckoning', 'ai2'), 'ai2'));
    expect(asked.pendingResolutionChoice).toMatchObject({ resumeKey: 'survivorWipe', min: 1, max: 1 });
    const done = answer(asked, [bears.instanceId]);
    expect(names(done.playerBattlefield)).toEqual(['Darksteel Colossus', 'Grizzly Bears']);
    expect(names(done.playerGraveyard)).toEqual(['Colossal Dreadmaw']);
  });
  it('Slaughter the Strong: creatures of total power 4 or less', () => {
    const s = fourSeatState({ aiBattlefield: [card('Grizzly Bears', 'ai'), card('Llanowar Elves', 'ai'), card('Colossal Dreadmaw', 'ai'), card('Memnite', 'ai')] });
    const done = resolve(s, spellItem(card('Slaughter the Strong', 'ai2'), 'ai2'));
    const power = done.aiBattlefield.reduce((n, c) => n + Number(c.power), 0);
    expect(power).toBeLessThanOrEqual(4);
    expect(names(done.aiBattlefield)).not.toContain('Colossal Dreadmaw');
  });
  it('Tragic Arrogance and The Eternal Wanderer: the controller chooses — the least for opponents, the best for itself', () => {
    const s = fourSeatState({ ai2Battlefield: [card('Grizzly Bears', 'ai2'), card('Serra Angel', 'ai2')],
      aiBattlefield: [card('Grizzly Bears', 'ai'), card('Colossal Dreadmaw', 'ai'), card('Sol Ring', 'ai'), card('Mox Amber', 'ai')] });
    const tragic = resolve(s, spellItem(card('Tragic Arrogance', 'ai2'), 'ai2'));
    expect(names(tragic.aiBattlefield).filter(n => ['Grizzly Bears', 'Colossal Dreadmaw'].includes(n))).toEqual(['Grizzly Bears']);
    expect(tragic.aiBattlefield.filter(c => /Artifact/.test(c.typeLine))).toHaveLength(1);
    expect(names(tragic.ai2Battlefield)).toEqual(['Serra Angel']);
    const wanderer = card('The Eternal Wanderer', 'ai2');
    const done = resolve({ ...s, ai2Battlefield: [wanderer, ...s.ai2Battlefield] }, abilityItem(wanderer, loyalty(wanderer, /^−4/), 'ai2'));
    expect(names(done.aiBattlefield)).toEqual(['Grizzly Bears', 'Mox Amber', 'Sol Ring']);
    expect(names(done.ai2Battlefield)).toEqual(['Serra Angel', 'The Eternal Wanderer']);
  });
  it('Duneblast and Mount Doom: up to N creatures among every board survive — the controller\'s best', () => {
    const s = fourSeatState({ ai2Battlefield: [card('Grizzly Bears', 'ai2'), card('Serra Angel', 'ai2'), card('Shivan Dragon', 'ai2')],
      aiBattlefield: [card('Colossal Dreadmaw', 'ai')] });
    const dune = resolve(s, spellItem(card('Duneblast', 'ai2'), 'ai2'));
    expect(names(dune.ai2Battlefield)).toEqual(['Shivan Dragon']);
    expect(dune.aiBattlefield).toEqual([]);
    const doom = card('Mount Doom', 'ai2');
    const ability = compileAbilities(doom).find(a => a.effects?.[0]?.kind === 'survivorWipe');
    expect(parseCostAtoms('{5}{B}{R}, {T}, Sacrifice Mount Doom and a legendary artifact', doom).filter(c => c.kind === 'sacrifice'))
      .toEqual([{ kind: 'sacrifice', self: true, count: 1, filter: null }, { kind: 'sacrifice', self: false, count: 1, filter: 'legendary artifact', notSource: true }]);
    const done = resolve({ ...s, ai2Battlefield: [doom, ...s.ai2Battlefield] }, abilityItem(doom, ability, 'ai2'));
    expect(names(done.ai2Battlefield)).toEqual(['Mount Doom', 'Serra Angel', 'Shivan Dragon']);
  });
  it('a human answers each slot in turn; an answer the printing cannot take is asked again', () => {
    const s = human(fourSeatState({ playerBattlefield: [card('Sol Ring', 'player'), card('Grizzly Bears', 'player'), card('Colossal Dreadmaw', 'player'),
      card('Forest', 'player'), card('Forest', 'player')], aiBattlefield: [card('Llanowar Elves', 'ai')] }), 'player');
    let st = resolve(s, spellItem(card('Cataclysm', 'ai2'), 'ai2'));
    let q = st.pendingResolutionChoice;
    expect(q).toMatchObject({ resumeKey: 'survivorWipe', who: 'player', min: 1, max: 1 });
    expect(names(q.cards)).toEqual(['Sol Ring']);
    st = answer(st, [q.cards[0].instanceId]);
    q = st.pendingResolutionChoice;
    expect(names(q.cards)).toEqual(['Colossal Dreadmaw', 'Grizzly Bears']);
    // Nothing chosen where one is required: asked again.
    expect(answer(st, []).pendingResolutionChoice).toMatchObject({ payload: { index: q.payload.index } });
    st = answer(st, [q.cards.find(c => c.name === 'Grizzly Bears').instanceId]);
    // No enchantment: the next question is the land.
    q = st.pendingResolutionChoice;
    expect(names(q.cards)).toEqual(['Forest', 'Forest']);
    st = answer(st, [q.cards[0].instanceId]);
    expect(st.pendingResolutionChoice).toBeFalsy();
    expect(names(st.playerBattlefield)).toEqual(['Forest', 'Grizzly Bears', 'Sol Ring']);
    expect(names(st.aiBattlefield)).toEqual(['Llanowar Elves']);
    expect(names(st.ai2Graveyard)).toEqual(['Cataclysm']);
  });
  it('the compiled spells escape for the rung', () => {
    for (const name of ['Cataclysm', 'Single Combat', 'Divine Reckoning', 'Slaughter the Strong', 'Tragic Arrogance', 'Duneblast'])
      expect(survivorWipeShape(compiledSpellEffects(card(name, 'ai2'))[0])).toBeTruthy();
  });
});
