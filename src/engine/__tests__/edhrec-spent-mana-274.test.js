import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-spent-mana-274.json';
import { fourSeatState, SEATS } from './deckd.fixture';
import { compileAbilities } from '../abilities';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';
import { resolveScriptedItem } from '../resolution';
import { computeStatics } from '../statics';
import { spentRiderOf, splitSpentRider } from '../spentMana';
import { getManaProduction, hasKeywordWithStatics, normalizeCounters } from '../../services/rules';

let seq = 0;
const card = (name, owner, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${owner}_sm_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, ...extra });
const act = (s, who, action) => fromView(applyAiAction(viewFor(s, who), swapAction(action, who, 'ai')).state, who);
const drain = s => { let n = s; for (let i = 0; i < 24 && n.stack.length && !n.pendingResolutionChoice && !n.pendingResolutionCast; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const board = (who, over = {}) => ({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }),
  ...Object.fromEntries(SEATS.map(s => [s + 'Library', Array.from({ length: 8 }, () => card('Island', s))])), ...over });
const live = (s, id) => SEATS.flatMap(seat => s[seat + 'Battlefield'] || []).find(c => c.instanceId === id);
const ENGINE = SEATS.filter(s => s !== 'player');
const foeOf = who => who === 'ai' ? 'ai2' : 'ai';
const lostBy = (s, seats) => seats.reduce((n, x) => n + (40 - s[x + 'Life']), 0);
const manaAbility = c => compileAbilities(c).find(a => a.kind === 'mana' || (a.effects || []).some(e => e.kind === 'mana' && e.spentRider));

describe('the reads (EDHREC cluster 274)', () => {
  it('reads each rider, on the mana atom and on the solver\'s options', () => {
    expect(spentRiderOf('If that mana is spent on a creature spell, it gains haste.')).toMatchObject({ kind: 'haste', filter: { types: ['creature'] } });
    expect(spentRiderOf('If that mana is spent on a Dragon creature spell, it gains haste until end of turn.')).toMatchObject({ kind: 'haste', filter: { subtype: 'Dragon' } });
    expect(spentRiderOf('If that mana is spent on an instant or sorcery spell, that spell can\'t be countered.')).toMatchObject({ kind: 'uncounterable' });
    expect(spentRiderOf('When that mana is spent to cast a red instant or sorcery spell, copy that spell and you may choose new targets for the copy.')).toMatchObject({ kind: 'copy', filter: { color: 'red' } });
    expect(splitSpentRider(fixture.cards.find(c => c.name === 'Primal Amulet // Primal Wellspring').backRulesText.split('\n').at(-1).replace(/^\{T\}: /, ''))).toMatchObject({ rider: { kind: 'copy', filter: { types: ['instant', 'sorcery'] } } });
    expect(manaAbility(card('Hall of the Bandit Lord', 'ai')).effects[0]).toMatchObject({ kind: 'mana', spentRider: { kind: 'haste' } });
    expect(manaAbility(card('Boseiju, Who Shelters All', 'ai')).effects[0]).toMatchObject({ kind: 'mana', spentRider: { kind: 'uncounterable' } });
    for (const [name, kind] of [["Pyromancer's Goggles", 'copy'], ['Path of Ancestry', 'scry'], ['Carnelian Orb of Dragonkind', 'haste'], ['Biophagus', 'entryCounter']]) {
      const c = card(name, 'ai');
      const s = board('ai', { aiBattlefield: [c], aiCommandZone: { commander: card('Llanowar Elves', 'ai'), inZone: true, taxCount: 0 } });
      expect(getManaProduction(c, { battlefield: s.aiBattlefield, staticsMap: computeStatics(s), commanderIdentity: ['G'] }).options[0]).toMatchObject({ spentRider: { kind }, riderSource: name });
    }
  });
});

describe("Pyromancer's Goggles (EDHREC cluster 274)", () => {
  it.each(ENGINE)('%s: tapped for a red instant, the spell is copied; for a blue sorcery, it is not', who => {
    const foe = foeOf(who), goggles = card("Pyromancer's Goggles", who), bolt = card('Lightning Bolt', who);
    const s = board(who, { [who + 'Battlefield']: [goggles], [who + 'Hand']: [bolt] });
    const cast = act(s, who, { type: 'CAST_SPELL', cardId: bolt.instanceId, targetCardId: foe });
    expect(live(cast, goggles.instanceId).tapped).toBe(true);
    expect(cast.stack.filter(i => i.card.copyInstruction?.kind === 'nextCast')).toHaveLength(1);
    expect(lostBy(drain(cast), SEATS.filter(x => x !== who))).toBe(6);
    const divination = card('Divination', who);
    const t = board(who, { [who + 'Battlefield']: [card("Pyromancer's Goggles", who), card('Island', who), card('Island', who)], [who + 'Hand']: [divination] });
    const blue = act(t, who, { type: 'CAST_SPELL', cardId: divination.instanceId });
    expect(blue.stack.some(i => i.card.instanceId === divination.instanceId)).toBe(true);
    expect(blue.stack.some(i => i.card.copyInstruction)).toBe(false);
  });
});

describe('Path of Ancestry, Carnelian Orb and Biophagus (EDHREC cluster 274)', () => {
  it.each(ENGINE)('%s: a scry for a creature sharing the commander\'s type, haste for a Dragon, a counter for a creature', who => {
    // Path of Ancestry: the commander is an Elf; Elvish Visionary shares it, Grizzly Bears does not.
    const path = card('Path of Ancestry', who), visionary = card('Elvish Visionary', who), commander = card('Llanowar Elves', who, { colorIdentity: ['G'] });
    const s = board(who, { [who + 'Battlefield']: [path, card('Forest', who)], [who + 'Hand']: [visionary], [who + 'CommandZone']: { commander, inZone: true, taxCount: 0 } });
    const cast = act(s, who, { type: 'CAST_SPELL', cardId: visionary.instanceId });
    expect(cast.stack.some(i => i.card.name === 'Path of Ancestry Trigger')).toBe(true);
    const scried = drain(cast);
    expect(scried.stack).toHaveLength(0);
    expect(scried.logHistory.some(l => /scr(?:y|ies)/i.test(l))).toBe(true);
    const bears = card('Grizzly Bears', who);
    const plain = act({ ...s, [who + 'Battlefield']: [card('Path of Ancestry', who), card('Forest', who)], [who + 'Hand']: [bears] }, who, { type: 'CAST_SPELL', cardId: bears.instanceId });
    expect(plain.stack.some(i => i.card.name === 'Path of Ancestry Trigger')).toBe(false);
    // Carnelian Orb: the Dragon has haste; the Giant does not.
    const orb = card('Carnelian Orb of Dragonkind', who), dragon = card('Shivan Dragon', who);
    const d = board(who, { [who + 'Battlefield']: [orb, ...Array.from({ length: 5 }, () => card('Mountain', who))], [who + 'Hand']: [dragon] });
    const flown = drain(act(d, who, { type: 'CAST_SPELL', cardId: dragon.instanceId }));
    expect(hasKeywordWithStatics(live(flown, dragon.instanceId), 'haste', computeStatics(flown)) || live(flown, dragon.instanceId)?.haste).toBeTruthy();
    const giant = card('Hill Giant', who);
    const g = board(who, { [who + 'Battlefield']: [card('Carnelian Orb of Dragonkind', who), ...Array.from({ length: 3 }, () => card('Mountain', who))], [who + 'Hand']: [giant] });
    const walked = drain(act(g, who, { type: 'CAST_SPELL', cardId: giant.instanceId }));
    expect(live(walked, giant.instanceId)?.haste).toBeFalsy();
    // Biophagus: the creature it pays for enters with a +1/+1 counter.
    const bio = card('Biophagus', who), bears2 = card('Grizzly Bears', who);
    const b = board(who, { [who + 'Battlefield']: [bio, card('Forest', who)], [who + 'Hand']: [bears2] });
    const grown = drain(act(b, who, { type: 'CAST_SPELL', cardId: bears2.instanceId }));
    expect(normalizeCounters(live(grown, bears2.instanceId))['+1/+1']).toBe(1);
  });
});

describe('Boseiju and Hall of the Bandit Lord, floated by hand (EDHREC cluster 274)', () => {
  it.each(ENGINE)('%s: Boseiju\'s mana makes Divination uncounterable; the Hall\'s gives the Bears haste', who => {
    const boseiju = card('Boseiju, Who Shelters All', who), divination = card('Divination', who);
    const s = board(who, { [who + 'Battlefield']: [boseiju, card('Island', who), card('Island', who)], [who + 'Hand']: [divination] });
    const floated = act(s, who, { type: 'ACTIVATE_ABILITY', cardId: boseiju.instanceId, abilityId: manaAbility(boseiju).id });
    expect(floated[who + 'Life']).toBe(38);
    expect((floated[who + 'ManaPool'].lots || []).some(l => l.spentRider?.kind === 'uncounterable')).toBe(true);
    const cast = act({ ...floated, priorityPlayer: who }, who, { type: 'CAST_SPELL', cardId: divination.instanceId });
    expect(cast.stack.find(i => i.card.instanceId === divination.instanceId)).toMatchObject({ cantBeCountered: true, cantBeCounteredBy: 'Boseiju, Who Shelters All' });
    const hall = card('Hall of the Bandit Lord', who), bears = card('Grizzly Bears', who);
    const t = board(who, { [who + 'Battlefield']: [hall, card('Forest', who)], [who + 'Hand']: [bears] });
    const tapped = act(t, who, { type: 'ACTIVATE_ABILITY', cardId: hall.instanceId, abilityId: manaAbility(hall).id });
    const hasty = drain(act({ ...tapped, priorityPlayer: who }, who, { type: 'CAST_SPELL', cardId: bears.instanceId }));
    expect(hasKeywordWithStatics(live(hasty, bears.instanceId), 'haste', computeStatics(hasty)) || live(hasty, bears.instanceId)?.haste).toBeTruthy();
  });
});

describe('Cavern of Souls and Delighted Halfling (EDHREC cluster 274)', () => {
  it.each(ENGINE)("%s: the restricted mana's spell can't be countered", who => {
    const cavern = card('Cavern of Souls', who, { chosenType: 'Elf' }), visionary = card('Elvish Visionary', who);
    const s = board(who, { [who + 'Battlefield']: [cavern, card('Forest', who)], [who + 'Hand']: [visionary] });
    const cast = act(s, who, { type: 'CAST_SPELL', cardId: visionary.instanceId });
    expect(cast.stack.find(i => i.card.instanceId === visionary.instanceId)).toMatchObject({ cantBeCountered: true, cantBeCounteredBy: 'Cavern of Souls' });
    const halfling = card('Delighted Halfling', who), isamaru = card('Isamaru, Hound of Konda', who), bears = card('Grizzly Bears', who);
    const t = board(who, { [who + 'Battlefield']: [halfling], [who + 'Hand']: [isamaru] });
    const legend = act(t, who, { type: 'CAST_SPELL', cardId: isamaru.instanceId });
    expect(legend.stack.find(i => i.card.instanceId === isamaru.instanceId)).toMatchObject({ cantBeCountered: true });
    // A nonlegendary spell can't spend the Halfling's mana at all.
    const plain = act({ ...t, [who + 'Battlefield']: [card('Delighted Halfling', who)], [who + 'Hand']: [bears] }, who, { type: 'CAST_SPELL', cardId: bears.instanceId });
    expect(plain.stack.some(i => i.card.instanceId === bears.instanceId)).toBe(false);
  });
});

