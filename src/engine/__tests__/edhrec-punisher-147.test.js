// EDHREC cluster 147 — the punishers and the Courts' monarch branch. A player
// loses life (or is dealt damage) unless they sacrifice a permanent or discard
// cards: Torment of Hailfire, Painful Quandary, Tergrid's Lantern, Rottenmouth
// Viper, Court of Ambition, Mogis. "If you're the monarch, … instead": Court
// of Ambition, Court of Grace. Every oracle string is real Scryfall text.
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-punisher-147.json';
import { fourSeatState, human } from './deckd.fixture';
import { compileAbilities, compiledSpellEffects, decisionServedTrigger, decisionServedActivated, stackedEffectRequired, punisherShape } from '../abilities';
import { applyMutations, fireUpkeepEndTriggers } from '../mutations';
import { resolveScriptedItem } from '../resolution';
import { pushSpellToStack } from '../events';
import { resumeRequest } from '../requests';
import { punisherAtomOf } from '../punisherParse';
import { conditionBranchClause } from '../conditionBranches';
import { punisherPolicy } from '../punisher';
import { viewFor, fromView } from '../mirror';
import { resumerFor } from '../resumers';
import { aiSingleTargetFor } from '../sequencedTargets';

let seq = 0;
const card = (name, side = 'ai2', extra = {}) => {
  const printed = fixture.cards.find(c => c.name === name);
  if (!printed) throw new Error(`no fixture card ${name}`);
  return { ...printed, keywords: [...(printed.keywords || [])], instanceId: `${side}_${name.replace(/\W+/g, '_')}_${++seq}`, owner: side,
    enteredAt: seq, counters: {}, tapped: false, summoningSickness: false, ...extra };
};
const token = (side, name = 'Treasure') => ({ instanceId: `${side}_tok_${++seq}`, name, typeLine: 'Token Artifact — Treasure', isToken: true, owner: side,
  keywords: [], counters: {}, rulesText: '{T}, Sacrifice this artifact: Add one mana of any color.', enteredAt: seq });
const ctx = () => ({ tokensData: [] });
const names = cards => (cards || []).map(c => c.name);
const cards = (side, ...list) => list.map(n => card(n, side));
const settle = (s, guard = 12) => {
  for (let k = 0; s.stack.length && !s.pendingResolutionChoice && k < guard; k++) {
    const r = resolveScriptedItem(s, s.stack.at(-1), ctx());
    expect(r.handled, s.stack.at(-1).card.name).toBe(true);
    s = r.state;
  }
  return s;
};
const trigger = name => compileAbilities({ ...card(name), instanceId: 'x' }).find(a => a.kind === 'triggered' && (a.effects || []).some(e => e.kind === 'punisher'));

describe('147: the punishers are read', () => {
  it('reads who faces it, the loss and the options', () => {
    expect(punisherAtomOf('Each opponent loses 3 life unless that player sacrifices a nonland permanent of their choice or discards a card.'))
      .toEqual({ kind: 'punisher', who: 'eachOpponent', life: 3, options: [{ sacrifice: 'nonland permanent' }, { discard: 1 }] });
    expect(punisherAtomOf('that player loses 5 life unless they discard a card')).toEqual({ kind: 'punisher', who: 'subjectController', life: 5, options: [{ discard: 1 }] });
    expect(punisherAtomOf('Target player loses 3 life unless they sacrifice a nonland permanent of their choice or discard a card.'))
      .toMatchObject({ who: 'target', target: 'target player', life: 3 });
    expect(punisherAtomOf('Mogis deals 2 damage to that player unless they sacrifice a creature of their choice.'))
      .toEqual({ kind: 'punisher', who: 'subjectController', damage: 2, options: [{ sacrifice: 'creature' }] });
    expect(punisherAtomOf('each opponent loses 3 life unless they pay {2}')).toBeNull();
    expect(compiledSpellEffects(card('Torment of Hailfire'))[0].effects).toEqual([expect.objectContaining({ kind: 'punisher', repeat: { x: true } })]);
    const viper = trigger('Rottenmouth Viper');
    expect(viper.effects.map(e => e.kind)).toEqual(['counter', 'punisher']);
    expect(viper.effects[1].repeat).toEqual({ counters: 'blight' });
    for (const name of ['Painful Quandary', 'Rottenmouth Viper', 'Mogis, God of Slaughter']) {
      expect(decisionServedTrigger(trigger(name)), name).toBe(true);
      expect(stackedEffectRequired(trigger(name)), name).toBe(true);
    }
    const lantern = card('Tergrid, God of Fright // Tergrid\'s Lantern');
    const tap = compileAbilities({ ...lantern, name: 'Tergrid\'s Lantern', typeLine: 'Legendary Artifact', rulesText: lantern.backRulesText })
      .find(a => a.kind === 'activated' && punisherShape(a));
    expect(decisionServedActivated(tap)).toBe(true);
  });
  it('reads "If you\'re the monarch, … instead" as a branch, and leaves an opening "if you\'re the monarch" to the trigger', () => {
    expect(conditionBranchClause('At the beginning of your upkeep, create a 1/1 white Spirit creature token with flying. If you\'re the monarch, create a 4/4 white Angel creature token with flying instead.'))
      .toEqual({ baseClause: 'At the beginning of your upkeep, create a 1/1 white Spirit creature token with flying.', branches: [{ condition: 'monarch', text: 'create a 4/4 white Angel creature token with flying.', instead: true }] });
    expect(conditionBranchClause('At the beginning of your end step, if you\'re the monarch, draw a card.')).toBeNull();
    const ambition = compileAbilities({ ...card('Court of Ambition'), instanceId: 'x' }).find(a => a.trigger === 'At the beginning of your upkeep');
    expect(ambition.conditionBranches).toEqual([expect.objectContaining({ condition: 'monarch', instead: true,
      effects: [expect.objectContaining({ kind: 'punisher', life: 6, options: [{ discard: 2 }] })] })]);
  });
});

describe('147: the walk', () => {
  it('Torment of Hailfire X=2: each opponent chooses each round — a token, a spare card, or life', () => {
    const s = fourSeatState({ activePlayer: 'ai2', priorityPlayer: 'ai2',
      playerBattlefield: [token('player')], playerHand: [],
      aiHand: cards('ai', 'Island', 'Island', 'Island', 'Island'),
      ai3Hand: [], ai3Life: 12, ai3Battlefield: [card('Sol Ring', 'ai3')] });
    const spell = { ...card('Torment of Hailfire'), xValue: 2 };
    const r = settle({ ...s, stack: [{ instanceId: 'stack_torment', card: spell, controller: 'ai2' }] });
    // The human-less table: player sacrifices its Treasure, then loses 3; ai
    // discards twice; ai3 (12 life) sacrifices Sol Ring, then has nothing but life.
    expect(r.playerBattlefield.filter(c => c.isToken)).toHaveLength(0);
    expect(r.playerLife).toBe(37);
    expect(r.aiHand).toHaveLength(2);
    expect(r.aiLife).toBe(40);
    expect(names(r.ai3Graveyard)).toContain('Sol Ring');
    expect(r.ai3Life).toBe(9);
    expect(r.stack).toEqual([]);
    expect(names(r.ai2Graveyard)).toContain('Torment of Hailfire');
    expect(r.logHistory.filter(l => /^\[Punisher\] "Torment of Hailfire" \(\d of 2\)/.test(l))).toHaveLength(2);
  });
  it('the human is asked the option and then which card; the walk goes on to the next round', () => {
    const h = human(fourSeatState({ activePlayer: 'ai2', priorityPlayer: 'ai2', playerHand: cards('player', 'Opt', 'Island'),
      playerBattlefield: [card('Sol Ring', 'player'), card('Forest', 'player')], aiHand: cards('ai', 'Island', 'Island', 'Island') }), 'player');
    const spell = { ...card('Torment of Hailfire'), xValue: 2 };
    let s = settle({ ...h, stack: [{ instanceId: 'stack_torment', card: spell, controller: 'ai2' }] });
    let q = s.pendingResolutionChoice;
    expect(q).toMatchObject({ kind: 'options', who: 'player', labels: ['Sacrifice a nonland permanent', 'Discard a card', 'Lose 3 life'] });
    s = resumeRequest(s, JSON.parse(JSON.stringify(q)), 1, ctx()).state;
    q = s.pendingResolutionChoice;
    expect(q).toMatchObject({ kind: 'cards', who: 'player', min: 1, max: 1 });
    expect(names(q.cards).sort()).toEqual(['Island', 'Opt']);
    const island = q.cards.find(c => c.name === 'Island').instanceId;
    s = resumeRequest(s, JSON.parse(JSON.stringify(q)), [island], ctx()).state;
    // Round two: asked again (the first round was carried out: Island discarded).
    q = s.pendingResolutionChoice;
    expect(names(s.playerGraveyard)).toContain('Island');
    expect(q.labels).toEqual(['Sacrifice a nonland permanent', 'Discard a card', 'Lose 3 life']);
    s = resumeRequest(s, JSON.parse(JSON.stringify(q)), 0, ctx()).state;
    // One nonland permanent: no second question.
    expect(s.pendingResolutionChoice).toBeFalsy();
    expect(names(s.playerGraveyard)).toContain('Sol Ring');
    expect(s.stack).toEqual([]);
  });
  it('Painful Quandary: the opponent who cast faces it', () => {
    const quandary = card('Painful Quandary');
    const s = fourSeatState({ activePlayer: 'ai3', priorityPlayer: 'ai3', ai2Battlefield: [quandary], ai3Hand: [] , ai3Life: 30 });
    let r = pushSpellToStack(s, { instanceId: 'stack_opt', card: card('Opt', 'ai3'), controller: 'ai3', castFrom: 'hand' }, { ...ctx(), forceStackTriggers: true }).state;
    r = resolveScriptedItem(r, r.stack.at(-1), ctx()).state;
    expect(r.ai3Life).toBe(25);
    expect([r.playerLife, r.aiLife]).toEqual([40, 40]);
  });
  it('Tergrid\'s Lantern: the target player faces it', () => {
    const lantern = { ...card('Tergrid, God of Fright // Tergrid\'s Lantern'), name: 'Tergrid\'s Lantern', typeLine: 'Legendary Artifact' };
    const tap = compileAbilities({ ...lantern, rulesText: lantern.backRulesText }).find(a => a.kind === 'activated' && punisherShape(a));
    const s = fourSeatState({ activePlayer: 'ai2', priorityPlayer: 'ai2', ai2Battlefield: [lantern], ai3Hand: cards('ai3', 'Island', 'Island', 'Island') });
    const r = settle({ ...s, stack: [{ instanceId: 'st_lantern', controller: 'ai2', targetCardId: 'ai3',
      card: { ...lantern, isAbility: true, ability: tap, originalCard: lantern, sourceId: lantern.instanceId } }] });
    expect(r.ai3Hand).toHaveLength(2);
    expect(r.playerHand?.length || 0).toBe(0);
  });
  it('Rottenmouth Viper: a blight counter, then one round per blight counter', () => {
    const viper = card('Rottenmouth Viper', 'ai2', { counters: { blight: 1 } });
    const s = fourSeatState({ activePlayer: 'ai2', priorityPlayer: 'ai2', ai2Battlefield: [viper], playerLife: 40, aiLife: 40, ai3Life: 40 });
    const item = { instanceId: 'st_viper', controller: 'ai2', triggerContext: { eventType: 'attack', subject: viper },
      card: { name: 'Rottenmouth Viper Trigger', isTrigger: true, ability: trigger('Rottenmouth Viper'), originalCard: viper } };
    const r = settle({ ...s, stack: [item] });
    expect(r.ai2Battlefield.find(c => c.instanceId === viper.instanceId).counters.blight).toBe(2);
    expect([r.playerLife, r.aiLife, r.ai3Life]).toEqual([32, 32, 32]);
  });
  it('Mogis: at an opponent\'s upkeep, 2 damage unless they sacrifice a creature', () => {
    const mogis = card('Mogis, God of Slaughter');
    const s = fourSeatState({ activePlayer: 'ai3', priorityPlayer: 'ai3', ai2Battlefield: [mogis], ai3Battlefield: [card('Grizzly Bears', 'ai3')], ai3Life: 8 });
    const item = { instanceId: 'st_mogis', controller: 'ai2', triggerContext: { eventType: 'upkeep', subjectController: 'ai3' },
      card: { name: 'Mogis Trigger', isTrigger: true, ability: trigger('Mogis, God of Slaughter'), originalCard: mogis } };
    const r = settle({ ...s, stack: [item] });
    expect(names(r.ai3Graveyard)).toContain('Grizzly Bears');
    expect(r.ai3Life).toBe(8);
  });
  it('the practice seat never pays its last life while anything else is left', () => {
    const s = fourSeatState({ ai3Life: 3, ai3Hand: cards('ai3', 'Island'), ai3Battlefield: [card('Sol Ring', 'ai3')] });
    const atom = punisherAtomOf('Each opponent loses 3 life unless that player sacrifices a nonland permanent of their choice or discards a card.');
    expect(punisherPolicy(s, 'ai3', atom, [{ kind: 'sacrifice', type: 'nonland permanent' }, { kind: 'discard', n: 1 }, { kind: 'loss' }]).kind).toBe('discard');
  });
});

describe('147: the monarch branch', () => {
  const upkeep = (name, side, monarch, extra = {}) => {
    const court = card(name, side);
    const s = fourSeatState({ activePlayer: side, priorityPlayer: side, [`${side}Battlefield`]: [court], monarch, ...extra });
    const ability = compileAbilities(court).find(a => a.trigger === 'At the beginning of your upkeep');
    return settle({ ...s, stack: [{ instanceId: `st_${court.instanceId}`, controller: side, triggerContext: { eventType: 'upkeep', subjectController: side },
      card: { name: `${name} Trigger`, isTrigger: true, ability, originalCard: court } }] });
  };
  it('Court of Grace makes a Spirit, or an Angel instead while its controller is the monarch', () => {
    expect(upkeep('Court of Grace', 'ai2', 'ai').ai2Battlefield.filter(c => c.isToken).map(c => [c.power, c.toughness].join('/'))).toEqual(['1/1']);
    expect(upkeep('Court of Grace', 'ai2', 'ai2').ai2Battlefield.filter(c => c.isToken).map(c => [c.power, c.toughness].join('/'))).toEqual(['4/4']);
  });
  it('Court of Ambition: 3 life or a card; 6 life or two cards while the monarch', () => {
    const hands = { aiHand: cards('ai', 'Island', 'Island', 'Island', 'Island'), playerHand: [], ai3Hand: [] };
    const plain = upkeep('Court of Ambition', 'ai2', 'ai', hands);
    expect([plain.playerLife, plain.aiHand.length, plain.ai3Life]).toEqual([37, 3, 37]);
    const monarch = upkeep('Court of Ambition', 'ai2', 'ai2', hands);
    expect([monarch.playerLife, monarch.aiHand.length, monarch.ai3Life]).toEqual([34, 2, 34]);
  });
});

describe('147: through the phase machinery (not forced onto the stack)', () => {
  const atUpkeep = (s, side) => settle(fireUpkeepEndTriggers({ ...s, activePlayer: side, priorityPlayer: side, currentPhase: 'upkeep' }, 'upkeep', side, ctx()).state);
  it('Court of Grace and Court of Ambition at their controller\'s upkeep; Mogis at an opponent\'s', () => {
    const grace = atUpkeep(fourSeatState({ ai2Battlefield: [card('Court of Grace')], monarch: 'ai2' }), 'ai2');
    expect(grace.ai2Battlefield.filter(c => c.isToken).map(c => c.name)).toEqual([expect.stringMatching(/Angel/)]);
    const ambition = atUpkeep(fourSeatState({ ai2Battlefield: [card('Court of Ambition')], monarch: 'ai', aiHand: cards('ai', 'Island', 'Island', 'Island') }), 'ai2');
    expect([ambition.playerLife, ambition.aiHand.length, ambition.ai3Life]).toEqual([37, 2, 37]);
    const mogis = atUpkeep(fourSeatState({ ai2Battlefield: [card('Mogis, God of Slaughter')], ai3Life: 30 }), 'ai3');
    expect(mogis.ai3Life).toBe(28);
    expect([mogis.playerLife, mogis.aiLife]).toEqual([40, 40]);
  });
  it('the human facing Painful Quandary after casting is asked, and the item waits', () => {
    const quandary = card('Painful Quandary');
    const h = human(fourSeatState({ activePlayer: 'player', priorityPlayer: 'player', ai2Battlefield: [quandary], playerHand: cards('player', 'Island', 'Island') }), 'player');
    let r = pushSpellToStack(h, { instanceId: 'stack_opt', card: card('Opt', 'player'), controller: 'player', castFrom: 'hand' }, ctx()).state;
    r = resolveScriptedItem(r, r.stack.at(-1), ctx()).state;
    expect(r.pendingResolutionChoice).toMatchObject({ who: 'player', labels: ['Discard a card', 'Lose 5 life'] });
    expect(r.stack.some(i => /Painful Quandary/.test(i.card.name))).toBe(true);
    const done = resumeRequest(r, JSON.parse(JSON.stringify(r.pendingResolutionChoice)), 1, ctx()).state;
    expect(done.playerLife).toBe(35);
    expect(done.stack.some(i => /Painful Quandary/.test(i.card.name))).toBe(false);
  });
});

describe('147: the review', () => {
  const torment = (x, extra = {}) => ({ instanceId: 'stack_torment', controller: 'ai2', card: { ...card('Torment of Hailfire'), xValue: x }, ...extra });
  const lossIndex = q => q.labels.findIndex(l => /^Lose/.test(l));
  it('an ai2 Torment resolved on its seat view asks the human and punishes the right seats once swapped back', () => {
    const h = human(fourSeatState({ activePlayer: 'ai2', priorityPlayer: 'ai2', playerHand: cards('player', 'Island', 'Opt') }), 'player');
    const view = viewFor({ ...h, stack: [torment(1)] }, 'ai2');
    const r = resolveScriptedItem(view, view.stack[0], ctx());
    const real = fromView(r.state, 'ai2');
    const q = real.pendingResolutionChoice;
    expect(q.who).toBe('player');
    expect(q.payload.facingSeats.slice().sort()).toEqual(['ai', 'ai3', 'player']);
    const done = resumeRequest(real, JSON.parse(JSON.stringify(q)), lossIndex(q), ctx()).state;
    expect([done.playerLife, done.aiLife, done.ai2Life, done.ai3Life]).toEqual([37, 37, 40, 37]);
  });
  it('each question of a walk has its own index (the modal starts fresh each round)', () => {
    const h = human(fourSeatState({ activePlayer: 'ai2', priorityPlayer: 'ai2', playerHand: cards('player', 'Island', 'Opt', 'Island') }), 'player');
    let s = settle({ ...h, stack: [torment(2)] });
    const first = s.pendingResolutionChoice;
    s = resumeRequest(s, JSON.parse(JSON.stringify(first)), lossIndex(first), ctx()).state;
    const second = s.pendingResolutionChoice;
    expect(second.payload.index).not.toBe(first.payload.index);
  });
  it('a player who left with the question open is not charged; one with only the loss to take is not asked', () => {
    const h = human(fourSeatState({ activePlayer: 'ai2', priorityPlayer: 'ai2', playerHand: cards('player', 'Island') }), 'player');
    const s = settle({ ...h, stack: [torment(1)] });
    const q = s.pendingResolutionChoice;
    // The player concedes: stamped out of the game, then its open question settles unanswered.
    const gone = { ...s, pendingResolutionChoice: null, seats: { ...s.seats, player: { ...s.seats.player, eliminated: true } } };
    const walked = resumerFor('punisher')(JSON.parse(JSON.stringify(q)), ctx()).settle(gone, []);
    expect(walked.playerLife).toBe(40);
    expect(walked.stack).toEqual([]);
    expect([walked.aiLife, walked.ai3Life]).toEqual([37, 37]);
    const bare = human(fourSeatState({ activePlayer: 'ai2', priorityPlayer: 'ai2', playerHand: [], playerBattlefield: [] }), 'player');
    const r = settle({ ...bare, stack: [torment(1)] });
    expect(r.pendingResolutionChoice).toBeFalsy();
    expect(r.playerLife).toBe(37);
  });
  it('a player dropped to 0 in round one still faces round two; the state-based actions wait for the spell', () => {
    const s = fourSeatState({ activePlayer: 'ai2', priorityPlayer: 'ai2', ai3Life: 3, ai3Hand: [], ai3Battlefield: [] });
    const r = settle({ ...s, stack: [torment(2)] });
    expect(r.logHistory.some(l => /^\[Punisher\] "Torment of Hailfire" \(2 of 2\):.*AI3 loses 3 life/.test(l))).toBe(true);
    expect(r.ai3Life).toBe(-3);
  });
  it('a punisher spell exiled by its permission is exiled even after a question paused it', () => {
    const h = human(fourSeatState({ activePlayer: 'ai2', priorityPlayer: 'ai2', playerHand: cards('player', 'Island', 'Opt') }), 'player');
    const s = settle({ ...h, stack: [torment(1, { exileOnResolve: true })] });
    const q = s.pendingResolutionChoice;
    const done = resumeRequest(s, JSON.parse(JSON.stringify(q)), lossIndex(q), ctx()).state;
    expect(names(done.ai2Exile)).toContain('Torment of Hailfire');
    expect(names(done.ai2Graveyard)).not.toContain('Torment of Hailfire');
  });
  it('a round\'s triggers wait for the whole resolution: Pitiless Plunderer\'s Treasure is not there for round two', () => {
    const plunderer = card('Pitiless Plunderer', 'ai'), bears = card('Grizzly Bears', 'ai');
    const s = fourSeatState({ activePlayer: 'ai2', priorityPlayer: 'ai2', aiLife: 12, aiHand: [], aiBattlefield: [plunderer, bears] });
    const r = resolveScriptedItem({ ...s, stack: [torment(2)] }, torment(2), ctx()).state;
    const round2 = r.logHistory.find(l => /^\[Punisher\] "Torment of Hailfire" \(2 of 2\)/.test(l));
    expect(round2).toMatch(/AI sacrifices "Pitiless Plunderer"/);
    expect(r.aiBattlefield.filter(c => /Treasure/.test(c.name))).toHaveLength(0);
    // The Plunderer's trigger waits on the stack for after the spell.
    expect(r.stack.some(i => /Pitiless Plunderer/.test(i.card.name))).toBe(true);
  });
  it('Rottenmouth Viper flickered in response: no counter on the new object; the rounds read the one that triggered', () => {
    const viper = card('Rottenmouth Viper', 'ai2', { counters: { blight: 1 } });
    const back = { ...viper, enteredAt: 999, counters: {} };
    const s = fourSeatState({ activePlayer: 'ai2', priorityPlayer: 'ai2', ai2Battlefield: [back] });
    const item = { instanceId: 'st_viper2', controller: 'ai2', triggerContext: { eventType: 'attack', subject: viper },
      card: { name: 'Rottenmouth Viper Trigger', isTrigger: true, ability: trigger('Rottenmouth Viper'), originalCard: viper } };
    const r = settle({ ...s, stack: [item] });
    expect(r.ai2Battlefield.find(c => c.instanceId === viper.instanceId).counters.blight || 0).toBe(0);
    expect(r.playerLife).toBe(36);
  });
  it('Torment of Scarabs from the curse scan (no ability on the item) is served', () => {
    const scarabs = card('Torment of Scarabs', 'ai2', { attachedToPlayer: 'ai3' });
    const s = fourSeatState({ ai2Battlefield: [scarabs], ai3Life: 30, ai3Hand: [], ai3Battlefield: [] });
    const fired = fireUpkeepEndTriggers({ ...s, activePlayer: 'ai3', priorityPlayer: 'ai3', currentPhase: 'upkeep' }, 'upkeep', 'ai3', ctx()).state;
    const r = settle(fired);
    expect(r.ai3Life).toBe(27);
    expect([r.playerLife, r.aiLife, r.ai2Life]).toEqual([40, 40, 40]);
  });
  it('Tergrid\'s Lantern aims at the opponent with the least life; "that player" on a spell is no punisher shape', () => {
    const lantern = { ...card('Tergrid, God of Fright // Tergrid\'s Lantern'), name: 'Tergrid\'s Lantern', typeLine: 'Legendary Artifact' };
    const tap = compileAbilities({ ...lantern, rulesText: lantern.backRulesText }).find(a => a.kind === 'activated' && punisherShape(a));
    const s = fourSeatState({ ai2Battlefield: [lantern], playerLife: 20, aiLife: 9, ai3Life: 15 });
    expect(aiSingleTargetFor(s, 'ai2', tap, lantern)).toEqual({ targetCardId: 'ai' });
    expect(punisherShape({ kind: 'spell', effects: [punisherAtomOf('that player loses 5 life unless they discard a card')] })).toBeNull();
    expect(conditionBranchClause(fixture.cards.find(c => c.name === 'Court of Vantress').rulesText.split('\n')[1])).toBeNull();
  });
});

