// 0.101: an unread card that says "target player" or "target opponent" has its
// player settled before the model is asked. With three or four seats nobody
// was recorded, so the model saw no hand, its moves were refused and the card
// did nothing. Every card here goes onto the stack through the engine.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { enactorSight, readEnactorReply, settleTargetPlayer, targetPlayersOf } from '../enactorSight';
import { compileEnactResolutionPrompt } from '../gemini';
import { applyAiAction } from '../../engine/aiExecutor';
import { viewFor, fromView, swapAction } from '../../engine/mirror';
import { applyEnactorResolution, resolveScriptedItem } from '../../engine/resolution';
import { resumeRequest } from '../../engine/requests';
import { bears, card, fourSeatState, twoSeatState } from './seats-prompts.fixture';

const SEER = ['Thought-Knot Seer', 'Creature — Eldrazi', { manaCost: '{3}{C}', cmc: 4, power: '4', toughness: '4', rulesText: 'When this creature enters, target opponent reveals their hand. You choose a nonland card from it and exile that card.\nWhen this creature leaves the battlefield, target opponent draws a card.' }];
const THERAPY = ['Cabal Therapy', 'Sorcery', { manaCost: '{B}', cmc: 1, rulesText: 'Choose a nonland card name. Target player reveals their hand and discards all cards with that name.\nFlashback—Sacrifice a creature. (You may cast this card from your graveyard for its flashback cost. Then exile it.)' }];
const HEIST = ['Heist of Hands', 'Sorcery', { manaCost: '{B}{B}', cmc: 2, rulesText: 'Target opponent reveals their hand. You choose a nonland card from it. Exile that card.' }];
const GIFT = ['Quiet Lesson', 'Sorcery', { manaCost: '{U}', cmc: 1, rulesText: 'Target player draws cards equal to the number of planets they can name.' }];
const LEYLINE = seat => card(`${seat}_ley`, seat, 'Leyline of Sanctity', 'Enchantment', { rulesText: "You have hexproof. (You can't be the target of spells or abilities your opponents control.)" });

const HANDS = { player: 'Pale Lantern', ai: 'Iron Gale', ai2: 'Night Ledger', ai3: 'Ember Oath' };
const ctx = { forceStackTriggers: true, tokensData: [] };
const seatsOfTable = s => s.turnOrder || ['player', 'ai'];
const table = (by, spell, over = {}, make = fourSeatState) => {
  const s = make({ activePlayer: by, priorityPlayer: by, currentPhase: 'main1', stack: [], logHistory: [], ...over });
  for (const seat of ['player', 'ai', 'ai2', 'ai3']) if (s[`${seat}Hand`]) s[`${seat}Hand`] = [card(`${seat}_h`, seat, HANDS[seat], 'Instant')];
  s[`${by}Hand`] = [...s[`${by}Hand`], card('cast_me', by, spell[0], spell[1], spell[2])];
  s[`${by}ManaPool`] = { W: 9, U: 9, B: 9, R: 9, G: 9, C: 9 };
  return s;
};
/** The spell is cast by `by`, and a creature resolves so that its trigger is the top of the stack. */
const putOnStack = (state, by, targetCardId) => {
  const action = { type: 'CAST_SPELL', cardId: 'cast_me', payMana: {}, ...(targetCardId ? { targetCardId } : {}) };
  let s = fromView(applyAiAction(viewFor(state, by), swapAction(action, by, 'ai'), ctx).state, by);
  expect(s.stack).toHaveLength(1);
  if (/Creature/.test(s.stack[0].card.typeLine)) s = resolveScriptedItem(s, s.stack[0], ctx).state;
  expect(s.stack).toHaveLength(1);
  return s;
};
const unread = (s) => { const probe = resolveScriptedItem(s, s.stack.at(-1), ctx); expect(probe.handled).toBe(false); return s.stack.at(-1); };
const shownHands = (prompt) => Object.entries(HANDS).filter(([, name]) => prompt.includes(name)).map(([seat]) => seat);
const human = (s) => ({ ...s, seats: { ...s.seats, player: { kind: 'human' } } });
const lines = (s) => (s.logHistory || []).join('\n');

describe('a human caster is asked which player, with the player picker', () => {
  it.each([['Thought-Knot Seer', SEER, ['ai', 'ai2', 'ai3'], 'choose an opponent to target'], ['Cabal Therapy', THERAPY, ['player', 'ai', 'ai2', 'ai3'], 'choose a player to target']])('%s', (name, spell, among, words) => {
    const s = human(putOnStack(human(table('player', spell)), 'player')), item = unread(s);
    const asked = settleTargetPlayer(s, item, ctx);
    expect(asked.item).toBeUndefined();
    expect(asked.state.pendingPlayerChoice).toMatchObject({ among, sourceCardName: name, prompt: `"${name}": ${words}` });
    expect(asked.state.stack).toHaveLength(1);
    // Asking twice does not ask again, and the question is plain data.
    expect(settleTargetPlayer(asked.state, asked.state.stack[0], ctx).state).toBe(asked.state);
    const saved = JSON.parse(JSON.stringify(asked.state));

    const answered = resumeRequest(saved, saved.pendingPlayerChoice, 'ai2', ctx).state;
    expect(answered.pendingPlayerChoice).toBeFalsy();
    expect(answered.stack).toHaveLength(1);
    expect(answered.stack[0].targetCardId).toBe('ai2');
    // Recorded once: the item now goes on to the model and is not asked about again.
    expect(settleTargetPlayer(answered, answered.stack[0], ctx)).toBeNull();
    expect(resolveScriptedItem(answered, answered.stack[0], ctx).handled).toBe(false);
    const prompt = compileEnactResolutionPrompt(answered, answered.stack[0]);
    expect(prompt).toContain('[ID: ai2] the player AI2 (40 life)');
    expect(shownHands(prompt)).toEqual(['ai2']);
  });

  it('nothing is asked when one player is legal, and the log says who it is', () => {
    const s = human(putOnStack(human(table('player', SEER, { aiBattlefield: [LEYLINE('ai')], ai3Battlefield: [LEYLINE('ai3')] })), 'player'));
    const aimed = settleTargetPlayer(s, unread(s), ctx);
    expect(aimed.state.pendingPlayerChoice).toBeFalsy();
    expect(aimed.item.targetCardId).toBe('ai2');
    expect(aimed.state.stack[0]).toBe(aimed.item);
    expect(lines(aimed.state)).toContain('[Target] PLAYER targets AI2 with "Thought-Knot Seer".');

    const two = human(putOnStack(human(table('player', SEER, {}, twoSeatState)), 'player'));
    expect(settleTargetPlayer(two, unread(two), ctx).item.targetCardId).toBe('ai');
  });

  it('a hexproof or departed player is not offered, and with nobody left the card does nothing', () => {
    const seer = (over) => human(putOnStack(human(table('player', SEER, over)), 'player'));
    const one = seer({ ai2Battlefield: [LEYLINE('ai2')] });
    expect(settleTargetPlayer(one, unread(one), ctx).state.pendingPlayerChoice.among).toEqual(['ai', 'ai3']);
    const gone = seer({}); gone.seats = { ...gone.seats, ai3: { ...gone.seats.ai3, eliminated: true } };
    expect(settleTargetPlayer(gone, gone.stack[0], ctx).state.pendingPlayerChoice.among).toEqual(['ai', 'ai2']);

    const none = seer({ aiBattlefield: [LEYLINE('ai')], ai2Battlefield: [LEYLINE('ai2')], ai3Battlefield: [LEYLINE('ai3')] });
    const fizzled = settleTargetPlayer(none, unread(none), ctx);
    expect(fizzled.item).toBeUndefined();
    expect(fizzled.state.stack).toEqual([]);
    expect(lines(fizzled.state)).toContain('[Fizzle] "Thought-Knot Seer" resolves with no legal targets and does nothing.');
  });
});

describe('an AI caster uses the engine\'s own choice', () => {
  it.each(['ai', 'ai2', 'ai3'])('%s: an opponent, never itself, the same one every time, and only that hand is shown', by => {
    for (const spell of [SEER, THERAPY]) {
      const s = putOnStack(table(by, spell), by), aimed = settleTargetPlayer(s, unread(s), ctx);
      const target = aimed.item.targetCardId;
      expect(seatsOfTable(s).filter(seat => seat !== by)).toContain(target);
      expect(settleTargetPlayer(s, s.stack[0], ctx).item.targetCardId).toBe(target);
      expect(aimed.state.pendingPlayerChoice).toBeFalsy();
      expect(shownHands(compileEnactResolutionPrompt(aimed.state, aimed.item))).toEqual([target]);
      expect(lines(aimed.state)).toMatch(/\[Target\] AI\d? targets \w+ with "/);
    }
  });

  it('an AI in the first chair chooses for itself, and takes a gift itself', () => {
    const s = putOnStack(table('player', SEER, { seats: { ...fourSeatState().seats, player: { kind: 'ai', personaId: 'chandra' } } }), 'player');
    const aimed = settleTargetPlayer(s, unread(s), ctx);
    expect(aimed.state.pendingPlayerChoice).toBeFalsy();
    expect(['ai', 'ai2', 'ai3']).toContain(aimed.item.targetCardId);
    const gift = putOnStack(table('ai2', GIFT), 'ai2');
    expect(settleTargetPlayer(gift, unread(gift), ctx).item.targetCardId).toBe('ai2');
  });

  it('the model may then take the card it chose, from that hand and no other', () => {
    const s = putOnStack(table('ai', SEER), 'ai'), aimed = settleTargetPlayer(s, unread(s), ctx), target = aimed.item.targetCardId;
    const other = ['ai2', 'ai3', 'player'].find(seat => seat !== target);
    const reply = readEnactorReply(aimed.state, aimed.item, { mutations: [{ type: 'MOVE_CARD', cardId: `${target}_h`, to: 'exile' }, { type: 'MOVE_CARD', cardId: `${other}_h`, to: 'exile' }] });
    expect(reply.accepted.map(m => m.cardId)).toEqual([`${target}_h`]);
    expect(reply.rejected).toHaveLength(1);
    const done = applyEnactorResolution(aimed.state, aimed.item, reply.accepted, ctx);
    const after = done.state || done;
    expect(after[`${target}Exile`].map(c => c.name)).toEqual([HANDS[target]]);
    expect(after[`${other}Hand`].map(c => c.name)).toContain(HANDS[other]);
  });
});

describe('a player the caster has named already', () => {
  it.each([['four seats', fourSeatState], ['two seats', twoSeatState]])('an unread spell aimed at a player reaches the model at %s', (_, make) => {
    // It fizzled: the target check looked for a permanent called "player".
    const s = putOnStack(table('ai', HEIST, {}, make), 'ai', 'player'), item = unread(s);
    expect(item.targetCardId).toBe('player');
    expect(settleTargetPlayer(s, item, ctx)).toBeNull();
    expect(shownHands(compileEnactResolutionPrompt(s, item))).toEqual(['player']);
  });

  it('still does nothing when that player is hexproof, has left, or may not be aimed at', () => {
    const cast = putOnStack(table('ai', HEIST), 'ai', 'player');
    const resolved = (s) => { const r = resolveScriptedItem(s, s.stack[0], ctx); expect(r.handled).toBe(true); return r.state; };
    expect(lines(resolved({ ...cast, playerBattlefield: [LEYLINE('player')] }))).toContain('[Fizzle] "Heist of Hands"');
    expect(lines(resolved({ ...cast, seats: { ...cast.seats, player: { ...cast.seats.player, eliminated: true } } }))).toContain('[Fizzle] "Heist of Hands"');
    expect(lines(resolved({ ...cast, stack: [{ ...cast.stack[0], targetCardId: 'ai' }] }))).toContain('[Fizzle] "Heist of Hands"');
  });
});

describe('texts that ask for no such choice', () => {
  const item = (rulesText, over = {}) => ({ instanceId: 'st', controller: 'ai', card: card('sp', 'ai', 'Tested Spell', 'Sorcery', { rulesText }), ...over });
  const state = fourSeatState({ ai2Battlefield: [bears('ai2_bear', 'ai2')] });
  it.each([
    'Each opponent reveals their hand.',
    'Up to one target player reveals their hand.',
    'Two target players exchange life totals.',
    'Create a token with "When this creature dies, target opponent reveals their hand."',
    'Draw a card. (Target opponent does nothing.)'
  ])('%s', text => expect(settleTargetPlayer(state, item(text), ctx)).toBeNull());

  it('a permanent the caster chose keeps its place, with the player beside it', () => {
    const spell = item('Tap target creature. Target opponent reveals their hand.', { targetCardId: 'ai2_bear' });
    const aimed = settleTargetPlayer({ ...state, stack: [spell] }, spell, ctx).item;
    expect(aimed.targetCardId).toBe('ai2_bear');
    expect(targetPlayersOf(state, aimed)).toEqual([aimed.chosenSeat]);
    expect(enactorSight(state, aimed).hands.map(h => h.seat)).toEqual([aimed.chosenSeat]);
    expect(compileEnactResolutionPrompt({ ...state, stack: [aimed] }, aimed)).toContain(`[ID: ${aimed.chosenSeat}] the player`);
  });
});

describe('the prompt names a targeted player', () => {
  it('and does not call that player gone', () => {
    const ability = { instanceId: 'ab', controller: 'ai', isAbility: true, targetCardId: 'ai3', card: card('lonis', 'ai', 'Lonis, Cryptozoologist', 'Activated Ability', { isAbility: true, rulesText: 'Target opponent reveals the top X cards of their library.' }) };
    const prompt = compileEnactResolutionPrompt(fourSeatState({ stack: [ability] }), ability);
    expect(prompt).toContain('[ID: ai3] the player AI3');
    expect(prompt).not.toContain('no longer in any public zone');
  });
});

describe('the table settles the player before it asks the model', () => {
  const SRC = readFileSync(fileURLToPath(new URL('../../components/Tabletop.jsx', import.meta.url)), 'utf8');
  it('and stops there while the human is choosing', () => {
    const route = SRC.slice(SRC.indexOf('if (noEnactor) { settleWithoutAi(); return; }'));
    const settle = route.indexOf('settleTargetPlayer(gameStateRef.current,'), wait = route.indexOf('if (!aimed.item) return;'), use = route.indexOf('itemToResolve = aimed.item;'), ask = route.indexOf('queryAiEnactor(');
    expect(settle).toBeGreaterThan(-1);
    expect(settle).toBeLessThan(wait);
    expect(wait).toBeLessThan(use);
    expect(use).toBeLessThan(ask);
    // Undo steps back over the choice: the snapshot is taken before it.
    expect(route.indexOf('recordHistory(null, { auto: true });')).toBeLessThan(settle);
  });
});

describe('only what is happening now is aimed', () => {
  const permanent = (id, owner, name, typeLine, rulesText, over = {}) => card(id, owner, name, typeLine, { rulesText, ...over });
  const LIEGE = "Other red creatures you control get +1/+1.\nOther white creatures you control get +1/+1.\nWhenever you cast a red spell, this creature deals 3 damage to target player or planeswalker.\nWhenever you cast a white spell, you gain 3 life.";
  const trigger = (source, triggerContext) => ({ instanceId: `t_${source.instanceId}`, controller: source.owner, isTrigger: true, triggerContext, targetCardId: null, countered: false,
    card: { instanceId: `tc_${source.instanceId}`, name: `${source.name} Trigger`, typeLine: 'Triggered Ability', rulesText: source.rulesText, originalCard: source } });
  const settled = (by, item) => settleTargetPlayer({ ...table(by, HEIST), stack: [item], logHistory: [] }, item, ctx);

  it('a creature entering does not ask for its landfall ability', () => {
    const vinelasher = permanent('vine', 'ai', 'Iridescent Vinelasher', 'Creature — Lizard Assassin', 'Offspring {2} (You may pay an additional {2} as you cast this spell. If you do, when this creature enters, create a 1/1 token copy of it.)\nLandfall — Whenever a land you control enters, this creature deals 1 damage to target opponent.');
    expect(settled('ai', trigger(vinelasher, { eventType: 'etb', subject: vinelasher }))).toBeNull();
    const marauders = permanent('kel', 'ai', 'Keldon Marauders', 'Creature — Human Warrior', 'Vanishing 2\nWhen this creature enters or leaves the battlefield, it deals 1 damage to target player or planeswalker.');
    expect(settled('ai', trigger(marauders, { eventType: 'etb', subject: marauders }))).not.toBeNull();
  });

  it.each([['R', true], ['W', false], ['B', false], [null, false]])('a spell of colour %s sets off the line that names it: %s', (color, aims) => {
    const liege = permanent('liege', 'ai', 'Balefire Liege', 'Creature — Spirit Horror', LIEGE);
    const spell = card('spell', 'ai', 'A Spell', 'Instant', { colors: color ? [color] : [] });
    const result = settled('ai', trigger(liege, { eventType: 'cast', subject: spell }));
    expect(Boolean(result)).toBe(aims);
  });

  it('two different players named on one card are not answered with one', () => {
    const alliance = ['Blessed Alliance', 'Instant', { manaCost: '{1}{W}', cmc: 2, rulesText: 'Escalate {2} (Pay this cost for each mode chosen beyond the first.)\nChoose one or more —\n• Target player gains 4 life.\n• Untap up to two target creatures.\n• Target opponent sacrifices an attacking creature of their choice.' }];
    const item = { instanceId: 's_all', controller: 'ai', targetCardId: null, countered: false, card: card('all', 'ai', ...alliance) };
    expect(settled('ai', item)).toBeNull();
  });

  it.each([['get +3/+3 until end of turn. Untap them', true], ['gain lifelink until end of turn', true], ['get -2/-0 and lose all creature types until end of turn', false]])('an AI caster aims "creatures target player controls %s" at itself: %s', (what, itself) => {
    const s = putOnStack(table('ai', ['Some Command', 'Sorcery', { manaCost: '{B}', cmc: 1, rulesText: `Creatures target player controls ${what}. Then name a planet.` }]), 'ai');
    const done = settleTargetPlayer(s, unread(s), ctx);
    expect(targetPlayersOf(done.state, done.item)).toEqual([itself ? 'ai' : expect.stringMatching(/^(?:player|ai2|ai3)$/)]);
  });

  it.each([
    ['Target player investigates, then names a planet.', true], ['Untap all creatures target player controls, then name a planet.', true],
    ['Prevent the next 1 damage that would be dealt to target player this turn. Name a planet.', true],
    ['Tap all creatures target player controls, then name a planet.', false], ['Untap target land. Target player loses 1 life and names a planet.', false]
  ])('an AI caster reads what the words before the player do as well: %s', (rulesText, itself) => {
    // CR 601.2c — a spell that also targets a land needs one.
    const s = putOnStack(table('ai', ['Some Charm', 'Sorcery', { manaCost: '{B}', cmc: 1, rulesText }], { ai2Battlefield: [card('a_land', 'ai2', 'Island', 'Basic Land — Island')] }), 'ai');
    const done = settleTargetPlayer(s, unread(s), ctx);
    expect(targetPlayersOf(done.state, done.item)).toEqual([itself ? 'ai' : expect.stringMatching(/^(?:player|ai2|ai3)$/)]);
  });
});
