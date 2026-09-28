// EDHREC cluster 163 — spell and ability copies: "copy it" on a cast trigger
// (Echoes of Eternity), Thousand-Year Storm's count, Jin-Gitaxias' "artifact,
// instant, or sorcery spell" (a type list the trigger split kept whole) and
// its opponent-side counter, Weaver of Harmony's "from an enchantment
// source", and Twinning Staff's one more copy. Every oracle string is real
// Scryfall text (fixtures/edhrec-spell-copies-163.json).
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-spell-copies-163.json';
import { fourSeatState } from './deckd.fixture';
import { compileAbilities, triggerTargetSpec } from '../abilities';
import { matchTriggeredAbilities } from '../abilityTriggers';
import { emitEvent } from '../events';
import { resolveScriptedItem } from '../resolution';
import { hasReplacementEffect } from '../replacements';
import { targetedCopySpec } from '../targetedCopyShape';

let seq = 0;
const card = (name, side, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${side}_${name.replace(/\W+/g, '_')}_${++seq}`,
  owner: side, enteredAt: seq, counters: {}, tapped: false, summoningSickness: false, ...extra });
const ctx = { forceStackTriggers: true, tokensData: {} };
const trig = (c, re = /./) => compileAbilities(c).find(a => a.kind === 'triggered' && re.test(a.trigger));
const castOn = (name, side, spell, extra = {}) => matchTriggeredAbilities(card(name, side), 'cast',
  { controller: side, subjectController: extra.by || side, subject: spell, state: fourSeatState() }).length;
// A spell on the stack, then its cast event on the bus; the trigger it stacks resolves.
const castAndResolve = (state, spell, side, payload = {}) => {
  const item = { instanceId: `stack_${spell.instanceId}`, controller: side, card: spell, targetCardId: 'ai3' };
  const withSpell = { ...state, stack: [...(state.stack || []), item] };
  const fired = emitEvent(withSpell, { type: 'cast', controller: side, subject: spell, payload: { stackInstanceId: item.instanceId, ...payload } }, ctx).state;
  const top = fired.stack.at(-1);
  expect(top.card.isTrigger).toBe(true);
  const r = resolveScriptedItem(fired, top, ctx);
  expect(r.handled).toBe(true);
  return { state: r.state, item };
};
const copiesOf = (s, name) => (s.stack || []).filter(i => i.isCopy && i.card.name === name);

describe('the readers', () => {
  it('read the copies and the type-list trigger', () => {
    expect(trig(card('Echoes of Eternity', 'ai2'), /colorless/).effects).toEqual([expect.objectContaining({ kind: 'copySpell', subject: 'it', mayRetarget: true })]);
    expect(trig(card('Thousand-Year Storm', 'ai2')).effects).toEqual([expect.objectContaining({ kind: 'copySpell', times: 'instantSorceryBefore', mayRetarget: true })]);
    const jin = compileAbilities(card('Jin-Gitaxias, Progress Tyrant', 'ai2')).filter(a => a.kind === 'triggered');
    expect(jin.map(a => a.trigger)).toEqual(['Whenever you cast an artifact, instant, or sorcery spell', 'Whenever an opponent casts an artifact, instant, or sorcery spell']);
    expect(jin.map(a => a.effects.map(e => e.kind))).toEqual([['copySpell'], ['counterSubjectSpell']]);
    const staff = card('Twinning Staff', 'ai2');
    expect(hasReplacementEffect({ ...staff, rulesText: staff.rulesText.split('\n')[0] })).toBe(true);
  });
  it('Jin-Gitaxias fires on its controller\'s artifact, instant and sorcery spells, not a creature', () => {
    expect(castOn('Jin-Gitaxias, Progress Tyrant', 'ai2', card('Sol Ring', 'ai2'))).toBe(1);
    expect(castOn('Jin-Gitaxias, Progress Tyrant', 'ai2', card('Lightning Bolt', 'ai2'))).toBe(1);
    expect(castOn('Jin-Gitaxias, Progress Tyrant', 'ai2', card('Grizzly Bears', 'ai2'))).toBe(0);
    expect(castOn('Echoes of Eternity', 'ai2', card('Sol Ring', 'ai2'))).toBe(1);
    expect(castOn('Echoes of Eternity', 'ai2', card('Lightning Bolt', 'ai2'))).toBe(0);
  });
});

describe('the copies on the stack', () => {
  it('Echoes of Eternity copies a colorless spell', () => {
    const s = fourSeatState({ ai2Battlefield: [card('Echoes of Eternity', 'ai2')] });
    const { state } = castAndResolve(s, card('Sol Ring', 'ai2'), 'ai2');
    expect(copiesOf(state, 'Sol Ring')).toHaveLength(1);
  });
  it('Thousand-Year Storm: one copy per instant and sorcery cast before it this turn, none for the first', () => {
    const s = fourSeatState({ ai2Battlefield: [card('Thousand-Year Storm', 'ai2')] });
    expect(copiesOf(castAndResolve(s, card('Lightning Bolt', 'ai2'), 'ai2', { instantSorceryOrdinal: 3 }).state, 'Lightning Bolt')).toHaveLength(2);
    expect(copiesOf(castAndResolve(s, card('Lightning Bolt', 'ai2'), 'ai2', { instantSorceryOrdinal: 1 }).state, 'Lightning Bolt')).toHaveLength(0);
  });
  it('Twinning Staff adds one copy to each copy event', () => {
    const s = fourSeatState({ ai2Battlefield: [card('Thousand-Year Storm', 'ai2'), card('Twinning Staff', 'ai2')] });
    const done = castAndResolve(s, card('Lightning Bolt', 'ai2'), 'ai2', { instantSorceryOrdinal: 2 }).state;
    expect(copiesOf(done, 'Lightning Bolt')).toHaveLength(2);
    expect(done.logHistory.some(l => /Twinning Staff/.test(l))).toBe(true);
  });
  it('Jin-Gitaxias counters an opponent\'s sorcery', () => {
    const s = fourSeatState({ ai2Battlefield: [card('Jin-Gitaxias, Progress Tyrant', 'ai2')] });
    const divination = card('Divination', 'ai3');
    const { state, item } = castAndResolve(s, divination, 'ai3');
    const after = state.stack.find(i => i.instanceId === item.instanceId);
    expect(!after || after.countered).toBe(true);
  });
});

describe('Weaver of Harmony', () => {
  it('copies an ability you control from an enchantment source, not an artifact\'s', () => {
    const weaver = card('Weaver of Harmony', 'ai2');
    const ability = compileAbilities(weaver).find(a => a.kind === 'activated');
    const spec = targetedCopySpec(ability);
    const fromEnchantment = { instanceId: 's1', controller: 'ai2', isTrigger: true, card: { name: 'Sigil Trigger', isTrigger: true, typeLine: 'Triggered Ability', originalCard: card('Sigil of the Empty Throne', 'ai2') } };
    const fromArtifact = { instanceId: 's2', controller: 'ai2', isAbility: true, card: { name: 'Monolith Ability', isAbility: true, typeLine: 'Activated Ability', originalCard: card('Grim Monolith', 'ai2') } };
    expect(spec.legal(fromEnchantment)).toBe(true);
    expect(spec.legal(fromArtifact)).toBe(false);
    expect(spec.legal({ instanceId: 's3', controller: 'ai2', card: card('Lightning Bolt', 'ai2') })).toBe(false);
    expect(triggerTargetSpec(ability, weaver)?.zone).toBe('stack');
  });
});
