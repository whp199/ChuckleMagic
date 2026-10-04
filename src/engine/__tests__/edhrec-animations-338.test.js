import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-animations-338.json';
import { fourSeatState, SEATS, human } from './deckd.fixture';
import { compileAbilities } from '../abilities';
import { resolveScriptedItem } from '../resolution';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView, swapAction } from '../mirror';
import { computeStatics, effectiveStats } from '../statics';
import { effectiveTypeLine } from '../replacements';
import { hasKeywordWithStatics } from '../../services/rules';
import { progressPhase } from '../../services/gameEngine';
import { validateAiAction } from '../../services/aiValidation';

let seq = 0;
const card = (name, owner, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${owner}_an_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, ...extra });
const act = (s, who, action) => fromView(applyAiAction(viewFor(s, who), swapAction(action, who, 'ai')).state, who);
const legal = (s, who, action) => validateAiAction(viewFor(s, who), swapAction(action, who, 'ai')).ok;
const drain = s => { let n = s; for (let i = 0; i < 40 && n.stack.length && !n.pendingResolutionChoice && !n.pendingResolutionCast && !n.pendingZoneTarget; i++) { const r = resolveScriptedItem(n, n.stack.at(-1)); if (!r.state) break; n = r.state; } return n; };
const board = (who, over = {}) => ({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }),
  ...Object.fromEntries(SEATS.map(s => [s + 'Library', Array.from({ length: 8 }, () => card('Island', s))])), ...over });
const ENGINE = SEATS.filter(s => s !== 'player');
const on = (s, seat, c) => s[seat + 'Battlefield'].find(x => x.instanceId === c.instanceId);
const loyalty = c => compileAbilities(c).filter(a => a.kind === 'loyalty');
const activate = (s, who, source, ability, extra = {}) => drain(act(s, who, { type: 'ACTIVATE_ABILITY', cardId: source.instanceId, abilityId: ability.id, ...extra }));
const isCreature = (s, c) => /\bcreature\b/i.test(effectiveTypeLine(c, computeStatics(s)));
// End the active player's turn and begin the next one, until `seat`'s turn begins.
const turnsUntil = (s, seat) => { let n = s; for (let i = 0; i < 5; i++) { n = progressPhase({ ...n, currentPhase: 'end', stack: [] }); if (n.activePlayer === seat) break; } return n; };
const nextTurn = s => progressPhase({ ...s, currentPhase: 'end', stack: [] });

describe('the reads (EDHREC cluster 338)', () => {
  it('reads each animation until its controller\'s next turn', () => {
    expect(loyalty(card('Wrenn and Realmbreaker', 'ai'))[0].effects).toMatchObject([{ kind: 'targetAnimation', target: 'land you control', power: 3, toughness: 3, targetMin: 0, untilNextTurn: true, keywords: ['vigilance', 'hexproof', 'haste'] }]);
    expect(loyalty(card('Nissa, Vital Force', 'ai'))[0].effects).toMatchObject([{ kind: 'tapTarget', untap: true }, { kind: 'targetAnimation', target: 'it', power: 5, untilNextTurn: true }]);
    expect(loyalty(card('Karn, the Great Creator', 'ai'))[0].effects).toMatchObject([{ kind: 'targetAnimation', target: 'noncreature artifact', powerFromTargetMv: true, untilNextTurn: true }]);
  });
});

describe('animations until their controller\'s next turn (EDHREC cluster 338)', () => {
  it.each(ENGINE)("%s: Wrenn and Realmbreaker's land stays a 3/3 through the other turns and ends as its controller's next turn begins", who => {
    const wrenn = card('Wrenn and Realmbreaker', who, { counters: { loyalty: 7 } }), forest = card('Forest', who);
    const s = activate(board(who, { [who + 'Battlefield']: [wrenn, forest] }), who, wrenn, loyalty(wrenn)[0], { targetCardId: forest.instanceId });
    const f = on(s, who, forest);
    expect(isCreature(s, f)).toBe(true);
    expect(effectiveStats(s, f).power).toBe(3);
    expect(['vigilance', 'hexproof', 'haste'].every(kw => hasKeywordWithStatics(f, kw, computeStatics(s)))).toBe(true);
    const later = nextTurn(s);
    expect(later.activePlayer).not.toBe(who);
    expect(isCreature(later, on(later, who, forest))).toBe(true);
    const back = turnsUntil(later, who);
    expect(back.activePlayer).toBe(who);
    expect(isCreature(back, on(back, who, forest))).toBe(false);
  });

  it.each(ENGINE)("%s: Nissa, Vital Force untaps its land and makes it a 5/5 with haste", who => {
    const nissa = card('Nissa, Vital Force', who, { counters: { loyalty: 5 } }), forest = card('Forest', who, { tapped: true });
    const s = activate(board(who, { [who + 'Battlefield']: [nissa, forest] }), who, nissa, loyalty(nissa)[0], { targetCardId: forest.instanceId });
    const f = on(s, who, forest);
    expect(f.tapped).toBe(false);
    expect(isCreature(s, f)).toBe(true);
    expect(effectiveStats(s, f).toughness).toBe(5);
    expect(hasKeywordWithStatics(f, 'haste', computeStatics(s))).toBe(true);
    expect(isCreature(nextTurn(s), on(nextTurn(s), who, forest))).toBe(true);
  });

  it.each(ENGINE)("%s: Karn, the Great Creator makes a noncreature artifact a creature sized by its mana value", who => {
    const karn = card('Karn, the Great Creator', who, { counters: { loyalty: 5 } }), stone = card('Mind Stone', who);
    const s = activate(board(who, { [who + 'Battlefield']: [karn, stone] }), who, karn, loyalty(karn)[0], { targetCardId: stone.instanceId });
    const m = on(s, who, stone);
    expect(isCreature(s, m)).toBe(true);
    expect([effectiveStats(s, m).power, effectiveStats(s, m).toughness]).toEqual([2, 2]);
    // A creature is not a legal target.
    const karn2 = card('Karn, the Great Creator', who, { counters: { loyalty: 5 } }), bears = card('Grizzly Bears', who);
    expect(legal(board(who, { [who + 'Battlefield']: [karn2, bears] }), who, { type: 'ACTIVATE_ABILITY', cardId: karn2.instanceId, abilityId: loyalty(karn2)[0].id, targetCardId: bears.instanceId })).toBe(false);
  });
});

describe('the human decides (EDHREC cluster 338)', () => {
  it("is offered Wrenn and Realmbreaker's +1 with up to one target", () => {
    const wrenn = card('Wrenn and Realmbreaker', 'player', { counters: { loyalty: 7 } });
    const s = human(board('player', { playerBattlefield: [wrenn, card('Forest', 'player')] }), 'player');
    expect(compileAbilities(wrenn, computeStatics(s)).filter(a => a.kind === 'loyalty')[0].effects[0].targetMin).toBe(0);
  });
});
