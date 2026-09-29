import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-opening-199.json';
import { fourSeatState, human, SEATS } from './deckd.fixture';
import { beginOpeningHandActions, chooseOpeningHandAction, openingHandCards, openingHandExile, openingHandClauseServed } from '../openingHand';
import { getManaProduction, canCastNow } from '../../services/rules';
import { applyMutations } from '../mutations';
import { toScenario, loadScenario } from '../../services/scenario';
import { viewFor, fromView } from '../mirror';
let seq = 0;
const card = (name, owner) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${owner}_opening_${++seq}`, owner });
const setup = (who, first = SEATS.find(s => s !== who)) => {
  const s = human(fourSeatState(), who); s.mulliganPhase = true; s.currentPhase = 'untap'; s.turnNumber = 1;
  s.turnOrder = [first, ...SEATS.filter(s => s !== first)]; s.activePlayer = first;
  s[who + 'Hand'] = ['Gemstone Caverns', 'Forest', 'Sol Ring'].map(n => card(n, who));
  return s;
};
const bundles = c => getManaProduction(c)?.options.map(o => o.bundle || o);
describe('Caverns opening actions and luck mana', () => {
  it.each(SEATS)('%s chooses Caverns then a card to exile before anyone else acts', async who => {
    const base = setup(who), [cavern, forest] = base[who + 'Hand'];
    let s = beginOpeningHandActions(base);
    expect(openingHandCards(s).map(c => c.name)).toEqual(['Gemstone Caverns']);
    s = chooseOpeningHandAction(s, cavern.instanceId);
    expect(s[who + 'Battlefield'][0].counters).toEqual({ luck: 1 });
    expect(openingHandExile(s)).toBe('Gemstone Caverns'); expect(s.stack).toHaveLength(0);
    expect(chooseOpeningHandAction(s, null)).toBe(s);
    expect(chooseOpeningHandAction(s, cavern.instanceId)).toBe(s);
    expect(canCastNow(s[who + 'Hand'][1], s, who).ok).toBe(false);
    for (const seat of SEATS) expect(fromView(viewFor(s, seat), seat)).toEqual(s);
    const loaded = await loadScenario(JSON.parse(JSON.stringify(toScenario(s, { mode: 'capture' }))));
    expect(loaded.warnings).toEqual([]); s = chooseOpeningHandAction(loaded.state, forest.instanceId);
    expect(s[who + 'Exile'].map(c => c.name)).toEqual(['Forest']);
    expect(s[who + 'Hand'].map(c => c.name)).toEqual(['Sol Ring']); expect(s.mulliganPhase).toBeNull();
    expect(s[who + 'LandsPlayedThisTurn'] || 0).toBe(0);
    expect(bundles(s[who + 'Battlefield'][0])).toHaveLength(5);
    expect(bundles(s[who + 'Battlefield'][0]).every(b => !b.C)).toBe(true);
  });
  it.each(SEATS)('%s cannot take the Caverns action as starting player', who => {
    const s = beginOpeningHandActions(setup(who, who));
    expect(s.mulliganPhase).toBeNull(); expect(s[who + 'Battlefield']).toHaveLength(0);
    expect(s[who + 'Hand']).toHaveLength(3);
  });
  it('can decline, waits for all mulligans, and cannot choose a bottomed card', () => {
    const s = setup('player'); s.ai3MulliganState = 'putting_back'; expect(beginOpeningHandActions(s)).toBe(s);
    s.ai3MulliganState = 'kept';
    expect(chooseOpeningHandAction(beginOpeningHandActions(s), null).playerHand).toHaveLength(3);
    s.playerLibrary = [s.playerHand.shift()]; expect(beginOpeningHandActions(s).mulliganPhase).toBeNull();
  });
  it('Practice finishes each action before choosing the next and never puts an exiled Leyline onto the battlefield', () => {
    const s = setup('ai2'); s.seats.ai2.kind = 'ai';
    s.ai2Hand = [card('Gemstone Caverns', 'ai2'), card('Leyline of Anticipation', 'ai2')];
    const done = beginOpeningHandActions(s);
    expect(done.ai2Battlefield.map(c => c.name)).toEqual(['Gemstone Caverns']);
    expect(done.ai2Exile.map(c => c.name)).toEqual(['Leyline of Anticipation']); expect(done.mulliganPhase).toBeNull();
  });
  it('does as much as possible with a one-card hand', () => {
    const s = setup('player'); s.playerHand = s.playerHand.slice(0, 1);
    const done = chooseOpeningHandAction(beginOpeningHandActions(s), s.playerHand[0].instanceId);
    expect(done.playerBattlefield[0].counters.luck).toBe(1); expect(done.mulliganPhase).toBeNull();
  });
  it('normal entry produces colorless and blinking removes luck', () => {
    let s = setup('ai2'); s.mulliganPhase = null; const id = s.ai2Hand[0].instanceId;
    s = applyMutations(s, [{ type: 'MOVE_CARD', cardId: id, to: 'battlefield', controller: 'ai2', entryCounters: { luck: 1 } }], 'ai2');
    expect(bundles(s.ai2Battlefield[0])).toHaveLength(5);
    s = applyMutations(s, [{ type: 'MOVE_CARD', cardId: id, to: 'exile' }, { type: 'MOVE_CARD', cardId: id, to: 'battlefield', controller: 'ai2' }], 'ai2');
    expect(bundles(s.ai2Battlefield[0])).toMatchObject([{ C: 1 }]);
  });
  it('recognizes old and current Caverns wording without accepting an incomplete replacement', () => {
    const c = card('Gemstone Caverns', 'player'), line = c.rulesText.split('\n')[0];
    expect(openingHandClauseServed({ ...c, rulesText: line })).toBe(true);
    expect(openingHandClauseServed({ ...c, rulesText: line.replace('this card', c.name).replace("you're not the starting player", "you're not playing first") })).toBe(true);
    expect(openingHandClauseServed({ ...c, rulesText: line.split(' If you do')[0] })).toBe(false);
  });
});
