// EDHREC cluster 172 — activated abilities whose sentences were unread:
// "Target creature you control can't be blocked this turn" (Thassa), "Until
// end of turn, this creature gets +2/+2 and gains lifelink" (Resplendent
// Angel), "All Zombies gain menace until end of turn" (Lord of the Accursed),
// "Proliferate twice" (Contagion Engine), "Remove an ice counter from Dark
// Depths", Mutavault's "all creature types", Elixir of Immortality's shuffle,
// Soul-Guide Lantern's "Exile each opponent's graveyard" and Freed from the
// Real's "Tap enchanted creature". Every oracle string is real Scryfall text
// (fixtures/edhrec-activations-172.json).
import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-activations-172.json';
import { fourSeatState } from './deckd.fixture';
import { compileAbilities, toMutations, triggerTargetSpec } from '../abilities';
import { applyMutations } from '../mutations';
import { effectiveStats, computeStatics } from '../statics';
import { hasKeywordWithStatics } from '../../services/rules';
import { creatureTypeNames } from '../creatureTypeEffects';

let seq = 0;
const card = (name, side, extra = {}) => ({ ...fixture.cards.find(c => c.name === name), instanceId: `${side}_${name.replace(/\W+/g, '_')}_${++seq}`,
  owner: side, enteredAt: seq, counters: {}, tapped: false, summoningSickness: false, ...extra });
const ctx = { forceStackTriggers: true, tokensData: {} };
const activated = (c, re = /./) => compileAbilities(c).find(a => a.kind === 'activated' && re.test(a.raw || ''));
const run = (s, c, re, extra = {}) => applyMutations(s, toMutations(activated(c, re), { state: s, controller: c.owner, sourceCard: c, ...extra }), c.owner, ctx);
const live = (s, c) => s[`${c.owner}Battlefield`].find(x => x.instanceId === c.instanceId);

describe('grants and pumps', () => {
  it('Thassa aims only at a creature its controller controls', () => {
    const thassa = card('Thassa, God of the Sea', 'player');
    const spec = triggerTargetSpec(activated(thassa, /blocked/), thassa);
    expect(spec).toBeTruthy();
    const s = run(fourSeatState({ playerBattlefield: [thassa, card('Grizzly Bears', 'player')] }), thassa, /blocked/, { targetId: 'player_Grizzly_Bears_2' });
    expect(hasKeywordWithStatics(s.playerBattlefield[1], 'unblockable', computeStatics(s))).toBe(true);
  });
  it('Resplendent Angel gets +2/+2 and lifelink until end of turn', () => {
    const angel = card('Resplendent Angel', 'player');
    const s = run(fourSeatState({ playerBattlefield: [angel] }), angel, /lifelink/);
    expect(effectiveStats(s, live(s, angel)).power).toBe(5);
    expect(hasKeywordWithStatics(live(s, angel), 'lifelink', computeStatics(s))).toBe(true);
  });
  it('Lord of the Accursed gives every Zombie menace, on every side', () => {
    const lord = card('Lord of the Accursed', 'player'), mine = card('Diregraf Ghoul', 'player'), theirs = card('Diregraf Ghoul', 'ai'), bears = card('Grizzly Bears', 'player');
    const s = run(fourSeatState({ playerBattlefield: [lord, mine, bears], aiBattlefield: [theirs] }), lord, /menace/);
    const st = computeStatics(s);
    expect([hasKeywordWithStatics(live(s, mine), 'menace', st), hasKeywordWithStatics(live(s, theirs), 'menace', st), hasKeywordWithStatics(live(s, bears), 'menace', st)]).toEqual([true, true, false]);
  });
  it('Mutavault becomes a 2/2 with all creature types', () => {
    const vault = card('Mutavault', 'player');
    const s = run(fourSeatState({ playerBattlefield: [vault] }), vault, /becomes/);
    const st = computeStatics(s);
    expect(effectiveStats(s, live(s, vault))).toEqual(expect.objectContaining({ power: 2, toughness: 2 }));
    expect(creatureTypeNames(live(s, vault), st).length).toBeGreaterThan(100);
  });
});

describe('counters, zones and hosts', () => {
  it('Contagion Engine proliferates twice', () => {
    const engine = card('Contagion Engine', 'player');
    const muts = toMutations(activated(engine, /Proliferate/), { state: fourSeatState(), controller: 'player', sourceCard: engine });
    expect(muts.filter(m => m.type === 'PROLIFERATE')).toHaveLength(2);
  });
  it('Dark Depths removes one of its ice counters', () => {
    const depths = card('Dark Depths', 'player', { counters: { ice: 3 } });
    const s = run(fourSeatState({ playerBattlefield: [depths] }), depths, /ice/);
    expect(live(s, depths).counters.ice).toBe(2);
  });
  it('Elixir of Immortality shuffles itself and the graveyard into the library', () => {
    const elixir = card('Elixir of Immortality', 'player');
    const s = run(fourSeatState({ playerBattlefield: [elixir], playerGraveyard: [card('Lightning Bolt', 'player'), card('Forest', 'player')], playerLibrary: [card('Swamp', 'player')] }), elixir, /Shuffle/);
    expect(s.playerGraveyard).toHaveLength(0);
    expect(s.playerLibrary).toHaveLength(4);
    expect(s.playerLife).toBe(45);
  });
  it('Soul-Guide Lantern exiles every opponent\'s graveyard, not its controller\'s', () => {
    const lantern = card('Soul-Guide Lantern', 'player');
    const s = run(fourSeatState({ playerBattlefield: [lantern], playerGraveyard: [card('Forest', 'player')], aiGraveyard: [card('Forest', 'ai')], ai2Graveyard: [card('Swamp', 'ai2')] }), lantern, /each opponent/);
    expect([s.playerGraveyard.length, s.aiGraveyard.length, s.ai2Graveyard.length]).toEqual([1, 0, 0]);
  });
  it('Freed from the Real taps the creature it enchants', () => {
    const bears = card('Grizzly Bears', 'ai'), freed = card('Freed from the Real', 'player', { attachedTo: bears.instanceId });
    const s = run(fourSeatState({ playerBattlefield: [freed], aiBattlefield: [bears] }), freed, /^\{U\}: Tap/);
    expect(live(s, bears).tapped).toBe(true);
  });
});
