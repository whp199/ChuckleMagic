import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-activation-color-203.json';
import { fourSeatState, SEATS } from './deckd.fixture';
import { compileAbilities, manaCostOf } from '../abilities';
import { solveManaPayment } from '../../services/rules';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';
import { resolveScriptedItem } from '../resolution';
import { computeStatics } from '../statics';
let seq = 0;
const card = (name, owner, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${owner}_color_${++seq}`, owner,
  tapped: false, summoningSickness: false, ...extra });
const setup = who => {
  const s = fourSeatState(); s.activePlayer = who; s.priorityPlayer = who;
  s[who + 'Battlefield'] = [card('Throne of Eldraine', who, { chosenColor: 'Black' })];
  s[who + 'Library'] = Array.from({ length: 5 }, () => card('Forest', who));
  return s;
};
const ability = c => compileAbilities(c).find(a => a.activationManaColor === 'chosen');
const activate = (s, who) => { const c = s[who + 'Battlefield'][0];
  return fromView(applyAiAction(viewFor(s, who), swapAction({ type: 'ACTIVATE_ABILITY', cardId: c.instanceId, abilityId: ability(c).id }, who, 'ai')).state, who); };
describe('activation spending only the chosen color', () => {
  it.each(SEATS)('%s spends exactly the chosen color and draws on resolution', who => {
    let s = setup(who); s[who + 'ManaPool'] = { B: 3, R: 6 };
    expect(ability(s[who + 'Battlefield'][0]).effects).toMatchObject([{ kind: 'draw', amount: 2 }]);
    s = activate(s, who); expect(s.stack).toHaveLength(1); expect(s[who + 'ManaPool']).toMatchObject({ B: 0, R: 6 });
    expect(s[who + 'Battlefield'][0].tapped).toBe(true);
    s = resolveScriptedItem(s, s.stack[0]).state; expect(s[who + 'Hand']).toHaveLength(2);
  });
  it.each(SEATS)('%s cannot substitute other colors, colorless mana, or the Throne’s restricted spell mana', who => {
    for (const pool of [{ R: 3 }, { C: 3 }, { B: 2, R: 1 }]) {
      const s = setup(who); s[who + 'ManaPool'] = pool;
      const done = activate(s, who); expect(done.stack).toHaveLength(0); expect(done[who + 'Battlefield'][0].tapped).toBe(false);
    }
    const s = setup(who), c = s[who + 'Battlefield'][0];
    const cost = manaCostOf(ability(c), s, who);
    const pool = { B: 4, lots: [{ id: 'restricted', mana: { B: 4 }, source: c, restriction: { monocoloredOfChosenColor: true } }] };
    expect(solveManaPayment(cost, pool, [], 0, { abilitySource: c, staticsMap: computeStatics(s) }).ok).toBe(false);
  });
  it('applies generic activation discounts before enforcing the color and permits other colors to activate mana filters', () => {
    const s = setup('ai2'), c = s.ai2Battlefield[0]; s.ai2Battlefield.push(card('Forensic Gadgeteer', 'ai2'));
    const cost = manaCostOf(ability(c), s, 'ai2'); expect(cost.generic).toBe(2); expect(cost.spendOnlyColor).toBe('B');
    expect(solveManaPayment(cost, { B: 2 }, [], 0, {}).ok).toBe(true);
    expect(solveManaPayment(cost, { B: 1, R: 1 }, [], 0, {}).ok).toBe(false);
    const filter = { instanceId: 'filter', name: 'Filter', typeLine: 'Artifact', rulesText: '{1}, {T}: Add {B}{B}.', tapped: false };
    const payment = solveManaPayment(cost, { R: 1 }, [filter]); expect(payment.ok).toBe(true); expect(payment.poolSpend.R).toBe(1);
  });
  it('refuses an unstamped color, re-reads the live choice, and retains excess production', () => {
    const s = setup('ai2'), c = s.ai2Battlefield[0]; delete c.chosenColor;
    expect(solveManaPayment(manaCostOf(ability(c), s, 'ai2'), { B: 10 }, []).ok).toBe(false);
    c.chosenColor = 'Green'; const cost = manaCostOf(ability(c), s, 'ai2');
    const source = { instanceId: 'bloom', name: 'Bloom', typeLine: 'Artifact', rulesText: '{T}: Add {G}{G}{G}{G}.', tapped: false };
    const payment = solveManaPayment(cost, {}, [source]); expect(payment.ok).toBe(true); expect(payment.leftover.G).toBe(1);
  });
});
