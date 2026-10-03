import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-copies-313.json';
import { fourSeatState, SEATS, human } from './deckd.fixture';
import { compileAbilities, compiledSpellTargetSpec } from '../abilities';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';
import { resolveScriptedItem } from '../resolution';
import { applyMutations } from '../mutations';
import { answerResolutionChoice } from '../resolutionChoices';
import { chooseZoneTriggerTarget } from '../zoneTargets';

let seq = 0;
const card = (name, owner, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${owner}_cp_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, ...extra });
const act = (s, who, action) => fromView(applyAiAction(viewFor(s, who), swapAction(action, who, 'ai')).state, who);
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionChoice && !n.pendingResolutionCast && !n.pendingZoneTarget; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const pool = over => ({ W: 0, U: 0, B: 0, R: 0, G: 0, C: 0, ...over });
const board = (who, over = {}) => ({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }),
  ...Object.fromEntries(SEATS.map(s => [s + 'Library', Array.from({ length: 6 }, () => card('Island', s))])), ...over });
const ENGINE = SEATS.filter(s => s !== 'player');
const thalias = (s, who) => s[who + 'Battlefield'].filter(c => c.name === 'Thalia, Guardian of Thraben');

describe('the reads (EDHREC cluster 313)', () => {
  it('reads the copies and the offered draw', () => {
    const expansion = card('Expansion // Explosion', 'ai');
    const spec = compiledSpellTargetSpec({ ...expansion, ...expansion.cardFaces[0] });
    expect(spec?.legal(card('Lightning Bolt', 'ai'))).toBe(true);
    expect(spec?.legal({ ...card('Divination', 'ai'), manaCost: '{3}{U}{U}{U}', cmc: 6, manaValue: 6 })).toBe(false);
    expect(compileAbilities(card('Storm of Saruman', 'ai')).find(a => a.kind === 'triggered')).toMatchObject({ castOrdinal: 2, effects: [{ kind: 'copySpell', subject: 'it', notLegendary: true, mayRetarget: true }] });
    expect(compileAbilities(card('Double Major', 'ai'))[0].effects).toMatchObject([{ kind: 'targetedStackCopy', types: ['creatureSpell'], notLegendary: true }]);
    expect(compileAbilities(card('Tataru Taru', 'ai')).find(a => a.kind === 'triggered').effects).toMatchObject([{ kind: 'draw', who: 'you', amount: 1 }, { kind: 'offeredDraw', amount: 1 }]);
  });
});

describe('copies and an offered draw (EDHREC cluster 313)', () => {
  it.each(ENGINE)("%s: Storm of Saruman copies the second spell, a legend's copy a token that isn't legendary", who => {
    const storm = card('Storm of Saruman', who), thalia = card('Thalia, Guardian of Thraben', who);
    const s0 = board(who, { [who + 'Battlefield']: [storm], [who + 'Hand']: [thalia], [who + 'ManaPool']: pool({ W: 1, C: 1 }),
      spellsCastThisTurn: { [who]: { all: 1, noncreature: 1 } } });
    const s = drain(act(s0, who, { type: 'CAST_SPELL', cardId: thalia.instanceId }));
    const both = thalias(s, who);
    expect(both).toHaveLength(2);
    expect(both.find(c => c.isToken)?.typeLine).not.toMatch(/Legendary/);
  });

  it.each(ENGINE)("%s: Double Major copies its controller's creature spell, not legendary", who => {
    const major = card('Double Major', who), thalia = card('Thalia, Guardian of Thraben', who);
    const s0 = board(who, { [who + 'Hand']: [thalia, major], [who + 'ManaPool']: pool({ W: 1, G: 2, U: 2, C: 2 }) });
    const cast = act(s0, who, { type: 'CAST_SPELL', cardId: thalia.instanceId });
    const item = cast.stack.find(i => i.card.instanceId === thalia.instanceId);
    const s = drain(act({ ...cast, priorityPlayer: who }, who, { type: 'CAST_SPELL', cardId: major.instanceId, targetCardId: item.instanceId }));
    const both = thalias(s, who);
    expect(both).toHaveLength(2);
    expect(both.find(c => c.isToken)?.typeLine).not.toMatch(/Legendary/);
  });

  it.each(ENGINE)("%s: Tataru Taru draws, and the opponent it targets draws too — off its own turn, a Treasure", who => {
    const tataru = card('Tataru Taru', who);
    const s0 = board(who, { [who + 'Hand']: [tataru] });
    const s = drain(applyMutations(s0, [{ type: 'MOVE_CARD', cardId: tataru.instanceId, to: 'battlefield', controller: who }], who, { forceStackTriggers: true }));
    expect(s[who + 'Hand']).toHaveLength(1);
    expect(SEATS.filter(seat => seat !== who).reduce((n, seat) => n + s[seat + 'Hand'].length, 0)).toBe(1);
    expect(s[who + 'Battlefield'].some(c => c.isToken && /Treasure/.test(c.name))).toBe(true);
  });
});

describe('the human decides (EDHREC cluster 313)', () => {
  it("is asked, controlling Tataru Taru, which opponent it offers the card to", () => {
    // The offer has a target, so the entry trigger goes on the stack rather
    // than resolving inline without one.
    const tataru = card('Tataru Taru', 'player');
    const s0 = human(board('player', { playerHand: [tataru] }), 'player');
    const entered = applyMutations(s0, [{ type: 'MOVE_CARD', cardId: tataru.instanceId, to: 'battlefield', controller: 'player' }], 'player');
    expect(entered.pendingZoneTarget).toMatchObject({ controller: 'player' });
    const s = drain(chooseZoneTriggerTarget(entered, 'ai'));
    expect(s.playerHand).toHaveLength(1);
    expect(s.aiHand).toHaveLength(1);
    expect(s.playerBattlefield.some(c => c.isToken && /Treasure/.test(c.name) && c.tapped)).toBe(true);
  });

  it("is asked whether to take Tataru Taru's card, and may decline", () => {
    const tataru = card('Tataru Taru', 'ai');
    const s0 = human(board('ai', { aiHand: [tataru] }), 'player');
    const entered = applyMutations(s0, [{ type: 'MOVE_CARD', cardId: tataru.instanceId, to: 'battlefield', controller: 'ai' }], 'ai', { forceStackTriggers: true });
    const aimed = drain({ ...entered, stack: entered.stack.map(i => i.card?.originalCard?.name === 'Tataru Taru' ? { ...i, targetCardId: 'player', zoneTargetAnnounced: true, awaitingZoneTarget: false } : i) });
    expect(aimed.pendingResolutionChoice).toMatchObject({ resumeKey: 'offeredDraw', who: 'player' });
    const declined = answerResolutionChoice(aimed, 1);
    expect(declined.playerHand).toHaveLength(0);
    expect(declined.aiHand).toHaveLength(1);
  });
});
