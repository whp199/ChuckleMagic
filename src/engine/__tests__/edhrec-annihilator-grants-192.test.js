import { describe, it, expect, vi } from 'vitest';
import fixture from './fixtures/edhrec-annihilator-grants-192.json';
import { fourSeatState, SEATS, human } from './deckd.fixture';
import { declareAttackers } from '../attackers';
import { resolveScriptedItem } from '../resolution';
import { applyMutations } from '../mutations';
import { computeStatics, staticClauseServed, unclaimedStaticRestriction } from '../statics';
import { grantedKeywordsNow } from '../../services/rules';
import { annihilatorCount } from '../annihilator';
import { answerResolutionChoice } from '../resolutionChoices';
import { viewFor, fromView } from '../mirror';
import { canRestorePendingRequests } from '../../services/captureEligibility';
import { toScenario, loadScenario } from '../../services/scenario';

vi.mock('../../services/scryfall', () => ({ fetchCardDetails: async name => fixture.cards.find(c => c.name === name) }));
let seq = 0;
const card = (name, owner = 'ai2', extra = {}) => {
  const base = fixture.cards.find(c => c.name === name); expect(base, name).toBeTruthy();
  return { ...base, owner, instanceId: `${owner}_annihilator_${++seq}`, enteredAt: seq,
    counters: {}, tapped: false, summoningSickness: false, ...extra };
};
const setup = (side = 'ai2', defender = 'player', name = 'Grizzly Bears') => {
  const creature = card(name, side), aura = card('Eldrazi Conscription', side, { attachedTo: creature.instanceId });
  return fourSeatState({ activePlayer: side, priorityPlayer: side, currentPhase: 'declareAttackers',
    [side + 'Battlefield']: [creature, aura], [defender + 'Battlefield']: [card('Forest', defender), card('Sol Ring', defender), card('Grizzly Bears', defender)] });
};
const attack = (s, defender = 'player') => {
  const r = declareAttackers(s, s.activePlayer, [{ cardId: s[s.activePlayer + 'Battlefield'][0].instanceId, defender }]);
  expect(r.refused).toEqual([]); return r.state;
};
const resolve = s => { const r = resolveScriptedItem(s, s.stack.at(-1)); expect(r.handled).toBe(true); return r.state; };
const restore = async (s, capture = true) => {
  const r = await loadScenario(JSON.parse(JSON.stringify(toScenario(s, capture ? { mode: 'capture' } : undefined))));
  expect(r.warnings).toEqual([]); return r.state;
};

describe('numeric annihilator grants', () => {
  it.each(SEATS)('%s owns the trigger and its actual defender sacrifices two permanents', side => {
    const defender = SEATS.find(s => s !== side), base = setup(side, defender), host = base[side + 'Battlefield'][0];
    const rec = computeStatics(base).get(host.instanceId);
    expect(rec).toMatchObject({ powerDelta: 10, toughnessDelta: 10, annihilatorValues: [2] });
    expect(rec.grantedKeywords).toContain('trample');
    expect(grantedKeywordsNow(host, computeStatics(base))).toContain('annihilator 2');
    const pending = attack(base, defender);
    expect(pending.stack).toHaveLength(1);
    expect(pending.stack[0].controller).toBe(side);
    expect(pending.stack[0].card.originalCard.instanceId).toBe(host.instanceId);
    expect(annihilatorCount(pending.stack[0].card.ability)).toBe(2);
    const done = resolve(pending);
    expect(done[defender + 'Battlefield'].map(c => c.name)).toEqual(['Grizzly Bears']);
    expect(done[defender + 'Graveyard'].map(c => c.name)).toEqual(['Forest', 'Sol Ring']);
    expect(done.currentPhase).toBe('declareAttackers');
  });
  it('printed and granted instances remain separate, including multiple Auras and trigger doublers', () => {
    let s = setup('ai2', 'player', "Ulamog's Crusher"), host = s.ai2Battlefield[0];
    s.ai2Battlefield.push(card('Eldrazi Conscription', 'ai2', { attachedTo: host.instanceId }), card('Roaming Throne', 'ai2', { chosenType: 'Eldrazi' }));
    s = attack(s); expect(s.stack).toHaveLength(6);
    expect(s.stack.filter(i => i.card.ability.grantedAnnihilator)).toHaveLength(4);
    expect(s.stack.every(i => annihilatorCount(i.card.ability) === 2)).toBe(true);
  });
  it('the host controls a foreign Aura\'s grant, and source removal cannot undo an announced trigger', () => {
    let s = setup(), [host, aura] = s.ai2Battlefield;
    s = { ...s, ai2Battlefield: [host], ai3Battlefield: [{ ...aura, owner: 'ai3' }] };
    s = attack(s); expect(s.stack).toHaveLength(1); expect(s.stack[0].controller).toBe('ai2');
    s = applyMutations(s, [{ type: 'MOVE_CARD', cardId: aura.instanceId, to: 'graveyard' }, { type: 'MOVE_CARD', cardId: host.instanceId, to: 'hand' }], 'ai2');
    expect(resolve(s).playerGraveyard).toHaveLength(2);
  });
  it('phasing and loss of the Aura\'s abilities remove grants; host ability loss respects timestamps', () => {
    const base = setup(), [host, aura] = base.ai2Battlefield;
    expect(attack({ ...base, ai2Battlefield: [host, { ...aura, phasedOut: true }] }).stack).toEqual([]);
    expect(attack({ ...base, ai2Battlefield: [host, aura, card('Song of the Dryads', 'ai2', { attachedTo: aura.instanceId })] }).stack).toEqual([]);
    const lignify = card('Lignify', 'ai2', { attachedTo: host.instanceId, enteredAt: aura.enteredAt + 1 });
    expect(attack({ ...base, ai2Battlefield: [host, aura, lignify] }).stack).toEqual([]);
    expect(attack({ ...base, ai2Battlefield: [host, { ...aura, enteredAt: lignify.enteredAt + 1 }, lignify] }).stack).toHaveLength(1);
  });
  it('fewer permanents, eliminated defenders and countered triggers retain the shared sacrifice rules', () => {
    const pending = attack(setup());
    expect(resolve({ ...pending, playerBattlefield: pending.playerBattlefield.slice(0, 1) }).playerGraveyard).toHaveLength(1);
    expect(resolve({ ...pending, stack: pending.stack.map(i => ({ ...i, countered: true })) }).playerGraveyard).toEqual([]);
    expect(resolve({ ...pending, seats: { ...pending.seats, player: { ...pending.seats.player, eliminated: true } } }).playerGraveyard).toEqual([]);
  });
  it('a human choice, captured trigger and named scenario preserve the granted amount and defender', async () => {
    let s = human(attack(setup()), 'player');
    s = await restore(s); s = resolve(s);
    expect(s.pendingResolutionChoice).toMatchObject({ who: 'player', audience: 'player', min: 2, max: 2, resumeKey: 'annihilator' });
    expect(canRestorePendingRequests(s)).toBe(true);
    for (const side of SEATS) expect(fromView(viewFor(s, side), side)).toEqual(s);
    s = await restore(s);
    expect(answerResolutionChoice(s, [s.playerBattlefield[0].instanceId])).toBe(s);
    const ids = s.playerBattlefield.filter(c => c.name !== 'Forest').map(c => c.instanceId);
    s = answerResolutionChoice(s, ids);
    expect(s.playerBattlefield.map(c => c.name)).toEqual(['Forest']);
    const named = await restore(attack(setup('ai2', 'ai3'), 'ai3'), false);
    expect(annihilatorCount(named.stack[0].card.ability)).toBe(2);
    expect(named.stack[0].triggerContext.payload.defender).toBe('ai3');
    expect(resolve(named).ai3Graveyard).toHaveLength(2);
  });
  it('the whole Conscription sentence is served without granting an incomplete numeric keyword', () => {
    const aura = card('Eldrazi Conscription'), sentence = aura.rulesText.split('\n').find(t => /gets/.test(t));
    expect(staticClauseServed(aura, sentence)).toBe(true);
    expect(unclaimedStaticRestriction(aura)).toBeNull();
    expect(unclaimedStaticRestriction({ ...aura, rulesText: 'Enchanted creature has annihilator X.' })).toBeTruthy();
  });
});
