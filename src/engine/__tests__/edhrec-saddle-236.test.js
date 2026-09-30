import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-saddle-236.json';
import { fourSeatState, SEATS } from './deckd.fixture';
import { compileAbilities } from '../abilities';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';
import { resolveScriptedItem } from '../resolution';
import { declareAttackers } from '../attackers';
import { validateCosts, autoCostChoices } from '../abilityCosts';
import { applyMutations } from '../mutations';
import { computeStatics, effectiveStats } from '../statics';
import { hasKeywordWithStatics } from '../../services/rules';
import { generateDummyActions } from '../../services/dummyAi';

let seq = 0;
const card = (name, owner, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${owner}_sd_${++seq}`, owner, summoningSickness: false, enteredAt: 1, ...extra });
const act = (s, who, action) => fromView(applyAiAction(viewFor(s, who), swapAction(action, who, 'ai')).state, who);
const drain = s => { let n = s; for (let i = 0; i < 10 && n.stack.length; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const other = who => (who === 'ai' ? 'ai2' : 'ai');
const saddleOf = c => compileAbilities(c).find(a => a.keyword === 'saddle');
const live = (s, who, id) => s[who + 'Battlefield'].find(c => c.instanceId === id);
const plus = c => c?.counters?.['+1/+1'] || 0;
const board = (who, cards, phase = 'main1') => ({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: phase }), [who + 'Battlefield']: cards });
const saddle = (s, who, mount, riders) => drain(act(s, who, { type: 'ACTIVATE_ABILITY', cardId: mount.instanceId, abilityId: saddleOf(mount).id, costChoices: { 0: riders.map(r => r.instanceId) } }));
const attack = (s, who, ids) => drain(declareAttackers({ ...s, currentPhase: 'declareAttackers' }, who, ids.map(id => ({ cardId: id, defender: other(who) }))).state);

describe('saddle', () => {
  it('compiles Saddle N as a sorcery-speed tap of other creatures, and "attacks while saddled" as a saddled attack trigger', () => {
    const mascot = card('District Mascot', 'ai');
    expect(saddleOf(mascot)).toMatchObject({ kind: 'activated', timing: 'sorcery', costs: [{ kind: 'crew', power: 1, saddle: true }], effects: [{ kind: 'saddle' }] });
    expect(compileAbilities(mascot).find(a => a.whileSaddled)).toMatchObject({ kind: 'triggered', trigger: 'Whenever this creature attacks', effects: [{ kind: 'counter' }] });
  });

  it.each(SEATS)('%s: a saddled District Mascot attacks and grows; unsaddled, it does not', who => {
    const mascot = card('District Mascot', who, { counters: { '+1/+1': 1 } }), bears = card('Grizzly Bears', who);
    const saddled = saddle(board(who, [mascot, bears]), who, mascot, [bears]);
    expect(live(saddled, who, bears.instanceId).tapped).toBe(true);
    expect(live(saddled, who, mascot.instanceId).saddledBy).toEqual([bears.instanceId]);
    const swung = attack(saddled, who, [mascot.instanceId]);
    expect(plus(live(swung, who, mascot.instanceId))).toBe(2);
    const plain = attack(board(who, [mascot, bears]), who, [mascot.instanceId]);
    expect(plus(live(plain, who, mascot.instanceId))).toBe(1);
  });

  it('a Mount cannot saddle itself, needs the power, and saddles only as a sorcery', () => {
    const sunmare = card('Guardian Sunmare', 'ai'), elves = card('Llanowar Elves', 'ai');
    expect(validateCosts(saddleOf(sunmare), sunmare, board('ai', [sunmare, elves]), 'ai').ok).toBe(false);
    const angel = card('Serra Angel', 'ai');
    expect(validateCosts(saddleOf(sunmare), sunmare, board('ai', [sunmare, angel]), 'ai').ok).toBe(true);
    const inCombat = saddle(board('ai', [sunmare, angel], 'beginCombat'), 'ai', sunmare, [angel]);
    expect(live(inCombat, 'ai', angel.instanceId).tapped).toBeFalsy();
    expect(live(inCombat, 'ai', sunmare.instanceId).saddledTurn).toBeUndefined();
  });

  it('a summoning-sick creature may saddle, and the practice seat taps it before an attacker', () => {
    const felidar = card('Bounding Felidar', 'ai'), angel = card('Serra Angel', 'ai'), fresh = card('Grizzly Bears', 'ai', { summoningSickness: true });
    const picks = autoCostChoices(board('ai', [felidar, angel, fresh]), saddleOf(felidar), felidar, 'ai');
    expect(picks[0]).toEqual([fresh.instanceId]);
  });

  it('a Mount that leaves the battlefield forgets it was saddled', () => {
    const mascot = card('District Mascot', 'ai2', { counters: { '+1/+1': 1 } }), bears = card('Grizzly Bears', 'ai2');
    const saddled = saddle(board('ai2', [mascot, bears]), 'ai2', mascot, [bears]);
    const bounced = applyMutations(saddled, [{ type: 'MOVE_CARD', cardId: mascot.instanceId, to: 'hand', controller: 'ai2' }], 'ai2');
    const back = applyMutations(bounced, [{ type: 'MOVE_CARD', cardId: mascot.instanceId, from: 'hand', to: 'battlefield', controller: 'ai2' }], 'ai2');
    const again = live(back, 'ai2', mascot.instanceId);
    expect(again).toBeTruthy();
    expect(again.saddledTurn).toBeUndefined();
    expect(again.saddledBy).toBeUndefined();
  });

  it('saddled lasts the turn: the next turn the Mount is no longer saddled', () => {
    const mascot = card('District Mascot', 'ai3', { counters: { '+1/+1': 1 } }), bears = card('Grizzly Bears', 'ai3');
    const saddled = saddle(board('ai3', [mascot, bears]), 'ai3', mascot, [bears]);
    const later = { ...saddled, turnNumber: (saddled.turnNumber || 1) + 4, ai3Battlefield: saddled.ai3Battlefield.map(c => ({ ...c, tapped: false })) };
    const swung = attack(later, 'ai3', [mascot.instanceId]);
    expect(plus(live(swung, 'ai3', mascot.instanceId))).toBe(1);
  });

  it('Bulwark Ox counters a target; Drover Grizzly gives trample; Guardian Sunmare searches', () => {
    const ox = card('Bulwark Ox', 'ai2'), bears = card('Grizzly Bears', 'ai2'), elves = card('Llanowar Elves', 'ai2');
    const declared = declareAttackers({ ...saddle(board('ai2', [ox, bears, elves]), 'ai2', ox, [elves]), currentPhase: 'declareAttackers' }, 'ai2', [{ cardId: ox.instanceId, defender: 'ai' }]).state;
    const trigger = declared.stack.at(-1);
    const oxRide = drain({ ...declared, stack: [...declared.stack.slice(0, -1), { ...trigger, targetCardId: bears.instanceId }] });
    expect(plus(live(oxRide, 'ai2', bears.instanceId))).toBe(1);
    const unsaddled = declareAttackers({ ...board('ai2', [ox, bears, elves]), currentPhase: 'declareAttackers' }, 'ai2', [{ cardId: ox.instanceId, defender: 'ai' }]).state;
    expect(unsaddled.stack).toHaveLength(0);

    const grizzly = card('Drover Grizzly', 'player'), rider = card('Llanowar Elves', 'player'), friend = card('Grizzly Bears', 'player');
    const trample = attack(saddle(board('player', [grizzly, rider, friend]), 'player', grizzly, [rider]), 'player', [grizzly.instanceId]);
    expect(hasKeywordWithStatics(live(trample, 'player', friend.instanceId), 'trample', computeStatics(trample))).toBe(true);

    const sunmare = card('Guardian Sunmare', 'ai'), angel = card('Serra Angel', 'ai'), ring = card('Sol Ring', 'ai');
    const s = { ...board('ai', [sunmare, angel]), aiLibrary: [card('Forest', 'ai'), ring, card('Plains', 'ai')] };
    const searched = attack(saddle(s, 'ai', sunmare, [angel]), 'ai', [sunmare.instanceId]);
    expect(searched.aiBattlefield.some(c => c.instanceId === ring.instanceId)).toBe(true);
  });

  it('the Mount is the "it" of its trigger: Mustang untaps and grows, Gryff counts Mounts, Felidar gains per creature, Tumblewagg doubles', () => {
    const mustang = card('Brightfield Mustang', 'ai3'), bears3 = card('Grizzly Bears', 'ai3');
    const ran = attack(saddle(board('ai3', [mustang, bears3]), 'ai3', mustang, [bears3]), 'ai3', [mustang.instanceId]);
    expect(live(ran, 'ai3', mustang.instanceId)).toMatchObject({ tapped: false, attacking: true });
    expect(plus(live(ran, 'ai3', mustang.instanceId))).toBe(1);

    const gryff = card('Congregation Gryff', 'player'), mascot = card('District Mascot', 'player', { counters: { '+1/+1': 1 } }), angel = card('Serra Angel', 'player');
    const flew = attack(saddle(board('player', [gryff, mascot, angel]), 'player', gryff, [angel]), 'player', [gryff.instanceId]);
    const { power, toughness } = effectiveStats(flew, live(flew, 'player', gryff.instanceId));
    expect(`${power}/${toughness}`).toBe('3/6');

    const felidar = card('Bounding Felidar', 'ai'), bears = card('Grizzly Bears', 'ai'), elves = card('Llanowar Elves', 'ai');
    const s = board('ai', [felidar, bears, elves]);
    const bounded = attack(saddle(s, 'ai', felidar, [bears]), 'ai', [felidar.instanceId]);
    expect([plus(live(bounded, 'ai', bears.instanceId)), plus(live(bounded, 'ai', elves.instanceId)), plus(live(bounded, 'ai', felidar.instanceId))]).toEqual([1, 1, 0]);
    expect(bounded.aiLife).toBe(s.aiLife + 2);

    const wagg = card('Ornery Tumblewagg', 'ai2'), grown = card('Grizzly Bears', 'ai2', { counters: { '+1/+1': 3 } }), rider = card('Serra Angel', 'ai2');
    const declared = declareAttackers({ ...saddle(board('ai2', [wagg, grown, rider]), 'ai2', wagg, [rider]), currentPhase: 'declareAttackers' }, 'ai2', [{ cardId: wagg.instanceId, defender: 'ai' }]).state;
    const doubled = drain({ ...declared, stack: [...declared.stack.slice(0, -1), { ...declared.stack.at(-1), targetCardId: grown.instanceId }] });
    expect(plus(live(doubled, 'ai2', grown.instanceId))).toBe(6);
  });

  it('the practice AI saddles a Mount with a saddled attack trigger before combat', () => {
    const mascot = card('District Mascot', 'ai', { counters: { '+1/+1': 1 } }), bears = card('Grizzly Bears', 'ai');
    const plan = generateDummyActions(board('ai', [mascot, bears])).actions;
    expect(plan).toContainEqual(expect.objectContaining({ type: 'ACTIVATE_ABILITY', cardId: mascot.instanceId, abilityId: saddleOf(mascot).id }));
  });
});
