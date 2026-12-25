// EDHREC cluster 557 — the bending leftovers: waterbend as a cost outside an
// activation (a spell's additional cost, a payment as it resolves, ward),
// earthbend with a count or a rider on "that land", airbend in its other
// forms and firebending granted until end of turn. The four Avatar keyword
// actions were served in their main forms (clusters 216 and 217); each form
// here extends that reader. Real Scryfall text.
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-bending-557.json';
import { fourSeatState, SEATS, human } from './deckd.fixture';
import { compileAbilities, compiledSpellEffects, additionalCastCostOptions, additionalCastManaCost } from '../abilities';
import { castWaterbendPaid } from '../bargain';
import { resolveScriptedItem } from '../resolution';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';
import { generateDummyActions } from '../../services/dummyAi';
import { validateAiAction } from '../../services/aiValidation';
import { addCosts, parseManaCost, solveManaPayment } from '../../services/rules';
import { maxHandSizeFor } from '../handSize';
import { wardCosts } from '../targeting';
import { observeTargetEvents } from '../targetEvents';
import { aiMayAim } from '../sequencedTargets';
import { resumeRequest } from '../requests';
import { computeStatics, effectiveStats, castForbiddenBySource } from '../statics';
import { progressPhase } from '../../services/gameEngine';
import { declareAttackers } from '../attackers';
import { emptyManaAtBoundary } from '../manaPool';
import { stripUntilEndOfTurn } from '../temporary';
import { effectiveTypeLine } from '../replacements';
import { applyMutations } from '../mutations';
import { getManaProduction } from '../../services/rules';

let seq = 0;
const card = (name, owner, extra = {}) => {
  const base = fixture.cards.find(c => c.name === name || c.name.startsWith(`${name} // `)); expect(base, name).toBeTruthy();
  return { ...base, instanceId: `${owner}_bd_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, tapped: false, ...extra };
};
const ctx = { forceStackTriggers: true };
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionChoice && !n.pendingZoneTarget; i++) { const r = resolveScriptedItem(n, n.stack.at(-1), ctx); if (!r.state) break; n = r.state; } return n; };
const ENGINE = SEATS.filter(s => s !== 'player');
const names = cards => (cards || []).map(c => c.name);
const fallback = s => s.logHistory.some(l => /\[Enactor\]|\[Validator\]|Could not resolve/.test(l));
const foeOf = who => SEATS.find(s => s !== who);
const many = (n, name, who, extra = {}) => Array.from({ length: n }, () => card(name, who, extra));
const table = (who, hand, over = {}) => ({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main2' }),
  [who + 'Hand']: hand.map(n => card(n, who)), [who + 'Library']: many(12, 'Island', who), ...over });
const practice = (s, who) => (generateDummyActions(viewFor(s, who)).actions || []).map(a => swapAction(a, who, 'ai')).find(a => a.type === 'CAST_SPELL');
const act = (s, who, action) => fromView(applyAiAction(viewFor(s, who), swapAction(action, who, 'ai'), ctx).state, who);
const valid = (s, who, action) => validateAiAction(viewFor(s, who), swapAction(action, who, 'ai')).ok;
const tapped = (s, who) => names(s[who + 'Battlefield'].filter(c => c.tapped)).sort();

describe('waterbend as a cost (EDHREC cluster 557)', () => {
  it('reads "As an additional cost to cast this spell, (you may) waterbend {N}" as more mana with a waterbend part; {X} and the rest stay unread', () => {
    const extra = n => compileAbilities(card(n, 'ai')).find(a => a.kind === 'additionalCost');
    expect(extra('Spirit Water Revival')).toMatchObject({ keyword: 'waterbend', costs: [{ kind: 'choice', waterbend: true, declined: 1, labels: ['Waterbend {6}', "Don't waterbend"],
      options: [[{ kind: 'mana', cost: { generic: 6, waterbend: true, improvise: true, waterbendCap: 6 } }], []] }] });
    expect(extra('Water Whip').costs).toEqual([{ kind: 'mana', cost: expect.objectContaining({ generic: 5, waterbend: true, waterbendCap: 5 }) }]);
    expect(extra('Katara, Seeking Revenge').costs[0].labels).toEqual(['Waterbend {2}', "Don't waterbend"]);
    expect(compiledSpellEffects(card('Spirit Water Revival', 'ai'))[0].effects).toMatchObject([{ kind: 'conditional', condition: { kind: 'additionalCostPaid' },
      then: [{ kind: 'shuffleGraveyardIn' }, { kind: 'draw', amount: 7 }, { kind: 'noMaxHandSize' }], otherwise: [{ kind: 'draw', amount: 2 }] }]);
    expect(compileAbilities(card('Katara, Seeking Revenge', 'ai'))[1].effects).toMatchObject([{ kind: 'draw', amount: 1 },
      { kind: 'conditional', condition: { kind: 'additionalCostPaid' }, then: [], otherwise: [{ kind: 'discard', amount: 1 }] }]);
    // The sum keeps the waterbend part apart: {U}{U} and Waterbend {5} is seven mana, five of it helpable.
    const whip = additionalCastManaCost(card('Water Whip', 'ai'), table('ai', []), 'ai');
    expect(addCosts(parseManaCost('{U}{U}'), whip)).toMatchObject({ generic: 5, pips: { U: 2 }, waterbend: true, waterbendCap: 5 });
    expect(addCosts(parseManaCost('{1}'), parseManaCost('{2}')).waterbend).toBeUndefined();
  });

  it.each(ENGINE)('%s waterbends {6} for Spirit Water Revival with its creatures and an artifact: its graveyard goes back, it draws seven and keeps them all', who => {
    const helpers = [...many(4, 'Grizzly Bears', who), card('Ornithopter', who), card('Llanowar Elves', who, { summoningSickness: true })];
    const s = table(who, ['Spirit Water Revival'], { [who + 'Battlefield']: [...many(3, 'Island', who), ...helpers], [who + 'Graveyard']: many(3, 'Hill Giant', who) });
    const action = practice(s, who);
    expect(action).toMatchObject({ additionalCostChoices: [0] });
    expect(valid(s, who, action)).toBe(true);
    const onStack = act(s, who, action);
    expect([onStack.stack.map(i => [i.card.name, i.card.additionalCostPaid]), onStack[who + 'Battlefield'].every(c => c.tapped), castWaterbendPaid(s[who + 'Hand'][0], s, who, [0])])
      .toEqual([[['Spirit Water Revival', true]], true, true]);
    const done = drain(onStack);
    expect([done[who + 'Hand'].length, done[who + 'Graveyard'].length, done[who + 'Library'].length, names(done[who + 'Exile']), maxHandSizeFor(done, who), fallback(done)])
      .toEqual([7, 0, 8, ['Spirit Water Revival'], Infinity, false]);
    // Five helpers are one short: it casts the spell for two cards instead.
    const short = { ...s, [who + 'Battlefield']: [...many(3, 'Island', who), ...helpers.slice(1)] };
    const plain = practice(short, who);
    expect(plain.additionalCostChoices).toEqual([1]);
    const drew = drain(act(short, who, plain));
    expect([drew[who + 'Hand'].length, drew[who + 'Graveyard'].length, tapped(drew, who)]).toEqual([2, 3, ['Island', 'Island', 'Island']]);
  });

  it.each(ENGINE)('%s pays the mandatory waterbend {5} of Water Whip and Benevolent River Spirit with five creatures, never with a helper for the {U}{U}', who => {
    const s = table(who, ['Water Whip'], { [who + 'Battlefield']: [...many(2, 'Island', who), ...many(5, 'Grizzly Bears', who)] });
    const action = practice(s, who);
    expect(action).toMatchObject({ cardId: s[who + 'Hand'][0].instanceId });
    const done = drain(act(s, who, action));
    expect([tapped(done, who).length, done[who + 'Hand'].length, names(done[who + 'Graveyard']), fallback(done)]).toEqual([7, 2, ['Water Whip'], false]);
    const spirit = table(who, ['Benevolent River Spirit'], { [who + 'Battlefield']: [...many(2, 'Island', who), ...many(4, 'Grizzly Bears', who), card('Ornithopter', who)] });
    const entered = drain(act(spirit, who, practice(spirit, who)));
    expect([names(entered[who + 'Battlefield'].filter(c => !c.tapped)), tapped(entered, who).length, fallback(entered)]).toEqual([['Benevolent River Spirit'], 7, false]);
    // Four helpers are one short: the Spirit stays in hand.
    const four = { ...spirit, [who + 'Battlefield']: [...many(2, 'Island', who), ...many(4, 'Grizzly Bears', who)] };
    expect(practice(four, who)).toBeUndefined();
    // The {U}{U} is not waterbend's: six creatures and one Island cannot pay.
    const cost = addCosts(parseManaCost('{U}{U}'), additionalCastManaCost(s[who + 'Hand'][0], s, who));
    const field = [card('Island', who), ...many(6, 'Grizzly Bears', who)];
    expect(solveManaPayment(cost, s[who + 'ManaPool'], field, 0, { battlefield: field, spell: s[who + 'Hand'][0] }).ok).toBe(false);
    const enough = [...many(2, 'Island', who), ...many(5, 'Grizzly Bears', who)];
    expect(solveManaPayment(cost, s[who + 'ManaPool'], enough, 0, { battlefield: enough, spell: s[who + 'Hand'][0] })).toMatchObject({ ok: true, waterbent: 5 });
  });

  it.each(ENGINE)('%s: Katara, Seeking Revenge waterbent draws and keeps the card; cast plainly it draws, then discards', who => {
    const paid = table(who, ['Katara, Seeking Revenge', 'Hill Giant'], { [who + 'Battlefield']: [...many(4, 'Island', who), ...many(2, 'Ornithopter', who)] });
    const action = practice(paid, who);
    expect(action).toMatchObject({ cardId: paid[who + 'Hand'][0].instanceId, additionalCostChoices: [0] });
    const done = drain(act(paid, who, action));
    const katara = done[who + 'Battlefield'].find(c => c.name === 'Katara, Seeking Revenge');
    expect([katara.additionalCostPaid, done[who + 'Hand'].length, done[who + 'Graveyard'].length, fallback(done)]).toEqual([true, 2, 0, false]);
    const plain = drain(act(paid, who, { ...action, additionalCostChoices: [1] }));
    expect([plain[who + 'Battlefield'].find(c => c.name === 'Katara, Seeking Revenge').additionalCostPaid, plain[who + 'Hand'].length, plain[who + 'Graveyard'].length]).toEqual([undefined, 1, 1]);
  });

  it.each(ENGINE)('%s: Ruinous Waterbending waterbent shrinks every creature and gains 1 life for each that dies this turn; unpaid, no life', who => {
    const foe = foeOf(who);
    const s = table(who, ['Ruinous Waterbending'], { [who + 'Battlefield']: [...many(3, 'Swamp', who), ...many(4, 'Ornithopter', who), card('Craw Wurm', who)],
      [foe + 'Battlefield']: [...many(2, 'Grizzly Bears', foe), card('Hill Giant', foe)] });
    const action = practice(s, who);
    expect(action.additionalCostChoices).toEqual([0]);
    const done = drain(act(s, who, action));
    expect([names(done[foe + 'Battlefield']), names(done[who + 'Battlefield'].filter(c => !/Swamp/.test(c.name))), done[who + 'Life'], fallback(done)])
      .toEqual([['Hill Giant'], ['Craw Wurm'], 46, false]);
    const plain = drain(act(s, who, { ...action, additionalCostChoices: [1] }));
    expect([names(plain[foe + 'Battlefield']), plain[who + 'Life']]).toEqual([['Hill Giant'], 40]);
  });

  it('before its own combat an engine seat does not tap its creatures for an optional waterbend; the human is offered both branches', () => {
    const s = table('ai', ['Ruinous Waterbending'], { currentPhase: 'main1', aiBattlefield: [...many(3, 'Swamp', 'ai'), ...many(4, 'Grizzly Bears', 'ai')] });
    expect(practice(s, 'ai')?.additionalCostChoices).toEqual([1]);
    expect(practice({ ...s, currentPhase: 'main2' }, 'ai')?.additionalCostChoices).toEqual([0]);
    const h = human(table('player', ['Ruinous Waterbending'], { playerBattlefield: [...many(3, 'Swamp', 'player'), ...many(4, 'Grizzly Bears', 'player')] }), 'player');
    const [group] = additionalCastCostOptions(h.playerHand[0], h, 'player');
    expect(group.options.map(o => [o.label, o.available, o.manaCost])).toEqual([['Waterbend {4}', true, '{4}'], ["Don't waterbend", true, null]]);
  });

  it.each(ENGINE)('%s: Waterbending Lesson draws three, then waterbends {2} with two creatures rather than discard; with nothing to tap it discards', who => {
    const lesson = card('Waterbending Lesson', who);
    const spell = (field, hand = []) => ({ ...table(who, []), [who + 'Battlefield']: field, [who + 'Hand']: hand,
      stack: [{ instanceId: `stack_${lesson.instanceId}`, card: lesson, controller: who, targetCardId: null, countered: false }] });
    const paid = drain(spell(many(2, 'Grizzly Bears', who)));
    expect([paid[who + 'Hand'].length, paid[who + 'Graveyard'].length, tapped(paid, who), fallback(paid)]).toEqual([3, 1, ['Grizzly Bears', 'Grizzly Bears'], false]);
    expect(paid.logHistory.some(l => /\[Pay-gate\] "Waterbending Lesson": \w+ pays \(waterbend \{2\}\)\./.test(l))).toBe(true);
    // One creature cannot pay {2}: the discard.
    const shed = drain(spell([card('Grizzly Bears', who)]));
    expect([shed[who + 'Hand'].length, names(shed[who + 'Graveyard']).length, tapped(shed, who)]).toEqual([2, 2, []]);
  });

  it('the human is asked: waterbend {2}, or discard a card', () => {
    const s = human(table('player', []), 'player');
    const lesson = card('Waterbending Lesson', 'player');
    const r = resolveScriptedItem({ ...s, playerBattlefield: many(2, 'Grizzly Bears', 'player'),
      stack: [{ instanceId: 'stack_lesson', card: lesson, controller: 'player', targetCardId: null, countered: false }] }, { instanceId: 'stack_lesson', card: lesson, controller: 'player', targetCardId: null, countered: false }, ctx);
    expect(r.requests[0]).toMatchObject({ type: 'payGate', manaCost: '{2}', waterbend: true, costLabel: 'waterbend {2}', declineLabel: 'Discard a card',
      declineMutations: [{ type: 'DISCARD', amount: 1 }] });
    expect(r.requests[0].preMutations).toMatchObject([{ type: 'DRAW_CARDS', amount: 3 }]);
  });

  // Review — a Treasure is sacrificed for mana only when nothing else pays
  // (0.7.3 S5): an improvise or waterbend payment taps it as an artifact first.
  describe('Treasures are kept while helpers can pay', () => {
    const treasure = who => ({ instanceId: `${who}_treasure_${++seq}`, owner: who, name: 'Treasure', typeLine: 'Token Artifact — Treasure', isToken: true,
      rulesText: '{T}, Sacrifice this artifact: Add one mana of any color.', counters: {}, tapped: false, summoningSickness: false, enteredAt: seq });
    const pool = { W: 0, U: 0, B: 0, R: 0, G: 0, C: 0 };
    const eaten = s => s.logHistory.filter(l => /sacrific/i.test(l) && /"Treasure"/.test(l)).length;
    const treasuresLeft = (s, who) => s[who + 'Battlefield'].filter(c => c.name === 'Treasure').length;

    it('an improvise cost taps Treasures as artifacts rather than sacrificing them; a colored pip only a Treasure can make still sacrifices one', () => {
      const field = [card('Island', 'ai'), treasure('ai'), treasure('ai')];
      const paid = solveManaPayment({ ...parseManaCost('{2}{U}'), improvise: true }, pool, field, 0, { battlefield: field, allowTokenSelfSac: true });
      expect([paid.ok, paid.improvise.map(c => c.name), paid.tapPlan.some(t => t.sacrifice)]).toEqual([true, ['Treasure', 'Treasure'], false]);
      const blue = solveManaPayment({ ...parseManaCost('{U}{U}'), improvise: true }, pool, field, 0, { battlefield: field, allowTokenSelfSac: true });
      expect([blue.ok, blue.tapPlan.filter(t => t.sacrifice).length]).toEqual([true, 1]);
    });

    it.each(ENGINE)('%s pays a waterbend ward, a waterbend gate and a waterbend spell by tapping its Treasures, never sacrificing them', who => {
      const owner = foeOf(who), unagi = card('The Unagi of Kyoshi Island', owner);
      const field = [...Array.from({ length: 4 }, () => treasure(who)), ...many(4, 'Grizzly Bears', who)];
      const s = observeTargetEvents({ ...fourSeatState({ activePlayer: who, priorityPlayer: who }), [owner + 'Battlefield']: [unagi], [who + 'Battlefield']: field,
        stack: [{ instanceId: `stack_bolt_${++seq}`, controller: who, card: card('Lightning Bolt', who), targetCardId: unagi.instanceId }] });
      const warded = resolveScriptedItem(s, s.stack.at(-1), ctx).state;
      expect([warded.stack.filter(i => !i.countered).map(i => i.card.name), treasuresLeft(warded, who), tapped(warded, who)])
        .toEqual([['Lightning Bolt'], 4, ['Treasure', 'Treasure', 'Treasure', 'Treasure']]);
      const lesson = card('Waterbending Lesson', who);
      const gate = drain({ ...table(who, []), [who + 'Battlefield']: [treasure(who), treasure(who), ...many(2, 'Grizzly Bears', who)],
        stack: [{ instanceId: `stack_${lesson.instanceId}`, card: lesson, controller: who, targetCardId: null, countered: false }] });
      expect([treasuresLeft(gate, who), gate[who + 'Hand'].length, tapped(gate, who)]).toEqual([2, 3, ['Treasure', 'Treasure']]);
      const whip = table(who, ['Water Whip'], { [who + 'Battlefield']: [...many(2, 'Island', who), ...Array.from({ length: 5 }, () => treasure(who)), ...many(5, 'Grizzly Bears', who)] });
      const cast = drain(act(whip, who, practice(whip, who)));
      expect([treasuresLeft(cast, who), cast[who + 'Hand'].length, cast[who + 'Battlefield'].filter(c => c.name === 'Grizzly Bears' && c.tapped).length, eaten(cast)]).toEqual([5, 2, 0, 0]);
    });

    it('the human who pays a waterbend ward keeps their Treasures', () => {
      const unagi = card('The Unagi of Kyoshi Island', 'ai');
      const s = observeTargetEvents(human({ ...fourSeatState({ activePlayer: 'player', priorityPlayer: 'player' }), aiBattlefield: [unagi],
        playerBattlefield: [...Array.from({ length: 4 }, () => treasure('player')), ...many(4, 'Grizzly Bears', 'player')],
        stack: [{ instanceId: `stack_bolt_${++seq}`, controller: 'player', card: card('Lightning Bolt', 'player'), targetCardId: unagi.instanceId }] }, 'player'));
      const r = resolveScriptedItem(s, s.stack.at(-1), ctx);
      const paid = resumeRequest(r.state || s, r.requests[0], 0, ctx).state;
      expect([paid.stack.filter(i => !i.countered).map(i => i.card.name), treasuresLeft(paid, 'player'), paid.playerBattlefield.filter(c => c.name === 'Grizzly Bears' && c.tapped).length])
        .toEqual([['Lightning Bolt'], 4, 0]);
    });
  });

  describe('Ward—Waterbend {4} (The Unagi of Kyoshi Island)', () => {
    // `who` aims a Lightning Bolt at `target`; the ward trigger goes on the stack.
    const bolted = (state, who, target) => observeTargetEvents({ ...state, stack: [{ instanceId: `stack_bolt_${++seq}`, controller: who, card: card('Lightning Bolt', who), targetCardId: target.instanceId }] });
    it('is a ward of four mana the payer\'s artifacts and creatures may help pay; an engine seat does not aim at it', () => {
      const unagi = card('The Unagi of Kyoshi Island', 'ai2');
      expect(wardCosts(unagi)).toEqual([{ waterbend: 4 }]);
      expect([aiMayAim(unagi, 'ai2', 'ai', computeStatics(fourSeatState({ ai2Battlefield: [unagi] }))), aiMayAim(unagi, 'ai2', 'ai2')]).toEqual([false, true]);
      const s = bolted(fourSeatState({ activePlayer: 'ai', ai2Battlefield: [unagi] }), 'ai', unagi);
      expect(s.stack.at(-1)).toMatchObject({ ward: { cost: 4, waterbend: true, who: 'ai' }, card: { rulesText: 'Ward — waterbend {4}' } });
    });

    it.each(ENGINE)('%s pays it with a Mountain and three creatures and the Bolt stays; with two creatures it cannot, and the Bolt is countered', who => {
      const owner = foeOf(who), unagi = card('The Unagi of Kyoshi Island', owner);
      const base = { ...fourSeatState({ activePlayer: who, priorityPlayer: who }), [owner + 'Battlefield']: [unagi] };
      const s = bolted({ ...base, [who + 'Battlefield']: [card('Mountain', who), ...many(3, 'Grizzly Bears', who)] }, who, unagi);
      const paid = resolveScriptedItem(s, s.stack.at(-1), ctx).state;
      expect([paid.stack.map(i => [i.card.name, !!i.countered]), tapped(paid, who)]).toEqual([[['Lightning Bolt', false]], ['Grizzly Bears', 'Grizzly Bears', 'Grizzly Bears', 'Mountain']]);
      expect(paid.logHistory.at(-1)).toMatch(/\[Ward\] \w+ pays waterbend \{4\} for "Lightning Bolt"\./);
      const t = bolted({ ...base, [who + 'Battlefield']: [card('Mountain', who), ...many(2, 'Grizzly Bears', who)] }, who, unagi);
      const countered = resolveScriptedItem(t, t.stack.at(-1), ctx).state;
      expect([countered.stack.filter(i => !i.countered).map(i => i.card.name), tapped(countered, who)]).toEqual([[], []]);
    });

    it('the human is asked whether to pay, and paying taps their creatures', () => {
      const unagi = card('The Unagi of Kyoshi Island', 'ai');
      const s = bolted(human({ ...fourSeatState({ activePlayer: 'player', priorityPlayer: 'player' }), aiBattlefield: [unagi], playerBattlefield: many(4, 'Grizzly Bears', 'player') }, 'player'), 'player', unagi);
      const r = resolveScriptedItem(s, s.stack.at(-1), ctx);
      expect(r.requests[0]).toMatchObject({ type: 'chooseOne', who: 'player', labels: ['Pay waterbend {4}', 'Do not pay'], resumeKey: 'wardPayment' });
      const paid = resumeRequest(r.state || s, r.requests[0], 0, ctx).state;
      expect([paid.stack.filter(i => !i.countered).map(i => i.card.name), tapped(paid, 'player').length]).toEqual([['Lightning Bolt'], 4]);
    });
  });
});

describe('earthbend with a count or a rider on that land (EDHREC cluster 557)', () => {
  const trigger = (source, who, ability, extra = {}) => ({ instanceId: `trig_${++seq}`, controller: who, isTrigger: true,
    card: { instanceId: `trig_card_${seq}`, isTrigger: true, name: source.name, originalCard: source, ability }, ...extra });
  const land = (s, who, c) => s[who + 'Battlefield'].find(x => x.instanceId === c.instanceId);

  it('reads "X is the amount of mana spent to cast her", "That land becomes an Island …" and "If that spell is a Lesson, put an additional +1/+1 counter on that land"', () => {
    expect(compileAbilities(card('Toph, Greatest Earthbender', 'ai'))[0].effects).toMatchObject([{ kind: 'earthbend', amount: 'X', xFrom: { kind: 'selfManaSpent' }, target: 'land you control' }]);
    const saga = compileAbilities({ ...card('The Legend of Kyoshi', 'ai'), ...card('The Legend of Kyoshi', 'ai').cardFaces?.[0] });
    expect(saga.find(a => a.stage?.n === 2).effects).toMatchObject([{ kind: 'earthbend', amount: 'X', xFrom: { kind: 'count', zone: 'hand' }, addTypes: ['Island'] }]);
    expect(compileAbilities(card('Toph, Hardheaded Teacher', 'ai'))[1]).toMatchObject({ trigger: 'Whenever you cast a spell', confidence: 'parsed',
      effects: [{ kind: 'earthbend', amount: 1, subjectTypeBonus: { type: 'Lesson', amount: 1 } }] });
    // Two earthbends in one ability ask for two targets, which no spell or trigger session asks: unread.
    expect([compileAbilities(card('Cracked Earth Technique', 'ai'))[0], compileAbilities(card('Dai Li Agents', 'ai'))[0]].map(a => a.effects.some(e => e.kind === 'unparsed'))).toEqual([true, true]);
  });

  it.each(ENGINE)('%s casts Toph, Greatest Earthbender for four mana: its land becomes a 4/4; put onto the battlefield uncast, X is 0', who => {
    const s = table(who, ['Toph, Greatest Earthbender'], { currentPhase: 'main1', [who + 'Battlefield']: [card('Mountain', who), card('Forest', who), ...many(2, 'Plains', who)] });
    const done = drain(act(s, who, practice(s, who)));
    const toph = done[who + 'Battlefield'].find(c => c.name === 'Toph, Greatest Earthbender');
    const bent = done[who + 'Battlefield'].find(c => c.earthbentOf);
    expect([toph.entryManaSpent, effectiveStats(done, bent), bent.counters['+1/+1'], fallback(done)]).toMatchObject([4, { power: 4, toughness: 4 }, 4, false]);
    // Put onto the battlefield without being cast, no mana was spent: X is 0, and the 0/0 land dies and returns tapped.
    const toph2 = card('Toph, Greatest Earthbender', who), forest = card('Forest', who);
    const put = drain(applyMutations({ ...table(who, []), [who + 'Battlefield']: [forest], [who + 'Graveyard']: [toph2] },
      [{ type: 'MOVE_CARD', cardId: toph2.instanceId, to: 'battlefield', controller: who }], who, ctx));
    const back = put[who + 'Battlefield'].find(c => c.name === 'Forest');
    expect([put[who + 'Battlefield'].find(c => c.name === 'Toph, Greatest Earthbender').entryManaSpent, back.earthbentOf, back.tapped]).toEqual([undefined, undefined, true]);
  });

  it.each(ENGINE)('%s: The Legend of Kyoshi\'s chapter II earthbends X = the cards in hand, and the land is an Island too, tapping for {U}', who => {
    const saga = card('The Legend of Kyoshi', who, { counters: { lore: 1 } }), forest = card('Forest', who);
    const s = { ...table(who, ['Hill Giant', 'Opt', 'Shock']), [who + 'Battlefield']: [saga, forest] };
    // The second lore counter: chapter II, aimed at the seat's land.
    const done = drain(applyMutations(s, [{ type: 'ADD_COUNTER', cardId: saga.instanceId, counterType: 'lore', amount: 1 }], who, ctx));
    const bent = land(done, who, forest), statics = computeStatics(done);
    expect([effectiveTypeLine(bent, statics), effectiveStats(done, bent).power, bent.permanentAddedTypes, fallback(done)]).toEqual(['Basic Land Creature — Forest Island', 3, ['Island'], false]);
    expect(getManaProduction(bent, { staticsMap: statics }).options.map(o => Object.keys(o.bundle).filter(k => o.bundle[k] > 0).join(''))).toEqual(['G', 'U']);
    // It leaves and returns: a plain Forest again.
    const back = drain(applyMutations(done, [{ type: 'MOVE_CARD', cardId: forest.instanceId, to: 'graveyard', destroy: true }], who, ctx));
    expect([effectiveTypeLine(land(back, who, forest), computeStatics(back)), land(back, who, forest).tapped]).toEqual(['Basic Land — Forest', true]);
  });

  it.each(ENGINE)('%s: Toph, Hardheaded Teacher puts one more counter on the land when the spell cast is a Lesson', who => {
    const toph = card('Toph, Hardheaded Teacher', who), forest = card('Forest', who), mountain = card('Mountain', who);
    const ability = compileAbilities(toph)[1];
    const s = { ...table(who, []), [who + 'Battlefield']: [toph, forest, mountain] };
    const lesson = drain({ ...s, stack: [trigger(toph, who, ability, { targetCardId: forest.instanceId, triggerContext: { eventType: 'cast', subject: card('Waterbending Lesson', who), subjectController: who } })] });
    const plain = drain({ ...s, stack: [trigger(toph, who, ability, { targetCardId: mountain.instanceId, triggerContext: { eventType: 'cast', subject: card('Opt', who), subjectController: who } })] });
    expect([land(lesson, who, forest).counters['+1/+1'], land(plain, who, mountain).counters['+1/+1'], fallback(lesson)]).toEqual([2, 1, false]);
  });
});

describe('airbend in its other forms (EDHREC cluster 557)', () => {
  // `by` aims `spellName` at `target`; the becomes-target triggers go on the stack.
  const aimed = (state, by, target, spellName = 'Lightning Bolt') => observeTargetEvents({ ...state,
    stack: [{ instanceId: `stack_${++seq}`, controller: by, card: card(spellName, by), targetCardId: target.instanceId }] }, ctx);

  it('reads Monk Gyatso\'s "you may airbend that creature" as the optional exile of the creature the trigger saw, with its owner\'s {2} cast', () => {
    expect(compileAbilities(card('Monk Gyatso', 'ai'))[0]).toMatchObject({ trigger: 'Whenever another creature you control becomes the target of a spell or ability',
      effects: [{ kind: 'exileTarget', target: 'that', optional: true, castWindow: { airbend: true } }], confidence: 'parsed' });
    // A spell on the stack airbent (Aang, Swift Savior) and two creatures beside a target player (Whirlwind Technique) stay unread.
    expect([compileAbilities(card('Aang, Swift Savior', 'ai')).find(a => /Aang enters/.test(a.trigger || '')).effects[0].kind,
      compileAbilities(card('Whirlwind Technique', 'ai'))[1].effects[0].kind]).toEqual(['unparsed', 'unparsed']);
  });

  it.each(ENGINE)('%s: Monk Gyatso airbends its Grizzly Bears away from an opponent\'s Lightning Bolt — the Bolt has no target — but not from its own Shock', who => {
    const foe = foeOf(who), monk = card('Monk Gyatso', who), bears = card('Grizzly Bears', who);
    const s = { ...fourSeatState({ activePlayer: foe, priorityPlayer: foe }), [who + 'Battlefield']: [monk, bears] };
    const bolted = aimed(s, foe, bears);
    expect(bolted.stack.map(i => i.card.originalCard?.name || i.card.name)).toEqual(['Lightning Bolt', 'Monk Gyatso']);
    const done = drain(bolted);
    const exiled = done[who + 'Exile'].find(c => c.instanceId === bears.instanceId);
    expect([names(done[who + 'Battlefield']), exiled?.castPermission, done.stack, fallback(done)])
      .toMatchObject([['Monk Gyatso'], { by: who, airbend: true, altCost: '{2}' }, [], false]);
    expect(done.logHistory.some(l => /\[May\] "Monk Gyatso": \w+ takes it/.test(l))).toBe(true);
    // Its own Shock at its own Bears: it keeps the creature where it is. They die once the Shock is done and put away (CR 608.2n, 704.3).
    const own = drain(aimed({ ...s, activePlayer: who, priorityPlayer: who }, who, bears, 'Shock'));
    expect([names(own[who + 'Battlefield']), names(own[who + 'Graveyard'])]).toEqual([['Monk Gyatso'], ['Shock', 'Grizzly Bears']]);
    // The Monk itself is not "another creature".
    expect(aimed(s, foe, monk).stack.map(i => i.card.originalCard?.name || i.card.name)).toEqual(['Lightning Bolt']);
  });

  it.each(ENGINE)('%s: Appa, Steadfast Guardian airbends its Toph (an entry worth casting again for {2}), not its Bears; Toph cast from exile makes an Ally', who => {
    const toph = card('Toph, Greatest Earthbender', who), bears = card('Grizzly Bears', who);
    const s = table(who, ['Appa, Steadfast Guardian'], { [who + 'Battlefield']: [toph, bears, ...many(4, 'Plains', who)] });
    expect(compileAbilities(s[who + 'Hand'][0])[2].effects).toMatchObject([{ kind: 'fixedTargets', action: 'exile', airbend: true, min: 0, ownSideOnly: true, excludeSelf: true }]);
    const done = drain(act(s, who, practice(s, who)));
    const exiled = done[who + 'Exile'].find(c => c.instanceId === toph.instanceId);
    expect([names(done[who + 'Battlefield'].filter(c => !/Plains/.test(c.name))), exiled?.castPermission, fallback(done)])
      .toMatchObject([['Grizzly Bears', 'Appa, Steadfast Guardian'], { by: who, airbend: true, altCost: '{2}' }, false]);
    const again = drain(act({ ...done, [who + 'ManaPool']: { W: 0, U: 0, B: 0, R: 0, G: 0, C: 2 } }, who, { type: 'CAST_SPELL', cardId: toph.instanceId }));
    expect(names(again[who + 'Battlefield']).filter(n => /Toph|Ally/.test(n)).sort()).toEqual(['Ally Token', 'Toph, Greatest Earthbender']);
  });

  it('the human is asked whether to airbend the creature', () => {
    const monk = card('Monk Gyatso', 'player'), bears = card('Grizzly Bears', 'player');
    const s = aimed(human({ ...fourSeatState({ activePlayer: 'ai', priorityPlayer: 'ai' }), playerBattlefield: [monk, bears] }, 'player'), 'ai', bears);
    const r = resolveScriptedItem(s, s.stack.at(-1), ctx);
    expect(r.requests[0]).toMatchObject({ type: 'mayGate', sourceCardName: 'Monk Gyatso', subject: { instanceId: bears.instanceId } });
  });
});

describe("Avatar's Wrath — airbend all other creatures (EDHREC cluster 557)", () => {
  it('reads both lines: the spared target and every other creature airbent; the restriction until its caster\'s next turn', () => {
    expect(compiledSpellEffects(card("Avatar's Wrath", 'ai')).map(a => a.effects)).toMatchObject([[{ kind: 'airbendAll', target: 'creature', targetMin: 0 }],
      [{ kind: 'handOnlyCastsUntilNextTurn' }], [{ kind: 'exileSelfSpell' }]]);
  });

  it.each(ENGINE)('%s spares its Craw Wurm and airbends every other creature; until its next turn its opponents cannot cast theirs from exile, it can', who => {
    const foe = foeOf(who), wurm = card('Craw Wurm', who), bears = card('Grizzly Bears', who), angel = card('Serra Angel', foe);
    const s = table(who, ["Avatar's Wrath"], { [who + 'Battlefield']: [wurm, bears, ...many(4, 'Plains', who)], [foe + 'Battlefield']: [angel, card('Hill Giant', foe)] });
    const action = practice(s, who);
    expect(action).toMatchObject({ targetCardId: wurm.instanceId });
    const done = drain(act(s, who, action));
    expect([names(done[who + 'Battlefield'].filter(c => !/Plains/.test(c.name))), done[foe + 'Battlefield'], names(done[who + 'Exile']).sort(), fallback(done)])
      .toEqual([['Craw Wurm'], [], ["Avatar's Wrath", 'Grizzly Bears'], false]);
    const exiledAngel = done[foe + 'Exile'].find(c => c.instanceId === angel.instanceId);
    expect(exiledAngel.castPermission).toMatchObject({ by: foe, airbend: true, altCost: '{2}' });
    // On the opponent's turn the Angel stays in exile; the caster's own Bears may be cast.
    const theirs = { ...done, activePlayer: foe, priorityPlayer: foe, currentPhase: 'main1', [foe + 'ManaPool']: { W: 0, U: 0, B: 0, R: 0, G: 0, C: 2 } };
    expect([castForbiddenBySource(theirs, foe, exiledAngel)?.why, act(theirs, foe, { type: 'CAST_SPELL', cardId: angel.instanceId }).stack]).toEqual(['zone', []]);
    expect(castForbiddenBySource(theirs, who, done[who + 'Exile'].find(c => c.name === 'Grizzly Bears'))).toBeNull();
    expect(castForbiddenBySource(theirs, foe, card('Opt', foe))).toBeNull();
    // With nothing of theirs to take it is held; with more of its own to lose than theirs, too.
    const bare = table(who, ["Avatar's Wrath"], { [who + 'Battlefield']: [card('Grizzly Bears', who), ...many(4, 'Plains', who)] });
    const costly = table(who, ["Avatar's Wrath"], { [who + 'Battlefield']: [wurm, card('Hill Giant', who), card('Serra Angel', who), ...many(4, 'Plains', who)], [foe + 'Battlefield']: [card('Grizzly Bears', foe)] });
    expect([practice(bare, who), practice(costly, who)]).toEqual([undefined, undefined]);
  });

  it('the restriction ends as its caster\'s next turn begins', () => {
    const locked = applyMutations(fourSeatState({ activePlayer: 'ai' }), [{ type: 'FORBID_OPPONENT_CASTS_OUTSIDE_HAND', controller: 'ai', sourceName: "Avatar's Wrath" }], 'ai');
    expect(locked.handOnlyCastLocks).toEqual([{ seat: 'ai', source: "Avatar's Wrath" }]);
    let n = { ...locked, activePlayer: 'ai3', priorityPlayer: 'ai3', currentPhase: 'cleanup' };
    for (let i = 0; i < 6 && n.activePlayer !== 'player'; i++) n = progressPhase(n);
    expect([n.activePlayer, n.handOnlyCastLocks]).toEqual(['player', [{ seat: 'ai', source: "Avatar's Wrath" }]]);
    n = { ...n, currentPhase: 'cleanup' };
    for (let i = 0; i < 6 && n.activePlayer !== 'ai'; i++) n = progressPhase(n);
    expect([n.activePlayer, n.handOnlyCastLocks]).toEqual(['ai', []]);
  });
});

describe('firebending granted until end of turn (EDHREC cluster 557)', () => {
  // Declare `source` an attacker at the next seat and resolve its trigger(s).
  const fire = (s, who, source) => drain(declareAttackers({ ...s, currentPhase: 'declareAttackers' }, who, [{ cardId: source.instanceId, defender: foeOf(who) }]).state);
  const grants = (s, who) => s[who + 'Battlefield'].filter(c => (c.tempTriggeredAbilities || []).some(g => g.kind === 'attackFirebending'))
    .map(c => [c.name, c.tempTriggeredAbilities.filter(g => g.kind === 'attackFirebending').map(g => g.amount)]);

  it('reads the grant on a target, a pumped target and each creature you control (with a counter on it)', () => {
    expect(compileAbilities(card('Fire Nation Palace', 'ai')).find(a => a.kind === 'activated' && a.effects[0].kind !== 'mana').effects)
      .toMatchObject([{ kind: 'targetGrant', target: 'creature you control', firebending: 4 }]);
    expect(compileAbilities(card('Fire Nation Turret', 'ai'))[0].effects).toMatchObject([{ kind: 'targetPumpGrant', power: 2, toughness: 0, firebending: 2, targetMin: 0 }]);
    expect(compiledSpellEffects(card("Sozin's Comet", 'ai'))[0].effects).toMatchObject([{ kind: 'massGrant', filter: 'each', firebending: 5 }]);
    expect(compileAbilities(card('Iroh, Dragon of the West', 'ai')).find(a => /beginning of combat/.test(a.trigger || '')).effects).toMatchObject([{ kind: 'massGrant', firebending: 2, withAnyCounter: true }]);
    // "has firebending 2 as long as …" is a conditional static grant: unread.
    expect(compileAbilities(card('Fire Nation Cadets', 'ai')).some(a => a.keyword === 'firebending')).toBe(false);
  });

  it.each(ENGINE)('%s casts Sozin\'s Comet: each of its creatures attacks for five red mana that lasts the combat; the grant is gone at end of turn', who => {
    const bears = card('Grizzly Bears', who), wurm = card('Craw Wurm', who);
    const s = table(who, ["Sozin's Comet"], { [who + 'Battlefield']: [bears, wurm, ...many(5, 'Mountain', who)] });
    const done = drain(act(s, who, practice(s, who)));
    expect([grants(done, who), fallback(done)]).toEqual([[['Grizzly Bears', [5]], ['Craw Wurm', [5]]], false]);
    const fired = fire(done, who, bears);
    expect([fired[who + 'ManaPool'].R, fired[who + 'ManaPool'].lots]).toEqual([5, [expect.objectContaining({ untilEndOfCombat: true })]]);
    expect(emptyManaAtBoundary(emptyManaAtBoundary(fired[who + 'ManaPool'], 1, null, 'combatDamage'), 1, null, 'main2').R || 0).toBe(0);
    expect((stripUntilEndOfTurn(fired[who + 'Battlefield'].find(c => c.name === 'Grizzly Bears')).tempTriggeredAbilities || []).length).toBe(0);
  });

  it.each(ENGINE)('%s: Iroh grants firebending 2 to its creatures with counters only; Fire Nation Turret pumps one; Fire Nation Palace grants 4', who => {
    const iroh = card('Iroh, Dragon of the West', who), bears = card('Grizzly Bears', who, { counters: { '+1/+1': 1 } }), wurm = card('Craw Wurm', who);
    const s = { ...table(who, []), [who + 'Battlefield']: [iroh, bears, wurm] };
    const ability = compileAbilities(iroh).find(a => /beginning of combat/.test(a.trigger || ''));
    const combat = { eventType: 'beginCombat', subjectController: who };
    const item = { instanceId: `trig_${++seq}`, controller: who, isTrigger: true, triggerContext: combat, card: { instanceId: `tc_${seq}`, isTrigger: true, name: iroh.name, originalCard: iroh, ability } };
    expect(grants(drain({ ...s, stack: [item] }), who)).toEqual([['Grizzly Bears', [2]]]);
    const turret = card('Fire Nation Turret', who);
    const shot = drain({ ...s, [who + 'Battlefield']: [turret, wurm], stack: [{ instanceId: `trig_${++seq}`, controller: who, isTrigger: true, targetCardId: wurm.instanceId, triggerContext: combat,
      card: { instanceId: `tc_${seq}`, isTrigger: true, name: turret.name, originalCard: turret, ability: compileAbilities(turret)[0] } }] });
    expect([grants(shot, who), effectiveStats(shot, shot[who + 'Battlefield'].find(c => c.name === 'Craw Wurm')).power]).toEqual([[['Craw Wurm', [2]]], 8]);
    const palace = card('Fire Nation Palace', who);
    const grant = compileAbilities(palace).find(a => a.kind === 'activated' && a.effects[0].kind === 'targetGrant');
    const lit = drain(act({ ...s, [who + 'Battlefield']: [palace, wurm, card('Mountain', who), card('Mountain', who)] }, who,
      { type: 'ACTIVATE_ABILITY', cardId: palace.instanceId, abilityId: grant.id, targetCardId: wurm.instanceId }));
    expect([grants(lit, who), fire(lit, who, wurm)[who + 'ManaPool'].R]).toEqual([[['Craw Wurm', [4]]], 4]);
  });
});
