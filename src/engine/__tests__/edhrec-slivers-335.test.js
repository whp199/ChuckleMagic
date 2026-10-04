import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-slivers-335.json';
import { fourSeatState, SEATS, human } from './deckd.fixture';
import { computeStatics, effectiveStats, selfCostReductionFor } from '../statics';
import { hasInstantTimingPermission } from '../castingTiming';
import { cascadeGrantsFor } from '../resolutionCast';
import { wardCosts, canTarget } from '../targeting';
import { hasKeywordWithStatics, getManaProduction } from '../../services/rules';

let seq = 0;
const card = (name, owner, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${owner}_sl_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, ...extra });
const board = (who, over = {}) => ({ ...fourSeatState({ activePlayer: who, priorityPlayer: who, currentPhase: 'main1' }),
  ...Object.fromEntries(SEATS.map(s => [s + 'Library', Array.from({ length: 8 }, () => card('Island', s))])), ...over });
const ENGINE = SEATS.filter(s => s !== 'player');
const foeOf = who => SEATS.find(s => s !== who);
const makesMana = (c, s) => !!getManaProduction(c, { staticsMap: computeStatics(s), state: s });

describe('Slivers (EDHREC cluster 335)', () => {
  it.each(ENGINE)("%s: Crystalline Sliver gives every player's Slivers shroud", who => {
    const foe = foeOf(who), crystal = card('Crystalline Sliver', who), theirs = card('Muscle Sliver', foe), bears = card('Grizzly Bears', foe);
    const s = board(who, { [who + 'Battlefield']: [crystal], [foe + 'Battlefield']: [theirs, bears] }), map = computeStatics(s);
    expect(hasKeywordWithStatics(theirs, 'shroud', map)).toBe(true);
    expect(hasKeywordWithStatics(crystal, 'shroud', map)).toBe(true);
    expect(hasKeywordWithStatics(bears, 'shroud', map)).toBe(false);
    expect(canTarget(card('Lightning Bolt', who), who, theirs, foe, map)).toBe(false);
  });

  it.each(ENGINE)("%s: Gemhide Sliver gives every Sliver a mana ability; Manaweft Sliver its controller's only", who => {
    const foe = foeOf(who), gem = card('Gemhide Sliver', who), theirs = card('Muscle Sliver', foe);
    const s = board(who, { [who + 'Battlefield']: [gem], [foe + 'Battlefield']: [theirs] });
    expect(makesMana(theirs, s)).toBe(true);
    expect(makesMana(gem, s)).toBe(true);
    expect(computeStatics(s).get(theirs.instanceId).manaGrants).toEqual(['{T}: Add one mana of any color.']);
    const weft = card('Manaweft Sliver', who), mine = card('Muscle Sliver', who), other = card('Muscle Sliver', foe);
    const t = board(who, { [who + 'Battlefield']: [weft, mine], [foe + 'Battlefield']: [other] });
    expect(makesMana(mine, t)).toBe(true);
    expect(makesMana(other, t)).toBe(false);
  });

  it.each(ENGINE)('%s: Sliver Legion counts every other Sliver on the battlefield', who => {
    const foe = foeOf(who), legion = card('Sliver Legion', who), mine = card('Crystalline Sliver', who), theirs = card('Diffusion Sliver', foe);
    const s = board(who, { [who + 'Battlefield']: [legion, mine], [foe + 'Battlefield']: [theirs, card('Hill Giant', foe)] });
    expect(effectiveStats(s, mine).power).toBe(Number(mine.power) + 2);
    expect(effectiveStats(s, theirs).toughness).toBe(Number(theirs.toughness) + 2);
    expect(effectiveStats(s, legion).power).toBe(Number(legion.power) + 2);
  });

  it.each(ENGINE)('%s: Quick Sliver lets any player cast Sliver spells at instant speed', who => {
    const foe = foeOf(who), quick = card('Quick Sliver', who);
    const s = { ...board(who, { [who + 'Battlefield']: [quick] }), activePlayer: who };
    expect(hasInstantTimingPermission(card('Muscle Sliver', foe), s, foe)).toBe(true);
    expect(hasInstantTimingPermission(card('Muscle Sliver', who), s, who)).toBe(true);
    expect(hasInstantTimingPermission(card('Grizzly Bears', foe), s, foe)).toBe(false);
  });

  it.each(ENGINE)('%s: The First Sliver gives its controller\'s Sliver spells cascade', who => {
    const first = card('The First Sliver', who), s = board(who, { [who + 'Battlefield']: [first] });
    const item = c => ({ instanceId: `stack_${c.instanceId}`, controller: who, card: c, castFrom: 'hand' });
    expect(cascadeGrantsFor(s, item(card('Muscle Sliver', who)))).toBe(1);
    expect(cascadeGrantsFor(s, item(card('Grizzly Bears', who)))).toBe(0);
  });

  it.each(ENGINE)("%s: Diffusion Sliver wards its controller's Slivers for {2}", who => {
    const foe = foeOf(who), diffusion = card('Diffusion Sliver', who), mine = card('Muscle Sliver', who), theirs = card('Muscle Sliver', foe);
    const s = board(who, { [who + 'Battlefield']: [diffusion, mine], [foe + 'Battlefield']: [theirs] }), map = computeStatics(s);
    expect(wardCosts(mine, map)).toContain(2);
    expect(wardCosts(diffusion, map)).toContain(2);
    expect(wardCosts(theirs, map)).toHaveLength(0);
  });

  it.each(ENGINE)('%s: Thrumming Hivepool costs {1} less for each Sliver its caster controls', who => {
    const hivepool = card('Thrumming Hivepool', who);
    const s = board(who, { [who + 'Battlefield']: [card('Muscle Sliver', who), card('Diffusion Sliver', who), card('Changeling Outcast', who), card('Grizzly Bears', who)] });
    expect(selfCostReductionFor(hivepool, s, who)).toBe(-3);
  });
});

describe('the same readers (EDHREC cluster 335)', () => {
  it.each(ENGINE)("%s: Katilda's Humans tap for one of their own colours; Marrow-Gnawer gives every Rat fear", who => {
    const foe = foeOf(who), katilda = card('Katilda, Dawnhart Prime', who);
    const human = card('Raging Goblin', who, { name: 'Test Human', typeLine: 'Creature — Human Warrior', manaCost: '{R}{G}', colors: ['R', 'G'] });
    const s = board(who, { [who + 'Battlefield']: [katilda, human] });
    const options = getManaProduction(human, { staticsMap: computeStatics(s), state: s });
    expect(options).toBeTruthy();
    const made = options.options.map(o => Object.keys(o.bundle).filter(k => o.bundle[k] > 0).join(''));
    expect(made.sort()).toEqual(['G', 'R']);
    const rat = card('Typhoid Rats', foe), gnawer = card('Marrow-Gnawer', who);
    const t = board(who, { [who + 'Battlefield']: [gnawer], [foe + 'Battlefield']: [rat] });
    expect(hasKeywordWithStatics(rat, 'fear', computeStatics(t))).toBe(true);
  });
});

describe('the human decides (EDHREC cluster 335)', () => {
  it("may cast a Sliver at instant speed beside an engine seat's Quick Sliver", () => {
    const s = human(board('ai', { aiBattlefield: [card('Quick Sliver', 'ai')] }), 'player');
    expect(hasInstantTimingPermission(card('Muscle Sliver', 'player'), s, 'player')).toBe(true);
  });
});
