// EDHREC cluster 519 — Insidious Fungus: "{2}, Sacrifice this creature: Choose
// one — • Destroy target artifact. • Destroy target enchantment. • Draw a
// card. Then you may put a land card from your hand onto the battlefield
// tapped." Bow of Nylea: "{1}{G}, {T}: Choose one — • Put a +1/+1 counter on
// target creature. • Bow of Nylea deals 2 damage to target creature with
// flying. • You gain 3 life. • Put up to four target cards from your graveyard
// on the bottom of your library in any order." The mode is chosen as the
// ability resolves (the modal ability rung, 0.8.1); a mode a rung serves whole
// resolves through that rung. Real Scryfall text.
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-fungus-519.json';
import { fourSeatState, SEATS, human } from './deckd.fixture';
import { compileAbilities, modalAbilityClause, modalAbilityTargetSpecs, compiledSpellTargetSpec, triggerTargetSpec } from '../abilities';
import { payNonManaCosts } from '../abilityCosts';
import { applyMutations } from '../mutations';
import { resolveScriptedItem } from '../resolution';
import { resumeRequest } from '../requests';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';
import { aiSingleTargetFor } from '../sequencedTargets';
import { validateAiAction } from '../../services/aiValidation';

let seq = 0;
const card = (name, owner, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${owner}_if_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, tapped: false, ...extra });
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionChoice; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const ENGINE = SEATS.filter(s => s !== 'player');
const pool = over => ({ W: 0, U: 0, B: 0, R: 0, G: 0, C: 0, ...over });
const names = cards => (cards || []).map(c => c.name);
const modalOf = c => compileAbilities(c).find(a => a.kind === 'activated' && a.modes);
const activate = (s, who, source) => fromView(applyAiAction(viewFor(s, who),
  swapAction({ type: 'ACTIVATE_ABILITY', cardId: source.instanceId, abilityId: modalOf(source).id }, who, 'ai')).state, who);
// The table's activation for the human (Tabletop's finalizeAbilityActivation):
// the item carrying the source as it was activated, then the costs applied.
const humanItem = (s, source, over = {}) => {
  const paid = payNonManaCosts(s, modalOf(source), source, 'player', {});
  const item = { instanceId: 'stack_519', controller: 'player', isAbility: true, countered: false, costPaid: paid.paid, ...over,
    card: { name: `${source.name} Ability`, typeLine: 'Activated Ability', manaCost: '', cmc: 0, instanceId: `${source.instanceId}_ability`, isAbility: true, originalCard: source, ability: modalOf(source) } };
  return applyMutations({ ...paid.state, playerManaPool: pool(), stack: [item] }, paid.mutations, 'player', {});
};
const withModes = (s, over) => ({ ...s, stack: s.stack.map(i => ({ ...i, ...over })) });
const fungusTable = (who, { foe: foeField = [], own = [], hand = ['Island'], library = ['Opt', 'Forest'] } = {}) => {
  const foe = SEATS.find(x => x !== who), fungus = card('Insidious Fungus', who);
  const mine = own.map(n => card(n, who)), theirs = foeField.map(n => card(n, foe));
  return { foe, fungus, mine, theirs, s: { ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }),
    [who + 'Battlefield']: [fungus, ...mine], [who + 'ManaPool']: pool({ C: 2 }), [who + 'Hand']: hand.map(n => card(n, who)),
    [who + 'Library']: library.map(n => card(n, who)), [foe + 'Battlefield']: theirs } };
};
const bowTable = (who, { foe: foeField = [], own = [], graveyard = [] } = {}) => {
  const foe = SEATS.find(x => x !== who), bow = card('Bow of Nylea', who);
  const mine = own.map(n => card(n, who)), theirs = foeField.map(n => card(n, foe));
  return { foe, bow, mine, theirs, s: { ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }),
    [who + 'Battlefield']: [bow, ...mine], [who + 'ManaPool']: pool({ G: 1, C: 1 }), [who + 'Graveyard']: graveyard.map(n => card(n, who)),
    [who + 'Library']: [card('Forest', who)], [foe + 'Battlefield']: theirs } };
};

describe('Insidious Fungus and Bow of Nylea (EDHREC cluster 519)', () => {
  it('reads both as served modal activated abilities, each mode with its own target', () => {
    const fungus = modalOf(card('Insidious Fungus', 'ai')), bow = modalOf(card('Bow of Nylea', 'ai'));
    expect([modalAbilityClause(fungus)?.confidence, fungus.costs.map(c => c.kind), fungus.modes.map(m => m.effects.map(e => e.kind))])
      .toEqual(['parsed', ['mana', 'sacrifice'], [['destroy'], ['destroy'], ['draw', 'putLandFromHand']]]);
    expect([modalAbilityClause(bow)?.confidence, bow.costs.map(c => c.kind), bow.modes.map(m => m.effects.map(e => e.kind))])
      .toEqual(['parsed', ['mana', 'tap'], [['counter'], ['damage'], ['life'], ['graveyardShuffle']]]);
    expect(bow.modes[3].effects[0]).toMatchObject({ max: 4, bottom: true });
    expect(modalAbilityTargetSpecs(fungus).map(spec => spec?.hint ?? null)).toEqual(['artifact', 'enchantment', null]);
    expect(modalAbilityTargetSpecs(bow).map(spec => spec?.hint ?? null)).toEqual(['target creature', 'target creature with flying', null, null]);
  });

  it('"with flying" restricts the target now: the Bow and Plummet refuse Hill Giant', () => {
    const drake = card('Wind Drake', 'ai'), giant = card('Hill Giant', 'ai');
    const flier = modalAbilityTargetSpecs(modalOf(card('Bow of Nylea', 'ai')))[1], plummet = compiledSpellTargetSpec(card('Plummet', 'ai'));
    expect([flier.legal(drake), flier.legal(giant), plummet.legal(drake), plummet.legal(giant)]).toEqual([true, false, true, false]);
  });

  it.each(ENGINE)("%s: Sunset Strikemaster's 6 damage, served by the same reading, is aimed at the foe's Wind Drake; the Hill Giant is refused", who => {
    const foe = SEATS.find(x => x !== who), monk = card('Sunset Strikemaster', who), giant = card('Hill Giant', foe), drake = card('Wind Drake', foe);
    const burn = compileAbilities(monk).find(a => a.kind === 'activated');
    const s = { ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }), [who + 'Battlefield']: [monk], [who + 'ManaPool']: pool({ R: 1, C: 2 }), [foe + 'Battlefield']: [giant, drake] };
    expect(triggerTargetSpec(burn)).toMatchObject({ hint: 'target creature with flying' });
    expect(swapAction(aiSingleTargetFor(viewFor(s, who), 'ai', burn, viewFor(s, who).aiBattlefield[0]), who, 'ai').targetCardId).toBe(drake.instanceId);
    const ask = id => validateAiAction(viewFor(s, who), swapAction({ type: 'ACTIVATE_ABILITY', cardId: monk.instanceId, abilityId: burn.id, targetCardId: id }, who, 'ai'));
    expect([ask(drake.instanceId).ok, ask(giant.instanceId).ok]).toEqual([true, false]);
    const done = drain(fromView(applyAiAction(viewFor(s, who), swapAction({ type: 'ACTIVATE_ABILITY', cardId: monk.instanceId, abilityId: burn.id, targetCardId: drake.instanceId }, who, 'ai')).state, who));
    expect([names(done[foe + 'Battlefield']), names(done[foe + 'Graveyard']), names(done[who + 'Graveyard'])]).toEqual([['Hill Giant'], ['Wind Drake'], ['Sunset Strikemaster']]);
  });

  it.each(ENGINE)("%s: an engine seat destroys the foe's Sol Ring, never its own", who => {
    const { s, foe, mine: [ownRing] } = fungusTable(who, { foe: ['Sol Ring', 'Grizzly Bears'], own: ['Sol Ring'] });
    const action = { type: 'ACTIVATE_ABILITY', cardId: s[who + 'Battlefield'][0].instanceId, abilityId: modalOf(s[who + 'Battlefield'][0]).id };
    expect(validateAiAction(viewFor(s, who), swapAction(action, who, 'ai')).ok).toBe(true);
    const done = drain(activate(s, who, s[who + 'Battlefield'][0]));
    expect([names(done[foe + 'Graveyard']), names(done[who + 'Graveyard']), names(done[who + 'Battlefield']), done[who + 'ManaPool'].C])
      .toEqual([['Sol Ring'], ['Insidious Fungus'], ['Sol Ring'], 0]);
    expect(done[who + 'Battlefield'][0].instanceId).toBe(ownRing.instanceId);
    expect(done.logHistory.some(l => /\[Modal\] "Insidious Fungus": Destroy target artifact/.test(l))).toBe(true);
  });

  it.each(ENGINE)('%s: with only its own artifact and enchantment, it draws Opt and puts its Island onto the battlefield tapped', who => {
    const { s } = fungusTable(who, { own: ['Sol Ring', 'Glorious Anthem'], foe: ['Grizzly Bears'] });
    const done = drain(activate(s, who, s[who + 'Battlefield'][0]));
    expect([names(done[who + 'Battlefield']), names(done[who + 'Hand']), names(done[who + 'Library']), names(done[who + 'Graveyard'])])
      .toEqual([['Sol Ring', 'Glorious Anthem', 'Island'], ['Opt'], ['Forest'], ['Insidious Fungus']]);
    expect(done[who + 'Battlefield'].find(c => c.name === 'Island').tapped).toBe(true);
    // The card drawn stays hidden: no log line names Opt.
    expect(done.logHistory.some(l => /Opt/.test(l))).toBe(false);
  });

  it('the human is asked for the mode, then for the land after the draw, and may decline it', () => {
    const { s, fungus } = fungusTable('player', { foe: ['Sol Ring'] });
    const onStack = humanItem(human(s, 'player'), fungus);
    expect(names(onStack.playerGraveyard)).toEqual(['Insidious Fungus']);
    const asked = resolveScriptedItem(onStack, onStack.stack[0]).requests?.[0];
    expect(asked).toMatchObject({ type: 'modal', forAbility: true, min: 1, max: 1, sourceCardName: 'Insidious Fungus' });
    expect(asked.modes).toHaveLength(3);
    const third = withModes(onStack, { chosenModes: [2] });
    const pick = resolveScriptedItem(third, third.stack[0]).requests?.[0];
    expect(pick).toMatchObject({ type: 'cardPick', zone: 'playerHand', filterTypes: ['land'], min: 0, count: 1, tapped: true, action: 'putToBattlefield' });
    expect(pick.preMutations).toEqual([expect.objectContaining({ type: 'DRAW_CARDS', controller: 'player', amount: 1 })]);
  });

  it("the human's destroy mode asks for its target, refuses a creature for it, and destroys the artifact named", () => {
    const { s, fungus, theirs: [ring, bears], foe } = fungusTable('player', { foe: ['Sol Ring', 'Grizzly Bears'] });
    const first = withModes(humanItem(human(s, 'player'), fungus), { chosenModes: [0] });
    expect(resolveScriptedItem(first, first.stack[0]).handled).toBe(false);
    const wrong = drain(withModes(first, { targetCardId: bears.instanceId }));
    expect([names(wrong[foe + 'Battlefield']), wrong.stack.length]).toEqual([['Sol Ring', 'Grizzly Bears'], 0]);
    expect(wrong.logHistory.some(l => /mode “Destroy target artifact\.” has no legal target and is skipped/.test(l))).toBe(true);
    const done = drain(withModes(first, { targetCardId: ring.instanceId }));
    expect([names(done[foe + 'Battlefield']), names(done[foe + 'Graveyard'])]).toEqual([['Grizzly Bears'], ['Sol Ring']]);
  });

  it.each(ENGINE)("%s: the Bow's +1/+1 counter goes on its own Grizzly Bears, never the foe's creatures", who => {
    const { s, mine: [bears], foe } = bowTable(who, { own: ['Grizzly Bears'], foe: ['Craw Wurm', 'Wind Drake'] });
    const done = drain(activate(s, who, s[who + 'Battlefield'][0]));
    expect([done[who + 'Battlefield'].find(c => c.instanceId === bears.instanceId).counters['+1/+1'], done[foe + 'Battlefield'].map(c => c.counters?.['+1/+1'] || 0)])
      .toEqual([1, [0, 0]]);
    expect([done[who + 'Battlefield'][0].tapped, done[who + 'ManaPool'].G, done[who + 'ManaPool'].C]).toEqual([true, 0, 0]);
  });

  it.each(ENGINE)('%s: with no creature of its own, the Bow deals 2 damage to the flier, not the Hill Giant', who => {
    const { s, foe } = bowTable(who, { foe: ['Hill Giant', 'Wind Drake'] });
    const done = drain(activate(s, who, s[who + 'Battlefield'][0]));
    expect([names(done[foe + 'Battlefield']), names(done[foe + 'Graveyard']), done[foe + 'Battlefield'][0].damageMarked || 0]).toEqual([['Hill Giant'], ['Wind Drake'], 0]);
  });

  it.each(ENGINE)('%s: with no creature at all, the Bow gains 3 life', who => {
    const { s } = bowTable(who);
    expect(drain(activate(s, who, s[who + 'Battlefield'][0]))[who + 'Life']).toBe(43);
  });

  it("the human's Bow: 2 damage only to a creature with flying", () => {
    const { s, bow, theirs: [giant, drake], foe } = bowTable('player', { foe: ['Hill Giant', 'Wind Drake'] });
    const second = withModes(humanItem(human(s, 'player'), bow), { chosenModes: [1] });
    expect(resolveScriptedItem(second, second.stack[0]).handled).toBe(false);
    const wrong = drain(withModes(second, { targetCardId: giant.instanceId }));
    expect(wrong[foe + 'Battlefield'].find(c => c.name === 'Hill Giant').damageMarked || 0).toBe(0);
    const done = drain(withModes(second, { targetCardId: drake.instanceId }));
    expect([names(done[foe + 'Battlefield']), names(done[foe + 'Graveyard'])]).toEqual([['Hill Giant'], ['Wind Drake']]);
  });

  it('the human puts up to four graveyard cards on the bottom of the library, in the order picked, with no shuffle', () => {
    const { s, bow } = bowTable('player', { graveyard: ['Lightning Bolt', 'Opt', 'Divination', 'Grizzly Bears', 'Craw Wurm'] });
    const fourth = withModes(humanItem(human(s, 'player'), bow), { chosenModes: [3] });
    const asked = drain(fourth);
    expect(asked.pendingResolutionChoice).toMatchObject({ resumeKey: 'graveyardShuffle', kind: 'cards', min: 0, max: 4 });
    expect(asked.pendingResolutionChoice.cards).toHaveLength(5);
    const id = n => asked.playerGraveyard.find(c => c.name === n).instanceId;
    const done = drain(resumeRequest(asked, asked.pendingResolutionChoice, [id('Divination'), id('Lightning Bolt'), id('Craw Wurm')]).state);
    expect([names(done.playerLibrary), names(done.playerGraveyard), done.stack.length]).toEqual([['Forest', 'Divination', 'Lightning Bolt', 'Craw Wurm'], ['Opt', 'Grizzly Bears'], 0]);
    expect(done.logHistory.some(l => /puts "Divination", "Lightning Bolt", "Craw Wurm" from their graveyard on the bottom of their library/.test(l))).toBe(true);
  });

  it('stays narrow: the same modes on a modal TRIGGER, a modal SPELL or a "choose two" ability still refuse', () => {
    const modes = '\n• Destroy target artifact.\n• Draw a card. Then you may put a land card from your hand onto the battlefield tapped.\n• Put up to four target cards from your graveyard on the bottom of your library in any order.';
    const trigger = { ...card('Insidious Fungus', 'ai'), rulesText: `When this creature enters, choose one —${modes}` };
    expect(compileAbilities(trigger).map(modalAbilityClause).some(Boolean)).toBe(false);
    const spell = { ...card('Plummet', 'ai'), rulesText: `Choose one —${modes}` };
    expect(compileAbilities(spell).map(a => [a.kind, a.confidence])).toEqual([['modal', 'unparsed']]);
    // Two modes at once would apply the rung's mode as plain mutations.
    const two = { ...card('Bow of Nylea', 'ai'), rulesText: `{2}, {T}: Choose two —${modes}` };
    expect(compileAbilities(two).map(a => [a.kind, a.confidence])).toEqual([['activated', 'unparsed']]);
  });
});
