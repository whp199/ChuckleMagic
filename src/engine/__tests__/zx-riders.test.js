// 0.8.0 S11 — three small riders the corpora kept tripping on: "attacks each
// combat if able" (Toski) is part of every declaration; "untap another target
// permanent" (Kiora's Follower) is the untap verb with a targeting
// restriction; "you create a Treasure token" (Shiny Impetus) is a create.

import { describe, it, expect } from 'vitest';
import { compileAbilities } from '../abilities';
import { declareAttackers } from '../attackers';
import { ownsStaticGrant } from '../statics';
import { mustAttackEachCombat, mustAttackServed } from '../../services/triggers';

const TOSKI = "This spell can't be countered.\nIndestructible\nToski attacks each combat if able.\nWhenever a creature you control deals combat damage to a player, draw a card.";
const card = (id, name, typeLine, rulesText, over = {}) => ({ instanceId: id, name, typeLine, rulesText, counters: 0, tapped: false, summoningSickness: false, power: '1', toughness: '1', owner: 'player', ...over });
const state = (mine) => ({
  playerBattlefield: mine, aiBattlefield: [card('ai_bear', 'Bear', 'Creature — Bear', '', { owner: 'ai' })],
  playerHand: [], aiHand: [], playerGraveyard: [], aiGraveyard: [], playerExile: [], aiExile: [], playerLibrary: [], aiLibrary: [],
  playerLife: 40, aiLife: 40, playerManaPool: {}, aiManaPool: {}, stack: [], logHistory: [],
  activePlayer: 'player', priorityPlayer: 'player', currentPhase: 'declareAttackers', turnNumber: 4
});

describe('S11 — attacks each combat if able', () => {
  it('is read off the printed text and claimed as a static', () => {
    expect(mustAttackEachCombat({ rulesText: TOSKI })).toBe(true);
    expect(mustAttackServed('Toski attacks each combat if able.')).toBe(true);
    expect(mustAttackServed('This creature attacks each combat if able.')).toBe(true);
    expect(mustAttackServed('Creatures your opponents control attack each combat if able.')).toBe(false);
    expect(ownsStaticGrant({ name: 'Toski, Bearer of Secrets', typeLine: 'Legendary Creature — Squirrel', rulesText: TOSKI })).toBe(true);
    const compiled = compileAbilities({ name: 'Toski, Bearer of Secrets', typeLine: 'Legendary Creature — Squirrel', rulesText: TOSKI });
    expect(compiled.find(a => /attacks each combat/.test(a.raw))).toMatchObject({ kind: 'static', confidence: 'exact' });
  });
  it('is declared with "no attackers", and only when able', () => {
    const toski = card('p_toski', 'Toski, Bearer of Secrets', 'Legendary Creature — Squirrel', TOSKI);
    const bear = card('p_bear', 'Grizzly Bears', 'Creature — Bear', '');
    const none = declareAttackers(state([toski, bear]), 'player', [], { tokensData: [] });
    expect(none.declared.map(c => c.name)).toEqual(['Toski, Bearer of Secrets']);
    expect(none.state.playerBattlefield.find(c => c.name === 'Grizzly Bears').attacking).toBeFalsy();
    const tapped = declareAttackers(state([{ ...toski, tapped: true }, bear]), 'player', [{ cardId: 'p_bear' }], { tokensData: [] });
    expect(tapped.declared.map(c => c.name)).toEqual(['Grizzly Bears']);
    const named = declareAttackers(state([toski, bear]), 'player', [{ cardId: 'p_toski' }, { cardId: 'p_bear' }], { tokensData: [] });
    expect(named.declared.map(c => c.name)).toEqual(['Toski, Bearer of Secrets', 'Grizzly Bears']);
  });
});

describe('S11 — the two phrasings', () => {
  it("Kiora's Follower untaps another target permanent", () => {
    const a = compileAbilities({ name: "Kiora's Follower", typeLine: 'Creature — Merfolk', rulesText: '{T}: Untap another target permanent.' })[0];
    expect(a.effects).toEqual([expect.objectContaining({ kind: 'tapTarget', untap: true, target: 'permanent' })]);
    expect(a.confidence).not.toBe('partial');
  });
  it('Shiny Impetus: "you create a Treasure token" is a create', () => {
    const abilities = compileAbilities({ name: 'Shiny Impetus', typeLine: 'Enchantment — Aura', rulesText: 'Enchant creature\nEnchanted creature gets +1/+1 and is goaded.\nWhenever enchanted creature attacks, you create a Treasure token.' });
    const trig = abilities.find(a => a.kind === 'triggered');
    expect(trig.effects.map(e => e.kind)).not.toContain('unparsed');
    expect(trig.effects[0].kind).toMatch(/create|token/i);
  });
});
