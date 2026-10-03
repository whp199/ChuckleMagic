import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-counterspells-311.json';
import { fourSeatState, SEATS } from './deckd.fixture';
import { compileAbilities } from '../abilities';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';
import { resolveScriptedItem } from '../resolution';
import { applyMutations } from '../mutations';
import { matchesCounterFilter } from '../counterTargets';
import { castForbiddenBySource } from '../statics';

let seq = 0;
const card = (name, owner, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${owner}_cs_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, ...extra });
const act = (s, who, action) => fromView(applyAiAction(viewFor(s, who), swapAction(action, who, 'ai')).state, who);
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionChoice && !n.pendingResolutionCast && !n.pendingZoneTarget; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const pool = over => ({ W: 0, U: 0, B: 0, R: 0, G: 0, C: 0, ...over });
const board = (who, over = {}) => ({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }),
  ...Object.fromEntries(SEATS.map(s => [s + 'Library', Array.from({ length: 6 }, () => card('Island', s))])), ...over });
const ENGINE = SEATS.filter(s => s !== 'player');
const foeOf = who => SEATS.find(s => s !== who);
// The foe casts `spell`; `who` answers with `counter` (and its action extras).
const answer = (who, spell, counter, { foeMana = pool({ U: 1, C: 2 }), mana = pool({ U: 3, W: 1, C: 2 }), extra = {}, over = {} } = {}) => {
  const foe = foeOf(who);
  const s = board(foe, { [foe + 'Hand']: [spell], [foe + 'ManaPool']: foeMana, [who + 'Hand']: [counter], [who + 'ManaPool']: mana, ...over });
  const cast = act(s, foe, { type: 'CAST_SPELL', cardId: spell.instanceId, ...(spell.name === 'Fireball' ? { xValue: 1, targetCardIds: [who] } : {}) });
  const item = cast.stack.find(i => i.card.instanceId === spell.instanceId);
  return { foe, done: drain(act({ ...cast, priorityPlayer: who }, who, { type: 'CAST_SPELL', cardId: counter.instanceId, targetCardId: item.instanceId, ...extra })) };
};

describe('the reads (EDHREC cluster 311)', () => {
  it('reads the riders, the taxes and the filters', () => {
    const first = name => compileAbilities(card(name, 'ai')).find(a => ['spell', 'triggered', 'activated'].includes(a.kind) && a.effects?.some(e => /counter/i.test(e.kind))).effects[0];
    expect(first('Memory Lapse')).toMatchObject({ kind: 'counterSpell', libraryTopInstead: true });
    expect(first('Remand')).toMatchObject({ kind: 'counterSpell', handInstead: true });
    expect(first('Render Silent')).toMatchObject({ kind: 'counterSpell', castLockThisTurn: true });
    expect(first('Reject Imperfection')).toMatchObject({ kind: 'counterSpell', proliferateIfMvAtMost: 3 });
    expect(first('Dazzling Denial')).toMatchObject({ kind: 'counterUnlessPay', manaCost: '{2}', altTax: { subtype: 'Bird', manaCost: '{4}' } });
    expect(first('Spell Stutter')).toMatchObject({ kind: 'counterUnlessPay', manaCost: '{2}', perSubtype: 'Faerie' });
    expect(first('Spellstutter Sprite')).toMatchObject({ kind: 'counterSpell', filter: { mvMaxSubtype: 'Faerie' } });
    expect(first('Frontline Medic')).toMatchObject({ kind: 'counterUnlessPay', filter: { hasX: true }, manaCost: '{3}' });
    expect(first("Tale's End")).toMatchObject({ kind: 'counterSpell', filter: { allowAbilities: true, legendary: true } });
    expect(first('Spider-Sense')).toMatchObject({ kind: 'counterSpell', filter: { include: ['instant', 'sorcery'], allowTriggered: true } });
    expect(first('Mana Sculpt')).toMatchObject({ kind: 'counterSpell', manaAtNextMain: true, manaIfSubtype: 'Wizard' });
  });

  it('matches the new filters', () => {
    const spell = name => ({ card: card(name, 'ai'), controller: 'ai' });
    const trigger = { card: { name: 'Trigger', typeLine: 'Triggered Ability', isTrigger: true }, isTrigger: true, controller: 'ai' };
    const activated = { card: { name: 'Ability', typeLine: 'Activated Ability', isAbility: true }, isAbility: true, controller: 'ai' };
    const sense = { include: ['instant', 'sorcery'], allowTriggered: true }, tales = { any: true, allowAbilities: true, legendary: true };
    expect([matchesCounterFilter(trigger, sense), matchesCounterFilter(activated, sense), matchesCounterFilter(spell('Divination'), sense), matchesCounterFilter(spell('Grizzly Bears'), sense)]).toEqual([true, false, true, false]);
    expect([matchesCounterFilter(activated, tales), matchesCounterFilter(spell('Thalia, Guardian of Thraben'), tales), matchesCounterFilter(spell('Grizzly Bears'), tales)]).toEqual([true, true, false]);
    expect([matchesCounterFilter(spell('Fireball'), { any: true, hasX: true }), matchesCounterFilter(spell('Divination'), { any: true, hasX: true })]).toEqual([true, false]);
  });
});

describe('counterspells (EDHREC cluster 311)', () => {
  it.each(ENGINE)("%s: Memory Lapse tops the library; Remand hands it back and draws; Render Silent locks its caster's spells", who => {
    const lapse = answer(who, card('Divination', foeOf(who)), card('Memory Lapse', who));
    expect(lapse.done[lapse.foe + 'Library'][0].name).toBe('Divination');
    const remand = answer(who, card('Divination', foeOf(who)), card('Remand', who));
    expect(remand.done[remand.foe + 'Hand'].map(c => c.name)).toContain('Divination');
    expect(remand.done[who + 'Hand']).toHaveLength(1);
    const silent = answer(who, card('Divination', foeOf(who)), card('Render Silent', who));
    expect(silent.done[silent.foe + 'Graveyard'].map(c => c.name)).toContain('Divination');
    expect(castForbiddenBySource(silent.done, silent.foe, card('Grizzly Bears', silent.foe))).toMatchObject({ why: 'lock' });
    expect(castForbiddenBySource(silent.done, who, card('Grizzly Bears', who))).toBeNull();
  });

  it.each(ENGINE)("%s: Reject Imperfection proliferates for a spell of mana value 3 or less only", who => {
    const run = spell => answer(who, spell, card('Reject Imperfection', who), { foeMana: pool({ U: 1, R: 6, C: 6 }),
      over: { [who + 'Battlefield']: [card('Grizzly Bears', who, { counters: { '+1/+1': 1 } })] } });
    const cheap = run(card('Divination', foeOf(who)));
    expect(cheap.done[who + 'Battlefield'][0].counters['+1/+1']).toBe(2);
    const big = run(card('Shivan Dragon', foeOf(who)));
    expect(big.done[who + 'Battlefield'][0].counters['+1/+1']).toBe(1);
  });

  it.each(ENGINE)("%s: Dazzling Denial taxes {4} with a Bird; Spell Stutter adds {1} for each Faerie", who => {
    const foe = foeOf(who);
    // The foe holds exactly three spare mana: {2} is paid, {4} is not.
    const denial = birds => answer(who, card('Divination', foe), card('Dazzling Denial', who), { foeMana: pool({ U: 1, C: 5 }),
      over: birds ? { [who + 'Battlefield']: [card('Birds of Paradise', who)] } : {} });
    // Divination resolved draws its caster two cards; countered, none.
    expect(denial(false).done[foe + 'Hand']).toHaveLength(2);
    expect(denial(true).done[foe + 'Hand']).toHaveLength(0);
    const stutter = faeries => answer(who, card('Divination', foe), card('Spell Stutter', who), { foeMana: pool({ U: 1, C: 4 }),
      over: { [who + 'Battlefield']: Array.from({ length: faeries }, () => card('Spellstutter Sprite', who)) } });
    expect(stutter(0).done[foe + 'Hand']).toHaveLength(2);
    expect(stutter(1).done[foe + 'Hand']).toHaveLength(0);
  });

  it.each(ENGINE)("%s: Spellstutter Sprite's entry counters a spell no bigger than its Faeries", who => {
    const foe = foeOf(who), sprite = card('Spellstutter Sprite', who);
    const s = board(foe, { [foe + 'Hand']: [card('Lightning Bolt', foe)], [foe + 'ManaPool']: pool({ R: 1 }) });
    const cast = act(s, foe, { type: 'CAST_SPELL', cardId: s[foe + 'Hand'][0].instanceId, targetCardId: who });
    const bolt = cast.stack.at(-1);
    const entered = applyMutations({ ...cast, [who + 'Hand']: [sprite], priorityPlayer: who },
      [{ type: 'MOVE_CARD', cardId: sprite.instanceId, to: 'battlefield', controller: who }], who, { forceStackTriggers: true });
    const trigger = entered.stack.at(-1);
    const done = drain({ ...entered, stack: entered.stack.map(i => i === trigger ? { ...i, targetCardId: bolt.instanceId, zoneTargetAnnounced: true, awaitingZoneTarget: false } : i) });
    expect(done.stack.some(i => i.instanceId === bolt.instanceId)).toBe(false);
    expect(done[foe + 'Graveyard'].map(c => c.name)).toContain('Lightning Bolt');
    expect(done[who + 'Life']).toBe(s[who + 'Life']);
  });

  it.each(ENGINE)("%s: Malevolent Hermit's sacrifice taxes a noncreature spell {3}", who => {
    const foe = foeOf(who), hermit = card('Malevolent Hermit // Benevolent Geist', who), divination = card('Divination', foe);
    const s = board(foe, { [foe + 'Hand']: [divination], [foe + 'ManaPool']: pool({ U: 1, C: 2 }), [who + 'Battlefield']: [hermit], [who + 'ManaPool']: pool({ U: 1 }) });
    const cast = act(s, foe, { type: 'CAST_SPELL', cardId: divination.instanceId });
    const item = cast.stack.find(i => i.card.instanceId === divination.instanceId);
    const ability = compileAbilities(hermit).find(a => a.kind === 'activated');
    const done = drain(act({ ...cast, priorityPlayer: who }, who, { type: 'ACTIVATE_ABILITY', cardId: hermit.instanceId, abilityId: ability.id, targetCardId: item.instanceId }));
    expect(done[who + 'Graveyard'].map(c => c.name)).toContain('Malevolent Hermit // Benevolent Geist');
    expect(done[foe + 'Graveyard'].map(c => c.name)).toContain('Divination');
  });

  it.each(ENGINE)("%s: Mana Sculpt's delayed mana waits for a Wizard", who => {
    const withWizard = answer(who, card('Divination', foeOf(who)), card('Mana Sculpt', who), { over: { [who + 'Battlefield']: [card('Vodalian Hexcatcher', who)] } });
    expect(withWizard.done.delayedMana).toMatchObject([{ controller: who, amount: 3 }]);
    const without = answer(who, card('Divination', foeOf(who)), card('Mana Sculpt', who));
    expect(without.done.delayedMana || []).toEqual([]);
  });
});
